import type { PaymentInstruction, ReleaseRule } from "../domain/models";

export class ReleaseEngine {
  checkReleaseEligibility(payment: PaymentInstruction, releaseRule: ReleaseRule): {
    eligible: boolean;
    reasons: string[];
  } {
    const reasons: string[] = [];

    if (releaseRule.requiresApproval && payment.approvalState !== "APPROVED") {
      reasons.push("Approvals are incomplete");
    }

    if (releaseRule.requiresPQC && payment.protectionState !== "ENHANCED_SIGNING_REQUIRED") {
      reasons.push("Enhanced protection is not satisfied");
    }

    if (payment.status === "BLOCKED" || payment.status === "REJECTED") {
      reasons.push("Payment is blocked or rejected");
    }

    return {
      eligible: reasons.length === 0,
      reasons
    };
  }

  enforceReleaseRules(payment: PaymentInstruction, rule: ReleaseRule): { pass: boolean; reasons: string[] } {
    const conditionFailures = rule.conditions
      .filter((condition) => {
        if (condition.field === "amount") {
          return !compare(payment.amount, condition.operator, Number(condition.value));
        }
        return false;
      })
      .map((condition) => `Condition failed: ${condition.field} ${condition.operator} ${String(condition.value)}`);

    return {
      pass: conditionFailures.length === 0,
      reasons: conditionFailures
    };
  }

  markReleased(payment: PaymentInstruction, actor: string) {
    const now = new Date().toISOString();
    payment.status = "RELEASED";
    payment.releaseState = "RELEASED";
    payment.releasedAt = now;
    payment.updatedAt = now;
    payment.timeline.push({
      at: now,
      stage: "RELEASED",
      by: actor,
      note: "Payment released to connector"
    });
    return payment;
  }
}

function compare(left: number, operator: ">" | ">=" | "<" | "<=" | "==", right: number) {
  switch (operator) {
    case ">":
      return left > right;
    case ">=":
      return left >= right;
    case "<":
      return left < right;
    case "<=":
      return left <= right;
    case "==":
      return left === right;
    default:
      return false;
  }
}
