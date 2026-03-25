export type CanonicalTransactionPayload = {
  amount: number;
  beneficiary: string;
  account: string;
  timestamp: number;
  nonce: string;
  user_id?: string;
  session_id?: string;
  device_id?: string;
  channel?: string;
  step_up_token?: string;
  client_context?: Record<string, unknown>;
};

export type NetbankingTransferPayload = {
  amount: number;
  currency: string;
  payer_account: string;
  payee_account: string;
  beneficiary_id: string;
  channel: string;
  transaction_type: string;
  customer_id: string;
  session_id: string;
  user_id?: string;
  device_id?: string;
  step_up_token?: string;
  client_context?: Record<string, unknown>;
  timestamp: number;
  nonce: string;
};

export type UpiPaymentPayload = {
  amount: number;
  currency: string;
  upi_id: string;
  payee_name: string;
  note: string;
  channel: string;
  customer_id: string;
  session_id: string;
  user_id?: string;
  device_id?: string;
  step_up_token?: string;
  client_context?: Record<string, unknown>;
  timestamp: number;
  nonce: string;
};

export type CardPaymentPayload = {
  amount: number;
  currency: string;
  card_last4: string;
  card_network: string;
  card_holder: string;
  expiry: string;
  note: string;
  channel: string;
  customer_id: string;
  session_id: string;
  user_id?: string;
  device_id?: string;
  step_up_token?: string;
  client_context?: Record<string, unknown>;
  timestamp: number;
  nonce: string;
};

export type TransactionProfile =
  | "payment-v1"
  | "netbanking-transfer-v1"
  | "upi-payment-v1"
  | "card-credit-v1"
  | "card-debit-v1";

export type PolicyRule = {
  id: string;
  description: string;
  condition: {
    field: "amount";
    operator: ">" | ">=" | "<" | "<=" | "==";
    value: number;
  };
  action: {
    requireSignature: boolean;
  };
};

export type PolicyConfig = {
  version: string;
  signature_required_for_all_transactions?: boolean;
  rules: PolicyRule[];
};

export type PolicyEvaluationResult = {
  matchedRules: string[];
  signatureRequired: boolean;
  allowed: boolean;
  reason: string;
};

export type VerificationResult = {
  valid: boolean;
  error?: string;
};
