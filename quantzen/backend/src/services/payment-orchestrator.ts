import { randomUUID } from "node:crypto";
import type { PaymentInstruction, PaymentInstructionStatus } from "../domain/models";
import type { InMemoryCorporateStore } from "./in-memory-store";
import { ApprovalService } from "./approval-service";
import { ReleaseEngine } from "./release-engine";
import { PolicyEngine, type PolicyContext } from "./policy-engine";

export type CreatePaymentInput = {
  entityId: string;
  accountId: string;
  beneficiaryId: string;
  amount: number;
  currency: string;
  productType: string;
  createdBy: string;
};

export class PaymentOrchestrator {
  constructor(
    private readonly store: InMemoryCorporateStore,
    private readonly policyEngine: PolicyEngine,
    private readonly approvalService: ApprovalService,
    private readonly releaseEngine: ReleaseEngine
  ) {}

  listPayments(filters?: { status?: string; entityId?: string; productType?: string }) {
    return Array.from(this.store.payments.values())
      .filter((payment) => {
        if (filters?.status && payment.status !== filters.status) {
          return false;
        }
        if (filters?.entityId && payment.entityId !== filters.entityId) {
          return false;
        }
        if (filters?.productType && payment.productType !== filters.productType) {
          return false;
        }
        return true;
      })
      .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
  }

  getPayment(id: string) {
    return this.store.payments.get(id) ?? null;
  }

  createPayment(input: CreatePaymentInput, context: PolicyContext & { enhancedSigningSatisfied?: boolean }) {
    this.validatePayment(input);
    const now = new Date().toISOString();
    const payment: PaymentInstruction = {
      id: randomUUID(),
      entityId: input.entityId,
      accountId: input.accountId,
      beneficiaryId: input.beneficiaryId,
      amount: input.amount,
      currency: input.currency,
      productType: input.productType,
      status: "DRAFT",
      approvalState: "NOT_REQUIRED",
      releaseState: "HOLD",
      protectionState: "STANDARD",
      createdBy: input.createdBy,
      createdAt: now,
      updatedAt: now,
      timeline: [{ at: now, stage: "CREATED", by: input.createdBy, note: "Payment instruction drafted" }]
    };

    const evaluation = this.evaluatePolicy(payment, context);
    payment.policyEvaluation = evaluation;
    payment.protectionState = evaluation.protection;

    if (evaluation.decision === "BLOCK") {
      payment.status = "BLOCKED";
      payment.releaseState = "BLOCKED";
      payment.timeline.push({ at: now, stage: "BLOCKED", by: "policy-engine", note: evaluation.reasons.join("; ") });
      payment.updatedAt = now;
      this.store.payments.set(payment.id, payment);
      return payment;
    }

    payment.timeline.push({ at: now, stage: "VALIDATED", by: "policy-engine", note: evaluation.reasons.join("; ") });
    this.store.payments.set(payment.id, payment);

    return this.submitPayment(payment.id, input.createdBy, context);
  }

  validatePayment(input: CreatePaymentInput) {
    if (!input.entityId || !input.accountId || !input.beneficiaryId || !input.createdBy) {
      throw new Error("payment_context_incomplete");
    }
    if (!Number.isFinite(input.amount) || input.amount <= 0) {
      throw new Error("payment_amount_invalid");
    }
    if (!this.store.products.has(input.productType)) {
      throw new Error("payment_product_invalid");
    }
    if (!this.store.beneficiaries.has(input.beneficiaryId)) {
      throw new Error("beneficiary_not_found");
    }
  }

  submitPayment(id: string, actor: string, context: PolicyContext & { enhancedSigningSatisfied?: boolean }) {
    const payment = this.store.payments.get(id);
    if (!payment) {
      throw new Error("payment_not_found");
    }

    const now = new Date().toISOString();
    payment.submittedAt = now;
    payment.timeline.push({ at: now, stage: "SUBMITTED", by: actor, note: "Payment submitted for workflow" });

    const evaluation = this.evaluatePolicy(payment, context);
    payment.policyEvaluation = evaluation;
    payment.protectionState = evaluation.protection;

    if (evaluation.decision === "BLOCK") {
      payment.status = "BLOCKED";
      payment.releaseState = "BLOCKED";
      payment.timeline.push({ at: now, stage: "BLOCKED", by: "policy-engine", note: evaluation.reasons.join("; ") });
      payment.updatedAt = now;
      this.store.payments.set(payment.id, payment);
      return payment;
    }

    if (evaluation.approvalRequired) {
      payment.status = "PENDING_APPROVAL";
      payment.approvalState = "PENDING";
      payment.releaseState = "HOLD";
      this.createApprovalTasks(payment.id, evaluation.quorumRequired, evaluation.stepUpRequired);
      payment.timeline.push({ at: now, stage: "APPROVAL_PENDING", by: "policy-engine", note: "Approval tasks created" });
    } else {
      payment.status = "READY_FOR_RELEASE";
      payment.approvalState = "NOT_REQUIRED";
      payment.releaseState = "ELIGIBLE";
      payment.timeline.push({ at: now, stage: "RELEASE_ELIGIBLE", by: "policy-engine", note: "Ready for release" });
    }

    payment.updatedAt = now;
    this.store.payments.set(payment.id, payment);
    return payment;
  }

