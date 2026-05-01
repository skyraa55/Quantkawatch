import type { PolicyEvaluationResult } from "@quantzen/core";
import type { AppEnv } from "../config/env";
import type { SignatureType, NonceStatus, PolicyMode } from "../types/audit";
import type { ServiceRegistryEntry } from "../types/service-registry";
import type {
  HybridComponentAlgorithm,
  SupportedAlgorithm,
  SignatureVerifier,
  VerificationOutput
} from "../services/signature-service";
import type { AuthorizationContext, AuthorizationResult, AuthorizationValidators } from "../services/authorization-service";
import { evaluateAuthorizationPolicy } from "../services/authorization-service";
import { isTimestampWithinWindow, timestampDelta } from "../services/timestamp-service";

export type EnforcementInput = {
  route: string;
  profile: string;
  timestampMsNow: number;
  headers: {
    signature?: string;
    timestamp?: string;
    nonce?: string;
    algorithm?: string;
  };
  canonicalPayload: string;
  bodyTimestamp?: number;
  bodyNonce?: string;
  serviceConfig?: ServiceRegistryEntry;
  policyMode: PolicyMode;
  policyResult: PolicyEvaluationResult;
  env: AppEnv;
  authorizationContext: AuthorizationContext;
  authorizationValidators?: AuthorizationValidators;
};

export type EnforcementResult = {
  allow: boolean;
  error?: string;
  reason: string;
  algorithmUsed: string;
  signatureType: SignatureType;
  verificationTimeMs: number | null;
  signatureValid: boolean;
  integrityHeadersPresent: boolean;
  nonceStatus: NonceStatus;
  replayDetected: boolean;
  timestampDeltaMs: number | null;
  keyMetadata: Array<Record<string, string>>;
  policyResult: PolicyEvaluationResult;
  policyMode: PolicyMode;
  monitorOnly: boolean;
  wouldBlock: boolean;
  pqcVerified: boolean;
  integrityPassed: boolean;
  authorizationPassed: boolean;
  authorizationReason: string;
  lifecycleState: "VERIFIED" | "AUTHORIZED" | "BLOCKED";
  integrityResult: "passed" | "failed" | "skipped";
  authorizationResult: "passed" | "failed" | "not_required";
  identityBindingPassed: boolean;
  sessionBindingPassed: boolean;
  deviceBindingPassed: boolean;
  stepUpPassed: boolean;
  attemptedAlgorithm: string;
  requiredAlgorithms: string[];
  downgradeAttempt: boolean;
  pqcPolicyEvasionAttempt: boolean;
  hybridComponentResults?: Record<string, { valid: boolean; error?: string }>;
  enforcementMode: "enforce" | "monitor" | "disabled";
};

export class EnforcementEngine {
  constructor(
    private readonly signatureVerifier: SignatureVerifier,
    private readonly nonceChecker: { markIfFresh(nonce: string): Promise<NonceStatus> }
  ) {}

