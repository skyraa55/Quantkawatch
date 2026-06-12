import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { z } from "zod";
import type { DeploymentEnvironment } from "../types/service-registry";
import type { DeviceEntry } from "../types/device";

const deviceSchema = z.object({
  device_id: z.string().min(1),
  user_id: z.string().min(1),
  status: z.enum(["active", "inactive", "disabled"]),
  allowed_channels: z.array(z.enum(["netbanking", "mobile", "corporate", "upi", "card_credit", "card_debit", "generic"])).default(["netbanking"]),
  trust_level: z.enum(["demo-trusted", "untrusted"]).default("demo-trusted"),
  device_key_id: z.string().optional(),
  tpm_key_id: z.string().min(1),
  tpm_public_key_pem: z.string().min(1),
  tpm_attestation: z.enum(["local-demo-software-emulated", "none"]).default("local-demo-software-emulated"),
  environment: z.enum(["local", "uat", "prod"]),
  created_at: z.string().min(1),
  last_seen_at: z.string().optional()
});

const deviceRegistrySchema = z.object({
  devices: z.array(deviceSchema).default([])
});

export class DeviceRegistryService {
  private devices: DeviceEntry[];

  constructor(private readonly configPath: string) {
    this.devices = this.loadOrCreate();
  }

  list(environment?: DeploymentEnvironment) {
    if (!environment) {
      return this.devices;
    }
    return this.devices.filter((entry) => entry.environment === environment);
  }

  getByDeviceId(deviceId: string, environment: DeploymentEnvironment): DeviceEntry | undefined {
    return this.devices.find((entry) => entry.device_id === deviceId && entry.environment === environment);
  }

  touch(deviceId: string, environment: DeploymentEnvironment): void {
    this.devices = this.devices.map((entry) =>
      entry.device_id === deviceId && entry.environment === environment
        ? {
            ...entry,
            last_seen_at: new Date().toISOString()
          }
        : entry
    );
    this.persist();
  }

  private loadOrCreate(): DeviceEntry[] {
    try {
      const raw = readFileSync(this.configPath, "utf-8");
      return deviceRegistrySchema.parse(JSON.parse(raw)).devices;
    } catch {
      const now = new Date().toISOString();
      const defaults: DeviceEntry[] = [
        {
          device_id: "DEVICE-WEB-001",
          user_id: "CUS-WEB-001",
          status: "active",
          allowed_channels: ["netbanking", "mobile", "upi", "card_credit", "card_debit", "generic"],
          trust_level: "demo-trusted",
          device_key_id: "dkey-demo-001",
          tpm_key_id: "tpmk-demo-001",
          tpm_public_key_pem: demoTpmPublicKeyPem("DEVICE-WEB-001"),
          tpm_attestation: "local-demo-software-emulated",
          environment: "local",
          created_at: now,
          last_seen_at: now
        },
        {
          device_id: "DEV-KONG-01",
          user_id: "CUS-KONG-01",
          status: "active",
          allowed_channels: ["netbanking", "upi"],
          trust_level: "demo-trusted",
          device_key_id: "dkey-demo-002",
          tpm_key_id: "tpmk-demo-002",
          tpm_public_key_pem: demoTpmPublicKeyPem("DEV-KONG-01"),
          tpm_attestation: "local-demo-software-emulated",
          environment: "local",
          created_at: now,
          last_seen_at: now
        },
        {
          device_id: "DEV-DEMO-02",
          user_id: "CUS-12",
          status: "active",
          allowed_channels: ["netbanking", "corporate", "card_credit", "card_debit"],
          trust_level: "demo-trusted",
          device_key_id: "dkey-demo-003",
          tpm_key_id: "tpmk-demo-003",
          tpm_public_key_pem: demoTpmPublicKeyPem("DEV-DEMO-02"),
          tpm_attestation: "local-demo-software-emulated",
          environment: "local",
          created_at: now,
          last_seen_at: now
        }
      ];
      mkdirSync(dirname(this.configPath), { recursive: true });
      writeFileSync(this.configPath, JSON.stringify({ devices: defaults }, null, 2));
      return defaults;
    }
  }

  private persist() {
    mkdirSync(dirname(this.configPath), { recursive: true });
    writeFileSync(this.configPath, JSON.stringify({ devices: this.devices }, null, 2));
  }
}

function demoTpmPublicKeyPem(deviceId: string): string {
  return `-----BEGIN PUBLIC KEY-----
LOCAL-DEMO-TPM-PUBLIC-KEY-${deviceId}
-----END PUBLIC KEY-----`;
}