  evaluatePolicy(payment: PaymentInstruction, context: PolicyContext & { enhancedSigningSatisfied?: boolean }) {
    const product = this.store.products.get(payment.productType);
    if (!product) {
      throw new Error("payment_product_invalid");
    }

    const approvalPolicy = Array.from(this.store.approvalPolicies.values()).find((policy) => policy.productId === payment.productType);
    const releaseRule = Array.from(this.store.releaseRules.values()).find((rule) => rule.productId === payment.productType);

    if (!approvalPolicy || !releaseRule) {
      throw new Error("policy_or_release_rule_missing");
    }

    const nowHour = new Date().getHours();
    const isBusinessHour = nowHour >= releaseRule.cutoffWindow.startHour && nowHour <= releaseRule.cutoffWindow.endHour;

    return this.policyEngine.evaluate(payment, context, {
      product,
      approvalPolicy,
      releaseRule,
      isBusinessHour,
      hasEnhancedSigning: Boolean(context.enhancedSigningSatisfied)
    });
  }

  createApprovalTasks(paymentId: string, quorum: number, stepUpRequired: boolean) {
    const payment = this.store.payments.get(paymentId);
    if (!payment) {
      throw new Error("payment_not_found");
    }
    return this.approvalService.createTasks(payment, quorum, stepUpRequired);
  }

  refreshApprovalState(paymentId: string, actor: string) {
    const payment = this.store.payments.get(paymentId);
    if (!payment || !payment.policyEvaluation) {
      return null;
    }

    const now = new Date().toISOString();
    const quorum = this.approvalService.evaluateQuorum(payment.id, payment.policyEvaluation.quorumRequired);

    if (quorum.terminalState === "REJECTED") {
      payment.status = "REJECTED";
      payment.approvalState = "REJECTED";
      payment.releaseState = "BLOCKED";
      payment.timeline.push({ at: now, stage: "REJECTED", by: actor, note: "Approval task rejected" });
    } else if (quorum.achieved) {
      payment.status = "APPROVED";
      payment.approvalState = "APPROVED";
      payment.releaseState = "ELIGIBLE";
      payment.timeline.push({ at: now, stage: "APPROVED", by: actor, note: "Approval quorum satisfied" });
    } else {
      payment.approvalState = "PARTIALLY_APPROVED";
    }

    payment.updatedAt = now;
    this.store.payments.set(payment.id, payment);
    return payment;
  }

  releasePayment(paymentId: string, actor: string) {
    const payment = this.store.payments.get(paymentId);
    if (!payment) {
      throw new Error("payment_not_found");
    }
    const releaseRule = Array.from(this.store.releaseRules.values()).find((rule) => rule.productId === payment.productType);
    if (!releaseRule) {
      throw new Error("release_rule_missing");
    }

    const eligibility = this.releaseEngine.checkReleaseEligibility(payment, releaseRule);
    const rulesCheck = this.releaseEngine.enforceReleaseRules(payment, releaseRule);

    if (!eligibility.eligible || !rulesCheck.pass) {
      payment.status = "BLOCKED";
      payment.releaseState = "BLOCKED";
      payment.updatedAt = new Date().toISOString();
      payment.timeline.push({
        at: payment.updatedAt,
        stage: "BLOCKED",
        by: actor,
        note: [...eligibility.reasons, ...rulesCheck.reasons].join("; ") || "Release rules failed"
      });
      this.store.payments.set(payment.id, payment);
      return payment;
    }

    const released = this.releaseEngine.markReleased(payment, actor);
    this.store.payments.set(released.id, released);
    return released;
  }

  getDashboardSummary() {
    const payments = Array.from(this.store.payments.values());
    const pendingApprovals = payments.filter((payment) => payment.approvalState === "PENDING" || payment.approvalState === "PARTIALLY_APPROVED").length;
    const blockedPayments = payments.filter((payment) => payment.status === "BLOCKED" || payment.status === "REJECTED").length;
    const highValue = payments.filter((payment) => payment.amount >= 100000).length;
    const liquidity = payments
      .filter((payment) => payment.status === "RELEASED")
      .reduce((total, payment) => total + payment.amount, 0);

    return {
      pendingApprovals,
      blockedPayments,
      highValueTransactions: highValue,
      liquiditySnapshot: liquidity,
      totalPayments: payments.length
    };
  }

  getLookupData() {
    return {
      products: Array.from(this.store.products.values()),
      beneficiaries: Array.from(this.store.beneficiaries.values())
    };
  }

  setPaymentStatus(paymentId: string, status: PaymentInstructionStatus, note: string, actor = "system") {
    const payment = this.store.payments.get(paymentId);
    if (!payment) {
      return null;
    }
    const now = new Date().toISOString();
    payment.status = status;
    payment.updatedAt = now;
    payment.timeline.push({ at: now, stage: statusToStage(status), by: actor, note });
    this.store.payments.set(payment.id, payment);
    return payment;
  }
}

function statusToStage(status: PaymentInstructionStatus) {
  switch (status) {
    case "PENDING_APPROVAL":
      return "APPROVAL_PENDING" as const;
    case "APPROVED":
      return "APPROVED" as const;
    case "REJECTED":
      return "REJECTED" as const;
    case "READY_FOR_RELEASE":
      return "RELEASE_ELIGIBLE" as const;
    case "RELEASED":
      return "RELEASED" as const;
    case "BLOCKED":
      return "BLOCKED" as const;
    default:
      return "VALIDATED" as const;
  }
}
