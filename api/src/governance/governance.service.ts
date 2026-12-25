import { Injectable, NotFoundException } from '@nestjs/common';
import { Address, nativeToScVal, scValToNative, xdr } from '@stellar/stellar-sdk';
import { ContractService, PreparedTransaction } from '../stellar/contract.service';
import { NonceService } from '../common/services/nonce.service';
import {
  PrepareProposeDto,
  PrepareVoteDto,
  SubmitSignedTxDto,
  SubmitVoteDto,
} from './dto/governance.dto';
import {
  AllowedCallInfo,
  GovernanceConfigResponse,
  GovernanceTxResponse,
  ProposalResponse,
} from './interfaces/governance.interface';

const GOVERNANCE = () => process.env.GOVERNANCE_ADDRESS || '';

@Injectable()
export class GovernanceService {
  constructor(
    private readonly contractService: ContractService,
    private readonly nonceService: NonceService,
  ) {}

  async getConfig(): Promise<GovernanceConfigResponse> {
    const [signersScVal, thresholdScVal, timelockScVal, countScVal, allowedScVal] =
      await Promise.all([
        this.contractService.simulateCall({
          contractAddress: GOVERNANCE(),
          method: 'get_signers',
          args: [],
        }),
        this.contractService.simulateCall({
          contractAddress: GOVERNANCE(),
          method: 'get_threshold',
          args: [],
        }),
        this.contractService.simulateCall({
          contractAddress: GOVERNANCE(),
          method: 'get_timelock',
          args: [],
        }),
        this.contractService.simulateCall({
          contractAddress: GOVERNANCE(),
          method: 'proposal_count',
          args: [],
        }),
        this.contractService.simulateCall({
          contractAddress: GOVERNANCE(),
          method: 'get_allowed_calls',
          args: [],
        }),
      ]);

    const rawAllowed = (scValToNative(allowedScVal) as Array<Record<string, unknown>>) || [];
    const allowedCalls: AllowedCallInfo[] = rawAllowed.map((c) => ({
      contract: String(c.contract ?? ''),
      functionName: String(c.function ?? c.function_name ?? ''),
    }));

    return {
      signers: (scValToNative(signersScVal) as string[]) || [],
      threshold: Number(scValToNative(thresholdScVal)),
      timelockSeconds: Number(scValToNative(timelockScVal)),
      proposalCount: Number(scValToNative(countScVal)),
      allowedCalls,
    };
  }

