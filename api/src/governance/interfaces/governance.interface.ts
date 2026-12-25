export interface AllowedCallInfo {
  contract: string;
  functionName: string;
}

export interface GovernanceConfigResponse {
  signers: string[];
  threshold: number;
  timelockSeconds: number;
  proposalCount: number;
  allowedCalls: AllowedCallInfo[];
}

export interface ProposalResponse {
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
  queuedAt: number;
  executedAt: number;
  timelockSeconds: number;
}

export interface GovernanceTxResponse {
  proposalId: number;
  transactionHash: string;
  action: string;
}
