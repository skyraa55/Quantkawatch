export type PaymentInstruction = {
  id: string;
  entityId: string;
  accountId: string;
  beneficiaryId: string;
  amount: number;
  currency: string;
  productType: string;
  status: string;
  approvalState: string;
  releaseState: string;
  protectionState: "STANDARD" | "PROTECTED" | "ENHANCED_SIGNING_REQUIRED";
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  policyEvaluation?: {
    policyId: string;
    decision: "ALLOW" | "HOLD" | "BLOCK";
    quorumRequired: number;
    approvalRequired: boolean;
    stepUpRequired: boolean;
    reasons: string[];
  };
  timeline: Array<{ at: string; stage: string; by: string; note: string }>;
};

export type ApprovalTask = {
  id: string;
  paymentId: string;
  approverId: string;
  status: string;
  requiredLevel: number;
  stepUpRequired: boolean;
  createdAt: string;
  completedAt?: string;
};

export type PaymentProduct = {
  id: string;
  name: string;
  category: string;
  riskTier: string;
  requiresDualApproval: boolean;
  requiresEnhancedSigning: boolean;
};

export type Beneficiary = {
  id: string;
  name: string;
  accountDetails: {
    accountNumber?: string;
    ifsc?: string;
    upiId?: string;
    cardMasked?: string;
  };
  riskFlag: string;
  firstUse: boolean;
};
