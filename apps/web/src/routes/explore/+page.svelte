<script lang="ts">
  import { onMount } from "svelte";
  import { api } from "$lib/api";
  import { me } from "$lib/session";
  import Feed from "$lib/Feed.svelte";
  import Avatar from "$lib/Avatar.svelte";
  import { relativeTime } from "$lib/time";

  interface Curator { id: string; handle: string; displayName: string; bio: string; followingCount: number }
  interface Lens { id: string; handle: string; displayName: string; avatarUrl: string | null; savedAt: number }
  interface Hop { handle: string; displayName: string; avatarUrl: string | null; lastAt: number; count: number }
  interface FollowedTag { tag: string }

  let curators: Curator[] = [];
  let lenses: Lens[] = [];
  let hops: Hop[] = [];
  let myTags: FollowedTag[] = [];
  let topTags: { tag: string; count: number }[] = [];
  let tab: "curators" | "firehose" | "saved" | "hops" | "tags" = "curators";

  onMount(async () => {
    const [c, t] = await Promise.all([
      api<{ curators: Curator[] }>("/discover/curators"),
      api<{ tags: { tag: string; count: number }[] }>("/tags"),
    ]);
    curators = c.curators;
    topTags = t.tags;
    if ($me) {
      try {
        const [l, h, mt] = await Promise.all([
          api<{ lenses: Lens[] }>("/me/lenses"),
          api<{ hops: Hop[] }>("/me/hops"),
          api<{ tags: FollowedTag[] }>("/me/tags"),
        ]);
        lenses = l.lenses; hops = h.hops; myTags = mt.tags;
      } catch { /* ignore */ }
    }
  });

  const followedSet = (() => new Set<string>())();
  $: followedTagSet = new Set(myTags.map((t) => t.tag));

  async function followTag(tag: string) {
    await api(`/tags/${tag}/follow`, { method: "POST" });
    myTags = [...myTags, { tag }];
  }
  async function unfollowTag(tag: string) {
    await api(`/tags/${tag}/follow`, { method: "DELETE" });
    myTags = myTags.filter((t) => t.tag !== tag);
  }
</script>

<section class="wrap">
  <h2>explore</h2>
  <p class="hint">No algorithm. Discover by hopping into someone's network.</p>

  <div class="tabs">
    <button class:active={tab === "curators"} on:click={() => (tab = "curators")}>curators</button>
    <button class:active={tab === "firehose"} on:click={() => (tab = "firehose")}>firehose</button>
    <button class:active={tab === "tags"} on:click={() => (tab = "tags")}>tags</button>
    {#if $me}
      <button class:active={tab === "saved"} on:click={() => (tab = "saved")}>saved</button>
      <button class:active={tab === "hops"} on:click={() => (tab = "hops")}>hops</button>
    {/if}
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
      {/each}
    </ul>
  {:else if tab === "firehose"}
    <Feed endpoint="/discover/posts" />
  {:else if tab === "tags"}
    <div class="taglist">
      {#each topTags as t (t.tag)}
        <a href="/t/{t.tag}" class="chip">#{t.tag} <span>{t.count}</span></a>
        {#if $me}
          <button class="follow-tag" on:click={() => followedTagSet.has(t.tag) ? unfollowTag(t.tag) : followTag(t.tag)}>
            {followedTagSet.has(t.tag) ? "✓" : "+"}
          </button>
        {/if}
      {/each}
    </div>
  {:else if tab === "saved"}
    {#if lenses.length}
      <ul class="curators">
        {#each lenses as l (l.id)}
          <li>
            <Avatar url={l.avatarUrl} handle={l.handle} size={40} />
            <div>
              <a href="/u/{l.handle}"><strong>{l.displayName}</strong> <span>@{l.handle}</span></a>
              <p class="meta">saved {relativeTime(l.savedAt)} ago</p>
            </div>
            <a class="hop" href="/u/{l.handle}/lens">🔭 hop</a>
          </li>
        {/each}
      </ul>
    {:else}
      <p class="hint">no saved lenses yet. visit a profile and tap "★ save lens"</p>
    {/if}
  {:else if tab === "hops"}
    {#if hops.length}
      <ul class="curators">
        {#each hops as h}
          <li>
            <Avatar url={h.avatarUrl} handle={h.handle} size={40} />
            <div>
              <a href="/u/{h.handle}"><strong>{h.displayName}</strong> <span>@{h.handle}</span></a>
              <p class="meta">hopped {h.count}× — last {relativeTime(h.lastAt)}</p>
            </div>
            <a class="hop" href="/u/{h.handle}/lens">🔭 again</a>
          </li>
        {/each}
      </ul>
    {:else}
      <p class="hint">you haven't hopped any lenses yet</p>
    {/if}
  {/if}
</section>

<style>
  .wrap { max-width: 600px; margin: 20px auto; padding: 0 16px; }
  .hint { color: #8a7ea4; }
  .tabs { display: flex; gap: 8px; margin: 16px 0; flex-wrap: wrap; }
  .tabs button {
    padding: 8px 14px; background: #1a0e2e; border: 1px solid #3a2960;
    color: #c4b8de; border-radius: 999px; cursor: pointer;
  }
  .tabs .active { background: #6c3fc1; color: white; border-color: #6c3fc1; }
  .curators { list-style: none; padding: 0; margin: 0; }
  .curators li {
    display: flex; gap: 12px; align-items: center;
    padding: 14px; background: #1a0e2e; border: 1px solid #2a1d44;
    border-radius: 12px; margin-bottom: 10px;
  }
  .curators li > div { flex: 1; min-width: 0; }
  .curators a { color: inherit; text-decoration: none; }
  .curators span { color: #8a7ea4; }
  .bio { margin: 4px 0; color: #c4b8de; font-size: 0.9em; }
  .meta { margin: 0; color: #8a7ea4; font-size: 0.85em; }
  .hop { background: #2a1d44; padding: 8px 14px; border-radius: 999px; border: 1px solid #3a2960; color: white !important; flex-shrink: 0; }
  .taglist { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
  .chip {
    background: #2a1d44; padding: 6px 12px; border-radius: 999px;
    color: #ece6f4; text-decoration: none; border: 1px solid #3a2960;
  }
  .chip span { color: #8a7ea4; margin-left: 6px; }
  .follow-tag {
    background: transparent; border: 1px dashed #6c3fc1; color: #c4a3ff;
    width: 28px; height: 28px; border-radius: 50%; cursor: pointer; padding: 0;
  }
</style>
