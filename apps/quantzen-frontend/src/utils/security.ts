import type { QuantZenAlgorithm } from "@quantzen/sdk";
import type { SecurityMode } from "../types/transaction";

export function modeToAlgorithm(mode: SecurityMode): QuantZenAlgorithm {
  if (mode === "standard") {
    return "hmac-sha256";
  }
  if (mode === "secure") {
    return "ml-dsa";
  }
  return "hybrid";
}

export function explainReason(reason: string): string {
  switch (reason) {
    case "pqc_required":
      return "This route requires PQC-verified signatures (ML-DSA or hybrid with ML-DSA).";
    case "invalid_signature":
      return "The signed payload did not match the request body.";
    case "replay_detected":
      return "The nonce was already used and replay protection blocked the request.";
    case "missing_headers":
    case "missing_integrity_headers":
    case "signature_required":
      return "Required QuantZen integrity headers were missing.";
    case "unsupported_algorithm":
      return "The selected algorithm is not supported by policy/service configuration.";
    case "missing_user_context":
    case "identity_context_missing":
    case "missing_session_context":
    case "missing_device_context":
      return "User/session/device context required by authorization policy was missing.";
    case "identity_not_found":
      return "The user identity is not registered in QuantZen identity registry.";
    case "identity_inactive":
      return "The user identity exists but is inactive.";
    case "channel_not_allowed":
      return "The requested channel is not allowed for this identity/device.";
    case "identity_binding_failed":
      return "Identity, device, or channel binding check failed.";
    case "device_not_registered":
    case "device_inactive":
    case "device_user_mismatch":
      return "The request device is not an active registered device linked to this user.";
    case "session_not_found":
    case "session_expired":
    case "session_inactive":
    case "session_user_mismatch":
    case "session_device_mismatch":
    case "session_channel_mismatch":
      return "The session is invalid for this user/device/channel context.";
    case "tpm_key_missing":
    case "tpm_attestation_missing":
      return "Device TPM identity metadata was missing for this transaction.";
    case "tpm_key_mismatch":
      return "The transaction TPM key id does not match the registered device TPM key.";
    case "authorization_failed":
      return "Integrity checks passed but authorization policy failed.";
    case "high_value_step_up_required":
      return "High-value transfer requires a valid step-up authorization token (format: stepupv1.<payload>.<signature>).";
    case "step_up_invalid_format":
      return "The provided step-up token format is invalid.";
    case "step_up_proof_invalid":
      return "The step-up token proof signature is invalid.";
    case "step_up_not_found":
    case "step_up_expired":
    case "step_up_inactive":
    case "step_up_user_mismatch":
    case "step_up_binding_mismatch":
    case "step_up_profile_mismatch":
    case "step_up_service_mismatch":
      return "The step-up token is invalid, expired, reused, or not bound to this transaction context.";
    default:
      return reason || "Request blocked by QuantZen policy enforcement.";
  }
}
