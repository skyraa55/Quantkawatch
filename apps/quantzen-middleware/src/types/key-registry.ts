import type { DeploymentEnvironment } from "./service-registry";

export type KeyStatus = "active" | "inactive" | "deprecated";
export type KeyAlgorithm = "hmac-sha256" | "rsa" | "ml-dsa";
export type KeyProviderType = "local-env" | "local-file" | "local-generated";

export type KeyRegistryEntry = {
  key_id: string;
  algorithm: KeyAlgorithm;
  provider: KeyProviderType;
  version: string;
  status: KeyStatus;
  environment: DeploymentEnvironment;
  created_at: string;
  expires_at?: string;
  notes?: string;
};
