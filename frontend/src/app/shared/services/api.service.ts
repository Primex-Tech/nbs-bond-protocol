import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, from, of } from 'rxjs';
import { switchMap } from 'rxjs/operators';
import { AuthService } from '../../auth/auth.service';
import { WalletService } from '../../auth/wallet.service';
import {
  Bond, Project, Order, PaginatedResponse,
  SubscriptionResponse, CreateProjectDto, ListBondDto, BuyBondDto,
  ClaimCreditsResponse, ClaimPrepareResponse, TransferResponse,
  UndistributedTotalResponse, AccruedCreditsResponse, SweepUndistributedResponse,
  QuoteBalanceResponse, QuoteTransactionResponse,
  QuoteAsset, DepositQuoteDto, WithdrawQuoteDto,
  HolderListResponse, PreparedTransaction,
  RetireCreditsDto, RetireCreditsResult, RetirementCertificate,
  GovernanceConfig, GovernanceProposal, OracleReport, OracleProviderInfo,
} from '../interfaces/bond.interface';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly authService = inject(AuthService);
  private readonly walletService = inject(WalletService);

  private headers(): HttpHeaders {
    const token = this.authService.token();
    const walletAddress = this.walletService.address();
    let headers = new HttpHeaders(
      token ? { Authorization: `Bearer ${token}` } : {},
    );
    if (walletAddress) {
      headers = headers.set('x-wallet-address', walletAddress);
    }
    return headers;
  }

  /**
   * Executes the 2-step non-custodial Soroban transaction flow:
   * 1) POST prepareUrl -> { xdr, nonce }
   * 2) Sign `xdr` in the user's Freighter wallet
   * 3) Submit `{ ...submitBody, signedTxXdr }` to submitUrl
   */
  private signAndSubmit<T>(
    prepareUrl: string,
    prepareBody: unknown,
    submitUrl: string,
    buildSubmitBody: (signedTxXdr: string) => unknown,
    method: 'POST' | 'DELETE' = 'POST',
  ): Observable<T> {
    const headers = this.headers();
    return this.http.post<PreparedTransaction>(prepareUrl, prepareBody, { headers }).pipe(
      switchMap(({ xdr }) => from(this.walletService.signTransaction(xdr))),
      switchMap((signedTxXdr) => {
        const body = buildSubmitBody(signedTxXdr);
        if (method === 'DELETE') {
          return this.http.delete<T>(submitUrl, { headers, body });
        }
        return this.http.post<T>(submitUrl, body, { headers });
      }),
    );
  }

  getBonds(page = 1, limit = 20): Observable<PaginatedResponse<Bond>> {
    return this.http.get<PaginatedResponse<Bond>>('/api/bonds', {
      params: { page, limit },
      headers: this.headers(),
    });
  }

  getBond(id: number): Observable<Bond> {
    return this.http.get<Bond>(`/api/bonds/${id}`, { headers: this.headers() });
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  issueBond(data: any): Observable<Bond> {
    return this.http.post<Bond>('/api/bonds', data, { headers: this.headers() });
  }

  subscribeToBond(id: number, amount: number): Observable<SubscriptionResponse> {
    const investorAddress = this.walletService.address() ?? '';
    return this.signAndSubmit<SubscriptionResponse>(
      `/api/bonds/${id}/subscribe/prepare`,
      { amount, investorAddress },
      `/api/bonds/${id}/subscribe`,
      (signedTxXdr) => ({ amount, investorAddress, signedTxXdr }),
    );
  }

  claimCredits(id: number): Observable<ClaimCreditsResponse> {
    const investorAddress = this.walletService.address() ?? '';
    const headers = this.headers();
    return this.http
      .post<ClaimPrepareResponse>(
        `/api/bonds/${id}/claim/prepare`,
        { investorAddress },
        { headers },
      )
      .pipe(
        switchMap((prep) => {
          if (!prep.xdr) {
            return of({
              bondId: prep.bondId ?? id,
              investorAddress: prep.investorAddress ?? investorAddress,
              credits: prep.credits ?? 0,
              transactionHash: prep.transactionHash ?? '',
            });
          }
          return from(this.walletService.signTransaction(prep.xdr)).pipe(
            switchMap((signedTxXdr) =>
              this.http.post<ClaimCreditsResponse>(
                `/api/bonds/${id}/claim`,
                { investorAddress, signedTxXdr },
                { headers },
              ),
            ),
          );
        }),
      );
  }

  transferBond(id: number, toAddress: string, amount: number): Observable<TransferResponse> {
    const fromAddress = this.walletService.address() ?? '';
    return this.signAndSubmit<TransferResponse>(
      `/api/bonds/${id}/transfer/prepare`,
      { fromAddress, toAddress, amount },
      `/api/bonds/${id}/transfer`,
      (signedTxXdr) => ({ fromAddress, toAddress, amount, signedTxXdr }),
    );
  }

  getHolders(id: number): Observable<HolderListResponse> {
    return this.http.get<HolderListResponse>(
      `/api/bonds/${id}/holders`,
      { headers: this.headers() },
    );
  }

  getUndistributedTotal(id: number): Observable<UndistributedTotalResponse> {
    return this.http.get<UndistributedTotalResponse>(
      `/api/bonds/${id}/undistributed`,
      { headers: this.headers() },
    );
  }

  getAccruedCredits(id: number, holder: string): Observable<AccruedCreditsResponse> {
    return this.http.get<AccruedCreditsResponse>(
      `/api/bonds/${id}/accrued`,
      { params: { holder }, headers: this.headers() },
    );
  }

  sweepUndistributed(id: number, destination?: string): Observable<SweepUndistributedResponse> {
    return this.http.post<SweepUndistributedResponse>(
      `/api/bonds/${id}/sweep-undistributed`,
      destination ? { destination } : {},
      { headers: this.headers() },
    );
  }

  getProjects(page = 1, limit = 20): Observable<PaginatedResponse<Project>> {
    return this.http.get<PaginatedResponse<Project>>('/api/projects', {
      params: { page, limit },
    });
  }

  getProject(id: number): Observable<Project> {
    return this.http.get<Project>(`/api/projects/${id}`);
  }

  registerProject(data: CreateProjectDto): Observable<Project> {
    return this.http.post<Project>('/api/projects', data, { headers: this.headers() });
  }

  getOrders(bondId?: number, page = 1, limit = 20): Observable<PaginatedResponse<Order>> {
    const params: Record<string, string | number> = { page, limit };
    if (bondId) params['bondId'] = bondId;
    return this.http.get<PaginatedResponse<Order>>('/api/marketplace/orders', {
      params, headers: this.headers(),
    });
  }

  listBondTokens(data: ListBondDto): Observable<Order> {
    return this.signAndSubmit<Order>(
      '/api/marketplace/list/prepare',
      data,
      '/api/marketplace/list',
      (signedTxXdr) => ({ ...data, signedTxXdr }),
    );
  }

  buyBondTokens(data: BuyBondDto): Observable<Order> {
    return this.signAndSubmit<Order>(
      '/api/marketplace/buy/prepare',
      data,
      '/api/marketplace/buy',
      (signedTxXdr) => ({ ...data, signedTxXdr }),
    );
  }

  cancelOrder(orderId: number): Observable<void> {
    return this.signAndSubmit<void>(
      `/api/marketplace/orders/${orderId}/cancel/prepare`,
      {},
      `/api/marketplace/orders/${orderId}`,
      (signedTxXdr) => ({ signedTxXdr }),
      'DELETE',
    );
  }

  getQuoteBalance(asset: QuoteAsset = 'USDC'): Observable<QuoteBalanceResponse> {
    return this.http.get<QuoteBalanceResponse>('/api/marketplace/quote-balance', {
      params: { asset },
      headers: this.headers(),
    });
  }

  depositQuote(data: DepositQuoteDto): Observable<QuoteTransactionResponse> {
    return this.signAndSubmit<QuoteTransactionResponse>(
      '/api/marketplace/deposit/prepare',
      data,
      '/api/marketplace/deposit',
      (signedTxXdr) => ({ ...data, signedTxXdr }),
    );
  }

  withdrawQuote(data: WithdrawQuoteDto): Observable<QuoteTransactionResponse> {
    return this.signAndSubmit<QuoteTransactionResponse>(
      '/api/marketplace/withdraw/prepare',
      data,
      '/api/marketplace/withdraw',
      (signedTxXdr) => ({ ...data, signedTxXdr }),
    );
  }

  // ── Credit Retirements ──────────────────────────────────────────

  retireCredits(data: RetireCreditsDto): Observable<RetireCreditsResult> {
    return this.signAndSubmit<RetireCreditsResult>(
      '/api/retirements/prepare',
      data,
      '/api/retirements',
      (signedTxXdr) => ({ ...data, signedTxXdr }),
    );
  }

  getHolderRetirements(address: string): Observable<{
    holder: string;
    retirementIds: number[];
    totalRetired: number;
  }> {
    return this.http.get<{
      holder: string;
      retirementIds: number[];
      totalRetired: number;
    }>(`/api/retirements/holder/${address}`, { headers: this.headers() });
  }

  getRetirementCertificate(id: number): Observable<RetirementCertificate> {
    return this.http.get<RetirementCertificate>(`/api/retirements/${id}/certificate`, {
      headers: this.headers(),
    });
  }

  // ── Governance ──────────────────────────────────────────────────

  getGovernanceConfig(): Observable<GovernanceConfig> {
    return this.http.get<GovernanceConfig>('/api/governance/config', {
      headers: this.headers(),
    });
  }

  getProposals(page = 1, limit = 20): Observable<PaginatedResponse<GovernanceProposal>> {
    return this.http.get<PaginatedResponse<GovernanceProposal>>('/api/governance/proposals', {
      params: { page, limit },
      headers: this.headers(),
    });
  }

  proposeGovernanceAction(data: {
    target: string;
    method: string;
    args?: (string | number)[];
    description: string;
  }): Observable<{ proposalId: number; transactionHash: string }> {
    return this.signAndSubmit<{ proposalId: number; transactionHash: string }>(
      '/api/governance/proposals/prepare',
      data,
      '/api/governance/proposals',
      (signedTxXdr) => ({ signedTxXdr }),
    );
  }

  voteProposal(
    proposalId: number,
    choice: 'approve' | 'veto',
  ): Observable<{ proposalId: number; transactionHash: string }> {
    return this.signAndSubmit<{ proposalId: number; transactionHash: string }>(
      `/api/governance/proposals/${proposalId}/vote/prepare`,
      { choice },
      `/api/governance/proposals/${proposalId}/vote`,
      (signedTxXdr) => ({ choice, signedTxXdr }),
    );
  }

  executeProposal(proposalId: number): Observable<{ proposalId: number; transactionHash: string }> {
    return this.signAndSubmit<{ proposalId: number; transactionHash: string }>(
      `/api/governance/proposals/${proposalId}/execute/prepare`,
      {},
      `/api/governance/proposals/${proposalId}/execute`,
      (signedTxXdr) => ({ signedTxXdr }),
    );
  }

  // ── Oracle & Admin Lifecycle ────────────────────────────────────

  getOracleReports(projectId: string): Observable<OracleReport[]> {
    return this.http.get<OracleReport[]>(`/api/oracle/reports/${projectId}`, {
      headers: this.headers(),
    });
  }

  getOracleProviders(): Observable<OracleProviderInfo[]> {
    return this.http.get<OracleProviderInfo[]>('/api/oracle/providers', {
      headers: this.headers(),
    });
  }

  getOracleStaleness(): Observable<Record<string, unknown>> {
    return this.http.get<Record<string, unknown>>('/api/oracle/monitoring/staleness', {
      headers: this.headers(),
    });
  }

  challengeReport(reportId: number, reason: string): Observable<{ transactionHash: string }> {
    return this.signAndSubmit<{ transactionHash: string }>(
      `/api/oracle/challenge/${reportId}/prepare`,
      { reason },
      `/api/oracle/challenge/${reportId}`,
      (signedTxXdr) => ({ reason, signedTxXdr }),
    );
  }

  approveProject(projectId: number): Observable<Project> {
    return this.http.post<Project>(`/api/projects/${projectId}/approve`, {}, {
      headers: this.headers(),
    });
  }

  distributeCoupon(bondId: number, periodIndex: number, reportId: number): Observable<unknown> {
    return this.http.post(`/api/bonds/${bondId}/coupon`, { periodIndex, reportId }, {
      headers: this.headers(),
    });
  }

  matureBond(bondId: number): Observable<Bond> {
    return this.http.post<Bond>(`/api/bonds/${bondId}/mature`, {}, {
      headers: this.headers(),
    });
  }
}
