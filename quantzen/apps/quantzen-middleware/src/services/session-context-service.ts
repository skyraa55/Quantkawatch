import { createHash, randomUUID } from "node:crypto";
import type Redis from "ioredis";
import type { TransactionChannel } from "../types/identity";

export type SessionContext = {
  session_id: string;
  user_id: string;
  device_id: string;
  channel: TransactionChannel;
  session_token: string;
  session_context_hash: string;
  status: "active" | "expired" | "revoked";
  created_at: string;
  expires_at: string;
};

export type SessionValidationResult = {
  valid: boolean;
  reason:
    | "session_valid"
    | "invalid_session_binding"
    | "session_not_found"
    | "session_expired"
    | "session_inactive"
    | "session_user_mismatch"
    | "session_device_mismatch"
    | "session_channel_mismatch";
  session?: SessionContext;
};

export class SessionContextService {
  constructor(
    private readonly redis: Redis,
    private readonly options: {
      keyPrefix?: string;
      ttlSeconds?: number;
    } = {}
  ) {}

  private get keyPrefix(): string {
    return this.options.keyPrefix ?? "quantzen:sessions";
  }

  private get ttlSeconds(): number {
    return this.options.ttlSeconds ?? 1800;
  }

  private sessionKey(sessionId: string): string {
    return `${this.keyPrefix}:session:${sessionId}`;
  }

  private indexKey(): string {
    return `${this.keyPrefix}:index`;
  }

  async init(input: { user_id?: string; channel?: string; device_id?: string }): Promise<SessionContext> {
    const now = Date.now();
    const session_id = `sess-${randomUUID()}`;
    const user_id = input.user_id?.trim() || `demo-user-${Math.floor(now / 1000)}`;
    const device_id = input.device_id?.trim() || `demo-device-${Math.random().toString(36).slice(2, 10)}`;
    const channel = ((input.channel?.trim() as SessionContext["channel"] | undefined) ?? "netbanking") as SessionContext["channel"];
    const created_at = new Date(now).toISOString();
    const expires_at = new Date(now + this.ttlSeconds * 1000).toISOString();
    const session_token = `st:${Buffer.from(`${session_id}:${user_id}:${device_id}`).toString("base64url")}`;
    const session_context_hash = createHash("sha256").update(`${session_id}|${user_id}|${device_id}|${channel}`).digest("hex");

    const session: SessionContext = {
      session_id,
      user_id,
      device_id,
      channel,
      session_token,
      session_context_hash,
      status: "active",
      created_at,
      expires_at
    };

    const pipeline = this.redis.pipeline();
    pipeline.set(this.sessionKey(session_id), JSON.stringify(session), "EX", this.ttlSeconds);
    pipeline.zadd(this.indexKey(), now, session_id);
    pipeline.expire(this.indexKey(), this.ttlSeconds * 2);
    await pipeline.exec();
    return session;
  }

  async get(sessionId: string): Promise<SessionContext | undefined> {
    const raw = await this.redis.get(this.sessionKey(sessionId));
    if (!raw) {
      return undefined;
    }
    try {
      const found = JSON.parse(raw) as SessionContext;
      if (Date.now() > Date.parse(found.expires_at)) {
        const expired = { ...found, status: "expired" as const };
        await this.redis.set(this.sessionKey(sessionId), JSON.stringify(expired), "EX", 60);
        return expired;
      }
      return found;
    } catch {
      return undefined;
    }
  }

  async list(): Promise<SessionContext[]> {
    const ids = await this.redis.zrevrange(this.indexKey(), 0, 9999);
    if (ids.length === 0) {
      return [];
    }
    const raw = await this.redis.mget(...ids.map((id) => this.sessionKey(id)));
    const sessions: SessionContext[] = [];
    const staleIds: string[] = [];
    for (let i = 0; i < raw.length; i += 1) {
      const entry = raw[i];
      if (!entry) {
        staleIds.push(ids[i]);
        continue;
      }
      try {
        sessions.push(JSON.parse(entry) as SessionContext);
      } catch {
        staleIds.push(ids[i]);
      }
    }
    if (staleIds.length > 0) {
      await this.redis.zrem(this.indexKey(), ...staleIds);
    }
    return sessions;
  }

  async validate(input: { session_id?: string; user_id?: string; device_id?: string; channel?: string }): Promise<SessionValidationResult> {
    if (!input.session_id) {
      return { valid: false, reason: "invalid_session_binding" };
    }
    const found = await this.get(input.session_id);
    if (!found) {
      return { valid: false, reason: "session_not_found" };
    }
    if (found.status !== "active") {
      if (found.status === "expired") {
        return { valid: false, reason: "session_expired", session: found };
      }
      return { valid: false, reason: "session_inactive", session: found };
    }
    if (input.user_id && input.user_id !== found.user_id) {
      return { valid: false, reason: "session_user_mismatch", session: found };
    }
    if (input.device_id && input.device_id !== found.device_id) {
      return { valid: false, reason: "session_device_mismatch", session: found };
    }
    if (input.channel && input.channel !== found.channel) {
      return { valid: false, reason: "session_channel_mismatch", session: found };
    }
    return { valid: true, reason: "session_valid", session: found };
  }
}
