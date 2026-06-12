import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { z } from "zod";
import type { DeploymentEnvironment } from "../types/service-registry";
import type { UserIdentityEntry } from "../types/identity";

const identitySchema = z.object({
  user_id: z.string().min(1),
  user_key_id: z.string().min(1),
  user_status: z.enum(["active", "inactive"]),
  allowed_channels: z.array(z.enum(["netbanking", "mobile", "corporate", "upi", "card_credit", "card_debit", "generic"])).default(["netbanking"]),
  linked_device_ids: z.array(z.string().min(1)).default([]),
  environment: z.enum(["local", "uat", "prod"]),
  created_at: z.string().min(1),
  updated_at: z.string().min(1)
});

const identityRegistrySchema = z.object({
  users: z.array(identitySchema).default([])
});

export class IdentityRegistryService {
  private users: UserIdentityEntry[];

  constructor(private readonly configPath: string) {
    this.users = this.loadOrCreate();
  }

  list(environment?: DeploymentEnvironment) {
    if (!environment) {
      return this.users;
    }
    return this.users.filter((entry) => entry.environment === environment);
  }

  getByUserId(userId: string, environment: DeploymentEnvironment): UserIdentityEntry | undefined {
    return this.users.find((entry) => entry.user_id === userId && entry.environment === environment);
  }

  private loadOrCreate(): UserIdentityEntry[] {
    try {
      const raw = readFileSync(this.configPath, "utf-8");
      return identityRegistrySchema.parse(JSON.parse(raw)).users;
    } catch {
      const now = new Date().toISOString();
      const defaults: UserIdentityEntry[] = [
        {
          user_id: "CUS-WEB-001",
          user_key_id: "ukey-demo-001",
          user_status: "active",
          allowed_channels: ["netbanking", "mobile", "upi", "card_credit", "card_debit", "generic"],
          linked_device_ids: ["DEVICE-WEB-001", "DEV-KONG-01"],
          environment: "local",
          created_at: now,
          updated_at: now
        },
        {
          user_id: "CUS-KONG-01",
          user_key_id: "ukey-demo-002",
          user_status: "active",
          allowed_channels: ["netbanking", "upi"],
          linked_device_ids: ["DEV-KONG-01"],
          environment: "local",
          created_at: now,
          updated_at: now
        },
        {
          user_id: "CUS-12",
          user_key_id: "ukey-demo-003",
          user_status: "active",
          allowed_channels: ["netbanking", "corporate", "card_credit", "card_debit"],
          linked_device_ids: ["DEV-DEMO-02", "DEV-KONG-02"],
          environment: "local",
          created_at: now,
          updated_at: now
        }
      ];
      mkdirSync(dirname(this.configPath), { recursive: true });
      writeFileSync(this.configPath, JSON.stringify({ users: defaults }, null, 2));
      return defaults;
    }
  }
}
