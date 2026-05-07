// Browser desktop notifications. No-op when unsupported or denied.

let asked = false;

export function notifySupported(): boolean {
  return typeof window !== "undefined" && "Notification" in window;
}

export async function ensurePermission(): Promise<NotificationPermission> {
  if (!notifySupported()) return "denied";
  if (Notification.permission !== "default") return Notification.permission;
  if (asked) return Notification.permission;
  asked = true;
  try { return await Notification.requestPermission(); } catch { return "denied"; }
}

export function notify(title: string, opts: NotificationOptions & { onClick?: () => void } = {}): void {
  if (!notifySupported() || Notification.permission !== "granted") return;
  // Only show when document is hidden — otherwise the in-app UI already shows it.
  if (typeof document !== "undefined" && document.visibilityState === "visible") return;
  try {
    const { onClick, ...rest } = opts;
    const n = new Notification(title, rest);
    if (onClick) n.onclick = () => { try { window.focus(); } catch {} onClick(); n.close(); };
  } catch { /* tolerate */ }
}
