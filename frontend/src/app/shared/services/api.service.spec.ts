import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { ApiService } from './api.service';
import { AuthService } from '../../auth/auth.service';
import { WalletService } from '../../auth/wallet.service';

describe('ApiService (2-step pre-signed flows)', () => {
  let service: ApiService;
  let httpMock: HttpTestingController;
  let signTransactionSpy: jasmine.Spy;

  beforeEach(() => {
    signTransactionSpy = jasmine.createSpy('signTransaction').and.resolveTo('SIGNED_XDR');

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        ApiService,
        { provide: AuthService, useValue: { token: () => 'jwt-token' } },
        {
          provide: WalletService,
          useValue: {
            address: () => 'GUSER',
            signTransaction: signTransactionSpy,
          },
        },
      ],
    });

    service = TestBed.inject(ApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('subscribeToBond calls /prepare, signs with Freighter, and submits signedTxXdr', (done) => {
    service.subscribeToBond(1, 50).subscribe((res) => {
      expect(res.transactionHash).toBe('tx1');
      done();
    });

    const prepReq = httpMock.expectOne('/api/bonds/1/subscribe/prepare');
    expect(prepReq.request.method).toBe('POST');
    expect(prepReq.request.body).toEqual({ amount: 50, investorAddress: 'GUSER' });
    prepReq.flush({ xdr: 'UNSIGNED_SUB', nonce: 0 });

    setTimeout(() => {
      const subReq = httpMock.expectOne('/api/bonds/1/subscribe');
      expect(subReq.request.method).toBe('POST');
      expect(subReq.request.body).toEqual({
        amount: 50,
        investorAddress: 'GUSER',
        signedTxXdr: 'SIGNED_XDR',
      });
      subReq.flush({ bondId: 1, subscriber: 'GUSER', amount: 50, transactionHash: 'tx1' });
    }, 0);
  });

  it('claimCredits short-circuits without prompting Freighter when xdr is null', () => {
    let result: any;
    service.claimCredits(2).subscribe((res) => (result = res));

    const prepReq = httpMock.expectOne('/api/bonds/2/claim/prepare');
    prepReq.flush({ xdr: null, nonce: null, bondId: 2, investorAddress: 'GUSER', credits: 0 });

    expect(signTransactionSpy).not.toHaveBeenCalled();
    expect(result.credits).toBe(0);
  });

  it('buyBondTokens executes 2-step prepare -> sign -> submit', (done) => {
    service.buyBondTokens({ orderId: 3, amount: 10, maxPrice: 5 }).subscribe((res) => {
      expect(res.id).toBe(3);
      done();
    });

    const prepReq = httpMock.expectOne('/api/marketplace/buy/prepare');
    expect(prepReq.request.body).toEqual({ orderId: 3, amount: 10, maxPrice: 5 });
    prepReq.flush({ xdr: 'UNSIGNED_BUY', nonce: 1 });

    setTimeout(() => {
      const buyReq = httpMock.expectOne('/api/marketplace/buy');
      expect(buyReq.request.body).toEqual({
        orderId: 3,
        amount: 10,
        maxPrice: 5,
        signedTxXdr: 'SIGNED_XDR',
      });
      buyReq.flush({ id: 3, status: 'Filled' });
    }, 0);
  });
});
