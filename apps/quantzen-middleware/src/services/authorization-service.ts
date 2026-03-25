import type { AuthorizationRequirements, ServiceRegistryEntry } from "../types/service-registry";

export type AuthorizationContext = {
  amount: number;
  user_id?: string;
  session_id?: string;
  device_id?: string;
  channel?: string;
  step_up_token?: string;
  transaction_binding_hash?: string;
  profile?: string;
  service_id?: string;
};

export type AuthorizationValidators = {
  identityBinding: { passed: boolean; reason: string };
  sessionBinding: { passed: boolean; reason: string };
  deviceBinding: { passed: boolean; reason: string };
  stepUp: { valid: boolean; reason: string };
};

export type AuthorizationResult = {
  passed: boolean;
  reason: string;
  checks: {
    requireSignedRequest: boolean;
    requirePqc: boolean;
    requireUserContext: boolean;
    requireSessionContext: boolean;
    requireDeviceContext: boolean;
    stepUpRequired: boolean;
    stepUpPresent: boolean;
    identityBindingPassed: boolean;
    sessionBindingPassed: boolean;
    deviceBindingPassed: boolean;
    stepUpValid: boolean;
  };
};

const DEFAULT_REQUIREMENTS: AuthorizationRequirements = {
  require_signed_request: true,
  require_pqc: false,
  require_user_context: false,
  require_session_context: false,
  require_device_context: false
};

export function evaluateAuthorizationPolicy(input: {
  serviceConfig?: ServiceRegistryEntry;
  context: AuthorizationContext;
  integrityHeadersComplete: boolean;
  pqcVerified: boolean;
  validators?: AuthorizationValidators;
}): AuthorizationResult {
  const requirements = {
    ...DEFAULT_REQUIREMENTS,
    ...(input.serviceConfig?.authorization_requirements ?? {})
  };

  if (requirements.require_signed_request && !input.integrityHeadersComplete) {
    return fail("missing_integrity_headers", requirements, input.context, false);
  }

  if ((requirements.require_pqc || input.serviceConfig?.pqc_required) && !input.pqcVerified) {
    return fail("pqc_required", requirements, input.context, false);
  }

  if (requirements.require_user_context && !input.context.user_id?.trim()) {
    return fail("identity_context_missing", requirements, input.context, false, input.validators);
  }

  if (requirements.require_session_context && !input.context.session_id?.trim()) {
    return fail("missing_session_context", requirements, input.context, false);
  }

  if (requirements.require_device_context && !input.context.device_id?.trim()) {
    return fail("missing_device_context", requirements, input.context, false);
  }

  if (requirements.require_user_context && input.validators && !input.validators.identityBinding.passed) {
    return fail(input.validators.identityBinding.reason || "identity_binding_failed", requirements, input.context, false, input.validators);
  }

  if (requirements.require_device_context && input.validators && !input.validators.deviceBinding.passed) {
    return fail(input.validators.deviceBinding.reason || "device_not_registered", requirements, input.context, false, input.validators);
  }

  if (requirements.require_session_context && input.validators && !input.validators.sessionBinding.passed) {
    return fail(input.validators.sessionBinding.reason || "invalid_session_binding", requirements, input.context, false, input.validators);
  }

  const stepUpRequired =
    typeof requirements.require_step_up_for_amount_over === "number" && input.context.amount > requirements.require_step_up_for_amount_over;
  if (stepUpRequired) {
    if (!input.validators?.stepUp.valid) {
      return fail(input.validators?.stepUp.reason || "high_value_step_up_required", requirements, input.context, true, input.validators);
    }
  }

  return {
    passed: true,
    reason: "authorized",
    checks: {
      requireSignedRequest: requirements.require_signed_request,
      requirePqc: requirements.require_pqc || Boolean(input.serviceConfig?.pqc_required),
      requireUserContext: requirements.require_user_context,
      requireSessionContext: requirements.require_session_context,
      requireDeviceContext: requirements.require_device_context,
      stepUpRequired,
      stepUpPresent: Boolean(input.context.step_up_token),
      identityBindingPassed: input.validators?.identityBinding.passed ?? false,
      sessionBindingPassed: input.validators?.sessionBinding.passed ?? false,
      deviceBindingPassed: input.validators?.deviceBinding.passed ?? false,
      stepUpValid: input.validators?.stepUp.valid ?? false
    }
  };
}

function fail(
  reason: string,
  requirements: AuthorizationRequirements,
  context: AuthorizationContext,
  stepUpRequired: boolean,
  validators?: AuthorizationValidators
): AuthorizationResult {
  return {
    passed: false,
    reason,
    checks: {
      requireSignedRequest: requirements.require_signed_request,
      requirePqc: requirements.require_pqc,
      requireUserContext: requirements.require_user_context,
      requireSessionContext: requirements.require_session_context,
      requireDeviceContext: requirements.require_device_context,
      stepUpRequired,
      stepUpPresent: Boolean(context.step_up_token),
      identityBindingPassed: validators?.identityBinding.passed ?? false,
      sessionBindingPassed: validators?.sessionBinding.passed ?? false,
      deviceBindingPassed: validators?.deviceBinding.passed ?? false,
      stepUpValid: validators?.stepUp.valid ?? false
    }
  };
}
