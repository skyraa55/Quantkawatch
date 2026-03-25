import type { AuditRecord } from "../types/audit";

export class AuditLogService {
  private readonly logs: AuditRecord[] = [];

  append(record: AuditRecord): void {
    this.logs.unshift(record);
    if (this.logs.length > 10000) {
      this.logs.pop();
    }
  }

  list(): AuditRecord[] {
    return this.logs;
  }

  getById(id: string): AuditRecord | undefined {
    return this.logs.find((entry) => entry.id === id);
  }

  getLatestByTransactionId(transactionId: string): AuditRecord | undefined {
    return this.logs.find((entry) => entry.transaction_id === transactionId);
  }

  patchByTransactionId(transactionId: string, patch: Partial<AuditRecord>): AuditRecord | undefined {
    const record = this.getLatestByTransactionId(transactionId);
    if (!record) {
      return undefined;
    }
    Object.assign(record, patch);
    return record;
  }

  stats() {
    const total = this.logs.length;
    const blocked = this.logs.filter((entry) => entry.decision === "block").length;
    const replays = this.logs.filter((entry) => entry.nonce_status === "replay").length;
    const protectedTransactions = this.logs.filter((entry) => entry.integrity_headers_present).length;
    const attacksBlocked = this.logs.filter((entry) => entry.decision === "block").length;
    const authorized = this.logs.filter((entry) => entry.authorization_passed).length;
    const authorizationBlocked = this.logs.filter((entry) => entry.decision === "block" && !entry.authorization_passed).length;
    const stepUpRequiredEvents = this.logs.filter((entry) => entry.rejection_reason === "high_value_step_up_required").length;
    const downgradeAttemptsBlocked = this.logs.filter((entry) => entry.downgrade_attempt && entry.decision === "block").length;
    const identityBindingFailures = this.logs.filter((entry) => !entry.identity_binding_passed).length;
    const stepUpFailures = this.logs.filter((entry) => !entry.step_up_passed).length;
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

  report() {
    const stats = this.stats();
    const strictModeRecords = this.logs.filter((entry) => entry.policy_mode === "strict").length;
    const complianceIndicators = {
      replay_protection_effective: this.logs.some((entry) => entry.reason === "replay_detected") || stats.total === 0,
      strict_policy_enforced: strictModeRecords > 0,
      integrity_coverage_percentage: stats.protectedPercentage
    };

    const securityEvents = this.logs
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

    const byAlgorithm = this.logs.reduce<Record<string, number>>((acc, entry) => {
      const key = entry.algorithm_used || "none";
      acc[key] = (acc[key] ?? 0) + 1;
      return acc;
    }, {});

    const byProfile = this.logs.reduce<Record<string, number>>((acc, entry) => {
      const key = entry.profile || "unknown";
      acc[key] = (acc[key] ?? 0) + 1;
      return acc;
    }, {});

    const byEnvironment = this.logs.reduce<Record<string, number>>((acc, entry) => {
      const key = entry.environment || "unknown";
      acc[key] = (acc[key] ?? 0) + 1;
      return acc;
    }, {});

    const byService = this.logs.reduce<Record<string, number>>((acc, entry) => {
      const key = entry.service_id || "unknown";
      acc[key] = (acc[key] ?? 0) + 1;
      return acc;
    }, {});

    const byChannel = this.logs.reduce<Record<string, number>>((acc, entry) => {
      const key = entry.channel || "unknown";
      acc[key] = (acc[key] ?? 0) + 1;
      return acc;
    }, {});

    const failuresByChannel = this.logs
      .filter((entry) => entry.decision === "block")
      .reduce<Record<string, number>>((acc, entry) => {
        const key = entry.channel || "unknown";
        acc[key] = (acc[key] ?? 0) + 1;
        return acc;
      }, {});

    const stepUpByChannel = this.logs
      .filter((entry) => entry.rejection_reason === "high_value_step_up_required")
      .reduce<Record<string, number>>((acc, entry) => {
        const key = entry.channel || "unknown";
        acc[key] = (acc[key] ?? 0) + 1;
        return acc;
      }, {});

    const byEnforcementMode = this.logs.reduce<Record<string, number>>((acc, entry) => {
      const key = entry.enforcement_mode;
      acc[key] = (acc[key] ?? 0) + 1;
      return acc;
    }, {});

    const signatureFailures = this.logs.filter((entry) => entry.rejection_reason === "invalid_signature").length;
    const replayAttempts = this.logs.filter((entry) => entry.rejection_reason === "replay_detected").length;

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
