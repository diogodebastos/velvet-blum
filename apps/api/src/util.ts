export function id(prefix = ""): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");
  return prefix ? `${prefix}_${hex}` : hex;
}

export function token(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function now(): number {
  return Math.floor(Date.now() / 1000);
}

export function conversationId(a: string, b: string): { id: string; userAId: string; userBId: string } {
  const [userAId, userBId] = a < b ? [a, b] : [b, a];
  return { id: `c_${userAId}_${userBId}`, userAId, userBId };
}

// HMAC-SHA256 signed token for short-lived WS auth (DO can verify without KV lookup)
async function hmac(secret: string, msg: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(msg));
  return btoa(String.fromCharCode(...new Uint8Array(sig)))
    .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function signWsToken(secret: string, userId: string, conversationId: string, ttlSeconds = 60): Promise<string> {
  const exp = now() + ttlSeconds;
  const payload = `${userId}.${conversationId}.${exp}`;
  const sig = await hmac(secret, payload);
  return `${payload}.${sig}`;
}

export async function verifyWsToken(secret: string, t: string): Promise<{ userId: string; conversationId: string } | null> {
  const parts = t.split(".");
  if (parts.length !== 4) return null;
  const userId = parts[0]!;
  const conversationId = parts[1]!;
  const expStr = parts[2]!;
  const sig = parts[3]!;
  const expected = await hmac(secret, `${userId}.${conversationId}.${expStr}`);
  if (sig !== expected) return null;
  if (Number(expStr) < now()) return null;
  return { userId, conversationId };
}
