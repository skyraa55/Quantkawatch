export type PaymentInstructionStatus =
  | "DRAFT"
  | "PENDING_APPROVAL"
  | "APPROVED"
  | "REJECTED"
  | "READY_FOR_RELEASE"
  | "RELEASED"
  | "BLOCKED";

export type ApprovalState = "NOT_REQUIRED" | "PENDING" | "PARTIALLY_APPROVED" | "APPROVED" | "REJECTED";
export type ReleaseState = "HOLD" | "ELIGIBLE" | "RELEASED" | "BLOCKED";
export type ProtectionState = "STANDARD" | "PROTECTED" | "ENHANCED_SIGNING_REQUIRED";

export type ProductCategory = "NETBANKING" | "UPI" | "CARD" | "GENERIC";
export type RiskTier = "LOW" | "MEDIUM" | "HIGH";

export type PaymentInstruction = {
  id: string;
  entityId: string;
  accountId: string;
  beneficiaryId: string;
  amount: number;
  currency: string;
  productType: string;
  status: PaymentInstructionStatus;
  approvalState: ApprovalState;
  releaseState: ReleaseState;
  protectionState: ProtectionState;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  submittedAt?: string;
  releasedAt?: string;
  policyEvaluation?: PolicyEvaluationResult;
  timeline: PaymentTimelineEvent[];
};

export type ApprovalTaskStatus = "PENDING" | "APPROVED" | "REJECTED" | "ESCALATED";

export type ApprovalTask = {
  id: string;
  paymentId: string;
  approverId: string;
  status: ApprovalTaskStatus;
  requiredLevel: number;
  stepUpRequired: boolean;
  completedAt?: string;
  createdAt: string;
};

export type PaymentProduct = {
  id: string;
  name: string;
  category: ProductCategory;
  riskTier: RiskTier;
  requiresDualApproval: boolean;
  requiresEnhancedSigning: boolean;
};

export type ApprovalThreshold = {
  minAmount?: number;
  maxAmount?: number;
  quorum: number;
};

export type StepUpRule = {
  amountOver?: number;
  riskTierIn?: RiskTier[];
  requireStepUp: boolean;
};

export type ApprovalPolicy = {
  id: string;
  productId: string;
  thresholds: ApprovalThreshold[];
  quorum: number;
  timeWindow: {
    startHour: number;
    endHour: number;
    timezone: string;
  };
  stepUpRules: StepUpRule[];
};

export type ReleaseCondition = {
  field: "amount" | "riskTier" | "firstUseBeneficiary";
  operator: ">" | ">=" | "<" | "<=" | "==";
  value: number | string | boolean;
};

export type ReleaseRule = {
  id: string;
  productId: string;
  requiresApproval: boolean;
  requiresPQC: boolean;
  cutoffWindow: {
    startHour: number;
    endHour: number;
    timezone: string;
  };
  conditions: ReleaseCondition[];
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
  riskFlag: "LOW" | "MEDIUM" | "HIGH";
  firstUse: boolean;
};

export type PolicyEvaluationResult = {
  policyId: string;
  productId: string;
  decision: "ALLOW" | "HOLD" | "BLOCK";
  approvalRequired: boolean;
  quorumRequired: number;
  stepUpRequired: boolean;
  releaseEligible: boolean;
  protection: ProtectionState;
  reasons: string[];
};

export type PaymentTimelineEvent = {
  at: string;
  stage:
    | "CREATED"
    | "VALIDATED"
    | "SUBMITTED"
    | "APPROVAL_PENDING"
    | "APPROVED"
    | "REJECTED"
    | "RELEASE_ELIGIBLE"
    | "RELEASED"
    | "BLOCKED";
  by: string;
  note: string;
};
