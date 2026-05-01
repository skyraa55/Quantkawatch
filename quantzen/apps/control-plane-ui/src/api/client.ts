export type AuditRecord = {
  audit_version: string;
  id: string;
  transaction_id: string;
  created_at: string;
  received_at: string;
  event_type: string;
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
  signature_type: "single" | "hybrid";
  verification_time_ms: number | null;
  nonce_status: string;
  replay_detected: boolean;
  timestamp_delta_ms: number | null;
  policy_mode: "strict" | "standard";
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
  pqc_policy_evasion_attempt?: boolean;
  user_id?: string;
  session_id?: string;
  device_id?: string;
  channel?: string;
  lifecycle_state?: string;
  lifecycle_history?: Array<{ state: string; at: string; detail?: string }>;
  receipt_id?: string;
  rejection_reason?: string;
  reason: string;
  metadata: {
    key_metadata?: Array<Record<string, string>>;
    hybrid_components?: Record<string, { valid: boolean; error?: string }>;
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
  };
};

export type PolicyConfig = {
  version: string;
  signature_required_for_all_transactions?: boolean;
  controls?: {
    channel?: "generic" | "netbanking" | "upi" | "card_credit" | "card_debit";
    required_profile?: "payment-v1" | "netbanking-transfer-v1" | "upi-payment-v1" | "card-credit-v1" | "card-debit-v1";
    enforcement_mode?: "enforce" | "monitor" | "disabled";
    allowed_algorithms?: Array<"hmac-sha256" | "rsa" | "ml-dsa" | "hybrid">;
    require_pqc?: boolean;
    require_signed_request?: boolean;
    require_user_context?: boolean;
    require_session_context?: boolean;
    require_device_context?: boolean;
    require_step_up_for_amount_over?: number;
  };
  policy_sets?: Record<
    string,
    {
      version: string;
      signature_required_for_all_transactions?: boolean;
      controls?: {
        channel?: "generic" | "netbanking" | "upi" | "card_credit" | "card_debit";
        required_profile?: "payment-v1" | "netbanking-transfer-v1" | "upi-payment-v1" | "card-credit-v1" | "card-debit-v1";
        enforcement_mode?: "enforce" | "monitor" | "disabled";
        allowed_algorithms?: Array<"hmac-sha256" | "rsa" | "ml-dsa" | "hybrid">;
        require_pqc?: boolean;
        require_signed_request?: boolean;
        require_user_context?: boolean;
        require_session_context?: boolean;
        require_device_context?: boolean;
        require_step_up_for_amount_over?: number;
      };
      rules: Array<{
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
      }>;
    }
  >;
  rules: Array<{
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
  }>;
};

export type PolicyHistoryEvent = {
  id: string;
  actor: string;
  source: string;
  environment: "local" | "uat" | "prod";
  changed_at: string;
  previous_hash: string;
  new_hash: string;
  rollback_from_id?: string;
  policy_snapshot?: {
    config: PolicyConfig;
    policy_sets: Record<string, PolicyConfig>;
  };
};

export type ServiceRegistryEntry = {
  service_id: string;
  service_name: string;
  route_prefix: string;
  environment: "local" | "uat" | "prod";
  protection_enabled: boolean;
  pqc_required: boolean;
  allowed_algorithms: string[];
  required_profile: string;
  channel_type: "GENERIC" | "NETBANKING" | "UPI" | "CARD_CREDIT" | "CARD_DEBIT";
  policy_id: string;
  enforcement_mode: "enforce" | "monitor" | "disabled";
  hybrid_required_components: Array<"hmac-sha256" | "rsa" | "ml-dsa">;
  authorization_requirements: {
    require_signed_request: boolean;
    require_pqc: boolean;
    require_user_context: boolean;
    require_session_context: boolean;
    require_device_context: boolean;
    require_step_up_for_amount_over?: number;
    require_second_approval_for_amount_over?: number;
  };
  created_at: string;
  updated_at: string;
};

export type IdentityEntry = {
  user_id: string;
  user_key_id: string;
  user_status: "active" | "inactive";
  allowed_channels: string[];
  linked_device_ids: string[];
  environment: "local" | "uat" | "prod";
  created_at: string;
  updated_at: string;
};

export type DeviceEntry = {
  device_id: string;
  user_id: string;
  status: "active" | "inactive" | "disabled";
  allowed_channels: string[];
  trust_level: string;
  tpm_key_id: string;
  tpm_public_key_pem: string;
  tpm_attestation: string;
  created_at: string;
  last_seen_at?: string;
};

export type SessionEntry = {
  session_id: string;
  user_id: string;
  device_id: string;
  channel: string;
  status: string;
  session_context_hash: string;
  created_at: string;
  expires_at: string;
};

export type StepUpTokenEntry = {
  token_id: string;
  user_id: string;
  profile: string;
  service_id?: string;
  status: string;
  issued_at: string;
  expires_at: string;
  transaction_binding_hash: string;
};

const base = import.meta.env.VITE_QZ_API_BASE ?? "http://localhost:8080";
const adminKey = import.meta.env.VITE_QZ_ADMIN_API_KEY ?? "";