  async enforce(input: EnforcementInput): Promise<EnforcementResult> {
    const signature = input.headers.signature?.trim();
    const nonce = input.headers.nonce?.trim();
    const timestampRaw = input.headers.timestamp?.trim();
    const algorithmRaw = input.headers.algorithm?.trim();

    const normalizedAlgorithm = normalizeAlgorithm(algorithmRaw);
    const integrityHeadersPresent = Boolean(signature || nonce || timestampRaw || algorithmRaw);
    const integrityHeadersComplete = Boolean(signature && nonce && timestampRaw && normalizedAlgorithm);

    let signatureValid = false;
    let signatureType: SignatureType = "single";
    let verificationTimeMs: number | null = null;
    let algorithmUsed = normalizedAlgorithm ?? "none";
    let nonceStatus: NonceStatus = "skipped";
    let replayDetected = false;
    let timestampDeltaMs: number | null = null;
    let keyMetadata: Array<Record<string, string>> = [];
    let pqcVerified = false;
    let integrityPassed = false;
    let authorizationPassed = false;
    let authorizationReason = "not_evaluated";
    let integrityResult: "passed" | "failed" | "skipped" = "skipped";
    let authorizationResult: "passed" | "failed" | "not_required" = "not_required";
    let identityBindingPassed = input.authorizationValidators?.identityBinding.passed ?? false;
    let sessionBindingPassed = input.authorizationValidators?.sessionBinding.passed ?? false;
    let deviceBindingPassed = input.authorizationValidators?.deviceBinding.passed ?? false;
    let stepUpPassed = input.authorizationValidators?.stepUp.valid ?? false;
    let downgradeAttempt = false;
    let pqcPolicyEvasionAttempt = false;
    let hybridComponentResults: Record<string, { valid: boolean; error?: string }> | undefined;

    const service = input.serviceConfig;
    const enforcementMode = service?.enforcement_mode ?? "enforce";
    if (service?.required_profile && service.required_profile !== input.profile) {
      return finalizeBlock("service_profile_mismatch", `Route requires profile ${service.required_profile}`, true);
    }

    if (enforcementMode === "disabled" || (service && !service.protection_enabled)) {
      return allowResult("service_protection_disabled", false);
    }

    if (algorithmRaw && !normalizedAlgorithm) {
      return finalizeBlock("unsupported_algorithm", `Unsupported algorithm: ${algorithmRaw}`, true);
    }

    if (integrityHeadersPresent && !integrityHeadersComplete) {
      return finalizeBlock(
        "missing_integrity_headers",
        "When signing headers are used, signature, timestamp, nonce, and algorithm are all required",
        true
      );
    }

    if (integrityHeadersComplete) {
      if (service && service.allowed_algorithms.length > 0 && !service.allowed_algorithms.includes(normalizedAlgorithm)) {
        downgradeAttempt = true;
        return finalizeBlock(
          "algorithm_not_allowed_by_service",
          `Algorithm ${normalizedAlgorithm} is not allowed for service ${service.service_id}`,
          true
        );
      }

      const timestamp = Number(timestampRaw);
      if (!Number.isFinite(timestamp)) {
        return finalizeBlock("invalid_timestamp", "Timestamp header is missing or invalid", true);
      }

      timestampDeltaMs = timestampDelta(input.timestampMsNow, timestamp);
      if (!isTimestampWithinWindow(timestampDeltaMs, input.env.QZ_TIMESTAMP_SKEW_MS)) {
        return finalizeBlock(
          "timestamp_out_of_window",
          `Timestamp outside allowed window. Delta ${timestampDeltaMs}ms exceeds ${input.env.QZ_TIMESTAMP_SKEW_MS}ms`,
          true
        );
      }

      if (input.bodyTimestamp !== undefined && input.bodyTimestamp !== timestamp) {
        return finalizeBlock("timestamp_mismatch", "Body timestamp does not match signed header timestamp", true);
      }

      if (input.bodyNonce !== undefined && input.bodyNonce !== nonce) {
        return finalizeBlock("nonce_mismatch", "Body nonce does not match signed header nonce", true);
      }

      nonceStatus = await this.nonceChecker.markIfFresh(nonce);
      replayDetected = nonceStatus === "replay";
      if (replayDetected) {
        return finalizeBlock("replay_detected", "Nonce has already been used", true);
      }
      if (nonceStatus === "error") {
        return finalizeBlock("nonce_check_error", "Nonce replay check failed due to Redis error", true);
      }

      const verification: VerificationOutput = this.signatureVerifier.verify(
        input.canonicalPayload,
        signature,
        normalizedAlgorithm,
        {
          requiredHybridComponents:
            normalizedAlgorithm === "hybrid"
              ? ((service?.hybrid_required_components ?? ["hmac-sha256", "ml-dsa"]) as HybridComponentAlgorithm[])
              : undefined
        }
      );
      signatureValid = verification.valid;
      verificationTimeMs = verification.metadata.verificationTimeMs;
      signatureType = verification.metadata.signatureType;
      algorithmUsed = verification.metadata.algorithmUsed;
      keyMetadata = verification.metadata.keyMetadata as Array<Record<string, string>>;
      pqcVerified = verification.metadata.pqcVerified;
      hybridComponentResults = verification.metadata.componentResults;

      if (!verification.valid) {
        integrityResult = "failed";
        if (verification.error?.startsWith("required_algorithm_unavailable")) {
          return finalizeBlock("required_algorithm_unavailable", verification.error, true);
        }
        return finalizeBlock("invalid_signature", verification.error ?? "Signature verification failed", true);
      }
      integrityPassed = true;
      integrityResult = "passed";
    } else {
      integrityResult = "skipped";
    }

    if (!input.policyResult.allowed) {
      const policyError = input.policyResult.reason === "signature_required" ? "signature_required" : "policy_block";
      authorizationResult = "failed";
      authorizationReason = input.policyResult.reason;
      return finalizeBlock(policyError, input.policyResult.reason, true);
    }

      const auth: AuthorizationResult = evaluateAuthorizationPolicy({
        serviceConfig: service,
        context: input.authorizationContext,
        integrityHeadersComplete: integrityHeadersComplete,
      pqcVerified,
      validators: input.authorizationValidators
    });
    identityBindingPassed = auth.checks.identityBindingPassed;
    sessionBindingPassed = auth.checks.sessionBindingPassed;
    deviceBindingPassed = auth.checks.deviceBindingPassed;
    stepUpPassed = auth.checks.stepUpValid;
    authorizationPassed = auth.passed;
    authorizationReason = auth.reason;
    authorizationResult = auth.passed ? "passed" : "failed";
    if (!auth.passed) {
      const error =
        auth.reason === "pqc_required"
          ? "pqc_required"
          : auth.reason === "step_up_binding_mismatch" || auth.reason.startsWith("step_up_")
            ? "high_value_step_up_required"
            : auth.reason;
      if (error === "pqc_required") {
        pqcPolicyEvasionAttempt = true;
        downgradeAttempt = true;
      }
      return finalizeBlock(error, auth.reason, true);
    }

    return allowResult("allowed", integrityHeadersComplete);

    function allowResult(reason: string, protectedByIntegrity: boolean): EnforcementResult {
      return {
        allow: true,
        reason,
        algorithmUsed,
        signatureType,
        verificationTimeMs,
        signatureValid: protectedByIntegrity ? signatureValid : false,
        integrityHeadersPresent: protectedByIntegrity,
        nonceStatus,
        replayDetected,
        timestampDeltaMs,
        keyMetadata,
        policyResult: input.policyResult,
        policyMode: input.policyMode,
        monitorOnly: false,
        wouldBlock: false,
        pqcVerified,
        integrityPassed,
        authorizationPassed,
        authorizationReason,
        lifecycleState: authorizationPassed ? "AUTHORIZED" : "VERIFIED",
        integrityResult,
        authorizationResult,
        identityBindingPassed,
        sessionBindingPassed,
        deviceBindingPassed,
        stepUpPassed,
        attemptedAlgorithm: algorithmRaw ?? "none",
        requiredAlgorithms: service?.allowed_algorithms ?? [],
        downgradeAttempt,
        pqcPolicyEvasionAttempt,
        hybridComponentResults,
        enforcementMode
      };
    }

    function finalizeBlock(error: string, reason: string, blockable: boolean): EnforcementResult {
      if (integrityResult === "skipped") {
        integrityResult = "failed";
      }
      if (authorizationResult === "not_required") {
        authorizationResult = "failed";
      }
      if (authorizationReason === "not_evaluated") {
        authorizationReason = reason;
      }
      const monitorOnly = enforcementMode === "monitor";
      if (monitorOnly && blockable) {
        return {
          allow: true,
          reason: `monitor_only:${error}`,
          algorithmUsed,
          signatureType,
          verificationTimeMs,
          signatureValid,
          integrityHeadersPresent: integrityHeadersComplete,
          nonceStatus,
          replayDetected,
          timestampDeltaMs,
          keyMetadata,
          policyResult: input.policyResult,
          policyMode: input.policyMode,
          monitorOnly: true,
          wouldBlock: true,
          pqcVerified,
          integrityPassed,
          authorizationPassed,
          authorizationReason,
          lifecycleState: "BLOCKED",
          integrityResult,
          authorizationResult,
          identityBindingPassed,
          sessionBindingPassed,
          deviceBindingPassed,
          stepUpPassed,
          attemptedAlgorithm: algorithmRaw ?? "none",
          requiredAlgorithms: service?.allowed_algorithms ?? [],
          downgradeAttempt,
          pqcPolicyEvasionAttempt,
          hybridComponentResults,
          enforcementMode
        };
      }

      return {
        allow: false,
        error,
        reason,
        algorithmUsed,
        signatureType,
        verificationTimeMs,
        signatureValid,
        integrityHeadersPresent: integrityHeadersComplete,
        nonceStatus,
        replayDetected,
        timestampDeltaMs,
        keyMetadata,
        policyResult: input.policyResult,
        policyMode: input.policyMode,
        monitorOnly: false,
        wouldBlock: false,
        pqcVerified,
        integrityPassed,
        authorizationPassed,
        authorizationReason,
        lifecycleState: "BLOCKED",
        integrityResult,
        authorizationResult,
        identityBindingPassed,
        sessionBindingPassed,
        deviceBindingPassed,
        stepUpPassed,
        attemptedAlgorithm: algorithmRaw ?? "none",
        requiredAlgorithms: service?.allowed_algorithms ?? [],
        downgradeAttempt,
        pqcPolicyEvasionAttempt,
        hybridComponentResults,
        enforcementMode
      };
    }
  }
}

function normalizeAlgorithm(input?: string): SupportedAlgorithm | undefined {
  if (!input) {
    return undefined;
  }
  const value = input.toLowerCase();
  if (value === "hmac-sha256" || value === "hmac_sha256" || value === "hmacsha256") {
    return "hmac-sha256";
  }
  if (value === "rsa") {
    return "rsa";
  }
  if (value === "ml-dsa" || value === "mldsa") {
    return "ml-dsa";
  }
  if (value === "hybrid") {
    return "hybrid";
  }
  return undefined;
}