  async listProposals(page = 1, limit = 20): Promise<{
    data: ProposalResponse[];
    meta: { page: number; limit: number; total: number; totalPages: number };
  }> {
    const countScVal = await this.contractService.simulateCall({
      contractAddress: GOVERNANCE(),
      method: 'proposal_count',
      args: [],
    });
    const total = Number(scValToNative(countScVal));
    const start = (page - 1) * limit + 1;
    const end = Math.min(total, start + limit - 1);

    const data: ProposalResponse[] = [];
    for (let id = start; id <= end; id += 1) {
      try {
        data.push(await this.getProposal(id));
      } catch {
        // Skip missing/archived proposal IDs
      }
    }

    return {
      data,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  async getProposal(id: number): Promise<ProposalResponse> {
    try {
      const scVal = await this.contractService.simulateCall({
        contractAddress: GOVERNANCE(),
        method: 'get_proposal',
        args: [nativeToScVal(BigInt(id), { type: 'u64' })],
      });
      return this.decodeProposal(scValToNative(scVal) as Record<string, unknown>);
    } catch (err) {
      throw new NotFoundException(
        `Proposal #${id} not found: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  async preparePropose(
    dto: PrepareProposeDto,
    proposerAddress: string,
  ): Promise<PreparedTransaction> {
    const nonce = await this.nonceService.next(GOVERNANCE(), proposerAddress);
    const encodedArgs = (dto.args || []).map((arg) =>
      typeof arg === 'number'
        ? nativeToScVal(BigInt(arg), { type: 'u64' })
        : nativeToScVal(arg, { type: 'symbol' }),
    );
    const argsVec = xdr.ScVal.scvVec(encodedArgs);

    return this.contractService.prepareTransaction(
      GOVERNANCE(),
      'propose',
      proposerAddress,
      [
        Address.fromString(proposerAddress).toScVal(),
        Address.fromString(dto.target).toScVal(),
        nativeToScVal(dto.method, { type: 'symbol' }),
        argsVec,
        nativeToScVal(dto.description, { type: 'symbol' }),
      ],
      nonce,
    );
  }

  async propose(
    dto: SubmitSignedTxDto,
    proposerAddress: string,
  ): Promise<GovernanceTxResponse> {
    const { result, transactionHash } = await this.contractService.submitSignedTransaction(
      dto.signedTxXdr,
      GOVERNANCE(),
      'propose',
      proposerAddress,
    );
    return {
      proposalId: Number(scValToNative(result)),
      transactionHash: transactionHash || '',
      action: 'propose',
    };
  }

  async prepareVote(
    proposalId: number,
    dto: PrepareVoteDto,
    voterAddress: string,
  ): Promise<PreparedTransaction> {
    const nonce = await this.nonceService.next(GOVERNANCE(), voterAddress);
    const method = dto.choice === 'veto' ? 'vote_veto' : 'vote_approve';
    return this.contractService.prepareTransaction(
      GOVERNANCE(),
      method,
      voterAddress,
      [
        Address.fromString(voterAddress).toScVal(),
        nativeToScVal(BigInt(proposalId), { type: 'u64' }),
      ],
      nonce,
    );
  }

  async vote(
    proposalId: number,
    dto: SubmitVoteDto,
    voterAddress: string,
  ): Promise<GovernanceTxResponse> {
    const method = dto.choice === 'veto' ? 'vote_veto' : 'vote_approve';
    const { transactionHash } = await this.contractService.submitSignedTransaction(
      dto.signedTxXdr,
      GOVERNANCE(),
      method,
      voterAddress,
    );
    return {
      proposalId,
      transactionHash: transactionHash || '',
      action: method,
    };
  }

  async prepareExecute(
    proposalId: number,
    callerAddress: string,
  ): Promise<PreparedTransaction> {
    const nonce = await this.nonceService.next(GOVERNANCE(), callerAddress);
    return this.contractService.prepareTransaction(
      GOVERNANCE(),
      'execute',
      callerAddress,
      [
        Address.fromString(callerAddress).toScVal(),
        nativeToScVal(BigInt(proposalId), { type: 'u64' }),
      ],
      nonce,
    );
  }

  async execute(
    proposalId: number,
    dto: SubmitSignedTxDto,
    callerAddress: string,
  ): Promise<GovernanceTxResponse> {
    const { transactionHash } = await this.contractService.submitSignedTransaction(
      dto.signedTxXdr,
      GOVERNANCE(),
      'execute',
      callerAddress,
    );
    return {
      proposalId,
      transactionHash: transactionHash || '',
      action: 'execute',
    };
  }

  private decodeStatus(raw: unknown): string {
    if (Array.isArray(raw)) return String(raw[0] ?? 'Pending');
    return String(raw ?? 'Pending');
  }

  private decodeProposal(raw: Record<string, unknown>): ProposalResponse {
    return {
      id: Number(raw.id ?? 0),
      proposer: String(raw.proposer ?? ''),
      target: String(raw.target ?? ''),
      method: String(raw.method ?? ''),
      description: String(raw.description ?? ''),
      status: this.decodeStatus(raw.status),
      approvalCount: Number(raw.approval_count ?? 0),
      vetoCount: Number(raw.veto_count ?? 0),
      createdAt: new Date(Number(raw.created_at ?? 0) * 1000).toISOString(),
      expiresAt: new Date(Number(raw.expires_at ?? 0) * 1000).toISOString(),
      queuedAt: Number(raw.queued_at ?? 0),
      executedAt: Number(raw.executed_at ?? 0),
      timelockSeconds: Number(raw.timelock_seconds ?? 0),
    };
  }
}
