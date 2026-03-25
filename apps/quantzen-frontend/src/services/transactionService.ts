import { QuantZenClient } from "@quantzen/sdk";
import type {
  ApiResult,
  AuditLogsResponse,
  AuditRecord,
  AuditReportResponse,
  AuthorizationReceipt,
  CardForm,
  ChannelConfig,
  ChannelForm,
  ChannelKey,
  NetbankingForm,
  StepUpBindingContext,
  UpiForm
} from "../types/transaction";
import { apiFetch, API_BASE_URL } from "./apiClient";
import { paymentProvider } from "./paymentProvider";

const quantzenClient = new QuantZenClient({
  baseUrl: API_BASE_URL,
  signEndpoint: "/api/sdk/sign"
});

const DEFAULT_ALGORITHM = "ml-dsa" as const;

const serviceIdByChannel: Record<ChannelKey, string> = {
  netbanking: "netbanking-transfer-service",
  upi: "upi-payment-service",
  "credit-card": "card-credit-payment-service",
  "debit-card": "card-debit-payment-service",
  payment: "payment-service"
};

function normalizeStepUpToken(value: unknown): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function maskLast4(cardNumber: string): string {
  const digits = cardNumber.replace(/\D/g, "");
  return digits.slice(-4).padStart(4, "0");
}

function detectCardNetwork(cardNumber: string): string {
  const digits = cardNumber.replace(/\D/g, "");
  if (digits.startsWith("4")) {
    return "VISA";
  }
  if (digits.startsWith("5")) {
    return "MASTERCARD";
  }
  if (digits.startsWith("3")) {
    return "AMEX";
  }
  if (digits.startsWith("6")) {
    return "RUPAY";
  }
  return "CARD";
}

function toNetbankingPayload(form: NetbankingForm, binding?: StepUpBindingContext) {
  return {
    amount: form.amount,
    currency: "INR",
    payer_account: "PAYER-001",
    payee_account: form.beneficiaryAccount,
    beneficiary_id: `BEN-${form.beneficiaryAccount}`,
    channel: "netbanking",
    transaction_type: form.remarks || "transfer",
    customer_id: form.userId,
    session_id: form.sessionId,
    user_id: form.userId,
    device_id: form.deviceId,
    step_up_token: normalizeStepUpToken(form.stepUpToken),
    client_context: {
      source: "customer-portal",
      ifsc: form.ifsc,
      tpm_key_id: form.tpmKeyId,
      tpm_attestation: form.tpmAttestation
    },
    ...(binding ? { timestamp: binding.timestamp, nonce: binding.nonce } : {})
  };
}

function toUpiPayload(form: UpiForm, binding?: StepUpBindingContext) {
  return {
    amount: form.amount,
    currency: "INR",
    upi_id: form.upiId,
    payee_name: form.payeeName,
    note: form.note,
    channel: "upi",
    customer_id: form.userId,
    session_id: form.sessionId,
    user_id: form.userId,
    device_id: form.deviceId,
    step_up_token: normalizeStepUpToken(form.stepUpToken),
    client_context: {
      source: "customer-portal",
      provider_hint: "mock-upi-provider",
      tpm_key_id: form.tpmKeyId,
      tpm_attestation: form.tpmAttestation
    },
    ...(binding ? { timestamp: binding.timestamp, nonce: binding.nonce } : {})
  };
}

function toCardPayload(form: CardForm, channel: "card_credit" | "card_debit", binding?: StepUpBindingContext) {
  return {
    amount: form.amount,
    currency: "INR",
    card_last4: maskLast4(form.cardNumber),
    card_network: detectCardNetwork(form.cardNumber),
    card_holder: form.holderName,
    expiry: form.expiry,
    note: form.note,
    channel,
    customer_id: form.userId,
    session_id: form.sessionId,
    user_id: form.userId,
    device_id: form.deviceId,
    step_up_token: normalizeStepUpToken(form.stepUpToken),
    client_context: {
      source: "customer-portal",
      cvv_present: Boolean(form.cvv),
      tpm_key_id: form.tpmKeyId,
      tpm_attestation: form.tpmAttestation
    },
    ...(binding ? { timestamp: binding.timestamp, nonce: binding.nonce } : {})
  };
}

