import { Test } from '@nestjs/testing';
import { nativeToScVal } from '@stellar/stellar-sdk';
import { GovernanceService } from './governance.service';
import { ContractService } from '../stellar/contract.service';
import { NonceService } from '../common/services/nonce.service';

describe('GovernanceService', () => {
  let service: GovernanceService;
  const simulateCallMock = jest.fn();
  const prepareTransactionMock = jest.fn();
  const submitSignedTransactionMock = jest.fn();
  const nonceNextMock = jest.fn().mockResolvedValue(2);

  const SIGNER = 'GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF';
  const TARGET = 'CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4';

  beforeEach(async () => {
    jest.clearAllMocks();
    process.env.GOVERNANCE_ADDRESS = TARGET;

    const moduleRef = await Test.createTestingModule({
      providers: [
        GovernanceService,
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

    service = moduleRef.get(GovernanceService);
  });

  it('getConfig aggregates signers, threshold, timelock, proposalCount, and allowedCalls', async () => {
    simulateCallMock
      .mockResolvedValueOnce(nativeToScVal([SIGNER]))
      .mockResolvedValueOnce(nativeToScVal(2, { type: 'u32' }))
      .mockResolvedValueOnce(nativeToScVal(BigInt(86400), { type: 'u64' }))
      .mockResolvedValueOnce(nativeToScVal(BigInt(5), { type: 'u64' }))
      .mockResolvedValueOnce(nativeToScVal([]));

    const cfg = await service.getConfig();
    expect(cfg).toEqual({
      signers: [SIGNER],
      threshold: 2,
      timelockSeconds: 86400,
      proposalCount: 5,
      allowedCalls: [],
    });
  });

  it('preparePropose and propose delegate to ContractService with signer nonce', async () => {
    prepareTransactionMock.mockResolvedValue({ xdr: 'UNSIGNED_PROP', nonce: 2 });
    const prep = await service.preparePropose(
      { target: TARGET, method: 'mature_bond', args: [1], description: 'mature' },
      SIGNER,
    );
    expect(prep).toEqual({ xdr: 'UNSIGNED_PROP', nonce: 2 });
    expect(nonceNextMock).toHaveBeenCalledWith(TARGET, SIGNER);

    submitSignedTransactionMock.mockResolvedValue({
      result: nativeToScVal(BigInt(6), { type: 'u64' }),
      transactionHash: 'prop-tx-6',
      successful: true,
    });
    const res = await service.propose({ signedTxXdr: 'SIGNED_PROP' }, SIGNER);
    expect(res).toEqual({ proposalId: 6, transactionHash: 'prop-tx-6', action: 'propose' });
  });

  it('prepareVote routes approve vs veto to the matching contract method', async () => {
    prepareTransactionMock.mockResolvedValue({ xdr: 'UNSIGNED_VOTE', nonce: 2 });
    await service.prepareVote(3, { choice: 'veto' }, SIGNER);
    expect(prepareTransactionMock).toHaveBeenCalledWith(
      TARGET,
      'vote_veto',
      SIGNER,
      expect.any(Array),
      2,
    );
  });
});
