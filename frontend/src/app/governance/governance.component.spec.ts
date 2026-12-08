import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { GovernanceComponent } from './governance.component';
import { ApiService } from '../shared/services/api.service';

describe('GovernanceComponent', () => {
  it('loads governance config and proposals and supports voting', () => {
    const apiMock = {
      getGovernanceConfig: jasmine.createSpy('getGovernanceConfig').and.returnValue(
        of({ signers: ['G1', 'G2'], threshold: 2, timelockSeconds: 86400, proposalCount: 1, allowedCalls: [] }),
      ),
      getProposals: jasmine.createSpy('getProposals').and.returnValue(
        of({
          data: [
            {
              id: 1,
              proposer: 'G1',
              target: 'C1',
              method: 'mature_bond',
              description: 'mature',
              status: 'Pending',
              approvalCount: 1,
              vetoCount: 0,
              createdAt: '2026-08-30T00:00:00Z',
              expiresAt: '2026-09-06T00:00:00Z',
            },
          ],
          meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
        }),
      ),
      proposeGovernanceAction: jasmine
        .createSpy('proposeGovernanceAction')
        .and.returnValue(of({ proposalId: 2, transactionHash: 'tx2' })),
      voteProposal: jasmine
        .createSpy('voteProposal')
        .and.returnValue(of({ proposalId: 1, transactionHash: 'txv' })),
      executeProposal: jasmine.createSpy('executeProposal'),
    };

    TestBed.configureTestingModule({
      imports: [GovernanceComponent],
      providers: [{ provide: ApiService, useValue: apiMock }],
    });

    const fixture = TestBed.createComponent(GovernanceComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.config()?.threshold).toBe(2);
    expect(fixture.componentInstance.proposals().length).toBe(1);

    fixture.componentInstance.vote(1, 'approve');
    expect(apiMock.voteProposal).toHaveBeenCalledWith(1, 'approve');
  });
});
