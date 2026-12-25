import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { RetirementsComponent } from './retirements.component';
import { ApiService } from '../shared/services/api.service';
import { WalletService } from '../auth/wallet.service';

describe('RetirementsComponent', () => {
  it('loads holder retirement history and submits retirements', () => {
    const apiMock = {
      getHolderRetirements: jasmine
        .createSpy('getHolderRetirements')
        .and.returnValue(of({ holder: 'GUSER', retirementIds: [1], totalRetired: 25 })),
      getRetirementCertificate: jasmine.createSpy('getRetirementCertificate').and.returnValue(
        of({
          retirementId: 1,
          holder: 'GUSER',
          bondId: 1,
          projectId: 'aa'.repeat(32),
          vintageYear: 2026,
          amount: 25,
          creditType: 'Carbon',
          certificateHash: 'bb'.repeat(32),
          issuedAt: '2026-08-30T00:00:00Z',
        }),
      ),
      retireCredits: jasmine.createSpy('retireCredits').and.returnValue(
        of({ retirementId: 2, transactionHash: 'tx2', holder: 'GUSER', bondId: 1, amount: 10 }),
      ),
    };

    TestBed.configureTestingModule({
      imports: [RetirementsComponent],
      providers: [
        { provide: ApiService, useValue: apiMock },
        { provide: WalletService, useValue: { address: () => 'GUSER' } },
      ],
    });

    const fixture = TestBed.createComponent(RetirementsComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.totalRetired()).toBe(25);
    expect(fixture.componentInstance.certificates().length).toBe(1);

    fixture.componentInstance.projectId = 'aa'.repeat(32);
    fixture.componentInstance.certificateHash = 'bb'.repeat(32);
    fixture.componentInstance.submitRetirement();
    expect(apiMock.retireCredits).toHaveBeenCalled();
    expect(fixture.componentInstance.message()).toContain('Certificate #2');
  });
});
