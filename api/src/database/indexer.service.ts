import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { rpc, scValToNative, xdr } from '@stellar/stellar-sdk';
import { DatabaseService } from './database.service';

export interface SorobanEventRecord {
  id: string;
  ledger: number;
  topic: xdr.ScVal[];
  value: xdr.ScVal;
  txHash?: string;
  ledgerClosedAt?: string;
}

@Injectable()
export class IndexerService {
  private readonly logger = new Logger(IndexerService.name);
  private readonly sorobanRpc: rpc.Server;
  private polling = false;

  constructor(private readonly db: DatabaseService) {
    this.sorobanRpc = new rpc.Server(
      process.env.SOROBAN_RPC_URL || 'http://localhost:8000/soroban/rpc',
      { allowHttp: true },
    );
  }

  isEnabled(): boolean {
    return this.db.isEnabled() && process.env.INDEXER_ENABLED !== 'false';
  }

  @Interval(Number(process.env.INDEXER_POLL_INTERVAL_MS) || 15_000)
  async pollAllContracts(): Promise<void> {
    if (!this.isEnabled() || this.polling) return;
    this.polling = true;
    try {
      const contracts = [
        process.env.DEX_ROUTER_ADDRESS,
        process.env.CREDIT_RETIREMENT_ADDRESS,
        process.env.GOVERNANCE_ADDRESS,
        process.env.BOND_ISSUER_ADDRESS,
      ].filter((addr): addr is string => Boolean(addr));

      for (const contractAddress of contracts) {
        await this.indexContract(contractAddress).catch((err) => {
          this.logger.warn(
            `Indexer error for ${contractAddress}: ${err instanceof Error ? err.message : String(err)}`,
          );
        });
      }
    } finally {
      this.polling = false;
    }
  }

  async indexContract(contractAddress: string): Promise<number> {
    if (!this.db.isEnabled()) return 0;

    const cursorRes = await this.db.query<{ last_ledger: string | number }>(
      'SELECT last_ledger FROM indexer_cursors WHERE contract_address = $1',
      [contractAddress],
    );
    let startLedger = Number(cursorRes.rows[0]?.last_ledger ?? 0);
    if (startLedger <= 0) {
      const latest = await this.sorobanRpc.getLatestLedger();
      startLedger = Math.max(1, latest.sequence - 100);
    }

    const response = await this.sorobanRpc.getEvents({
      startLedger,
      filters: [{ type: 'contract', contractIds: [contractAddress] }],
      limit: 100,
    });

    const events = (response.events || []) as unknown as SorobanEventRecord[];
    let maxLedger = startLedger;

    for (const ev of events) {
      const topics = (ev.topic || []).map((t) => {
        try {
          return String(scValToNative(t));
        } catch {
          return 'unknown';
        }
      });
      const topicName = topics[0] || 'event';
      let decodedValue: unknown = null;
      try {
        decodedValue = scValToNative(ev.value);
      } catch {
        decodedValue = null;
      }

      await this.db.query(
        `INSERT INTO indexed_events (id, contract_address, topic, ledger, tx_hash, payload, ledger_closed_at)
         VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7)
         ON CONFLICT (id) DO NOTHING`,
        [
          ev.id,
          contractAddress,
          topicName,
          ev.ledger,
          ev.txHash || null,
          JSON.stringify(decodedValue, (_k, v) => (typeof v === 'bigint' ? v.toString() : v)),
          ev.ledgerClosedAt || null,
        ],
      );

      await this.projectEvent(contractAddress, topicName, decodedValue);
      if (ev.ledger > maxLedger) {
        maxLedger = ev.ledger;
      }
    }

    await this.db.query(
      `INSERT INTO indexer_cursors (contract_address, last_ledger, updated_at)
       VALUES ($1, $2, NOW())
       ON CONFLICT (contract_address)
       DO UPDATE SET last_ledger = GREATEST(indexer_cursors.last_ledger, EXCLUDED.last_ledger),
                     updated_at = NOW()`,
      [contractAddress, maxLedger + (events.length > 0 ? 1 : 0)],
    );

    return events.length;
  }

  private async projectEvent(
    contractAddress: string,
    topic: string,
    payload: unknown,
  ): Promise<void> {
    if (!Array.isArray(payload)) return;

    if (contractAddress === process.env.DEX_ROUTER_ADDRESS) {
      if (topic === 'order_listed' && payload.length >= 6) {
        await this.db.query(
          `INSERT INTO indexed_orders (id, seller, bond_id, amount, price_per_token, quote_asset, status)
           VALUES ($1, $2, $3, $4, $5, $6, 'Open')
           ON CONFLICT (id) DO UPDATE SET amount = EXCLUDED.amount, status = 'Open', updated_at = NOW()`,
          [
            Number(payload[0]),
            String(payload[1]),
            Number(payload[2]),
            Number(payload[3]),
            Number(payload[4]),
            String(payload[5]),
          ],
        );
      } else if (topic === 'order_cancelled' && payload.length >= 1) {
        await this.db.query(
          `UPDATE indexed_orders SET status = 'Cancelled', updated_at = NOW() WHERE id = $1`,
          [Number(payload[0])],
        );
      } else if (topic === 'order_filled' && payload.length >= 2) {
        await this.db.query(
          `UPDATE indexed_orders
           SET amount = GREATEST(0, amount - $2),
               status = CASE WHEN amount - $2 <= 0 THEN 'Filled' ELSE 'PartiallyFilled' END,
               updated_at = NOW()
           WHERE id = $1`,
          [Number(payload[0]), Number(payload[1])],
        );
      }
    }

    if (contractAddress === process.env.GOVERNANCE_ADDRESS && topic === 'proposal_created' && payload.length >= 3) {
      await this.db.query(
        `INSERT INTO indexed_proposals (id, proposer, target, method, status)
         VALUES ($1, $2, $3, 'pending', 'Pending')
         ON CONFLICT (id) DO NOTHING`,
        [Number(payload[0]), String(payload[2]), String(payload[1])],
      );
    }
  }
}
