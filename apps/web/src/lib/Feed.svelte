<script lang="ts">
  import { onMount } from "svelte";
  import type { FeedResponse, FeedItem } from "@vb/schema";
  import { api } from "./api";
  import PostCard from "./PostCard.svelte";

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
  {#if !done}
    <button class="load" on:click={loadMore} disabled={loading}>
      {loading ? "loading…" : "load more"}
    </button>
  {:else if items.length === 0}
    <div class="empty">
      <p>Your feed is empty — you haven't curated your network yet.</p>
      <a class="cta" href="/explore">→ explore curators</a>
    </div>
  {/if}
  {#if error}<p class="err">{error}</p>{/if}
</div>

<style>
  .feed { max-width: 600px; margin: 0 auto; padding: 16px; }
  .load { width: 100%; padding: 12px; background: #2a1d44; color: #ece6f4; border: 0; border-radius: 8px; cursor: pointer; }
  .empty { text-align: center; color: #8a7ea4; padding: 40px 16px; }
  .empty .cta { display: inline-block; margin-top: 16px; padding: 10px 20px; background: #6c3fc1; color: white; border-radius: 999px; text-decoration: none; }
  .err { color: #ff8aa3; }
</style>
