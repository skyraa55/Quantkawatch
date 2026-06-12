import type { DeploymentEnvironment } from "./service-registry";
import type { TransactionChannel } from "./identity";

export type DeviceStatus = "active" | "inactive" | "disabled";

export type DeviceEntry = {
  device_id: string;
  user_id: string;
  status: DeviceStatus;
  allowed_channels: TransactionChannel[];
  trust_level: "demo-trusted" | "untrusted";
  device_key_id?: string;
  tpm_key_id: string;
  tpm_public_key_pem: string;
  tpm_attestation: "local-demo-software-emulated" | "none";
  environment: DeploymentEnvironment;
  created_at: string;
  last_seen_at?: string;
};