export async function fetchAuditLogs() {
  const response = await fetch(`${base}/api/audit/logs`);
  if (!response.ok) {
    throw new Error(`Failed to fetch audit logs: ${response.status}`);
  }
  return (await response.json()) as {
    logs: AuditRecord[];
    stats: {
      total: number;
      blocked: number;
      replays: number;
      protectedTransactions: number;
      attacksBlocked: number;
      protectedPercentage: number;
      authorized: number;
      authorizationBlocked: number;
      stepUpRequiredEvents: number;
      downgradeAttemptsBlocked: number;
      identityBindingFailures: number;
      stepUpFailures: number;
    };
  };
}

export async function fetchTransactionDetail(id: string) {
  const response = await fetch(`${base}/api/transactions/${id}`);
  if (!response.ok) {
    throw new Error(`Failed to fetch transaction detail: ${response.status}`);
  }
  return (await response.json()) as AuditRecord & {
    receipt?: Record<string, unknown>;
    correlated_security_events: Array<{ id: string; transaction_id: string; reason: string; received_at: string }>;
  };
}

export async function fetchReceipt(transactionId: string) {
  const response = await fetch(`${base}/api/receipts/${transactionId}`);
  if (!response.ok) {
    throw new Error(`Failed to fetch receipt: ${response.status}`);
  }
  return (await response.json()) as Record<string, unknown>;
}

export async function fetchAuditReport() {
  const response = await fetch(`${base}/api/audit/report`);
  if (!response.ok) {
    throw new Error(`Failed to fetch audit report: ${response.status}`);
  }
  return (await response.json()) as {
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
      downgradeAttemptsBlocked: number;
      identityBindingFailures: number;
      stepUpFailures: number;
    };
    complianceIndicators: {
      replay_protection_effective: boolean;
      strict_policy_enforced: boolean;
      integrity_coverage_percentage: number;
    };
    securityEvents: Record<string, number>;
    byAlgorithm: Record<string, number>;
    byProfile: Record<string, number>;
    byEnvironment: Record<string, number>;
    byService: Record<string, number>;
    byChannel: Record<string, number>;
    failuresByChannel: Record<string, number>;
    stepUpByChannel: Record<string, number>;
    byEnforcementMode: Record<string, number>;
    blockedByReason: Record<string, number>;
    replayAttempts: number;
    signatureFailures: number;
  };
}

export async function fetchCryptoCapabilities() {
  const response = await fetch(`${base}/api/crypto/capabilities`);
  if (!response.ok) {
    throw new Error(`Failed to fetch crypto capabilities: ${response.status}`);
  }
  return (await response.json()) as {
    capabilities: Array<{ algorithm: string; status: "real" | "local-demo" | "unavailable"; provider: string; notes: string }>;
  };
}

export async function fetchKeys(environment?: "local" | "uat" | "prod") {
  const qs = environment ? `?environment=${environment}` : "";
  const response = await fetch(`${base}/api/keys${qs}`);
  if (!response.ok) {
    throw new Error(`Failed to fetch keys: ${response.status}`);
  }
  return (await response.json()) as {
    keys: Array<{
      key_id: string;
      algorithm: string;
      provider: string;
      version: string;
      status: "active" | "inactive" | "deprecated";
      environment: string;
      created_at: string;
      expires_at?: string;
      notes?: string;
    }>;
  };
}

export async function fetchServicePosture() {
  const response = await fetch(`${base}/api/services/posture`);
  if (!response.ok) {
    throw new Error(`Failed to fetch service posture: ${response.status}`);
  }
  return (await response.json()) as {
    total: number;
    enforce: number;
    monitor: number;
    disabled: number;
    pqc_enforced: number;
    user_bound_required: number;
    step_up_enabled: number;
    by_channel: Record<string, number>;
  };
}

export async function fetchServices(environment?: "local" | "uat" | "prod") {
  const qs = environment ? `?environment=${environment}` : "";
  const response = await fetch(`${base}/api/services${qs}`);
  if (!response.ok) {
    throw new Error(`Failed to fetch services: ${response.status}`);
  }
  return (await response.json()) as { services: ServiceRegistryEntry[] };
}

export async function fetchIdentities(environment?: "local" | "uat" | "prod") {
  const qs = environment ? `?environment=${environment}` : "";
  const response = await fetch(`${base}/api/identities${qs}`);
  if (!response.ok) {
    throw new Error(`Failed to fetch identities: ${response.status}`);
  }
  return (await response.json()) as { users: IdentityEntry[] };
}

export async function fetchDevices(environment?: "local" | "uat" | "prod") {
  const qs = environment ? `?environment=${environment}` : "";
  const response = await fetch(`${base}/api/devices${qs}`);
  if (!response.ok) {
    throw new Error(`Failed to fetch devices: ${response.status}`);
  }
  return (await response.json()) as { devices: DeviceEntry[] };
}

export async function fetchSessions() {
  const response = await fetch(`${base}/api/sessions`);
  if (!response.ok) {
    throw new Error(`Failed to fetch sessions: ${response.status}`);
  }
  return (await response.json()) as { sessions: SessionEntry[] };
}

