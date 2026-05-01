export type NonceStatus = "fresh" | "replay" | "skipped" | "error";
export type SignatureType = "single" | "hybrid";
export type PolicyMode = "strict" | "standard";
export type LifecycleState = "INITIATED" | "SIGNED" | "VERIFIED" | "AUTHORIZED" | "EXECUTED" | "BLOCKED" | "FAILED";
export type AuditEventType =
  | "verification_success"
  | "verification_failure"
  | "replay_attack"
  | "policy_violation"
  | "missing_headers"
  | "required_algorithm_unavailable"
  | "pqc_required_violation"
  | "missing_user_context"
  | "authorization_failed"
  | "high_value_step_up_required"
  | "identity_binding_failed"
  | "device_not_registered"
  | "invalid_session_binding"
  | "step_up_failed"
  | "downgrade_attempt";

export type LifecycleTransition = {
  state: LifecycleState;
  at: string;
  detail?: string;
};

export type AuditRecord = {
  audit_version: "2.0.0";
  id: string;
  transaction_id: string;
  created_at: string;
  received_at: string;
  event_type: AuditEventType;
  route: string;
  profile: string;
  service_id?: string;
  service_name?: string;
  environment?: string;
  amount: number;
  transaction_payload: Record<string, unknown>;
  beneficiary: string;
  account: string;
  signature_valid: boolean;
  algorithm_used: string;
  signature_type: SignatureType;
  verification_time_ms: number | null;
  nonce_status: NonceStatus;
  replay_detected: boolean;
  timestamp_delta_ms: number | null;
  policy_mode: PolicyMode;
  integrity_headers_present: boolean;
  policy_result: {
    matched_rules: string[];
    signature_required: boolean;
    allowed: boolean;
    reason: string;
  };
  enforcement_mode: "enforce" | "monitor" | "disabled";
  decision: "allow" | "block";
  would_block: boolean;
  pqc_required: boolean;
  pqc_verified: boolean;
  integrity_passed: boolean;
  authorization_passed: boolean;
  authorization_reason: string;
  identity_binding_passed: boolean;
  session_binding_passed: boolean;
  device_binding_passed: boolean;
  step_up_passed: boolean;
  attempted_algorithm?: string;
  required_algorithm_policy?: string[];
  downgrade_attempt: boolean;
  pqc_policy_evasion_attempt: boolean;
  user_id?: string;
  session_id?: string;
  device_id?: string;
  channel?: string;
  lifecycle_state: LifecycleState;
  lifecycle_history: LifecycleTransition[];
  receipt_id?: string;
  rejection_reason?: string;
  reason: string;
  metadata: {
    nonce?: string;
    timestamp?: number;
    algorithm?: string;
    key_metadata?: Array<Record<string, string>>;
    hybrid_components?: Record<string, { valid: boolean; error?: string }>;
    pqc_verified?: boolean;
    monitor_only?: boolean;
    canonical_hash?: string;
    step_up_token_present?: boolean;
    step_up_validation_reason?: string;
    step_up_required?: boolean;
    step_up_present?: boolean;
    step_up_valid?: boolean;
    step_up_binding_result?: string;
    identity_validation_reason?: string;
    identity_resolved?: boolean;
    identity_user_key_id?: string;
    identity_validation_result?: boolean;
    session_validation_reason?: string;
    session_valid?: boolean;
    session_binding_result?: string;
    device_validation_reason?: string;
    device_valid?: boolean;
    device_binding_result?: string;
    missing_identity_context?: boolean;
    invalid_step_up_binding?: boolean;
    invalid_session_binding?: boolean;
    invalid_device_binding?: boolean;
    tpm_key_id?: string;
    tpm_attestation?: string;
    provider_status?: string;
    provider_update_at?: string;
    provider_metadata?: Record<string, unknown>;
    client_context?: Record<string, unknown>;
    correlation_events?: string[];
  };
};
