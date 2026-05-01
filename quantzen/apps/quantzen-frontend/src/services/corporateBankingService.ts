import { apiFetch } from "./apiClient";
import type { ApprovalTask, Beneficiary, PaymentInstruction, PaymentProduct } from "../types/corporate";
import { getUserContext } from "./userContext";

function getRuntimeIdentity() {
  return getUserContext();
}

export async function fetchCorporateDashboard() {
  return apiFetch<{ summary: { pendingApprovals: number; blockedPayments: number; highValueTransactions: number; liquiditySnapshot: number } }>(
    "/api/dashboard/corporate"
  );
}

export async function fetchPayments(filters?: { status?: string; entityId?: string; productType?: string }) {
  const qs = new URLSearchParams();
  if (filters?.status) qs.set("status", filters.status);
  if (filters?.entityId) qs.set("entityId", filters.entityId);
  if (filters?.productType) qs.set("productType", filters.productType);
  return apiFetch<{ payments: PaymentInstruction[] }>(`/api/payments${qs.toString() ? `?${qs.toString()}` : ""}`);
}

export async function fetchPaymentDetail(id: string) {
  return apiFetch<{ payment: PaymentInstruction; approvals: ApprovalTask[] }>(`/api/payments/${id}`);
}

export async function fetchLookups() {
  return apiFetch<{ products: PaymentProduct[]; beneficiaries: Beneficiary[] }>("/api/payments/lookups");
}

export async function createPayment(payload: {
  entityId: string;
  accountId: string;
  beneficiaryId: string;
  amount: number;
  currency: string;
  productType: string;
}) {
  const user = getRuntimeIdentity();
  return apiFetch<{ payment: PaymentInstruction }>("/api/payments", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      ...payload,
      createdBy: user.userId,
      userId: user.userId,
      sessionId: user.sessionId,
      deviceId: user.deviceId,
      channel: payload.productType,
      enhancedSigningSatisfied: payload.amount <= 50000
    })
  });
}

export async function fetchApprovals(approverId?: string) {
  const user = getRuntimeIdentity();
  const effectiveApprover = approverId ?? user.userId;
  return apiFetch<{ approvals: ApprovalTask[] }>(`/api/approvals?approverId=${encodeURIComponent(effectiveApprover)}`);
}

export async function approveTask(taskId: string, approverId?: string) {
  const user = getRuntimeIdentity();
  return apiFetch<{ task: ApprovalTask; payment: PaymentInstruction }>(`/api/approvals/${taskId}/approve`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ approverId: approverId ?? user.userId })
  });
}

export async function rejectTask(taskId: string, approverId?: string) {
  const user = getRuntimeIdentity();
  return apiFetch<{ task: ApprovalTask; payment: PaymentInstruction }>(`/api/approvals/${taskId}/reject`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ approverId: approverId ?? user.userId })
  });
}

export async function escalateTask(taskId: string) {
  return apiFetch<{ task: ApprovalTask }>(`/api/approvals/${taskId}/escalate`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({})
  });
}

export async function releasePayment(paymentId: string) {
  const user = getRuntimeIdentity();
  return apiFetch<{ payment: PaymentInstruction }>(`/api/payments/${paymentId}/release`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ actor: user.userId })
  });
}

export async function fetchBeneficiaries() {
  return apiFetch<{ beneficiaries: Beneficiary[] }>("/api/beneficiaries");
}
