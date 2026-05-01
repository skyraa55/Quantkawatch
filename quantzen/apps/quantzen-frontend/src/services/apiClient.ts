const apiBaseFromEnv =
  import.meta.env.VITE_QZ_API_BASE ??
  import.meta.env.VITE_API_BASE_URL ??
  "http://localhost:8080";

export const API_BASE_URL = apiBaseFromEnv.replace(/\/$/, "");

export function buildApiUrl(path: string) {
  return `${API_BASE_URL}${path}`;
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<{ ok: boolean; status: number; body: T }> {
  const url = buildApiUrl(path);

  try {
    const response = await fetch(url, init);
    const body = (await response.json().catch(() => ({}))) as T;
    return {
      ok: response.ok,
      status: response.status,
      body
    };
  } catch (error) {
    const reason = error instanceof Error ? error.message : "Unknown fetch error";
    throw new Error(`[ERROR] Request failed for ${url}: ${reason}`);
  }
}
