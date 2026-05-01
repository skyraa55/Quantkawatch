export type ChannelKey = "netbanking" | "upi" | "credit-card" | "debit-card" | "payment";

export type SecurityMode = "standard" | "secure" | "hybrid";

export type ChannelConfig = {
  key: ChannelKey;
  title: string;
  subtitle: string;
  route: string;
  apiRoute: string;
  profile: "payment-v1" | "netbanking-transfer-v1" | "upi-payment-v1" | "card-credit-v1" | "card-debit-v1";
  sessionChannel: "netbanking" | "mobile" | "corporate" | "upi" | "card_credit" | "card_debit" | "generic";
  icon: string;
};

export type BaseUserContext = {
  userId: string;
  sessionId: string;
  deviceId: string;
  tpmKeyId: string;
  tpmAttestation: string;
  stepUpToken?: string;
};

export type NetbankingForm = BaseUserContext & {
  beneficiaryAccount: string;
  ifsc: string;
  amount: number;
  remarks: string;
};

export type UpiForm = BaseUserContext & {
  upiId: string;
  payeeName: string;
  amount: number;
  note: string;
};

export type CardForm = BaseUserContext & {
  cardNumber: string;
  expiry: string;
  cvv: string;
  holderName: string;
  amount: number;
  note: string;
};

export type PaymentForm = BaseUserContext & {
  beneficiary: string;
  account: string;
  amount: number;
};

export type ChannelForm = NetbankingForm | UpiForm | CardForm | PaymentForm;

export type StepUpBindingContext = {
  timestamp: number;
  nonce: string;
  transactionBindingHash: string;
  required: boolean;
};

export type ApiResult<T = unknown> = {
  ok: boolean;
  status: number;
  body: T;
};

export type AuditRecord = {
  id: string;
  transaction_id: string;
  decision: "allow" | "block";
  route: string;
  profile: string;
  algorithm_used: string;
  signature_valid?: boolean;
  reason: string;
  service_id?: string;
  pqc_required?: boolean;
  pqc_verified?: boolean;
  integrity_passed?: boolean;
  authorization_passed?: boolean;
  authorization_reason?: string;
  identity_binding_passed?: boolean;
  session_binding_passed?: boolean;
  device_binding_passed?: boolean;
  step_up_passed?: boolean;
  attempted_algorithm?: string;
  required_algorithm_policy?: string[];
  downgrade_attempt?: boolean;
  user_id?: string;
  session_id?: string;
  device_id?: string;
  channel?: string;
  lifecycle_state?: string;
  lifecycle_history?: Array<{ state: string; at: string; detail?: string }>;
  receipt_id?: string;
  replay_detected?: boolean;
  enforcement_mode?: "enforce" | "monitor" | "disabled";
  integrity_headers_present?: boolean;
  policy_result?: {
    allowed: boolean;
    reason: string;
  };
  rejection_reason?: string;
  metadata?: {
    key_metadata?: Array<Record<string, string>>;
    step_up_required?: boolean;
    step_up_present?: boolean;
    step_up_valid?: boolean;
    step_up_binding_result?: string;
    identity_validation_reason?: string;
    session_validation_reason?: string;
    device_validation_reason?: string;
    tpm_key_id?: string;
    tpm_attestation?: string;
  };
  created_at?: string;
  received_at?: string;
};

export type AuditLogsResponse = {
  logs: AuditRecord[];
  stats: {
    total: number;
    blocked: number;
    replays: number;
    protectedTransactions: number;
    attacksBlocked: number;
    protectedPercentage: number;
  };
};

export type AuditReportResponse = {
  summary: {
    total: number;
    blocked: number;
    replays: number;
    protectedTransactions: number;
    attacksBlocked: number;
    protectedPercentage: number;
    authorized: number;
    authorizationBlocked: number;
    stepUpRequiredEvents: number;
  };
};

export type AuthorizationReceipt = {
  receipt_id: string;
  transaction_id: string;
  profile: string;
  service_id?: string;
  service_name?: string;
  user_id?: string;
  session_id?: string;
  device_id?: string;
  channel?: string;
  amount: number;
  payload_hash: string;
  algorithm_used: string;
  pqc_verified: boolean;
  authorization_result: "passed" | "failed";
  identity_bound?: boolean;
  session_bound?: boolean;
  device_bound?: boolean;
  step_up_summary?: {
    required: boolean;
    present: boolean;
    valid: boolean;
    binding_result: string;
  };
  tpm_key_id?: string;
  tpm_attestation?: string;
  step_up_valid?: boolean;
  lifecycle_state: string;
  issued_at: string;
  proof: {
    type: string;
    signature?: string;
    note: string;
  };
};

export type LifecycleStage = "INITIATING" | "SIGNING" | "VERIFYING" | "AUTHORIZED" | "EXECUTED" | "BLOCKED" | "FAILED";

export const CHANNELS: ChannelConfig[] = [
  {
    key: "netbanking",
    title: "Netbanking",
    subtitle: "Account-to-account transfer with IFSC",
    route: "/netbanking",
    apiRoute: "/api/netbanking/transfer",
    profile: "netbanking-transfer-v1",
    sessionChannel: "netbanking",
    icon: "NB"
  },
  {
    key: "upi",
    title: "UPI",
    subtitle: "Fast VPA-based transfer (Razorpay payment-link ready)",
    route: "/upi",
    apiRoute: "/api/upi/create",
    profile: "upi-payment-v1",
    sessionChannel: "upi",
    icon: "UPI"
  },
  {
    key: "credit-card",
    title: "Credit Card",
    subtitle: "Card payment with stepped-up authorization",
    route: "/credit-card",
    apiRoute: "/api/card/credit/pay",
    profile: "card-credit-v1",
    sessionChannel: "card_credit",
    icon: "CC"
  },
  {
    key: "debit-card",
    title: "Debit Card",
    subtitle: "Debit payment with device and session checks",
    route: "/debit-card",
    apiRoute: "/api/card/debit/pay",
    profile: "card-debit-v1",
    sessionChannel: "card_debit",
    icon: "DC"
  }
];
