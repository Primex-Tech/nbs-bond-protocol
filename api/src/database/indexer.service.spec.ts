import { nativeToScVal } from '@stellar/stellar-sdk';
import { IndexerService } from './indexer.service';
import { DatabaseService } from './database.service';

describe('IndexerService', () => {
  it('skips indexing when DatabaseService is disabled', async () => {
    const db = { isEnabled: () => false } as unknown as DatabaseService;
    const svc = new IndexerService(db);
    expect(svc.isEnabled()).toBe(false);
    expect(await svc.indexContract('CABC')).toBe(0);
  });

  it('indexes events and advances cursor when DatabaseService is enabled', async () => {
    const queryMock = jest
      .fn()
      .mockResolvedValueOnce({ rows: [{ last_ledger: 100 }] }) // cursor select
      .mockResolvedValue({ rows: [] });

    const db = {
      isEnabled: () => true,
      query: queryMock,
    } as unknown as DatabaseService;

    const svc = new IndexerService(db);
    process.env.DEX_ROUTER_ADDRESS = 'CDEX';

    (svc as any).sorobanRpc = {
      getEvents: jest.fn().mockResolvedValue({
        events: [
          {
            id: 'ev-1',
            ledger: 105,
            topic: [nativeToScVal('order_cancelled', { type: 'symbol' })],
            value: nativeToScVal([BigInt(4)]),
            txHash: 'tx-105',
          },
        ],
      }),
    };

    const count = await svc.indexContract('CDEX');
    expect(count).toBe(1);
    expect(queryMock).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO indexed_events'),
      expect.arrayContaining(['ev-1', 'CDEX', 'order_cancelled', 105, 'tx-105']),
    );
    expect(queryMock).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO indexer_cursors'),
      ['CDEX', 106],
    );
  });
});
