export type ApiEnvelope<T = unknown> = {
  success: boolean;
  data: T | null;
  error: string | null;
  code: string;
  request_id: string;
};

type ImportMetaWithEnv = ImportMeta & { env?: Record<string, unknown> };

function resolveApiBaseUrl() {
  const configured = String((import.meta as ImportMetaWithEnv).env?.VITE_API_BASE_URL ?? '').trim();
  if (configured) return configured.replace(/\/+$/, '');

  if (typeof window !== 'undefined' && window.location.hostname) {
    return `${window.location.protocol}//${window.location.hostname}:8080`;
  }

  return 'http://localhost:8080';
}

const API_BASE_URL = resolveApiBaseUrl();

function buildRequestId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `req-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

function toUrl(path: string) {
  if (/^https?:\/\//i.test(path)) return path;
  if (!path.startsWith('/')) return `${API_BASE_URL}/${path}`;
  return `${API_BASE_URL}${path}`;
}

function extractErrorMessage(payload: unknown, fallback: string) {
  if (!payload || typeof payload !== 'object') return fallback;
  const candidate = payload as { error?: unknown; reason?: unknown; message?: unknown };
  const known = candidate.error || candidate.reason || candidate.message;
  if (typeof known === 'string' && known.trim()) return known;
  return fallback;
}

function extractErrorCode(payload: unknown, fallback: string) {
  if (!payload || typeof payload !== 'object') return fallback;
  const candidate = payload as { code?: unknown; error?: unknown };
  if (typeof candidate.code === 'string' && candidate.code.trim()) return candidate.code;
  if (typeof candidate.error === 'string' && candidate.error.trim()) return candidate.error;
  return fallback;
}

export async function apiRequest<T = unknown>(path: string, options: RequestInit = {}): Promise<ApiEnvelope<T>> {
  const requestId = buildRequestId();
  const requestHeaders = (options.headers ?? {}) as Record<string, string>;
  const headers = {
    'content-type': 'application/json',
    'x-request-id': requestId,
    ...requestHeaders,
  };

  try {
    const response = await fetch(toUrl(path), { ...options, headers });
    const text = await response.text();
    let payload = null;
    if (text) {
      try {
        payload = JSON.parse(text);
      } catch {
        payload = null;
      }
    }

    if (payload && typeof payload === 'object' && typeof payload.success === 'boolean') {
      return payload;
    }

    if (response.ok) {
      return {
        success: true,
        data: payload,
        error: null,
        code: 'OK',
        request_id: requestId,
      };
    }

    return {
      success: false,
      data: null,
      error: extractErrorMessage(payload, `Request failed with status ${response.status}`),
      code: extractErrorCode(payload, `HTTP_${response.status}`),
      request_id: requestId,
    };
  } catch (error) {
    return {
      success: false,
      data: null,
      error: error instanceof Error ? error.message : 'Network request failed',
      code: 'NETWORK_ERROR',
      request_id: requestId,
    };
  }
}

export const apiClient = {
  get<T = unknown>(path: string) {
    return apiRequest<T>(path, { method: 'GET' });
  },
  post<T = unknown>(path: string, body: unknown) {
    return apiRequest<T>(path, { method: 'POST', body: JSON.stringify(body) });
  },
  patch<T = unknown>(path: string, body: unknown) {
    return apiRequest<T>(path, { method: 'PATCH', body: JSON.stringify(body) });
  },
};
