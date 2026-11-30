const BASE = import.meta.env.VITE_API_URL ?? "/api";
let token: string | null = sessionStorage.getItem("az_token");
let refreshToken: string | null = sessionStorage.getItem("az_refresh");
let refreshRequest: Promise<boolean> | null = null;

export const setToken = (access: string | null, refresh?: string | null) => {
  token = access;
  if (access) sessionStorage.setItem("az_token", access);
  else sessionStorage.removeItem("az_token");
  if (refresh !== undefined) {
    refreshToken = refresh;
    if (refresh) sessionStorage.setItem("az_refresh", refresh);
    else sessionStorage.removeItem("az_refresh");
  } else if (!access) {
    refreshToken = null;
    sessionStorage.removeItem("az_refresh");
  }
};

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = "ApiError";
  }
}

async function renewToken(): Promise<boolean> {
  if (!refreshToken) return false;
  if (!refreshRequest) {
    refreshRequest = fetch(`${BASE}/auth/refresh/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh: refreshToken }),
    })
      .then(async (response) => {
        if (!response.ok) return false;
        const data = (await response.json()) as { access: string; refresh?: string };
        setToken(data.access, data.refresh ?? refreshToken);
        return true;
      })
      .catch(() => false)
      .finally(() => {
        refreshRequest = null;
      });
  }
  return refreshRequest;
}

function errorMessage(payload: unknown, fallback: string): string {
  if (typeof payload === "string") return payload;
  if (payload && typeof payload === "object") {
    const messages = Object.values(payload as Record<string, unknown>)
      .flatMap((value) => Array.isArray(value) ? value : [value])
      .filter((value): value is string => typeof value === "string");
    if (messages.length) return messages.join(" ");
  }
  return fallback;
}

export async function api<T = unknown>(
  path: string,
  init: RequestInit & { json?: unknown } = {},
): Promise<T> {
  const { json, ...requestInit } = init;
  const headers = new Headers(requestInit.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  let body = requestInit.body;
  if (json !== undefined) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(json);
  }

  const request = () => fetch(`${BASE}${path}`, { ...requestInit, headers, body });
  let response = await request();
  if (response.status === 401 && refreshToken && await renewToken()) {
    headers.set("Authorization", `Bearer ${token}`);
    response = await request();
  }
  if (response.status === 401) {
    setToken(null);
    window.dispatchEvent(new Event("az:logout"));
    throw new ApiError(401, "Session expirée. Veuillez vous reconnecter.");
  }
  if (response.status === 403) throw new ApiError(403, "Accès refusé.");
  if (!response.ok) {
    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
    throw new ApiError(response.status, errorMessage(payload, `Erreur ${response.status}.`));
  }
  if (response.status === 204) return undefined as T;
  if (response.headers.get("content-type")?.includes("json")) return await response.json() as T;
  return await response.blob() as T;
}
