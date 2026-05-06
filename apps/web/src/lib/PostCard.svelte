<script lang="ts">
  import type { FeedItem } from "@vb/schema";
  import { api } from "./api";

  export let item: FeedItem;
  export let readOnly = false;

  let counts = { ...item.reactionCounts };
  let busy = false;

  async function react(kind: string) {
    if (readOnly || busy) return;
    busy = true;
    try {
      const r = await api<{ state: "added" | "removed" }>(`/posts/${item.id}/react`, {
        method: "POST",
        body: JSON.stringify({ kind }),
      });
      counts = { ...counts, [kind]: (counts[kind] ?? 0) + (r.state === "added" ? 1 : -1) };
    } finally {
      busy = false;
    }
  }

  async function followAuthor() {
    await api(`/follow/${item.authorHandle}`, { method: "POST" });
    followed = true;
  }

  let followed = false;

  function renderBody(text: string): string {
    const escaped = text
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    return escaped.replace(/#([a-z0-9_]{2,32})/gi, (_, t) => `<a href="/t/${t.toLowerCase()}" class="tag">#${t}</a>`);
  }
</script>

<article class="card">
  <header>
    <a href="/u/{item.authorHandle}" class="author">
      <strong>{item.authorDisplayName}</strong>
      <span class="handle">@{item.authorHandle}</span>
    </a>
    {#if readOnly}
      <button class="mini" on:click={followAuthor} disabled={followed}>
        {followed ? "✓ following" : "+ follow"}
      </button>
    {/if}
  </header>

  {#if item.kind === "photo" && item.mediaUrl}
    <img src={item.mediaUrl} alt="" loading="lazy" />
  {:else if item.kind === "video"}
    {#if item.streamUid}
      <iframe
        src="https://customer-x.cloudflarestream.com/{item.streamUid}/iframe"
        allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture;"
        allowfullscreen
        title="video"
      ></iframe>
    {:else if item.mediaUrl}
      <video src={item.mediaUrl} controls preload="metadata"></video>
    {/if}
  {/if}

  {#if item.body}
    <p class="body">{@html renderBody(item.body)}</p>
  {/if}

  <footer>
    {#each ["like", "fire", "eyes"] as kind}
      <button
        class="react"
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

<style>
  .card {
    background: #1a0e2e;
    border: 1px solid #2a1d44;
    border-radius: 12px;
    padding: 14px;
    margin-bottom: 14px;
    color: #ece6f4;
  }
  header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
  .author { color: inherit; text-decoration: none; }
  .handle { color: #8a7ea4; margin-left: 6px; font-size: 0.9em; }
  img, video, iframe {
    width: 100%; max-height: 70vh; object-fit: cover;
    border-radius: 8px; display: block; aspect-ratio: 16 / 10;
  }
  .body { margin: 10px 0 0; line-height: 1.45; }
  footer { display: flex; gap: 10px; margin-top: 12px; align-items: center; }
  .react, .mini {
    background: #2a1d44; border: 1px solid #3a2960; color: inherit;
    padding: 6px 10px; border-radius: 999px; cursor: pointer; font: inherit;
  }
  .react.disabled { opacity: 0.45; cursor: not-allowed; }
  .count { margin-left: 4px; color: #c4b8de; }
  .comments { margin-left: auto; color: #c4b8de; text-decoration: none; }
  .body :global(.tag) { color: #c4a3ff; text-decoration: none; }
  .body :global(.tag:hover) { text-decoration: underline; }
</style>
