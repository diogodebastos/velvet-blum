export function relativeTime(epochSeconds: number, nowMs = Date.now()): string {
  const deltaSec = Math.max(0, Math.floor(nowMs / 1000 - epochSeconds));
  if (deltaSec < 60) return "just now";
  if (deltaSec < 3600) return `${Math.floor(deltaSec / 60)}m`;
  if (deltaSec < 86400) return `${Math.floor(deltaSec / 3600)}h`;
  if (deltaSec < 86400 * 7) return `${Math.floor(deltaSec / 86400)}d`;
  if (deltaSec < 86400 * 30) return `${Math.floor(deltaSec / (86400 * 7))}w`;
  const d = new Date(epochSeconds * 1000);
  const sameYear = d.getFullYear() === new Date(nowMs).getFullYear();
  return sameYear
    ? d.toLocaleDateString(undefined, { month: "short", day: "numeric" })
    : d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}
