import type { Env } from "./env";

export type UserEvent =
  | { type: "dm"; from: string }
  | { type: "notif"; kind: "follow" | "comment" | "react" };

// Fire-and-forget broadcast to a user's UserDO. Caller should not await.
export async function notifyUser(env: Env, userId: string, payload: UserEvent): Promise<void> {
  try {
    const stub = env.USER.get(env.USER.idFromName(userId));
    await stub.fetch("https://do/broadcast", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch (e) {
    console.error("notifyUser failed", e);
  }
}