export async function fetchStepUpTokens() {
  const response = await fetch(`${base}/api/stepup/tokens`);
  if (!response.ok) {
    throw new Error(`Failed to fetch step-up tokens: ${response.status}`);
  }
  return (await response.json()) as { tokens: StepUpTokenEntry[] };
}

export async function createService(input: Omit<ServiceRegistryEntry, "created_at" | "updated_at">) {
  const response = await fetch(`${base}/api/services`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input)
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.reason ?? `Failed to create service: ${response.status}`);
  }
  return (await response.json()) as ServiceRegistryEntry;
}

export async function updateService(serviceId: string, input: Partial<ServiceRegistryEntry>) {
  const response = await fetch(`${base}/api/services/${serviceId}`, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input)
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.reason ?? `Failed to update service: ${response.status}`);
  }
  return (await response.json()) as ServiceRegistryEntry;
}

export async function fetchPolicyConfig() {
  const response = await fetch(`${base}/api/policies`);
  if (!response.ok) {
    throw new Error(`Failed to fetch policy config: ${response.status}`);
  }
  return (await response.json()) as PolicyConfig;
}

export async function fetchPolicyHistory() {
  const response = await fetch(`${base}/api/policies/history`);
  if (!response.ok) {
    throw new Error(`Failed to fetch policy history: ${response.status}`);
  }
  return (await response.json()) as { history: PolicyHistoryEvent[] };
}

export async function fetchPolicyDiagnostics() {
  const response = await fetch(`${base}/api/policies/diagnostics`);
  if (!response.ok) {
    throw new Error(`Failed to fetch policy diagnostics: ${response.status}`);
  }
  return (await response.json()) as {
    missing_policy_ids: string[];
    mismatched_policy_channels: Array<{ service_id: string; channel_type: string; policy_id: string; policy_channel: string }>;
    missing_controls: string[];
  };
}

export async function updatePolicyConfig(policy: PolicyConfig) {
  if (!adminKey) {
    throw new Error("[ERROR] VITE_QZ_ADMIN_API_KEY not set. Configure UI admin API key.");
  }
  const response = await fetch(`${base}/api/policies`, {
    method: "PUT",
    headers: { "content-type": "application/json", "x-qz-admin-key": adminKey },
    body: JSON.stringify(policy)
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.message ?? `Failed to update policy: ${response.status}`);
  }
  return (await response.json()) as PolicyConfig;
}

export async function rollbackPolicyConfig(historyId: string) {
  if (!adminKey) {
    throw new Error("[ERROR] VITE_QZ_ADMIN_API_KEY not set. Configure UI admin API key.");
  }
  const response = await fetch(`${base}/api/policies/rollback`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-qz-admin-key": adminKey },
    body: JSON.stringify({ history_id: historyId })
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.reason ?? `Failed to rollback policy: ${response.status}`);
  }
  return (await response.json()) as PolicyConfig;
}

export async function fetchCorporateOverview() {
  const response = await fetch(`${base}/api/dashboard/corporate`);
  if (!response.ok) {
    throw new Error(`Failed to fetch corporate overview: ${response.status}`);
  }
  return (await response.json()) as {
    summary: {
      pendingApprovals: number;
      blockedPayments: number;
      highValueTransactions: number;
      liquiditySnapshot: number;
      totalPayments: number;
    };
  };
}

export async function fetchCorporatePayments() {
  const response = await fetch(`${base}/api/payments`);
  if (!response.ok) {
    throw new Error(`Failed to fetch corporate payments: ${response.status}`);
  }
  return (await response.json()) as { payments: Array<Record<string, unknown>> };
}

export async function fetchPaymentProducts() {
  const response = await fetch(`${base}/api/payment-products`);
  if (!response.ok) {
    throw new Error(`Failed to fetch payment products: ${response.status}`);
  }
  return (await response.json()) as { products: Array<Record<string, unknown>> };
}

export async function fetchCorporatePolicies() {
  const response = await fetch(`${base}/api/policies?scope=corporate`);
  if (!response.ok) {
    throw new Error(`Failed to fetch corporate policies: ${response.status}`);
  }
  return (await response.json()) as {
    approvalPolicies: Array<Record<string, unknown>>;
    releaseRules: Array<Record<string, unknown>>;
  };
}

export async function fetchEntitlements() {
  const response = await fetch(`${base}/api/entitlements`);
  if (!response.ok) {
    throw new Error(`Failed to fetch entitlements: ${response.status}`);
  }
  return (await response.json()) as { entitlements: Array<Record<string, unknown>> };
}

export async function fetchConnectors() {
  const response = await fetch(`${base}/api/connectors`);
  if (!response.ok) {
    throw new Error(`Failed to fetch connectors: ${response.status}`);
  }
  return (await response.json()) as { connectors: Array<Record<string, unknown>> };
}

export async function fetchReleaseRules() {
  const response = await fetch(`${base}/api/release-rules`);
  if (!response.ok) {
    throw new Error(`Failed to fetch release rules: ${response.status}`);
  }
  return (await response.json()) as { releaseRules: Array<Record<string, unknown>> };
}
