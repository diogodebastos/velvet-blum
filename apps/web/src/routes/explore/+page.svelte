<script lang="ts">
  import { onMount } from "svelte";
  import { api } from "$lib/api";
  import Feed from "$lib/Feed.svelte";

  interface Curator {
    id: string; handle: string; displayName: string; bio: string; followingCount: number;
  }
  let curators: Curator[] = [];
  let tab: "firehose" | "curators" = "curators";

  onMount(async () => {
    const r = await api<{ curators: Curator[] }>("/discover/curators");
    curators = r.curators;
  });
</script>

<section class="wrap">
  <h2>explore</h2>
  <p class="hint">No algorithm. Discover by hopping into someone's network.</p>

  <div class="tabs">
    <button class:active={tab === "curators"} on:click={() => (tab = "curators")}>curators</button>
    <button class:active={tab === "firehose"} on:click={() => (tab = "firehose")}>firehose</button>
  </div>

  {#if tab === "curators"}
    <ul class="curators">
      {#each curators as c (c.id)}
        <li>
          <div>
            <a href="/u/{c.handle}"><strong>{c.displayName}</strong> <span>@{c.handle}</span></a>
            <p class="bio">{c.bio || "—"}</p>
            <p class="meta">curates {c.followingCount} accounts</p>
          </div>
          <a class="hop" href="/u/{c.handle}/lens">🔭 hop</a>
        </li>
      {:else}
        <li class="empty">no users yet</li>
      {/each}
    </ul>
  {:else}
    <Feed endpoint="/discover/posts" />
  {/if}
</section>

<style>
  .wrap { max-width: 600px; margin: 20px auto; padding: 0 16px; }
  .hint { color: #8a7ea4; }
  .tabs { display: flex; gap: 8px; margin: 16px 0; }
  .tabs button {
    flex: 1; padding: 10px; background: #1a0e2e; border: 1px solid #3a2960;
    color: #c4b8de; border-radius: 8px; cursor: pointer;
  }
  .tabs .active { background: #6c3fc1; color: white; border-color: #6c3fc1; }
  .curators { list-style: none; padding: 0; margin: 0; }
  .curators li {
    display: flex; gap: 12px; align-items: center;
    padding: 14px; background: #1a0e2e; border: 1px solid #2a1d44;
    border-radius: 12px; margin-bottom: 10px;
  }
  .curators li > div { flex: 1; }
  .curators a { color: inherit; text-decoration: none; }
  .curators span { color: #8a7ea4; }
  .bio { margin: 4px 0; color: #c4b8de; font-size: 0.9em; }
  .meta { margin: 0; color: #8a7ea4; font-size: 0.85em; }
  .hop { background: #2a1d44; padding: 8px 14px; border-radius: 999px; border: 1px solid #3a2960; color: white !important; }
  .empty { color: #8a7ea4; text-align: center; padding: 40px; }
</style>
