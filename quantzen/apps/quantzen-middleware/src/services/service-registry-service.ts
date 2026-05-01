import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { z } from "zod";
import type { DeploymentEnvironment, ServiceRegistryEntry, ServiceRegistryHistoryEvent } from "../types/service-registry";

const serviceSchema = z.object({
  service_id: z.string().min(1),
  service_name: z.string().min(1),
  route_prefix: z.string().min(1),
  environment: z.enum(["local", "uat", "prod"]),
  protection_enabled: z.boolean(),
  pqc_required: z.boolean().default(false),
  allowed_algorithms: z.array(z.enum(["hmac-sha256", "rsa", "ml-dsa", "hybrid"])).default([]),
  required_profile: z.string().min(1),
  channel_type: z.enum(["GENERIC", "NETBANKING", "UPI", "CARD_CREDIT", "CARD_DEBIT"]).default("GENERIC"),
  policy_id: z.string().min(1).default("default"),
  enforcement_mode: z.enum(["enforce", "monitor", "disabled"]).default("enforce"),
  hybrid_required_components: z.array(z.enum(["hmac-sha256", "rsa", "ml-dsa"])).default(["hmac-sha256", "ml-dsa"]),
  authorization_requirements: z
    .object({
      require_signed_request: z.boolean().default(true),
      require_pqc: z.boolean().default(false),
      require_user_context: z.boolean().default(false),
      require_session_context: z.boolean().default(false),
      require_device_context: z.boolean().default(false),
      require_step_up_for_amount_over: z.number().finite().positive().optional(),
      require_second_approval_for_amount_over: z.number().finite().positive().optional()
    })
    .default({
      require_signed_request: true,
      require_pqc: false,
      require_user_context: false,
      require_session_context: false,
      require_device_context: false
    }),
  created_at: z.string().min(1),
  updated_at: z.string().min(1)
});

const serviceHistorySchema = z.object({
  id: z.string().min(1),
  event_type: z.enum(["service_created", "service_updated", "service_deleted"]),
  service_id: z.string().min(1),
  service_name: z.string().optional(),
  environment: z.enum(["local", "uat", "prod"]),
  actor: z.string().min(1),
  changed_at: z.string().min(1),
  before: serviceSchema.optional(),
  after: serviceSchema.optional()
});

const serviceCreateSchema = serviceSchema
  .omit({ created_at: true, updated_at: true })
  .extend({
    created_at: z.string().optional(),
    updated_at: z.string().optional()
  });

const registrySchema = z.object({
  services: z.array(serviceSchema).default([]),
  history: z.array(serviceHistorySchema).default([])
});

export class ServiceRegistryService {
  private services: ServiceRegistryEntry[];
  private historyEvents: ServiceRegistryHistoryEvent[];

  constructor(private readonly configPath: string) {
    const loaded = this.loadOrCreate();
    this.services = loaded.services;
    this.historyEvents = loaded.history;
    this.ensureBaselineServices();
  }

  list(environment?: DeploymentEnvironment): ServiceRegistryEntry[] {
    if (!environment) {
      return this.services;
    }
    return this.services.filter((item) => item.environment === environment);
  }

  history(): ServiceRegistryHistoryEvent[] {
    return this.historyEvents;
  }

  get(serviceId: string): ServiceRegistryEntry | undefined {
    return this.services.find((item) => item.service_id === serviceId);
  }

  resolve(routePath: string, environment: DeploymentEnvironment, serviceHint?: string): ServiceRegistryEntry | undefined {
    const scoped = this.services.filter((entry) => entry.environment === environment);
    if (serviceHint) {
      const hinted = scoped.find((entry) => entry.service_id === serviceHint || entry.service_name === serviceHint);
      if (hinted) {
        return hinted;
      }
    }
    return scoped.sort((a, b) => b.route_prefix.length - a.route_prefix.length).find((entry) => routePath.startsWith(entry.route_prefix));
  }

  create(input: unknown, actor = "system"): ServiceRegistryEntry {
    const now = new Date().toISOString();
    const parsed = serviceCreateSchema.parse(input);

    if (this.services.some((item) => item.service_id === parsed.service_id)) {
      throw new Error(`[ERROR] Service ${parsed.service_id} already exists\n[ACTION] Use a unique service_id.`);
    }

    const next = serviceSchema.parse({
      ...parsed,
      created_at: parsed.created_at ?? now,
      updated_at: parsed.updated_at ?? now
    });

    this.services.push(next);
    this.record({
      event_type: "service_created",
      service_id: next.service_id,
      service_name: next.service_name,
      environment: next.environment,
      actor,
      changed_at: now,
      after: next
    });
    this.persist();
    return next;
  }

