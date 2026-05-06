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
