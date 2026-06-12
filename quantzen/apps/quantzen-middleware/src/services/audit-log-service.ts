import type { AuditRecord } from "../types/audit";
import type Redis from "ioredis";

export class AuditLogService {
  constructor(
    private readonly redis: Redis,
    private readonly options: {
      keyPrefix?: string;
      maxRecords?: number;
      ttlSeconds?: number;
    } = {}
  ) {}

  private get keyPrefix(): string {
    return this.options.keyPrefix ?? "quantzen:audit";
  }

  private get maxRecords(): number {
    return this.options.maxRecords ?? 10_000;
  }

  private get ttlSeconds(): number {
    return this.options.ttlSeconds ?? 2_592_000;
  }

  private recordKey(id: string): string {
    return `${this.keyPrefix}:record:${id}`;
  }

  private txLatestKey(transactionId: string): string {
    return `${this.keyPrefix}:tx-latest:${transactionId}`;
  }

  private indexKey(): string {
    return `${this.keyPrefix}:index`;
  }

  async append(record: AuditRecord): Promise<void> {
    const score = Date.parse(record.received_at || record.created_at || new Date().toISOString());
    const safeScore = Number.isFinite(score) ? score : Date.now();

    const pipeline = this.redis.pipeline();
    pipeline.set(this.recordKey(record.id), JSON.stringify(record), "EX", this.ttlSeconds);
    pipeline.zadd(this.indexKey(), safeScore, record.id);
    pipeline.expire(this.indexKey(), this.ttlSeconds);
    pipeline.set(this.txLatestKey(record.transaction_id), record.id, "EX", this.ttlSeconds);
    await pipeline.exec();

    const total = await this.redis.zcard(this.indexKey());
    if (total > this.maxRecords) {
      const excess = total - this.maxRecords;
      const victimIds = await this.redis.zrange(this.indexKey(), 0, excess - 1);
      if (victimIds.length > 0) {
        const trim = this.redis.pipeline();
        trim.zrem(this.indexKey(), ...victimIds);
        for (const id of victimIds) {
          trim.del(this.recordKey(id));
        }
        await trim.exec();
      }
    }
  }

  async list(): Promise<AuditRecord[]> {
    const ids = await this.redis.zrevrange(this.indexKey(), 0, this.maxRecords - 1);
    if (ids.length === 0) {
      return [];
    }

    const keys = ids.map((id) => this.recordKey(id));
    const rawRecords = await this.redis.mget(...keys);
    const parsed: AuditRecord[] = [];
    const staleIds: string[] = [];

    for (let i = 0; i < rawRecords.length; i += 1) {
      const raw = rawRecords[i];
      if (!raw) {
        staleIds.push(ids[i]);
        continue;
      }
      try {
        parsed.push(JSON.parse(raw) as AuditRecord);
      } catch {
        staleIds.push(ids[i]);
      }
    }

    if (staleIds.length > 0) {
      await this.redis.zrem(this.indexKey(), ...staleIds);
    }

    return parsed;
  }

  async getById(id: string): Promise<AuditRecord | undefined> {
    const raw = await this.redis.get(this.recordKey(id));
    if (!raw) {
      return undefined;
    }
    try {
      return JSON.parse(raw) as AuditRecord;
    } catch {
      return undefined;
    }
  }

  async getLatestByTransactionId(transactionId: string): Promise<AuditRecord | undefined> {
    const id = await this.redis.get(this.txLatestKey(transactionId));
    if (!id) {
      return undefined;
    }
    return this.getById(id);
  }

  async patchByTransactionId(transactionId: string, patch: Partial<AuditRecord>): Promise<AuditRecord | undefined> {
    const record = await this.getLatestByTransactionId(transactionId);
    if (!record) {
      return undefined;
    }
    const next = {
      ...record,
      ...patch
    };
    await this.redis.set(this.recordKey(next.id), JSON.stringify(next), "EX", this.ttlSeconds);
    await this.redis.set(this.txLatestKey(transactionId), next.id, "EX", this.ttlSeconds);
    return next;
  }

