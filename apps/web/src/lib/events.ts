import { writable } from "svelte/store";
import { api, wsUrl } from "./api";

// Real-time push channel from API → this client. Single WS per signed-in user.
// Components subscribe to `events` to react to incoming pushes.

export type UserEvent =
  | { type: "dm"; from: string }
  | { type: "notif"; kind: "follow" | "comment" | "react" };

export const events = writable<UserEvent | null>(null);

let sock: WebSocket | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let stopped = false;

async function connect() {
  if (stopped) return;
  if (sock && (sock.readyState === WebSocket.OPEN || sock.readyState === WebSocket.CONNECTING)) return;
  try {
    const r = await api<{ token: string }>("/events/ws-token");
    const url = `${wsUrl("/events/ws")}?t=${encodeURIComponent(r.token)}`;
    const s = new WebSocket(url);
    sock = s;
    s.onmessage = (ev) => {
      try { events.set(JSON.parse(ev.data) as UserEvent); } catch { /* ignore */ }
    };
    s.onclose = () => {
      if (sock !== s) return;
      sock = null;
      if (stopped) return;
      reconnectTimer = setTimeout(connect, 2000);
    };
    s.onerror = () => { try { s.close(); } catch {} };
  } catch {
    if (!stopped) reconnectTimer = setTimeout(connect, 5000);
  }
}

export function startEventStream(): void {
  stopped = false;
  if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; }
  connect();
}

export function stopEventStream(): void {
  stopped = true;
  if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; }
  if (sock) { try { sock.close(); } catch {} sock = null; }
}
