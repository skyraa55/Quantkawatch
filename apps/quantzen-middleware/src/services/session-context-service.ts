import { createHash, randomUUID } from "node:crypto";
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
  private readonly sessions = new Map<string, SessionContext>();

  init(input: { user_id?: string; channel?: string; device_id?: string }): SessionContext {
    const now = Date.now();
    const session_id = `sess-${randomUUID()}`;
    const user_id = input.user_id?.trim() || `demo-user-${Math.floor(now / 1000)}`;
    const device_id = input.device_id?.trim() || `demo-device-${Math.random().toString(36).slice(2, 10)}`;
    const channel = ((input.channel?.trim() as SessionContext["channel"] | undefined) ?? "netbanking") as SessionContext["channel"];
    const created_at = new Date(now).toISOString();
    const expires_at = new Date(now + 30 * 60 * 1000).toISOString();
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

    this.sessions.set(session_id, session);
    return session;
  }

  get(sessionId: string): SessionContext | undefined {
    const found = this.sessions.get(sessionId);
    if (!found) {
      return undefined;
    }
    if (Date.now() > Date.parse(found.expires_at)) {
      const expired = { ...found, status: "expired" as const };
      this.sessions.set(sessionId, expired);
      return expired;
    }
    return found;
  }

  list(): SessionContext[] {
    return [...this.sessions.values()];
  }

  validate(input: { session_id?: string; user_id?: string; device_id?: string; channel?: string }): SessionValidationResult {
    if (!input.session_id) {
      return { valid: false, reason: "invalid_session_binding" };
    }
    const found = this.get(input.session_id);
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
