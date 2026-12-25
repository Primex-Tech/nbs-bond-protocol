import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { OracleComponent } from './oracle.component';
import { ApiService } from '../shared/services/api.service';

describe('OracleComponent', () => {
  it('loads oracle providers and supports loading reports & admin operations', () => {
    const apiMock = {
      getOracleProviders: jasmine
        .createSpy('getOracleProviders')
        .and.returnValue(of([{ address: 'GPROV', name: 'Verra', active: true, healthStatus: 'healthy' }])),
      getOracleReports: jasmine
        .createSpy('getOracleReports')
        .and.returnValue(of([{ id: 7, projectId: '1', provider: 'GPROV', carbonSequesteredKg: 5000, status: 'Pending', submittedAt: '' }])),
      challengeReport: jasmine.createSpy('challengeReport').and.returnValue(of({ transactionHash: 'txc' })),
      approveProject: jasmine.createSpy('approveProject').and.returnValue(of({})),
      distributeCoupon: jasmine.createSpy('distributeCoupon').and.returnValue(of({})),
      matureBond: jasmine.createSpy('matureBond').and.returnValue(of({})),
      sweepUndistributed: jasmine.createSpy('sweepUndistributed').and.returnValue(of({ amount: 5 })),
    };

    TestBed.configureTestingModule({
      imports: [OracleComponent],
      providers: [{ provide: ApiService, useValue: apiMock }],
    });

    const fixture = TestBed.createComponent(OracleComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.providers().length).toBe(1);
    fixture.componentInstance.projectId = '1';
    fixture.componentInstance.loadReports();
    expect(fixture.componentInstance.reports().length).toBe(1);

    fixture.componentInstance.sweepBond();
    expect(apiMock.sweepUndistributed).toHaveBeenCalled();
  });
});
