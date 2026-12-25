import { Test } from '@nestjs/testing';
import { nativeToScVal, scValToNative } from '@stellar/stellar-sdk';
import { RetirementsService } from './retirements.service';
import { ContractService } from '../stellar/contract.service';
import { NonceService } from '../common/services/nonce.service';

describe('RetirementsService', () => {
  let service: RetirementsService;
  const simulateCallMock = jest.fn();
  const prepareTransactionMock = jest.fn();
  const submitSignedTransactionMock = jest.fn();
  const nonceNextMock = jest.fn().mockResolvedValue(4);

  const HOLDER = 'GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF';
  const HASH_HEX = 'a'.repeat(64);

  beforeEach(async () => {
    jest.clearAllMocks();
    process.env.CREDIT_RETIREMENT_ADDRESS = 'CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4';

    const moduleRef = await Test.createTestingModule({
      providers: [
        RetirementsService,
        {
          provide: ContractService,
          useValue: {
            simulateCall: simulateCallMock,
            prepareTransaction: prepareTransactionMock,
            submitSignedTransaction: submitSignedTransactionMock,
          },
        },
        {
          provide: NonceService,
          useValue: { next: nonceNextMock },
        },
      ],
    }).compile();

    service = moduleRef.get(RetirementsService);
  });

  it('prepareRetireCredits builds unsigned retire_credits tx with holder nonce', async () => {
    prepareTransactionMock.mockResolvedValue({ xdr: 'UNSIGNED_XDR', nonce: 4 });

    const res = await service.prepareRetireCredits(
      {
        bondId: 1,
        projectId: HASH_HEX,
        periodIndex: 0,
        amount: 25,
        creditType: 'Carbon',
        certificateHash: HASH_HEX,
      },
      HOLDER,
    );

    expect(res).toEqual({ xdr: 'UNSIGNED_XDR', nonce: 4 });
    expect(nonceNextMock).toHaveBeenCalledWith(expect.any(String), HOLDER);
    const args = prepareTransactionMock.mock.calls[0][3];
    expect(scValToNative(args[0])).toBe(HOLDER);
    expect(scValToNative(args[1])).toBe(BigInt(1));
    expect(scValToNative(args[4])).toBe(BigInt(25));
  });

  it('retireCredits submits signed XDR and returns retirementId', async () => {
    submitSignedTransactionMock.mockResolvedValue({
      result: nativeToScVal(BigInt(9), { type: 'u64' }),
      transactionHash: 'retire-tx-1',
      successful: true,
    });

    const res = await service.retireCredits(
      {
        bondId: 1,
        projectId: HASH_HEX,
        periodIndex: 0,
        amount: 25,
        creditType: 'Carbon',
        certificateHash: HASH_HEX,
        signedTxXdr: 'SIGNED_XDR',
      },
      HOLDER,
    );

    expect(res).toEqual({
      retirementId: 9,
      transactionHash: 'retire-tx-1',
      holder: HOLDER,
      bondId: 1,
      amount: 25,
    });
  });

  it('getHolderRetirements reads ids and total retired', async () => {
    simulateCallMock
      .mockResolvedValueOnce(nativeToScVal([BigInt(1), BigInt(2)]))
      .mockResolvedValueOnce(nativeToScVal(BigInt(75), { type: 'i128' }));

    const res = await service.getHolderRetirements(HOLDER);
    expect(res).toEqual({
      holder: HOLDER,
      retirementIds: [1, 2],
      totalRetired: 75,
    });
  });
});