  async stats() {
    const logs = await this.list();
    const total = logs.length;
    const blocked = logs.filter((entry) => entry.decision === "block").length;
    const replays = logs.filter((entry) => entry.nonce_status === "replay").length;
    const protectedTransactions = logs.filter((entry) => entry.integrity_headers_present).length;
    const attacksBlocked = logs.filter((entry) => entry.decision === "block").length;
    const authorized = logs.filter((entry) => entry.authorization_passed).length;
    const authorizationBlocked = logs.filter((entry) => entry.decision === "block" && !entry.authorization_passed).length;
    const stepUpRequiredEvents = logs.filter((entry) => entry.rejection_reason === "high_value_step_up_required").length;
    const downgradeAttemptsBlocked = logs.filter((entry) => entry.downgrade_attempt && entry.decision === "block").length;
    const identityBindingFailures = logs.filter((entry) => !entry.identity_binding_passed).length;
    const stepUpFailures = logs.filter((entry) => !entry.step_up_passed).length;
    const protectedPercentage = total === 0 ? 0 : Number(((protectedTransactions / total) * 100).toFixed(2));
    return {
      total,
      blocked,
      replays,
      protectedTransactions,
      attacksBlocked,
      protectedPercentage,
      authorized,
      authorizationBlocked,
      stepUpRequiredEvents,
      downgradeAttemptsBlocked,
      identityBindingFailures,
      stepUpFailures
    };
  }

  async report() {
    const logs = await this.list();
    const stats = await this.stats();
    const strictModeRecords = logs.filter((entry) => entry.policy_mode === "strict").length;
    const complianceIndicators = {
      replay_protection_effective: logs.some((entry) => entry.reason === "replay_detected") || stats.total === 0,
      strict_policy_enforced: strictModeRecords > 0,
      integrity_coverage_percentage: stats.protectedPercentage
    };

    const securityEvents = logs
      .filter((entry) => entry.decision === "block" || entry.would_block)
      .reduce<Record<string, number>>((acc, entry) => {
        const key = entry.rejection_reason ?? entry.reason;
        acc[key] = (acc[key] ?? 0) + 1;
        if (entry.metadata.missing_identity_context) {
          acc.missing_identity_context = (acc.missing_identity_context ?? 0) + 1;
        }
        if (entry.metadata.invalid_step_up_binding) {
          acc.invalid_step_up_binding = (acc.invalid_step_up_binding ?? 0) + 1;
        }
        if (entry.metadata.invalid_session_binding) {
          acc.invalid_session_binding = (acc.invalid_session_binding ?? 0) + 1;
        }
        if (entry.metadata.invalid_device_binding) {
          acc.invalid_device_binding = (acc.invalid_device_binding ?? 0) + 1;
        }
        if (entry.downgrade_attempt || entry.pqc_policy_evasion_attempt) {
          acc.downgrade_attempt = (acc.downgrade_attempt ?? 0) + 1;
        }
        return acc;
      }, {});

    const byAlgorithm = logs.reduce<Record<string, number>>((acc, entry) => {
      const key = entry.algorithm_used || "none";
      acc[key] = (acc[key] ?? 0) + 1;
      return acc;
    }, {});

    const byProfile = logs.reduce<Record<string, number>>((acc, entry) => {
      const key = entry.profile || "unknown";
      acc[key] = (acc[key] ?? 0) + 1;
      return acc;
    }, {});

    const byEnvironment = logs.reduce<Record<string, number>>((acc, entry) => {
      const key = entry.environment || "unknown";
      acc[key] = (acc[key] ?? 0) + 1;
      return acc;
    }, {});

    const byService = logs.reduce<Record<string, number>>((acc, entry) => {
      const key = entry.service_id || "unknown";
      acc[key] = (acc[key] ?? 0) + 1;
      return acc;
    }, {});

    const byChannel = logs.reduce<Record<string, number>>((acc, entry) => {
      const key = entry.channel || "unknown";
      acc[key] = (acc[key] ?? 0) + 1;
      return acc;
    }, {});

    const failuresByChannel = logs
      .filter((entry) => entry.decision === "block")
      .reduce<Record<string, number>>((acc, entry) => {
        const key = entry.channel || "unknown";
        acc[key] = (acc[key] ?? 0) + 1;
        return acc;
      }, {});

    const stepUpByChannel = logs
      .filter((entry) => entry.rejection_reason === "high_value_step_up_required")
      .reduce<Record<string, number>>((acc, entry) => {
        const key = entry.channel || "unknown";
        acc[key] = (acc[key] ?? 0) + 1;
        return acc;
      }, {});

    const byEnforcementMode = logs.reduce<Record<string, number>>((acc, entry) => {
      const key = entry.enforcement_mode;
      acc[key] = (acc[key] ?? 0) + 1;
      return acc;
    }, {});

    const signatureFailures = logs.filter((entry) => entry.rejection_reason === "invalid_signature").length;
    const replayAttempts = logs.filter((entry) => entry.rejection_reason === "replay_detected").length;

    return {
      summary: stats,
      complianceIndicators,
      securityEvents,
      byAlgorithm,
      byProfile,
      byEnvironment,
      byService,
      byChannel,
      failuresByChannel,
      stepUpByChannel,
      byEnforcementMode,
      blockedByReason: securityEvents,
      replayAttempts,
      signatureFailures
    };
  }
}
