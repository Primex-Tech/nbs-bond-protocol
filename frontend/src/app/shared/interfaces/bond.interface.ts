export interface Bond {
  id: number;
  projectId: string;
  faceValue: number;
  couponSchedule: number[];
  creditType: 'Carbon' | 'Biodiversity' | 'Basket' | 'BlueCarbon';
  maturityDate: number;
  maturityStatus: 'Active' | 'Matured';
  totalSupply: number;
  totalSubscribed: number;
  status: 'Active' | 'Matured' | 'Defaulted';
  createdAt: string;
}

export interface Project {
  id: number;
  name: string;
  status: 'Pending' | 'Approved' | 'Rejected' | 'Inactive';
  methodology: string;
  country: string;
  metadataIpfsHash: string;
  ownerAddress: string;
  totalAreaHa: number;
  carbonSequestrationEstimate: number;
  createdAt: string;
}

export type QuoteAsset = 'USDC' | 'XLM';

export interface Order {
  id: number;
  seller: string;
  bondId: number;
  amount: number;
  pricePerToken: number;
  quoteAsset: QuoteAsset;
  status: 'Open' | 'PartiallyFilled' | 'Filled' | 'Cancelled' | 'Expired';
  /** Unix timestamp in seconds (as returned by DEXRouter.Order on-chain). */
  expiresAt: number;
  createdAt: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}

export interface SubscriptionResponse {
  bondId: number;
  subscriber: string;
  amount: number;
  transactionHash: string;
}

export interface ClaimCreditsResponse {
  bondId: number;
  investorAddress: string;
  credits: number;
  transactionHash: string;
}

export interface TransferResponse {
  bondId: number;
  fromAddress: string;
  toAddress: string;
  amount: number;
  transactionHash: string;
}

export interface UndistributedTotalResponse {
  bondId: number;
  undistributedTotal: number;
}

export interface HolderBalance {
  address: string;
  balance: number;
}

export interface HolderListResponse {
  bondId: number;
  holders: HolderBalance[];
}

export interface AccruedCreditsByType {
  creditType: string;
  amount: number;
}

export interface AccruedCreditsResponse {
  bondId: number;
  holder: string;
  total: number;
  perCreditType: AccruedCreditsByType[];
}

export interface SweepUndistributedResponse {
  bondId: number;
  destination: string;
  amount: number;
  carbonAmount: number;
  biodiversityAmount: number;
  /** Alias of `amount` for clients that still read `swept`. */
  swept: number;
  transactionHash: string;
}

export interface CreateProjectDto {
  name: string;
  methodology: string;
  country: string;
  totalAreaHa: number;
  carbonSequestrationEstimate: number;
  blueCarbon?: boolean;
  biodiversityCorridor?: boolean;
  metadataIpfsHash?: string;
  nonce?: number;
}

export interface ListBondDto {
  bondId: number;
  amount: number;
  pricePerToken: number;
  quoteAsset: 'USDC' | 'XLM';
  nonce?: number;
}

export interface BuyBondDto {
  orderId: number;
  amount: number;
  maxPrice: number;
  nonce?: number;
}

export interface QuoteBalanceResponse {
  address: string;
  asset: QuoteAsset;
  balance: number;
}

export interface QuoteTransactionResponse {
  address: string;
  asset: QuoteAsset;
  amount: number;
  transactionHash?: string;
}

export interface DepositQuoteDto {
  asset: QuoteAsset;
  amount: number;
  nonce?: number;
}

export interface WithdrawQuoteDto {
  asset: QuoteAsset;
  amount: number;
  nonce?: number;
}

export interface PreparedTransaction {
  xdr: string;
  nonce: number;
}

export interface ClaimPrepareResponse {
  xdr: string | null;
  nonce: number | null;
  bondId: number;
  investorAddress: string;
  credits: number;
  transactionHash?: string;
}

export interface RetireCreditsDto {
  bondId: number;
  projectId: string;
  periodIndex: number;
  amount: number;
  creditType: 'Carbon' | 'Biodiversity' | 'BlueCarbon';
  certificateHash: string;
}

export interface RetireCreditsResult {
  retirementId: number;
  transactionHash: string;
  holder: string;
  bondId: number;
  amount: number;
}

export interface RetirementCertificate {
  retirementId: number;
  holder: string;
  bondId: number;
  projectId: string;
  vintageYear: number;
  amount: number;
  creditType: string;
  certificateHash: string;
  issuedAt: string;
}

export interface GovernanceConfig {
  signers: string[];
  threshold: number;
  timelockSeconds: number;
  proposalCount: number;
  allowedCalls: { contract: string; functionName: string }[];
}

export interface GovernanceProposal {
  id: number;
  proposer: string;
  target: string;
  method: string;
  description: string;
  status: string;
  approvalCount: number;
  vetoCount: number;
  createdAt: string;
  expiresAt: string;
}

export interface OracleReport {
  id: number;
  projectId: string;
  provider: string;
  carbonSequesteredKg: number;
  status: string;
  submittedAt: string;
}

export interface OracleProviderInfo {
  address: string;
  name: string;
  active: boolean;
  healthStatus?: string;
}
