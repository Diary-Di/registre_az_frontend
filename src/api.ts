const BASE = import.meta.env.VITE_API_URL ?? "/api";
let token: string | null = null;
let refreshRequest: Promise<boolean> | null = null;

export const setToken = (access: string | null) => {
  token = access;
};

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = "ApiError";
  }
}

async function renewToken(): Promise<boolean> {
  if (!refreshRequest) {
    refreshRequest = fetch(`${BASE}/auth/refresh/`, {
      method: "POST",
      credentials: "include",
    })
      .then(async (response) => {
        if (!response.ok) return false;
        const data = (await response.json()) as { access: string };
        setToken(data.access);
        return true;
      })
      .catch(() => false)
      .finally(() => {
        refreshRequest = null;
      });
  }
  return refreshRequest;
}

export async function restoreSession(): Promise<boolean> {
  return renewToken();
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

async function apiResponse(
  path: string,
  init: RequestInit & { json?: unknown } = {},
): Promise<Response> {
  const { json, ...requestInit } = init;
  const headers = new Headers(requestInit.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  let body = requestInit.body;
  if (json !== undefined) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(json);
  }

  const request = () => fetch(`${BASE}${path}`, {
    ...requestInit,
    headers,
    body,
    credentials: "include",
  });
  let response = await request();
  if (response.status === 401 && !path.startsWith("/auth/") && await renewToken()) {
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
  return response;
}

export async function api<T = unknown>(
  path: string,
  init: RequestInit & { json?: unknown } = {},
): Promise<T> {
  const response = await apiResponse(path, init);
  if (response.status === 204) return undefined as T;
  if (response.headers.get("content-type")?.includes("json")) return await response.json() as T;
  return await response.blob() as T;
}

export async function apiDownload(path: string): Promise<{ blob: Blob; filename: string }> {
  const response = await apiResponse(path);
  const disposition = response.headers.get("content-disposition") ?? "";
  const encoded = disposition.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
  const quoted = disposition.match(/filename="?([^";]+)"?/i)?.[1];
  let filename = "piece";
  if (encoded) {
    try {
      filename = decodeURIComponent(encoded);
    } catch {
      throw new ApiError(response.status, "Le nom du fichier reçu est invalide.");
    }
  } else if (quoted) {
    filename = quoted;
  }
  return { blob: await response.blob(), filename };
}
