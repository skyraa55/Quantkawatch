import type { PaymentInstruction, PaymentProduct, PolicyEvaluationResult, ProtectionState, ReleaseRule, ApprovalPolicy } from "../domain/models";

export type PolicyContext = {
  userId: string;
  sessionId?: string;
  deviceId?: string;
  channel?: string;
};

export class PolicyEngine {
  evaluate(
    payment: Pick<PaymentInstruction, "amount" | "productType">,
    context: PolicyContext,
    input: {
      product: PaymentProduct;
      approvalPolicy: ApprovalPolicy;
      releaseRule: ReleaseRule;
      isBusinessHour: boolean;
      hasEnhancedSigning: boolean;
    }
  ): PolicyEvaluationResult {
    const reasons: string[] = [];
    let decision: PolicyEvaluationResult["decision"] = "ALLOW";

    const matchedThreshold = input.approvalPolicy.thresholds.find((rule) => {
      const minOk = rule.minAmount === undefined ? true : payment.amount >= rule.minAmount;
      const maxOk = rule.maxAmount === undefined ? true : payment.amount <= rule.maxAmount;
      return minOk && maxOk;
    });

    const quorumRequired = matchedThreshold?.quorum ?? input.approvalPolicy.quorum;

    const stepUpRule = input.approvalPolicy.stepUpRules.find((rule) => {
      if (!rule.requireStepUp) {
        return false;
      }
      if (rule.amountOver !== undefined && payment.amount <= rule.amountOver) {
        return false;
      }
      if (rule.riskTierIn && !rule.riskTierIn.includes(input.product.riskTier)) {
        return false;
      }
      return true;
    });

    const stepUpRequired = Boolean(stepUpRule);
    if (stepUpRequired) {
      reasons.push("Step-up required for payment risk profile");
    }

    const approvalRequired = input.product.requiresDualApproval || quorumRequired > 1 || input.releaseRule.requiresApproval;
    if (approvalRequired) {
      reasons.push(`Dual control required (quorum ${quorumRequired})`);
    }

    if (!input.isBusinessHour) {
      decision = "HOLD";
      reasons.push("Outside configured release window");
    }

    const requiresEnhancedSigning = input.product.requiresEnhancedSigning || input.releaseRule.requiresPQC;
    if (requiresEnhancedSigning && !input.hasEnhancedSigning) {
      decision = "HOLD";
      reasons.push("Enhanced signing required before release");
    }

    if (!context.userId || !context.sessionId || !context.deviceId) {
      decision = "BLOCK";
      reasons.push("Missing user/session/device context");
    }

    const protection: ProtectionState = requiresEnhancedSigning
      ? "ENHANCED_SIGNING_REQUIRED"
      : approvalRequired
        ? "PROTECTED"
        : "STANDARD";

    return {
      policyId: input.approvalPolicy.id,
      productId: input.product.id,
      decision,
      approvalRequired,
      quorumRequired,
      stepUpRequired,
      releaseEligible: decision === "ALLOW" && !approvalRequired,
      protection,
      reasons
    };
  }
}
