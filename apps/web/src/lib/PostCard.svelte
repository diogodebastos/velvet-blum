<script lang="ts">
  import type { FeedItem } from "@vb/schema";
  import { api } from "./api";
  import { me } from "./session";
  import Avatar from "./Avatar.svelte";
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

  $: isOwn = $me?.id === item.authorId;
</script>

{#if !deleted}
<article class="card">
  <header>
    <a href="/u/{item.authorHandle}" class="author">
      <Avatar url={item.authorAvatarUrl} handle={item.authorHandle} size={36} />
      <div>
        <strong>{item.authorDisplayName}</strong>
        <span class="handle">@{item.authorHandle}</span>
      </div>
    </a>
    <time class="ts" title={new Date(item.createdAt * 1000).toLocaleString()}>
      {relativeTime(item.createdAt)}{#if item.editedAt}<span class="edited"> · edited</span>{/if}
    </time>
    {#if readOnly}
      <button class="mini" on:click={followAuthor} disabled={followed}>
        {followed ? "✓" : "+ follow"}
      </button>
    {:else}
      <button class="dots" on:click={() => menuOpen = !menuOpen} aria-label="more">⋯</button>
      {#if menuOpen}
        <div class="menu">
          {#if isOwn}
            <button on:click={() => { editing = true; menuOpen = false; }}>edit</button>
            <button on:click={del} class="danger">delete</button>
          {:else}
            <button on:click={report}>report</button>
          {/if}
        </div>
      {/if}
    {/if}
  </header>

  {#if item.kind === "photo" && item.mediaUrl}
    <img src={item.mediaUrl} alt="" loading="lazy" />
  {:else if item.kind === "video"}
    {#if item.streamUid}
      <iframe
        src="https://customer-x.cloudflarestream.com/{item.streamUid}/iframe"
        allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture;"
        allowfullscreen title="video"
      ></iframe>
    {:else if item.mediaUrl}
      <video src={item.mediaUrl} controls preload="metadata"></video>
    {/if}
  {/if}

  {#if editing}
    <textarea bind:value={editBody} rows="4"></textarea>
    <div class="edit-actions">
      <button on:click={() => { editing = false; editBody = item.body; }}>cancel</button>
      <button on:click={saveEdit} class="primary">save</button>
    </div>
  {:else if item.body}
    <p class="body">{@html renderBody(item.body)}</p>
  {/if}

  <footer>
    {#each ["like", "fire", "eyes"] as kind}
      <button
        class="react"
        class:active={myReactions.has(kind)}
        class:disabled={readOnly}
        title={readOnly ? "read-only in lens view" : ""}
        on:click={() => react(kind)}
      >
        {#if kind === "like"}♥{:else if kind === "fire"}🔥{:else}👀{/if}
        <span class="count">{counts[kind] ?? 0}</span>
      </button>
    {/each}
    <a class="comments" href="/p/{item.id}">💬 {item.commentCount}</a>
  </footer>
</article>
{/if}

<style>
  .card {
    background: #1a0e2e;
    border: 1px solid #2a1d44;
    border-radius: 12px;
    padding: 14px;
    margin-bottom: 14px;
    color: #ece6f4;
    position: relative;
  }
  header { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; }
  .author { display: flex; align-items: center; gap: 10px; color: inherit; text-decoration: none; flex: 1; min-width: 0; }
  .author > div { min-width: 0; overflow: hidden; }
  .author strong { display: block; line-height: 1.2; }
  .handle { color: #8a7ea4; font-size: 0.85em; }
  .ts { color: #8a7ea4; font-size: 0.85em; }
  .edited { color: #8a7ea4; }
  img, video, iframe {
    width: 100%; max-height: 70vh; object-fit: cover;
    border-radius: 8px; display: block; aspect-ratio: 16 / 10;
  }
  .body { margin: 10px 0 0; line-height: 1.45; word-wrap: break-word; }
  footer { display: flex; gap: 10px; margin-top: 12px; align-items: center; }
  .react, .mini, .dots {
    background: #2a1d44; border: 1px solid #3a2960; color: inherit;
    padding: 6px 10px; border-radius: 999px; cursor: pointer; font: inherit;
  }
  .react.active { background: #6c3fc1; border-color: #6c3fc1; }
  .react.disabled { opacity: 0.45; cursor: not-allowed; }
  .count { margin-left: 4px; color: #c4b8de; }
  .comments { margin-left: auto; color: #c4b8de; text-decoration: none; }
  .body :global(.tag) { color: #c4a3ff; text-decoration: none; }
  .body :global(.tag:hover) { text-decoration: underline; }
  .dots { padding: 4px 10px; }
  .menu {
    position: absolute; top: 44px; right: 14px; z-index: 10;
    background: #2a1d44; border: 1px solid #3a2960; border-radius: 8px;
    padding: 4px; display: flex; flex-direction: column; min-width: 120px;
  }
  .menu button {
    background: transparent; border: 0; color: #ece6f4; padding: 8px 12px;
    text-align: left; cursor: pointer; border-radius: 4px; font: inherit;
  }
  .menu button:hover { background: #3a2960; }
  .menu .danger { color: #ff8aa3; }
  textarea { width: 100%; box-sizing: border-box; padding: 10px; background: #0e0716; color: white; border: 1px solid #3a2960; border-radius: 8px; font: inherit; }
  .edit-actions { display: flex; gap: 8px; justify-content: flex-end; margin-top: 8px; }
  .edit-actions button { background: #2a1d44; color: white; border: 0; padding: 8px 14px; border-radius: 6px; cursor: pointer; }
  .edit-actions .primary { background: #6c3fc1; }
</style>
