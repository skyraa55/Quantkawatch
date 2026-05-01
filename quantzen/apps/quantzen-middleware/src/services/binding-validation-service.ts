import type { DeviceEntry } from "../types/device";
import type { TransactionChannel, UserIdentityEntry } from "../types/identity";
import type { DeploymentEnvironment } from "../types/service-registry";
import { DeviceRegistryService } from "./device-registry-service";
import { IdentityRegistryService } from "./identity-registry-service";
import { SessionContextService } from "./session-context-service";

export type BindingValidationResult = {
  identity: {
    passed: boolean;
    reason:
      | "identity_valid"
      | "identity_context_missing"
      | "identity_not_found"
      | "identity_inactive"
      | "channel_not_allowed"
      | "device_not_registered"
      | "identity_binding_failed"
      | "tpm_key_missing"
      | "tpm_key_mismatch"
      | "tpm_attestation_missing";
    identity?: UserIdentityEntry;
  };
  session: {
    passed: boolean;
    reason:
      | "session_valid"
      | "invalid_session_binding"
      | "session_not_found"
      | "session_expired"
      | "session_inactive"
      | "session_user_mismatch"
      | "session_device_mismatch"
      | "session_channel_mismatch";
    session_context_hash?: string;
  };
  device: {
    passed: boolean;
    reason:
      | "device_valid"
      | "device_context_missing"
      | "device_not_registered"
      | "device_inactive"
      | "device_user_mismatch"
      | "channel_not_allowed"
      | "tpm_key_missing"
      | "tpm_key_mismatch"
      | "tpm_attestation_missing";
    device?: DeviceEntry;
  };
};

export class BindingValidationService {
  constructor(
    private readonly identityRegistry: IdentityRegistryService,
    private readonly deviceRegistry: DeviceRegistryService,
    private readonly sessions: SessionContextService
  ) {}

  async validate(input: {
    user_id?: string;
    session_id?: string;
    device_id?: string;
    channel?: string;
    tpm_key_id?: string;
    tpm_attestation?: string;
    environment: DeploymentEnvironment;
  }): Promise<BindingValidationResult> {
    if (!input.user_id) {
      return {
        identity: { passed: false, reason: "identity_context_missing" },
        session: { passed: false, reason: "invalid_session_binding" },
        device: { passed: false, reason: "device_context_missing" }
      };
    }

    const identity = this.identityRegistry.getByUserId(input.user_id, input.environment);
    if (!identity) {
      return {
        identity: { passed: false, reason: "identity_not_found" },
        session: { passed: false, reason: "invalid_session_binding" },
        device: { passed: false, reason: "device_not_registered" }
      };
    }

    if (identity.user_status !== "active") {
      return {
        identity: { passed: false, reason: "identity_inactive", identity },
        session: { passed: false, reason: "invalid_session_binding" },
        device: { passed: false, reason: "device_not_registered" }
      };
    }

    const acceptedChannels = compatibleChannels(input.channel);
    if (input.channel && !identity.allowed_channels.some((channel) => acceptedChannels.includes(channel))) {
      return {
        identity: { passed: false, reason: "channel_not_allowed", identity },
        session: { passed: false, reason: "invalid_session_binding" },
        device: { passed: false, reason: "channel_not_allowed" }
      };
    }

    if (!input.device_id) {
      return {
        identity: { passed: false, reason: "identity_binding_failed", identity },
        session: { passed: false, reason: "invalid_session_binding" },
        device: { passed: false, reason: "device_context_missing" }
      };
    }

    const device = this.deviceRegistry.getByDeviceId(input.device_id, input.environment);
    if (!device) {
      return {
        identity: { passed: false, reason: "device_not_registered", identity },
        session: { passed: false, reason: "invalid_session_binding" },
        device: { passed: false, reason: "device_not_registered" }
      };
    }

    if (device.status !== "active") {
      return {
        identity: { passed: false, reason: "identity_binding_failed", identity },
        session: { passed: false, reason: "invalid_session_binding" },
        device: { passed: false, reason: "device_inactive", device }
      };
    }

    if (!device.tpm_key_id || !device.tpm_public_key_pem || device.tpm_attestation === "none") {
      return {
        identity: { passed: false, reason: "tpm_key_missing", identity },
        session: { passed: false, reason: "invalid_session_binding" },
        device: { passed: false, reason: "tpm_key_missing", device }
      };
    }

    if (!input.tpm_attestation?.trim()) {
      return {
        identity: { passed: false, reason: "tpm_attestation_missing", identity },
        session: { passed: false, reason: "invalid_session_binding" },
        device: { passed: false, reason: "tpm_attestation_missing", device }
      };
    }

    if (!input.tpm_key_id?.trim() || input.tpm_key_id.trim() !== device.tpm_key_id) {
      return {
        identity: { passed: false, reason: "tpm_key_mismatch", identity },
        session: { passed: false, reason: "invalid_session_binding" },
        device: { passed: false, reason: "tpm_key_mismatch", device }
      };
    }

    if (device.user_id !== input.user_id || !identity.linked_device_ids.includes(device.device_id)) {
      return {
        identity: { passed: false, reason: "identity_binding_failed", identity },
        session: { passed: false, reason: "invalid_session_binding" },
        device: { passed: false, reason: "device_user_mismatch", device }
      };
    }

    if (input.channel && !device.allowed_channels.some((channel) => acceptedChannels.includes(channel))) {
      return {
        identity: { passed: false, reason: "channel_not_allowed", identity },
        session: { passed: false, reason: "invalid_session_binding" },
        device: { passed: false, reason: "channel_not_allowed", device }
      };
    }

    const sessionValidation = await this.sessions.validate({
      session_id: input.session_id,
      user_id: input.user_id,
      device_id: input.device_id,
      channel: input.channel
    });

    return {
      identity: { passed: true, reason: "identity_valid", identity },
      session: {
        passed: sessionValidation.valid,
        reason: sessionValidation.reason,
        session_context_hash: sessionValidation.session?.session_context_hash
      },
      device: { passed: true, reason: "device_valid", device }
    };
  }
}

function compatibleChannels(channel?: string): TransactionChannel[] {
  if (!channel) {
    return [];
  }
  if (channel === "upi") {
    return ["upi", "mobile"];
  }
  if (channel === "card_credit" || channel === "card_debit") {
    return [channel, "mobile", "corporate"];
  }
  return [channel as TransactionChannel];
}
