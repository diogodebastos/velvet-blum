// Cloudflare Pages can't forward WebSocket upgrades through the SvelteKit proxy,
// so prod WS must hit the API origin directly. In dev we go through Vite's proxy.
const PROD_API_ORIGIN = "https://velvet-blum-api.diogobastos.workers.dev";

export function wsUrl(path: string): string {
  if (typeof window === "undefined") return "";
  if (import.meta.env.DEV) {
    return `${location.origin.replace(/^http/, "ws")}/api${path}`;
  }
  return `${PROD_API_ORIGIN.replace(/^http/, "ws")}${path}`;
}

export async function api<T = unknown>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`/api${path}`, {
    credentials: "include",
    headers: init.body && !(init.body instanceof FormData) ? { "content-type": "application/json", ...(init.headers ?? {}) } : init.headers,
    ...init,
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) throw new Error((data && data.error) ?? `HTTP ${res.status}`);
  return data as T;
}
