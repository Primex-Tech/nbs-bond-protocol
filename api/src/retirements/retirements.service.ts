import { Injectable, NotFoundException } from '@nestjs/common';
import { Address, nativeToScVal, scValToNative, xdr } from '@stellar/stellar-sdk';
import { ContractService, PreparedTransaction } from '../stellar/contract.service';
import { NonceService } from '../common/services/nonce.service';
import { toBytes32 } from '../stellar/bytes32';
import { PrepareRetireCreditsDto, RetireCreditsDto } from './dto/retire-credits.dto';
import {
  RetirementCertificateResponse,
  RetirementRecordResponse,
  RetireCreditsResult,
} from './interfaces/retirement.interface';

const CREDIT_RETIREMENT = () => process.env.CREDIT_RETIREMENT_ADDRESS || '';

@Injectable()
export class RetirementsService {
  constructor(
    private readonly contractService: ContractService,
    private readonly nonceService: NonceService,
  ) {}

  async prepareRetireCredits(
    dto: PrepareRetireCreditsDto,
    holderAddress: string,
  ): Promise<PreparedTransaction> {
    const nonce = await this.nonceService.next(CREDIT_RETIREMENT(), holderAddress);
    const creditTypeScVal = xdr.ScVal.scvVec([
      nativeToScVal(dto.creditType, { type: 'symbol' }),
    ]);

    return this.contractService.prepareTransaction(
      CREDIT_RETIREMENT(),
      'retire_credits',
      holderAddress,
      [
        Address.fromString(holderAddress).toScVal(),
        nativeToScVal(BigInt(dto.bondId), { type: 'u64' }),
        toBytes32(dto.projectId),
        nativeToScVal(dto.periodIndex, { type: 'u32' }),
        nativeToScVal(BigInt(dto.amount), { type: 'i128' }),
        creditTypeScVal,
        toBytes32(dto.certificateHash),
      ],
      nonce,
    );
  }

  async retireCredits(
    dto: RetireCreditsDto,
    holderAddress: string,
  ): Promise<RetireCreditsResult> {
    const { result, transactionHash } = await this.contractService.submitSignedTransaction(
      dto.signedTxXdr,
      CREDIT_RETIREMENT(),
      'retire_credits',
      holderAddress,
    );

    const retirementId = Number(scValToNative(result));
    return {
      retirementId,
      transactionHash: transactionHash || '',
      holder: holderAddress,
      bondId: dto.bondId,
      amount: dto.amount,
    };
  }

  async getRetirementRecord(id: number): Promise<RetirementRecordResponse> {
    try {
      const scVal = await this.contractService.simulateCall({
        contractAddress: CREDIT_RETIREMENT(),
        method: 'get_retirement_record',
        args: [nativeToScVal(BigInt(id), { type: 'u64' })],
      });
      return this.decodeRecord(scValToNative(scVal) as Record<string, unknown>);
    } catch (err) {
      throw new NotFoundException(`Retirement #${id} not found: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  async getRetirementCertificate(id: number): Promise<RetirementCertificateResponse> {
    try {
      const scVal = await this.contractService.simulateCall({
        contractAddress: CREDIT_RETIREMENT(),
        method: 'get_retirement_certificate',
        args: [nativeToScVal(BigInt(id), { type: 'u64' })],
      });
      return this.decodeCertificate(scValToNative(scVal) as Record<string, unknown>);
    } catch (err) {
      throw new NotFoundException(`Retirement certificate #${id} not found: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  async getHolderRetirements(address: string): Promise<{
    holder: string;
    retirementIds: number[];
    totalRetired: number;
  }> {
    const [idsScVal, totalScVal] = await Promise.all([
      this.contractService.simulateCall({
        contractAddress: CREDIT_RETIREMENT(),
        method: 'get_holder_retirements',
        args: [Address.fromString(address).toScVal()],
      }),
      this.contractService.simulateCall({
        contractAddress: CREDIT_RETIREMENT(),
        method: 'get_total_retired',
        args: [Address.fromString(address).toScVal()],
      }),
    ]);

    const ids = (scValToNative(idsScVal) as unknown[]).map((v) => Number(v));
    const totalRetired = Number(scValToNative(totalScVal));
    return { holder: address, retirementIds: ids, totalRetired };
  }

  async getBondCertificates(
    bondId: number,
    holderAddress: string,
  ): Promise<RetirementCertificateResponse[]> {
    const scVal = await this.contractService.simulateCall({
      contractAddress: CREDIT_RETIREMENT(),
      method: 'get_bond_certificates',
      args: [
        nativeToScVal(BigInt(bondId), { type: 'u64' }),
        Address.fromString(holderAddress).toScVal(),
      ],
    });
    const list = scValToNative(scVal) as Record<string, unknown>[];
    return list.map((item) => this.decodeCertificate(item));
  }

  private decodeBytes(raw: unknown): string {
    if (raw instanceof Uint8Array || Buffer.isBuffer(raw)) {
      return Buffer.from(raw).toString('hex');
    }
    return String(raw ?? '');
  }

  private decodeEnum(raw: unknown): string {
    if (Array.isArray(raw)) return String(raw[0] ?? 'Carbon');
    return String(raw ?? 'Carbon');
  }

  private decodeRecord(raw: Record<string, unknown>): RetirementRecordResponse {
    return {
      id: Number(raw.id ?? 0),
      holder: String(raw.holder ?? ''),
      bondId: Number(raw.bond_id ?? 0),
      projectId: this.decodeBytes(raw.project_id),
      periodIndex: Number(raw.period_index ?? 0),
      amount: Number(raw.amount ?? 0),
      creditType: this.decodeEnum(raw.credit_type),
      certificateHash: this.decodeBytes(raw.certificate_hash),
      retiredAt: new Date(Number(raw.retired_at ?? 0) * 1000).toISOString(),
    };
  }

  private decodeCertificate(raw: Record<string, unknown>): RetirementCertificateResponse {
    return {
      retirementId: Number(raw.retirement_id ?? 0),
      holder: String(raw.holder ?? ''),
      bondId: Number(raw.bond_id ?? 0),
      projectId: this.decodeBytes(raw.project_id),
      vintageYear: Number(raw.vintage_year ?? 0),
      amount: Number(raw.amount ?? 0),
      creditType: this.decodeEnum(raw.credit_type),
      certificateHash: this.decodeBytes(raw.certificate_hash),
      issuedAt: new Date(Number(raw.issued_at ?? 0) * 1000).toISOString(),
    };
  }
}
