export function renderBody(text: string): string {
  if (!text) return "";
  const escaped = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  return escaped
    .replace(
      /(^|[^A-Za-z0-9_])@([a-z0-9_]{2,32})/gi,
      (_m, lead, h) => `${lead}<a href="/u/${h.toLowerCase()}" class="mention">@${h}</a>`,
    )
    .replace(
      /#([a-z0-9_]{2,32})/gi,
      (_m, t) => `<a href="/t/${t.toLowerCase()}" class="tag">#${t}</a>`,
    );
}
