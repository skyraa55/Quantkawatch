export type AuditRecord = {
  id: string;
  transaction_id: string;
  received_at: string;
  route: string;
  profile: string;
  service_id?: string;
  service_name?: string;
  amount: number;
  algorithm_used: string;
  decision: "allow" | "block";
  replay_detected: boolean;
  policy_result: {
    reason: string;
    allowed: boolean;
    signature_required: boolean;
    matched_rules: string[];
  };
  user_id?: string;
  session_id?: string;
  device_id?: string;
  channel?: string;
  reason: string;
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
      controls?: PolicyConfig["controls"];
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
  rollback_from_id?: string;
  policy_snapshot?: unknown;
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
};

export type DeviceEntry = {
  device_id: string;
  user_id: string;
  status: "active" | "inactive" | "disabled";
  trust_level: string;
  tpm_key_id: string;
  tpm_attestation: string;
  tpm_public_key_pem: string;
  allowed_channels: string[];
};

export type SessionEntry = {
  session_id: string;
  user_id: string;
  device_id: string;
  channel: string;
  status: string;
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

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${base}${path}`, init);
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    const reason = (data.reason as string | undefined) ?? (data.error as string | undefined) ?? `${response.status}`;
    throw new Error(reason);
  }
  return (await response.json()) as T;
}

export async function fetchAuditLogs() {
  return request<{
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
  }>("/api/audit/logs");
}

export async function fetchTransactionDetail(id: string) {
  return request<AuditRecord & { correlated_security_events: Array<{ id: string; transaction_id: string; reason: string; received_at: string }> }>(
    `/api/transactions/${id}`
  );
}

export async function fetchAuditReport() {
  return request<{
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
    securityEvents: Record<string, number>;
    byService: Record<string, number>;
    byChannel: Record<string, number>;
    failuresByChannel: Record<string, number>;
    stepUpByChannel: Record<string, number>;
  }>("/api/audit/report");
}

export async function fetchServicePosture() {
  return request<{
    total: number;
    enforce: number;
    monitor: number;
    disabled: number;
    pqc_enforced: number;
    user_bound_required: number;
    step_up_enabled: number;
    by_channel: Record<string, number>;
  }>("/api/services/posture");
}

export async function fetchServices(environment?: "local" | "uat" | "prod") {
  const qs = environment ? `?environment=${environment}` : "";
  return request<{ services: ServiceRegistryEntry[] }>(`/api/services${qs}`);
}

export async function createService(input: Omit<ServiceRegistryEntry, "created_at" | "updated_at">) {
  return request<ServiceRegistryEntry>("/api/services", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input)
  });
}

export async function updateService(serviceId: string, input: Partial<ServiceRegistryEntry>) {
  return request<ServiceRegistryEntry>(`/api/services/${serviceId}`, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input)
  });
}

export async function fetchPolicyConfig() {
  return request<PolicyConfig>("/api/policies");
}

export async function fetchPolicyHistory() {
  return request<{ history: PolicyHistoryEvent[] }>("/api/policies/history");
}

export async function fetchPolicyDiagnostics() {
  return request<{
    missing_policy_ids: string[];
    mismatched_policy_channels: Array<{ service_id: string; channel_type: string; policy_id: string; policy_channel: string }>;
    missing_controls: string[];
  }>("/api/policies/diagnostics");
}

export async function updatePolicyConfig(policy: PolicyConfig) {
  if (!adminKey) {
    throw new Error("VITE_QZ_ADMIN_API_KEY not configured");
  }
  return request<PolicyConfig>("/api/policies", {
    method: "PUT",
    headers: { "content-type": "application/json", "x-qz-admin-key": adminKey },
    body: JSON.stringify(policy)
  });
}

export type MpinProtectionPolicy = {
  policyId: string;
  name: string;
  enabled: boolean;
  version: number;
  activatedBy: string | null;
  activatedAt: string | null;
  metadata: Record<string, unknown>;
  stats: {
    vulnerable: number;
    resetRequired: number;
    protected: number;
  };
};

export async function fetchMpinProtectionPolicy() {
  return request<{ request_id: string; policy: MpinProtectionPolicy }>("/api/control/policies/mpin-protection");
}

export async function enableMpinProtectionPolicy() {
  return request<{ request_id: string; policy: MpinProtectionPolicy }>("/api/control/policies/mpin-protection/enable", {
    method: "POST",
    headers: { "content-type": "application/json", "x-qz-admin-key": adminKey },
    body: JSON.stringify({})
  });
}

export async function disableMpinProtectionPolicy() {
  return request<{ request_id: string; policy: MpinProtectionPolicy }>("/api/control/policies/mpin-protection/disable", {
    method: "POST",
    headers: { "content-type": "application/json", "x-qz-admin-key": adminKey },
    body: JSON.stringify({})
  });
}

export type DemoAttackSecurityEvent = {
  id: number;
  type: string;
  customerId: string;
  status: "success" | "blocked";
  guessedMpin: string | null;
  probability: number;
  iterations: number;
  durationMs: number;
  sourceIp: string | null;
  reason: string;
  createdAt: string;
};

export async function fetchRecentSecurityEvents(limit = 20) {
  return request<{ request_id: string; events: DemoAttackSecurityEvent[] }>(
    `/api/control/security-events/recent?limit=${encodeURIComponent(String(limit))}`
  );
}
export type GroverAttackResult = {
  customerId: string;
  targetMpinMasked: string;
  guessedMpin: string | null;
  success: boolean;
  probability: number;
  iterations: number;
  startedAt: string;
  completedAt: string;
  durationMs: number;
  environment: "simulator";
  notes: string;
};

export async function runGroverMpinAttack(customerId: string) {
  return request<{ request_id: string; result: GroverAttackResult }>(
    `/api/demo/attack/grover-mpin/${encodeURIComponent(customerId)}`,
    { method: "POST" }
  );
}

export async function rollbackPolicyConfig(historyId: string) {
  if (!adminKey) {
    throw new Error("VITE_QZ_ADMIN_API_KEY not configured");
  }
  return request<PolicyConfig>("/api/policies/rollback", {
    method: "POST",
    headers: { "content-type": "application/json", "x-qz-admin-key": adminKey },
    body: JSON.stringify({ history_id: historyId })
  });
}

export async function fetchCryptoCapabilities() {
  return request<{
    capabilities: Array<{ algorithm: string; status: "real" | "local-demo" | "unavailable"; provider: string; notes: string }>;
  }>("/api/crypto/capabilities");
}

export async function fetchKeys(environment?: "local" | "uat" | "prod") {
  const qs = environment ? `?environment=${environment}` : "";
  return request<{
    keys: Array<{
      key_id: string;
      algorithm: string;
      provider: string;
      version: string;
      status: "active" | "inactive" | "deprecated";
      created_at: string;
    }>;
  }>(`/api/keys${qs}`);
}

export async function fetchIdentities(environment?: "local" | "uat" | "prod") {
  const qs = environment ? `?environment=${environment}` : "";
  return request<{ users: IdentityEntry[] }>(`/api/identities${qs}`);
}

export async function fetchDevices(environment?: "local" | "uat" | "prod") {
  const qs = environment ? `?environment=${environment}` : "";
  return request<{ devices: DeviceEntry[] }>(`/api/devices${qs}`);
}

export async function fetchSessions() {
  return request<{ sessions: SessionEntry[] }>("/api/sessions");
}

export async function fetchStepUpTokens() {
  return request<{ tokens: StepUpTokenEntry[] }>("/api/stepup/tokens");
}
