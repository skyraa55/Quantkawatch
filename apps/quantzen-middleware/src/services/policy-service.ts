import { createHash, randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { assertValidPolicyConfig, defaultPolicyConfig, type PolicyConfig, evaluatePolicy } from "@quantzen/core";
import { z } from "zod";
import type { DeploymentEnvironment } from "../types/service-registry";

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
      new_hash: z.string().min(1)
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

  getConfig(): PolicyConfig {
    return this.config;
  }

  getPolicySets(): PolicySets {
    return this.policySets;
  }

  history(): PolicyHistoryEvent[] {
    return this.historyEvents;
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
      new_hash: hashValue(next)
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
      ...this.config,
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

function hashValue(value: unknown): string {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

function persistJson(path: string, value: unknown) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(value, null, 2));
}
