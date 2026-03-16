type ApiErrorPayload = { error?: string } | null;

const RAW_API_BASE_URL = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_BASE_URL || "";
const API_BASE_URL = RAW_API_BASE_URL.replace(/\/+$/, "");

export const isApiMode = Boolean(API_BASE_URL);

function getToken() {
  try {
    return localStorage.getItem("kpt_token");
  } catch {
    return null;
  }
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (!API_BASE_URL) {
    throw new Error("VITE_API_BASE_URL is not set");
  }

  const headers = new Headers(init.headers || {});
  headers.set("Content-Type", "application/json");

  const token = getToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const base =
    API_BASE_URL.endsWith("/api") && normalizedPath.startsWith("/api/")
      ? API_BASE_URL.slice(0, -4)
      : API_BASE_URL;

  const res = await fetch(`${base}${normalizedPath}`, { ...init, headers });
  const text = await res.text();

  let json: unknown = null;
  let parsed = false;
  if (text) {
    try {
      json = JSON.parse(text);
      parsed = true;
    } catch {
      parsed = false;
    }
  } else {
    // Treat empty success bodies as empty objects for convenience.
    json = {};
    parsed = true;
  }

  if (!res.ok) {
    const payload = (json as ApiErrorPayload) || null;
    throw new Error(payload?.error || `Request failed (${res.status})`);
  }

  if (!parsed) {
    const prefix = text.slice(0, 60).replace(/\s+/g, " ").trim();
    throw new Error(
      `Invalid JSON response from API. Check VITE_API_BASE_URL. Response starts with: ${prefix || "(empty)"}`
    );
  }

  return json as T;
}

export function setAuthToken(token: string | null) {
  try {
    if (!token) localStorage.removeItem("kpt_token");
    else localStorage.setItem("kpt_token", token);
  } catch {
    // ignore
  }
}

export function getAuthToken() {
  return getToken();
}