  update(serviceId: string, input: unknown, actor = "system"): ServiceRegistryEntry {
    const existing = this.get(serviceId);
    if (!existing) {
      throw new Error(`[ERROR] Service ${serviceId} not found\n[ACTION] Create it first or check the service_id.`);
    }

    const parsed = serviceCreateSchema.partial().parse(input);
    const updated = serviceSchema.parse({
      ...existing,
      ...parsed,
      service_id: existing.service_id,
      created_at: existing.created_at,
      updated_at: new Date().toISOString()
    });

    this.services = this.services.map((item) => (item.service_id === serviceId ? updated : item));
    this.record({
      event_type: "service_updated",
      service_id: existing.service_id,
      service_name: existing.service_name,
      environment: existing.environment,
      actor,
      changed_at: updated.updated_at,
      before: existing,
      after: updated
    });
    this.persist();
    return updated;
  }

  remove(serviceId: string, actor = "system"): boolean {
    const existing = this.get(serviceId);
    const next = this.services.filter((item) => item.service_id !== serviceId);
    const changed = next.length !== this.services.length;
    if (changed && existing) {
      this.services = next;
      this.record({
        event_type: "service_deleted",
        service_id: existing.service_id,
        service_name: existing.service_name,
        environment: existing.environment,
        actor,
        changed_at: new Date().toISOString(),
        before: existing
      });
      this.persist();
    }
    return changed;
  }

  private loadOrCreate(): { services: ServiceRegistryEntry[]; history: ServiceRegistryHistoryEvent[] } {
    try {
      const raw = readFileSync(this.configPath, "utf-8");
      const parsed = registrySchema.parse(JSON.parse(raw));
      return { services: parsed.services, history: parsed.history };
    } catch {
      const now = new Date().toISOString();
      const defaults: ServiceRegistryEntry[] = [
        {
          service_id: "payment-service",
          service_name: "Payment Service",
          route_prefix: "/api/payment",
          environment: "local",
          protection_enabled: true,
          pqc_required: false,
          allowed_algorithms: ["hmac-sha256", "rsa", "hybrid", "ml-dsa"],
          required_profile: "payment-v1",
          channel_type: "GENERIC",
          policy_id: "default",
          enforcement_mode: "enforce",
          hybrid_required_components: ["hmac-sha256", "rsa"],
          authorization_requirements: {
            require_signed_request: true,
            require_pqc: false,
            require_user_context: true,
            require_session_context: true,
            require_device_context: true,
            require_step_up_for_amount_over: 50000
          },
          created_at: now,
          updated_at: now
        },
        {
          service_id: "netbanking-transfer-service",
          service_name: "Netbanking Transfer",
          route_prefix: "/api/netbanking/transfer",
          environment: "local",
          protection_enabled: true,
          pqc_required: true,
          allowed_algorithms: ["ml-dsa", "hybrid"],
          required_profile: "netbanking-transfer-v1",
          channel_type: "NETBANKING",
          policy_id: "default",
          enforcement_mode: "enforce",
          hybrid_required_components: ["hmac-sha256", "ml-dsa"],
          authorization_requirements: {
            require_signed_request: true,
            require_pqc: false,
            require_user_context: true,
            require_session_context: true,
            require_device_context: true,
            require_step_up_for_amount_over: 5000
          },
          created_at: now,
          updated_at: now
        },
        {
          service_id: "upi-payment-service",
          service_name: "UPI Payment",
          route_prefix: "/api/upi",
          environment: "local",
          protection_enabled: true,
          pqc_required: false,
          allowed_algorithms: ["hmac-sha256", "rsa", "hybrid", "ml-dsa"],
          required_profile: "upi-payment-v1",
          channel_type: "UPI",
          policy_id: "default",
          enforcement_mode: "enforce",
          hybrid_required_components: ["hmac-sha256", "ml-dsa"],
          authorization_requirements: {
            require_signed_request: true,
            require_pqc: false,
            require_user_context: true,
            require_session_context: true,
            require_device_context: true,
            require_step_up_for_amount_over: 5000
          },
          created_at: now,
          updated_at: now
        },
        {
          service_id: "card-credit-payment-service",
          service_name: "Credit Card Payment",
          route_prefix: "/api/card/credit/pay",
          environment: "local",
          protection_enabled: true,
          pqc_required: true,
          allowed_algorithms: ["ml-dsa", "hybrid"],
          required_profile: "card-credit-v1",
          channel_type: "CARD_CREDIT",
          policy_id: "default",
          enforcement_mode: "enforce",
          hybrid_required_components: ["hmac-sha256", "ml-dsa"],
          authorization_requirements: {
            require_signed_request: true,
            require_pqc: true,
            require_user_context: true,
            require_session_context: true,
            require_device_context: true,
            require_step_up_for_amount_over: 7500
          },
          created_at: now,
          updated_at: now
        },
        {
          service_id: "card-debit-payment-service",
          service_name: "Debit Card Payment",
          route_prefix: "/api/card/debit/pay",
          environment: "local",
          protection_enabled: true,
          pqc_required: false,
          allowed_algorithms: ["hmac-sha256", "rsa", "hybrid", "ml-dsa"],
          required_profile: "card-debit-v1",
          channel_type: "CARD_DEBIT",
          policy_id: "default",
          enforcement_mode: "enforce",
          hybrid_required_components: ["hmac-sha256", "ml-dsa"],
          authorization_requirements: {
            require_signed_request: true,
            require_pqc: true,
            require_user_context: true,
            require_session_context: true,
            require_device_context: true,
            require_step_up_for_amount_over: 10000
          },
          created_at: now,
          updated_at: now
        }
      ];
      const history: ServiceRegistryHistoryEvent[] = [];
      mkdirSync(dirname(this.configPath), { recursive: true });
      writeFileSync(this.configPath, JSON.stringify({ services: defaults, history }, null, 2));
      return { services: defaults, history };
    }
  }

