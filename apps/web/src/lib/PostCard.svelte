<script lang="ts">
  import type { FeedItem } from "@vb/schema";
  import { api } from "./api";
  import { me } from "./session";
  import Avatar from "./Avatar.svelte";
  import Button from "./Button.svelte";
  import { relativeTime } from "./time";

  export let item: FeedItem;
  export let readOnly = false;
  export let onDeleted: ((id: string) => void) | null = null;

  let counts = { ...item.reactionCounts };
  let myReactions = new Set(item.myReactions ?? []);
  let busy = false;
  let menuOpen = false;
  let editing = false;
  let editBody = item.body;
  let followed = false;
  let deleted = false;

  async function react(kind: string) {
    if (readOnly || busy) return;
    busy = true;
    try {
      const r = await api<{ state: "added" | "removed" }>(`/posts/${item.id}/react`, {
        method: "POST",
        body: JSON.stringify({ kind }),
      });
      const delta = r.state === "added" ? 1 : -1;
      counts = { ...counts, [kind]: Math.max(0, (counts[kind] ?? 0) + delta) };
      if (r.state === "added") myReactions.add(kind); else myReactions.delete(kind);
      myReactions = new Set(myReactions);
    } finally {
      busy = false;
    }
  }

  async function followAuthor() {
    await api(`/follow/${item.authorHandle}`, { method: "POST" });
    followed = true;
  }

  async function saveEdit() {
    await api(`/posts/${item.id}`, { method: "PATCH", body: JSON.stringify({ body: editBody }) });
    item.body = editBody;
    item.editedAt = Math.floor(Date.now() / 1000);
    editing = false;
  }

  async function del() {
    if (!confirm("Delete this post?")) return;
    await api(`/posts/${item.id}`, { method: "DELETE" });
    deleted = true;
    onDeleted?.(item.id);
  }

  async function report() {
    const reason = prompt("Why are you reporting this post?");
    if (!reason) return;
    await api("/report", {
      method: "POST",
      body: JSON.stringify({ targetKind: "post", targetId: item.id, reason }),
    });
    alert("reported. thanks.");
    menuOpen = false;
  }

  function renderBody(text: string): string {
    const escaped = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    return escaped.replace(/#([a-z0-9_]{2,32})/gi, (_, t) => `<a href="/t/${t.toLowerCase()}" class="tag">#${t}</a>`);
  }

  const reactionGlyph: Record<string, string> = { like: '♡', fire: '△', eyes: '◎' };
  const reactionLabel: Record<string, string> = { like: 'like', fire: 'fire', eyes: 'seen' };
  $: isOwn = $me?.id === item.authorId;
</script>

{#if !deleted}
<article class="card">
  <span class="edge" aria-hidden="true"></span>

  <header>
    <a href="/u/{item.authorHandle}" class="author">
      <Avatar url={item.authorAvatarUrl} handle={item.authorHandle} size={40} ring="rule" />
      <span class="who">
        <span class="name">{item.authorDisplayName}</span>
        <span class="line">
          <span class="handle">@{item.authorHandle}</span>
          <span class="dot">·</span>
          <time class="ts" title={new Date(item.createdAt * 1000).toLocaleString()}>
            {relativeTime(item.createdAt)}{#if item.editedAt}<span class="edited"> · edited</span>{/if}
          </time>
        </span>
      </span>
    </a>
    {#if readOnly}
      <button class="follow" on:click={followAuthor} disabled={followed}>
        {followed ? '✓ following' : '+ follow'}
      </button>
    {:else}
      <button class="dots" on:click={() => menuOpen = !menuOpen} aria-label="more">⋯</button>
      {#if menuOpen}
        <div class="menu">
          {#if isOwn}
            <button on:click={() => { editing = true; menuOpen = false; }}>Edit</button>
            <button on:click={del} class="danger">Delete</button>
          {:else}
            <button on:click={report}>Report</button>
          {/if}
        </div>
      {/if}
    {/if}
  </header>

  {#if item.kind === "photo" && item.mediaUrl}
    <figure class="media">
      <span class="tick tl"></span><span class="tick tr"></span>
      <span class="tick bl"></span><span class="tick br"></span>
      <img src={item.mediaUrl} alt="" loading="lazy" />
    </figure>
  {:else if item.kind === "video"}
    <figure class="media">
      <span class="tick tl"></span><span class="tick tr"></span>
      <span class="tick bl"></span><span class="tick br"></span>
      {#if item.streamUid}
        <iframe
          src="https://customer-x.cloudflarestream.com/{item.streamUid}/iframe"
          allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture;"
          allowfullscreen title="video"
        ></iframe>
      {:else if item.mediaUrl}
        <video src={item.mediaUrl} controls preload="metadata"></video>
      {/if}
    </figure>
  {/if}

  {#if editing}
    <textarea bind:value={editBody} rows="4"></textarea>
    <div class="edit-actions">
      <Button variant="ghost" size="sm" on:click={() => { editing = false; editBody = item.body; }}>Cancel</Button>
      <Button variant="primary" size="sm" on:click={saveEdit}>Save</Button>
    </div>
  {:else if item.body}
    <p class="body">{@html renderBody(item.body)}</p>
  {/if}

  <footer>
    <div class="reactions">
      {#each ["like", "fire", "eyes"] as kind}
        <button
          class="react"
          class:active={myReactions.has(kind)}
          class:disabled={readOnly}
          title={readOnly ? "Read-only in lens view" : reactionLabel[kind]}
          on:click={() => react(kind)}
        >
          <span class="glyph">{reactionGlyph[kind]}</span>
          <span class="count">{(counts[kind] ?? 0).toString().padStart(2, '0')}</span>
        </button>
      {/each}
    </div>
    <a class="comments" href="/p/{item.id}">
      <span class="cm-mark">↳</span>
      <span class="cm-num">{item.commentCount}</span>
      <span class="cm-lab">comments</span>
    </a>
  </footer>
</article>
{/if}

<style>
  .card {
    position: relative;
    padding: 22px 0 24px;
    border-top: 1px solid var(--vb-rule);
    color: var(--vb-ink);
  }
  .edge {
    position: absolute;
    top: -1px;
    left: 0;
    width: 32px;
    height: 1px;
    background: var(--vb-accent);
    transform-origin: left;
    transition: width var(--vb-dur-base) var(--vb-ease-out);
  }
  .card:hover .edge { width: 96px; }

  header { display: flex; align-items: flex-start; gap: 14px; margin-bottom: 14px; }
  .author { display: flex; align-items: center; gap: 12px; color: inherit; text-decoration: none; flex: 1; min-width: 0; }
  .who { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
  .name {
    font-family: var(--vb-font-display);
    font-size: 1.06rem;
    font-style: italic;
    line-height: 1.1;
    letter-spacing: var(--vb-track-snug);
  }
  .line {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font-family: var(--vb-font-mono);
    font-size: 0.7rem;
    letter-spacing: var(--vb-track-wide);
    text-transform: uppercase;
    color: var(--vb-mute);
  }
  .handle { color: var(--vb-ink-soft); }
  .author:hover .name { color: var(--vb-accent); }
  .ts { color: var(--vb-mute); }
  .edited { color: var(--vb-mute-soft); }
  .dot { color: var(--vb-mute-soft); }

  .follow {
    align-self: center;
    padding: 6px 10px;
    border: 1px solid var(--vb-rule);
    background: transparent;
    color: var(--vb-ink);
    font-family: var(--vb-font-mono);
    font-size: 0.66rem;
    letter-spacing: var(--vb-track-wider);
    text-transform: uppercase;
    cursor: pointer;
    transition: border-color var(--vb-dur-fast) var(--vb-ease), color var(--vb-dur-fast) var(--vb-ease);
  }
  .follow:hover:not(:disabled) { border-color: var(--vb-accent); color: var(--vb-accent); }
  .follow:disabled { color: var(--vb-mute); }

  .dots {
    align-self: center;
    width: 28px; height: 28px;
    color: var(--vb-mute);
    font-size: 1.1rem;
    line-height: 1;
    cursor: pointer;
  }
  .dots:hover { color: var(--vb-ink); }

  .media {
    position: relative;
    margin: 0 0 14px;
    padding: 8px;
    border: 1px solid var(--vb-rule);
  }
  .media .tick {
    position: absolute;
    width: 10px; height: 10px;
    border: 1px solid var(--vb-accent);
  }
  .media .tl { top: -1px; left: -1px; border-right: 0; border-bottom: 0; }
  .media .tr { top: -1px; right: -1px; border-left: 0; border-bottom: 0; }
  .media .bl { bottom: -1px; left: -1px; border-right: 0; border-top: 0; }
  .media .br { bottom: -1px; right: -1px; border-left: 0; border-top: 0; }
  img, video, iframe {
    width: 100%;
    max-height: 70vh;
    object-fit: cover;
    display: block;
    aspect-ratio: 16 / 10;
  }

  .body {
    margin: 0;
    font-family: var(--vb-font-body);
    font-size: var(--vb-step-1);
    line-height: 1.55;
    word-wrap: break-word;
    color: var(--vb-ink);
  }
  .body :global(.tag) {
    color: var(--vb-accent);
    font-family: var(--vb-font-mono);
    font-size: 0.85em;
    letter-spacing: var(--vb-track-snug);
    text-decoration: none;
    border-bottom: 1px solid transparent;
    transition: border-color var(--vb-dur-fast) var(--vb-ease);
  }
  .body :global(.tag:hover) { border-bottom-color: var(--vb-accent); }

  footer {
    display: flex;
    align-items: center;
    gap: 18px;
    margin-top: 18px;
  }
  .reactions { display: flex; gap: 14px; }
  .react {
    display: inline-flex;
    align-items: baseline;
    gap: 6px;
    padding: 4px 0;
    color: var(--vb-mute);
    font-family: var(--vb-font-mono);
    font-size: 0.78rem;
    letter-spacing: var(--vb-track-snug);
    cursor: pointer;
    border-bottom: 1px solid transparent;
    transition: color var(--vb-dur-fast) var(--vb-ease), border-color var(--vb-dur-fast) var(--vb-ease);
  }
  .react .glyph { font-size: 0.92rem; line-height: 1; }
  .react .count { color: var(--vb-mute); font-variant-numeric: tabular-nums; }
  .react:hover:not(.disabled) { color: var(--vb-ink); }
  .react.active {
    color: var(--vb-accent);
    border-bottom-color: var(--vb-accent);
  }
  .react.active .count { color: var(--vb-accent); }
  .react.disabled { opacity: 0.5; cursor: not-allowed; }

  .comments {
    margin-left: auto;
    display: inline-flex;
    align-items: baseline;
    gap: 6px;
    color: var(--vb-mute);
    font-family: var(--vb-font-mono);
    font-size: 0.7rem;
    letter-spacing: var(--vb-track-wider);
    text-transform: uppercase;
    text-decoration: none;
    border-bottom: 1px solid transparent;
    transition: color var(--vb-dur-fast) var(--vb-ease), border-color var(--vb-dur-fast) var(--vb-ease);
  }
  .comments:hover { color: var(--vb-ink); border-bottom-color: var(--vb-rule); }
  .cm-mark { color: var(--vb-accent); }
  .cm-num { color: var(--vb-ink); font-variant-numeric: tabular-nums; }

  .menu {
    position: absolute;
    top: 50px; right: 0;
    z-index: 10;
    background: var(--vb-bg-elev);
    border: 1px solid var(--vb-rule);
    padding: 4px;
    display: flex;
    flex-direction: column;
    min-width: 140px;
  }
  .menu button {
    background: transparent;
    border: 0;
    color: var(--vb-ink);
    padding: 9px 12px;
    text-align: left;
    cursor: pointer;
    font-family: var(--vb-font-mono);
    font-size: 0.7rem;
    letter-spacing: var(--vb-track-wider);
    text-transform: uppercase;
  }
  .menu button:hover { background: var(--vb-bg-sink); color: var(--vb-accent); }
  .menu .danger:hover { color: var(--vb-danger); }

  textarea {
    width: 100%;
    box-sizing: border-box;
    padding: 12px;
    background: var(--vb-bg-elev);
    color: var(--vb-ink);
    border: 1px solid var(--vb-rule);
    font: inherit;
    line-height: 1.55;
    resize: vertical;
  }
  textarea:focus { outline: 0; border-color: var(--vb-ink); }
  .edit-actions { display: flex; gap: 8px; justify-content: flex-end; margin-top: 8px; }
</style>
