export type UserContext = {
  userId: string;
  entityId: string;
  sessionId: string;
  deviceId: string;
};

const STORAGE_KEY = "qz_corp_user_context";

const fallback: UserContext = {
  userId: "CUS-001",
  entityId: "ENT-001",
  sessionId: "SESS-CORP-001",
  deviceId: "DEVICE-001"
};

export function getUserContext(): UserContext {
  if (typeof window === "undefined") {
    return fallback;
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<UserContext>;
    return {
      userId: parsed.userId || fallback.userId,
      entityId: parsed.entityId || fallback.entityId,
      sessionId: parsed.sessionId || fallback.sessionId,
      deviceId: parsed.deviceId || fallback.deviceId
    };
  } catch {
    return fallback;
  }
}

export function setUserContext(next: UserContext) {
  if (typeof window === "undefined") {
    return;
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
}
