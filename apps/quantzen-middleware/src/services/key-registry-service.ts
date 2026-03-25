import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { z } from "zod";
import type { KeyAlgorithm, KeyRegistryEntry, KeyStatus } from "../types/key-registry";
import type { DeploymentEnvironment } from "../types/service-registry";

const keyEntrySchema = z.object({
  key_id: z.string().min(1),
  algorithm: z.enum(["hmac-sha256", "rsa", "ml-dsa"]),
  provider: z.enum(["local-env", "local-file", "local-generated"]),
  version: z.string().min(1),
  status: z.enum(["active", "inactive", "deprecated"]),
  environment: z.enum(["local", "uat", "prod"]),
  created_at: z.string().min(1),
  expires_at: z.string().optional(),
  notes: z.string().optional()
});

const keyRegistrySchema = z.object({
  keys: z.array(keyEntrySchema).default([])
});

export class KeyRegistryService {
  private keys: KeyRegistryEntry[];

  constructor(private readonly configPath: string) {
    this.keys = this.loadOrCreate();
  }

  list(environment?: DeploymentEnvironment): KeyRegistryEntry[] {
    if (!environment) {
      return this.keys;
    }
    return this.keys.filter((entry) => entry.environment === environment);
  }

  getById(keyId: string): KeyRegistryEntry | undefined {
    return this.keys.find((entry) => entry.key_id === keyId);
  }

  resolveActive(algorithm: KeyAlgorithm, environment: DeploymentEnvironment): KeyRegistryEntry | undefined {
    return this.keys.find((entry) => entry.algorithm === algorithm && entry.environment === environment && entry.status === "active");
  }

  updateStatus(keyId: string, status: KeyStatus): KeyRegistryEntry {
    const existing = this.getById(keyId);
    if (!existing) {
      throw new Error(`[ERROR] Key ${keyId} not found.\n[ACTION] Use /api/keys to inspect available key IDs.`);
    }

    const updated: KeyRegistryEntry = {
      ...existing,
      status
    };
    this.keys = this.keys.map((entry) => (entry.key_id === keyId ? updated : entry));
    this.persist();
    return updated;
  }

  private loadOrCreate(): KeyRegistryEntry[] {
    try {
      const raw = readFileSync(this.configPath, "utf-8");
      return keyRegistrySchema.parse(JSON.parse(raw)).keys;
    } catch {
      const now = new Date().toISOString();
      const defaults: KeyRegistryEntry[] = [
        {
          key_id: "qz-hmac-local-1",
          algorithm: "hmac-sha256",
          provider: "local-env",
          version: "v1",
          status: "active",
          environment: "local",
          created_at: now,
          notes: "Local shared-secret demo key"
        },
        {
          key_id: "qz-rsa-local-1",
          algorithm: "rsa",
          provider: "local-file",
          version: "v1",
          status: "active",
          environment: "local",
          created_at: now,
          notes: "Local filesystem RSA keypair"
        },
        {
          key_id: "qz-ml-dsa-local-1",
          algorithm: "ml-dsa",
          provider: "local-generated",
          version: "v1",
          status: "active",
          environment: "local",
          created_at: now,
          notes: "Deterministic seed-based local ML-DSA key"
        }
      ];
      mkdirSync(dirname(this.configPath), { recursive: true });
      writeFileSync(this.configPath, JSON.stringify({ keys: defaults }, null, 2));
      return defaults;
    }
  }

  private persist() {
    mkdirSync(dirname(this.configPath), { recursive: true });
    writeFileSync(this.configPath, JSON.stringify({ keys: this.keys }, null, 2));
  }
}