  private persist() {
    mkdirSync(dirname(this.configPath), { recursive: true });
    writeFileSync(
      this.configPath,
      JSON.stringify(
        {
          services: this.services,
          history: this.historyEvents
        },
        null,
        2
      )
    );
  }

  private ensureBaselineServices() {
    const now = new Date().toISOString();
    const templates: ServiceRegistryEntry[] = [
      {
        service_id: "upi-payment-service",
        service_name: "UPI Payment",
        route_prefix: "/api/upi",
        environment: "local",
        protection_enabled: true,
        pqc_required: false,
        allowed_algorithms: ["hmac-sha256", "rsa", "hybrid", "ml-dsa"],
        required_profile: "upi-payment-v1",
        channel_type: "UPI",
        policy_id: "default",
        enforcement_mode: "enforce",
        hybrid_required_components: ["hmac-sha256", "ml-dsa"],
        authorization_requirements: {
          require_signed_request: true,
          require_pqc: false,
          require_user_context: true,
          require_session_context: true,
          require_device_context: true,
          require_step_up_for_amount_over: 5000
        },
        created_at: now,
        updated_at: now
      },
      {
        service_id: "card-credit-payment-service",
        service_name: "Credit Card Payment",
        route_prefix: "/api/card/credit/pay",
        environment: "local",
        protection_enabled: true,
        pqc_required: true,
        allowed_algorithms: ["ml-dsa", "hybrid"],
        required_profile: "card-credit-v1",
        channel_type: "CARD_CREDIT",
        policy_id: "default",
        enforcement_mode: "enforce",
        hybrid_required_components: ["hmac-sha256", "ml-dsa"],
        authorization_requirements: {
          require_signed_request: true,
          require_pqc: true,
          require_user_context: true,
          require_session_context: true,
          require_device_context: true,
          require_step_up_for_amount_over: 7500
        },
        created_at: now,
        updated_at: now
      },
      {
        service_id: "card-debit-payment-service",
        service_name: "Debit Card Payment",
        route_prefix: "/api/card/debit/pay",
        environment: "local",
        protection_enabled: true,
        pqc_required: false,
        allowed_algorithms: ["hmac-sha256", "rsa", "hybrid", "ml-dsa"],
        required_profile: "card-debit-v1",
        channel_type: "CARD_DEBIT",
        policy_id: "default",
        enforcement_mode: "enforce",
        hybrid_required_components: ["hmac-sha256", "ml-dsa"],
        authorization_requirements: {
          require_signed_request: true,
          require_pqc: false,
          require_user_context: true,
          require_session_context: true,
          require_device_context: true,
          require_step_up_for_amount_over: 5000
        },
        created_at: now,
        updated_at: now
      }
    ];

    let changed = false;
    this.services = this.services.map((service) => {
      if (service.service_id === "upi-payment-service" && service.route_prefix !== "/api/upi") {
        changed = true;
        return { ...service, route_prefix: "/api/upi", updated_at: now };
      }
      if (!service.channel_type) {
        changed = true;
        if (service.required_profile === "netbanking-transfer-v1") {
          return { ...service, channel_type: "NETBANKING" };
        }
        return { ...service, channel_type: "GENERIC" };
      }
      return service;
    });

    for (const template of templates) {
      if (!this.services.some((service) => service.service_id === template.service_id)) {
        changed = true;
        this.services.push(template);
      }
    }
    if (changed) {
      this.persist();
    }
  }

  private record(input: Omit<ServiceRegistryHistoryEvent, "id">) {
    this.historyEvents.unshift({
      id: randomUUID(),
      ...input
    });
    if (this.historyEvents.length > 1000) {
      this.historyEvents.pop();
    }
  }
}
