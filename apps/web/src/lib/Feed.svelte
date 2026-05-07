<script lang="ts">
  import { onMount } from "svelte";
  import type { FeedResponse, FeedItem } from "@vb/schema";
  import { api } from "./api";
  import PostCard from "./PostCard.svelte";
  import Button from "./Button.svelte";
  import Loader from "./Loader.svelte";

  export let endpoint: string;
  export let readOnly = false;

  let items: FeedItem[] = [];
  let cursor: string | null = null;
  let loading = false;
  let done = false;
  let error: string | null = null;

  async function loadMore() {
    if (loading || done) return;
    loading = true;
    try {
      const q = cursor ? `?cursor=${encodeURIComponent(cursor)}` : "";
      const r = await api<FeedResponse>(`${endpoint}${q}`);
      items = [...items, ...r.items];
      cursor = r.cursor;
      if (!cursor) done = true;
    } catch (e) {
      error = (e as Error).message;
    } finally {
      loading = false;
    }
  }

  onMount(loadMore);
</script>

<div class="feed">
  {#each items as item (item.id)}
    <PostCard {item} {readOnly} />
  {/each}

  {#if loading}
    <Loader block />
  {/if}

  {#if !loading && !done && items.length > 0}
    <div class="more">
      <Button variant="ghost" size="sm" on:click={loadMore}>Load more →</Button>
    </div>
  {/if}

  {#if done && items.length > 0}
    <div class="end">
      <span class="rule"></span>
      <span class="lab">— End of feed —</span>
      <span class="rule"></span>
    </div>
  {/if}

  {#if done && items.length === 0}
    <div class="empty">
      <p class="line">Your feed is empty.</p>
      <p class="hint">You haven't curated your network yet.</p>
      <a class="cta" href="/explore">→ Explore curators</a>
    </div>
  {/if}

  {#if error}<p class="err">▲ {error}</p>{/if}
</div>

<style>
  .feed {
    width: 100%;
  }

  .more {
    padding: 18px 0;
    border-top: 1px solid var(--vb-rule);
    display: flex;
    justify-content: center;
  }

  .end {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 36px 0;
  }
  .end .rule { flex: 1; height: 1px; background: var(--vb-rule); }
  .end .lab {
    font-family: var(--vb-font-mono);
    font-size: 0.66rem;
    letter-spacing: var(--vb-track-wider);
    text-transform: uppercase;
    color: var(--vb-mute);
  }

  .empty {
    padding: 60px 0;
    text-align: left;
    border-top: 1px solid var(--vb-rule);
  }
  .empty .line {
    margin: 0;
    font-family: var(--vb-font-display);
    font-size: var(--vb-step-3);

    line-height: 1.1;
    letter-spacing: var(--vb-track-snug);
    color: var(--vb-ink);
  }
  .empty .hint {
    margin: 8px 0 24px;
    font-family: var(--vb-font-mono);
    font-size: 0.7rem;
    letter-spacing: var(--vb-track-wider);
    text-transform: uppercase;
    color: var(--vb-mute);
  }
  .empty .cta {
    display: inline-block;
    padding: 10px 0;
    border-bottom: 1px solid var(--vb-accent);
    font-family: var(--vb-font-mono);
    font-size: 0.72rem;
    letter-spacing: var(--vb-track-wider);
    text-transform: uppercase;
    color: var(--vb-accent);
    text-decoration: none;
  }

  .err {
    margin: 24px 0;
    font-family: var(--vb-font-mono);
    font-size: 0.72rem;
    letter-spacing: var(--vb-track-wide);
    color: var(--vb-danger);
  }
</style>
