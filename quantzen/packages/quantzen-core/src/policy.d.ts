import type { PolicyConfig, PolicyEvaluationResult } from "./types";
export declare const defaultPolicyConfig: PolicyConfig;
export declare function evaluatePolicy(config: PolicyConfig, input: {
    amount: number;
    hasSignature: boolean;
}): PolicyEvaluationResult;
