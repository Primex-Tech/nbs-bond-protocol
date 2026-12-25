export interface RetirementRecordResponse {
  id: number;
  holder: string;
  bondId: number;
  projectId: string;
  periodIndex: number;
  amount: number;
  creditType: string;
  certificateHash: string;
  retiredAt: string;
}

export interface RetirementCertificateResponse {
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

export interface RetireCreditsResult {
  retirementId: number;
  transactionHash: string;
  holder: string;
  bondId: number;
  amount: number;
}
