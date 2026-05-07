<script lang="ts">
  import { onMount } from "svelte";
  import type { FeedResponse, FeedItem } from "@vb/schema";
  import { api } from "./api";
  import PostCard from "./PostCard.svelte";
  import Button from "./Button.svelte";
  import Loader from "./Loader.svelte";
  import Avatar from "./Avatar.svelte";

  export let endpoint: string;
  export let readOnly = false;

  type Curator = { id: string; handle: string; displayName: string; bio: string; avatarUrl?: string | null };

  let items: FeedItem[] = [];
  let cursor: string | null = null;
  let loading = false;
  let done = false;
  let error: string | null = null;
  let suggestions: Curator[] = [];

  $: isHomeFeed = endpoint === "/feed";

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

  async function loadSuggestions() {
    try {
      const r = await api<{ curators: Curator[] }>("/discover/curators");
      suggestions = r.curators.slice(0, 4);
    } catch { /* ignore */ }
  }

  onMount(loadMore);
  $: if (done && items.length === 0 && isHomeFeed && suggestions.length === 0) loadSuggestions();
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
      <span class="end-num">{items.length.toString().padStart(2, '0')}</span>
      <span class="end-lab">posts · you're caught up</span>
      <span class="rule"></span>
    </div>
  {/if}

  {#if done && items.length === 0}
    {#if isHomeFeed}
      <div class="empty">
        <p class="line">Your feed is empty.</p>
        <p class="hint">You haven't curated your network yet — start with a few of these.</p>
        {#if suggestions.length}
          <ul class="suggest">
            {#each suggestions as c (c.id)}
              <li>
                <Avatar url={c.avatarUrl ?? null} handle={c.handle} size={44} ring="rule" />
                <div class="who">
                  <a href="/u/{c.handle}" class="name-link">
                    <span class="name">{c.displayName}</span>
                    <span class="handle">@{c.handle}</span>
                  </a>
                  {#if c.bio}<p class="bio">{c.bio}</p>{/if}
                </div>
                <a class="lens" href="/u/{c.handle}/lens">↗ Lens</a>
              </li>
            {/each}
          </ul>
        {/if}
        <a class="cta" href="/explore">→ Explore all curators</a>
      </div>
    {:else}
      <div class="empty">
        <p class="line">Nothing here.</p>
      </div>
    {/if}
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
    align-items: baseline;
    gap: 12px;
    padding: 36px 0;
    border-top: 1px solid var(--vb-rule);
    margin-top: 4px;
  }
  .end .rule { flex: 1; height: 1px; background: var(--vb-rule); align-self: center; }
  .end .end-num {
    font-family: var(--vb-font-mono);
    font-variant-numeric: tabular-nums;
    font-size: 0.9rem;
    color: var(--vb-accent);
    font-weight: 600;
  }
  .end .end-lab {
    font-family: var(--vb-font-mono);
    font-size: 0.66rem;
    letter-spacing: var(--vb-track-wider);
    text-transform: uppercase;
    color: var(--vb-mute);
  }

  .empty {
    padding: 48px 0;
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

  .suggest {
    list-style: none;
    padding: 0;
    margin: 0 0 28px;
    border-top: 1px solid var(--vb-rule);
  }
  .suggest li {
    display: grid;
    grid-template-columns: auto 1fr auto;
    gap: 16px;
    align-items: center;
    padding: 16px 0;
    border-bottom: 1px solid var(--vb-rule);
  }
  .suggest .who { min-width: 0; display: flex; flex-direction: column; gap: 4px; }
  .suggest .name-link {
    display: flex; align-items: baseline; gap: 10px;
    text-decoration: none; color: inherit;
  }
  .suggest .name {
    font-family: var(--vb-font-display);
    font-size: var(--vb-step-1);
    color: var(--vb-ink);
    line-height: 1.1;
  }
  .suggest .name-link:hover .name { color: var(--vb-accent); }
  .suggest .handle {
    font-family: var(--vb-font-mono);
    font-size: 0.7rem;
    letter-spacing: var(--vb-track-wide);
    text-transform: uppercase;
    color: var(--vb-mute);
  }
  .suggest .bio {
    margin: 0;
    color: var(--vb-ink-soft);
    font-size: 0.92rem;
    line-height: 1.45;
    max-width: 56ch;
    overflow: hidden;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
  }
  .suggest .lens {
    color: var(--vb-accent);
    font-family: var(--vb-font-mono);
    font-size: 0.7rem;
    letter-spacing: var(--vb-track-wider);
    text-transform: uppercase;
    text-decoration: none;
    border-bottom: 1px solid var(--vb-rule);
    padding-bottom: 2px;
    white-space: nowrap;
    transition: border-color var(--vb-dur-fast) var(--vb-ease);
  }
  .suggest .lens:hover { border-bottom-color: var(--vb-accent); }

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
