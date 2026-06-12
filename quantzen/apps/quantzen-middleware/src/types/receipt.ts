import type { LifecycleState } from "./audit";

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
  business_summary: {
    beneficiary?: string;
    account?: string;
    payee_account?: string;
    currency?: string;
  };
  payload_hash: string;
  algorithm_used: string;
  key_metadata: Array<Record<string, string>>;
  pqc_verified: boolean;
  enforcement_mode: "enforce" | "monitor" | "disabled";
  authorization_result: "passed" | "failed";
  identity_bound: boolean;
  session_bound: boolean;
  device_bound: boolean;
  identity_summary?: {
    resolved: boolean;
    user_key_id?: string;
    validation_result: string;
  };
  session_binding_summary?: {
    valid: boolean;
    binding_result: string;
    session_context_hash?: string;
  };
  device_binding_summary?: {
    valid: boolean;
    binding_result: string;
    trust_level?: string;
    device_key_id?: string;
  };
  tpm_key_id?: string;
  tpm_attestation?: string;
  step_up_valid: boolean;
  step_up_summary?: {
    required: boolean;
    present: boolean;
    valid: boolean;
    binding_result: string;
    token_id?: string;
  };
  authorization_policy_version: string;
  attempted_algorithm?: string;
  effective_algorithm: string;
  downgrade_attempt: boolean;
  authorization_sub_results?: {
    integrity_passed: boolean;
    authorization_passed: boolean;
    identity_binding_passed: boolean;
    session_binding_passed: boolean;
    device_binding_passed: boolean;
    step_up_passed: boolean;
    pqc_verified: boolean;
    downgrade_attempt: boolean;
  };
  issued_at: string;
  lifecycle_state: LifecycleState;
  proof: {
    type: "local-demo-rsa-sha256" | "none";
    signature?: string;
    key_id?: string;
    note: string;
  };
};
