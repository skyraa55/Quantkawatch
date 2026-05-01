export const defaultPolicyConfig = {
    version: "1.0.0",
    signature_required_for_all_transactions: false,
    rules: [
        {
            id: "high-value-transfer",
            description: "Require signature for high-value transfers",
            condition: {
                field: "amount",
                operator: ">",
                value: 500000
            },
            action: {
                requireSignature: true
            }
        }
    ]
};
export function evaluatePolicy(config, input) {
    if (config.signature_required_for_all_transactions && !input.hasSignature) {
        return {
            matchedRules: [],
            signatureRequired: true,
            allowed: false,
            reason: "signature_required"
        };
    }
    const matched = config.rules.filter((rule) => ruleMatches(rule, input.amount)).map((rule) => rule.id);
    const signatureRequired = config.rules
        .filter((rule) => matched.includes(rule.id))
        .some((rule) => rule.action.requireSignature);
    if (signatureRequired && !input.hasSignature) {
        return {
            matchedRules: matched,
            signatureRequired,
            allowed: false,
            reason: "signature_required_by_policy"
        };
    }
    return {
        matchedRules: matched,
        signatureRequired,
        allowed: true,
        reason: matched.length > 0 ? "policy_passed" : "no_policy_match"
    };
}
function ruleMatches(rule, amount) {
    const value = rule.condition.value;
    switch (rule.condition.operator) {
        case ">":
            return amount > value;
        case ">=":
            return amount >= value;
        case "<":
            return amount < value;
        case "<=":
            return amount <= value;
        case "==":
            return amount === value;
        default:
            return false;
    }
}