export function buildChannelPayload(config: ChannelConfig, form: ChannelForm, binding?: StepUpBindingContext): Record<string, unknown> {
  if (config.key === "netbanking") {
    return toNetbankingPayload(form as NetbankingForm, binding);
  }
  if (config.key === "upi") {
    return toUpiPayload(form as UpiForm, binding);
  }
  if (config.key === "credit-card") {
    return toCardPayload(form as CardForm, "card_credit", binding);
  }
  if (config.key === "debit-card") {
    return toCardPayload(form as CardForm, "card_debit", binding);
  }
  return {
    amount: Number((form as Record<string, unknown>).amount ?? 0),
    beneficiary: String((form as Record<string, unknown>).beneficiary ?? "unknown"),
    account: String((form as Record<string, unknown>).account ?? "unknown")
  };
}

async function postSigned<T extends { transaction_id?: string; [key: string]: unknown }>(
  route: string,
  profile: ChannelConfig["profile"],
  payload: Record<string, unknown>,
  binding?: StepUpBindingContext
): Promise<ApiResult<T>> {
  const signing = await quantzenClient.sign({
    profile,
    payload,
    algorithm: DEFAULT_ALGORITHM,
    ...(binding ? { timestamp: binding.timestamp, nonce: binding.nonce } : {})
  });

  return apiFetch<T>(route, {
    method: "POST",
    headers: signing.headers,
    body: JSON.stringify(signing.signedPayload)
  });
}

export async function initSession(input: {
  user_id: string;
  channel: "netbanking" | "mobile" | "corporate" | "upi" | "card_credit" | "card_debit" | "generic";
  device_id?: string;
}): Promise<
  ApiResult<{
    session: { session_id: string; user_id: string; device_id: string; channel: string };
    device_summary?: { device_id: string; tpm_key_id: string; tpm_attestation: string };
  }>
> {
  return apiFetch("/api/session/init", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input)
  });
}

export async function prepareStepUp(input: {
  config: ChannelConfig;
  payload: Record<string, unknown>;
  timestamp?: number;
  nonce?: string;
}): Promise<
  ApiResult<{
    profile: string;
    route_path: string;
    timestamp: number;
    nonce: string;
    transaction_binding_hash: string;
    step_up_required: boolean;
    step_up_threshold?: number;
  }>
> {
  const withoutStepUp = { ...input.payload, step_up_token: undefined };
  return apiFetch("/api/stepup/prepare", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      profile: input.config.profile,
      payload: withoutStepUp,
      timestamp: input.timestamp,
      nonce: input.nonce
    })
  });
}

export async function issueStepUpToken(input: {
  config: ChannelConfig;
  userId: string;
  binding: StepUpBindingContext;
}): Promise<
  ApiResult<{
    token: {
      token_id: string;
      token: string;
      status: string;
      expires_at: string;
      transaction_binding_hash: string;
    };
  }>
> {
  return apiFetch("/api/stepup/issue", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      user_id: input.userId,
      transaction_binding_hash: input.binding.transactionBindingHash,
      profile: input.config.profile,
      service_id: serviceIdByChannel[input.config.key],
      purpose: "high_value_transfer",
      ttl_seconds: 300
    })
  });
}

export async function submitChannelTransaction(
  config: ChannelConfig,
  form: ChannelForm,
  binding?: StepUpBindingContext
): Promise<ApiResult<{ transaction_id?: string; [key: string]: unknown }>> {
  const payload = buildChannelPayload(config, form, binding);
  const response = await postSigned(config.apiRoute, config.profile, payload, binding);

  if (config.key === "upi" && response.ok) {
    const transactionId = String(response.body.transaction_id ?? "");
    if (transactionId) {
      const upiResult = await paymentProvider.initiateUpiPayment({
        transactionId,
        form: form as UpiForm
      });
      return {
        ...response,
        body: {
          ...response.body,
          upi_provider: upiResult
        }
      };
    }
  }

  return response;
}

export async function fetchAuditLogs(): Promise<ApiResult<AuditLogsResponse>> {
  return apiFetch<AuditLogsResponse>("/api/audit/logs");
}

export async function fetchAuditReport(): Promise<ApiResult<AuditReportResponse>> {
  return apiFetch<AuditReportResponse>("/api/audit/report");
}

export async function fetchTransactionDetail(id: string): Promise<ApiResult<AuditRecord>> {
  return apiFetch<AuditRecord>(`/api/transactions/${id}`);
}

export async function fetchReceipt(transactionId: string): Promise<ApiResult<AuthorizationReceipt>> {
  return apiFetch<AuthorizationReceipt>(`/api/receipts/${transactionId}`);
}
