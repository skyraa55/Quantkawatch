import { createHash, randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { assertValidPolicyConfig, defaultPolicyConfig, type PolicyConfig, evaluatePolicy } from "@quantzen/core";
import { z } from "zod";
import type { DeploymentEnvironment, ServiceRegistryEntry } from "../types/service-registry";

const policySetsSchema = z.record(z.string().min(1), z.unknown()).default({});
const policyHistorySchema = z
  .array(
    z.object({
      id: z.string().min(1),
      actor: z.string().min(1),
      source: z.string().min(1),
      environment: z.enum(["local", "uat", "prod"]),
      changed_at: z.string().min(1),
      previous_hash: z.string().min(1),
      new_hash: z.string().min(1),
      rollback_from_id: z.string().min(1).optional(),
      policy_snapshot: z
        .object({
          config: z.unknown(),
          policy_sets: z.record(z.string().min(1), z.unknown()).default({})
        })
        .optional()
    })
  )
  .default([]);

type PolicySets = Record<string, PolicyConfig>;
type PolicyHistoryEvent = z.infer<typeof policyHistorySchema>[number];

export class PolicyService {
  private config: PolicyConfig;
  private policySets: PolicySets;
  private historyEvents: PolicyHistoryEvent[];

  constructor(
    private readonly configPath: string,
    private readonly historyPath: string
  ) {
    const loaded = this.loadOrCreate();
    this.config = loaded.config;
    this.policySets = loaded.policySets;
    this.historyEvents = loaded.history;
  }

  evaluate(input: { amount: number; hasSignature: boolean }) {
    return evaluatePolicy(this.config, input);
  }

  evaluateForPolicy(policyId: string | undefined, input: { amount: number; hasSignature: boolean }) {
    const policy = this.resolvePolicy(policyId);
    return evaluatePolicy(policy, input);
  }

  resolvePolicyConfig(policyId: string | undefined): PolicyConfig {
    return this.resolvePolicy(policyId);
  }

  resolveEffectiveServiceConfig(service: ServiceRegistryEntry | undefined): ServiceRegistryEntry | undefined {
    if (!service) {
      return undefined;
    }
    const policy = this.resolvePolicy(service.policy_id);
    const controls = policy.controls;
    if (!controls) {
      return service;
    }
    return {
      ...service,
      enforcement_mode: controls.enforcement_mode ?? service.enforcement_mode,
      pqc_required: controls.require_pqc ?? service.pqc_required,
      allowed_algorithms:
        controls.allowed_algorithms && controls.allowed_algorithms.length > 0
          ? [...controls.allowed_algorithms]
          : service.allowed_algorithms,
      // Keep profile binding owned by the service registry route contract.
      // Global policy controls can tune enforcement, but should not remap route profile semantics.
      required_profile: service.required_profile,
      authorization_requirements: {
        ...service.authorization_requirements,
        require_signed_request: controls.require_signed_request ?? service.authorization_requirements.require_signed_request,
        require_pqc: controls.require_pqc ?? service.authorization_requirements.require_pqc,
        require_user_context: controls.require_user_context ?? service.authorization_requirements.require_user_context,
        require_session_context: controls.require_session_context ?? service.authorization_requirements.require_session_context,
        require_device_context: controls.require_device_context ?? service.authorization_requirements.require_device_context,
        require_step_up_for_amount_over:
          controls.require_step_up_for_amount_over ?? service.authorization_requirements.require_step_up_for_amount_over
      }
    };
  }

  getConfig(): PolicyConfig {
    return this.config;
  }

  getPolicySets(): PolicySets {
    return this.policySets;
  }

  history(): PolicyHistoryEvent[] {
    return this.historyEvents;
  }

  rollbackTo(historyId: string, meta: { actor: string; source: string; environment: DeploymentEnvironment }): PolicyConfig {
    const target = this.historyEvents.find((event) => event.id === historyId);
    if (!target) {
      throw new Error(`[ERROR] Policy history entry ${historyId} not found.\n[ACTION] Use /api/policies/history to select a valid id.`);
    }
    if (!target.policy_snapshot) {
      throw new Error(
        `[ERROR] Policy history entry ${historyId} does not contain snapshot data.\n[ACTION] Rollback can be used only for snapshot-enabled history entries.`
      );
    }
    const validated = assertValidPolicyConfig(target.policy_snapshot.config);
    const validatedSets = parsePolicySets(target.policy_snapshot.policy_sets);
    const previous = this.snapshot();

    this.config = validated;
    this.policySets = validatedSets;

    const next = this.snapshot();
    this.recordHistory({
      id: randomUUID(),
      actor: meta.actor,
      source: meta.source,
      environment: meta.environment,
      changed_at: new Date().toISOString(),
      previous_hash: hashValue(previous),
      new_hash: hashValue(next),
      rollback_from_id: historyId,
      policy_snapshot: sanitizeSnapshot(next)
    });

    persistJson(this.configPath, {
      ...validated,
      policy_sets: validatedSets
    });
    persistJson(this.historyPath, this.historyEvents);

    return this.config;
  }

  diagnostics(services: ServiceRegistryEntry[]): {
    missing_policy_ids: string[];
    mismatched_policy_channels: Array<{ service_id: string; channel_type: string; policy_id: string; policy_channel: string }>;
    missing_controls: string[];
  } {
    const available = new Set<string>(["default", ...Object.keys(this.policySets)]);
    const missing = Array.from(new Set(services.map((service) => service.policy_id).filter((id) => !available.has(id)))).sort();
    const mismatched = services
      .map((service) => {
        const policy = this.resolvePolicy(service.policy_id);
        const policyChannel = policy.controls?.channel;
        if (!policyChannel) {
          return null;
        }
        const serviceChannel = normalizeServiceChannel(service.channel_type);
        if (policyChannel === "generic") {
          return null;
        }
        if (serviceChannel === policyChannel) {
          return null;
        }
        return {
          service_id: service.service_id,
          channel_type: service.channel_type,
          policy_id: service.policy_id,
          policy_channel: policyChannel
        };
      })
      .filter((entry): entry is { service_id: string; channel_type: string; policy_id: string; policy_channel: string } => Boolean(entry));

    const missingControls = services
      .map((service) => {
        if (service.policy_id === "default") {
          return null;
        }
        const policy = this.policySets[service.policy_id];
        if (!policy || !policy.controls) {
          return service.policy_id;
        }
        return null;
      })
      .filter((item): item is string => Boolean(item));

    return {
      missing_policy_ids: missing,
      mismatched_policy_channels: mismatched,
      missing_controls: Array.from(new Set(missingControls)).sort()
    };
  }

  updateConfig(
    nextConfig: unknown,
    meta: {
      actor: string;
      source: string;
      environment: DeploymentEnvironment;
    }
  ): PolicyConfig {
    const objectInput = asRecord(nextConfig);
    const validated = assertValidPolicyConfig(objectInput);
    const validatedSets = parsePolicySets(objectInput.policy_sets);
    const previous = this.snapshot();

    this.config = validated;
    this.policySets = validatedSets;

    const next = this.snapshot();
    this.recordHistory({
      id: randomUUID(),
      actor: meta.actor,
      source: meta.source,
      environment: meta.environment,
      changed_at: new Date().toISOString(),
      previous_hash: hashValue(previous),
      new_hash: hashValue(next),
      policy_snapshot: sanitizeSnapshot(next)
    });

    persistJson(this.configPath, {
      ...validated,
      policy_sets: validatedSets
    });
    persistJson(this.historyPath, this.historyEvents);

    return this.config;
  }

  private snapshot() {
    return {
      config: this.config,
      policy_sets: this.policySets
    };
  }

  private recordHistory(event: PolicyHistoryEvent) {
    this.historyEvents.unshift(event);
    if (this.historyEvents.length > 1000) {
      this.historyEvents.pop();
    }
  }

  private resolvePolicy(policyId?: string): PolicyConfig {
    if (!policyId || policyId === "default") {
      return this.config;
    }
    return this.policySets[policyId] ?? this.config;
  }

  private loadOrCreate(): { config: PolicyConfig; policySets: PolicySets; history: PolicyHistoryEvent[] } {
    let config: PolicyConfig;
    let policySets: PolicySets = {};
    try {
      const raw = readFileSync(this.configPath, "utf-8");
      const json = JSON.parse(raw) as unknown;
      config = assertValidPolicyConfig(json);
      policySets = parsePolicySets(asRecord(json).policy_sets);
    } catch {
      config = defaultPolicyConfig;
      policySets = {};
      persistJson(this.configPath, {
        ...defaultPolicyConfig,
        policy_sets: {}
      });
    }

    let history: PolicyHistoryEvent[];
    try {
      history = policyHistorySchema.parse(JSON.parse(readFileSync(this.historyPath, "utf-8")));
    } catch {
      history = [];
      persistJson(this.historyPath, history);
    }

    return { config, policySets, history };
  }
}

function parsePolicySets(input: unknown): PolicySets {
  const parsed = policySetsSchema.parse(input);
  const entries = Object.entries(parsed).map(([id, raw]) => [id, assertValidPolicyConfig(raw)] as const);
  return Object.fromEntries(entries);
}

function asRecord(input: unknown): Record<string, unknown> {
  if (input && typeof input === "object") {
    return input as Record<string, unknown>;
  }
  throw new Error("[ERROR] Invalid policy config payload.\n[ACTION] Send a JSON object with version and rules.");
}

function sanitizeSnapshot(snapshot: { config: PolicyConfig; policy_sets: PolicySets }) {
  return {
    config: assertValidPolicyConfig(snapshot.config),
    policy_sets: Object.fromEntries(Object.entries(snapshot.policy_sets).map(([id, config]) => [id, assertValidPolicyConfig(config)]))
  };
}

function normalizeServiceChannel(channel: ServiceRegistryEntry["channel_type"]) {
  switch (channel) {
    case "NETBANKING":
      return "netbanking";
    case "UPI":
      return "upi";
    case "CARD_CREDIT":
      return "card_credit";
    case "CARD_DEBIT":
      return "card_debit";
    default:
      return "generic";
  }
}

function hashValue(value: unknown): string {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

function persistJson(path: string, value: unknown) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(value, null, 2));
}
