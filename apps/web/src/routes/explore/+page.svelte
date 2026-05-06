<script lang="ts">
  import { onMount } from "svelte";
  import { api } from "$lib/api";
  import { me } from "$lib/session";
  import Feed from "$lib/Feed.svelte";
  import Avatar from "$lib/Avatar.svelte";
  import Button from "$lib/Button.svelte";
  import Tag from "$lib/Tag.svelte";
  import Rule from "$lib/Rule.svelte";
  import MetaLabel from "$lib/MetaLabel.svelte";
  import { relativeTime } from "$lib/time";

  interface Curator { id: string; handle: string; displayName: string; bio: string; followingCount: number; avatarUrl?: string | null }
  interface Lens { id: string; handle: string; displayName: string; avatarUrl: string | null; savedAt: number }
  interface Hop { handle: string; displayName: string; avatarUrl: string | null; lastAt: number; count: number }
  interface FollowedTag { tag: string }

  let curators: Curator[] = [];
  let lenses: Lens[] = [];
  let hops: Hop[] = [];
  let myTags: FollowedTag[] = [];
  let topTags: { tag: string; count: number }[] = [];
  type Tab = "curators" | "firehose" | "saved" | "hops" | "tags";
  let tab: Tab = "curators";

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

  $: followedTagSet = new Set(myTags.map((t) => t.tag));

  async function followTag(tag: string) {
    await api(`/tags/${tag}/follow`, { method: "POST" });
    myTags = [...myTags, { tag }];
  }
  async function unfollowTag(tag: string) {
    await api(`/tags/${tag}/follow`, { method: "DELETE" });
    myTags = myTags.filter((t) => t.tag !== tag);
  }

  const tabs: { id: Tab; label: string; num: string; auth?: boolean }[] = [
    { id: "curators", label: "Curators", num: "01" },
    { id: "firehose", label: "Firehose", num: "02" },
    { id: "tags", label: "Tags", num: "03" },
    { id: "saved", label: "Saved lenses", num: "04", auth: true },
    { id: "hops", label: "Hops", num: "05", auth: true },
  ];
</script>

<section class="vb-shell explore">
  <header class="head">
    <MetaLabel prefix="No. 04">— Discovery</MetaLabel>
    <h1 class="vb-display">
      <span>Explore</span>
      <em>by trust.</em>
    </h1>
    <p class="dek">
      No algorithm sorts this page. Browse curators below, hop into their lens, or wander the firehose. The right account finds you when you visit the right person.
    </p>
  </header>

  <nav class="tabs" aria-label="explore sections">
    {#each tabs as t}
      {#if !t.auth || $me}
        <button class:active={tab === t.id} on:click={() => (tab = t.id)}>
          <span class="num">{t.num}</span>
          <span class="lab">{t.label}</span>
        </button>
      {/if}
    {/each}
  </nav>

  {#if tab === "curators"}
    <Rule label="Curators — recently active" align="left" />
    <ul class="people">
      {#each curators as c (c.id)}
        <li>
          <Avatar url={c.avatarUrl ?? null} handle={c.handle} size={56} ring="rule" />
          <div class="who">
            <a href="/u/{c.handle}" class="name-link">
              <span class="name">{c.displayName}</span>
              <span class="handle">@{c.handle}</span>
            </a>
            <p class="bio">{c.bio || '— No bio.'}</p>
            <span class="stat">Curates <b>{c.followingCount}</b> accounts</span>
          </div>
          <div class="cta">
            <Button variant="ghost" size="sm" href="/u/{c.handle}/lens">↗ Hop</Button>
          </div>
        </li>
      {/each}
    </ul>
  {:else if tab === "firehose"}
    <Rule label="Firehose — every public post, latest first" align="left" />
    <Feed endpoint="/discover/posts" />
  {:else if tab === "tags"}
    <Rule label="Tags — by recent activity" align="left" />
    <div class="taglist">
      {#each topTags as t (t.tag)}
        <span class="tagrow">
          <Tag tag={t.tag} count={t.count} />
          {#if $me}
            <button class="follow-tag" on:click={() => followedTagSet.has(t.tag) ? unfollowTag(t.tag) : followTag(t.tag)} title={followedTagSet.has(t.tag) ? 'Following' : 'Follow tag'}>
              {followedTagSet.has(t.tag) ? '✓' : '+'}
            </button>
          {/if}
        </span>
      {/each}
    </div>
  {:else if tab === "saved"}
    <Rule label="Saved lenses" align="left" />
    {#if lenses.length}
      <ul class="people">
        {#each lenses as l (l.id)}
          <li>
            <Avatar url={l.avatarUrl} handle={l.handle} size={56} ring="rule" />
            <div class="who">
              <a href="/u/{l.handle}" class="name-link">
                <span class="name">{l.displayName}</span>
                <span class="handle">@{l.handle}</span>
              </a>
              <span class="stat">Saved {relativeTime(l.savedAt)}</span>
            </div>
            <div class="cta">
              <Button variant="ghost" size="sm" href="/u/{l.handle}/lens">↗ Hop</Button>
            </div>
          </li>
        {/each}
      </ul>
    {:else}
      <p class="empty">No saved lenses yet. Visit a profile and tap <em>★ Save lens</em>.</p>
    {/if}
  {:else if tab === "hops"}
    <Rule label="Recent hops" align="left" />
    {#if hops.length}
      <ul class="people">
        {#each hops as h}
          <li>
            <Avatar url={h.avatarUrl} handle={h.handle} size={56} ring="rule" />
            <div class="who">
              <a href="/u/{h.handle}" class="name-link">
                <span class="name">{h.displayName}</span>
                <span class="handle">@{h.handle}</span>
              </a>
              <span class="stat">Hopped <b>{h.count}×</b> · last {relativeTime(h.lastAt)}</span>
            </div>
            <div class="cta">
              <Button variant="ghost" size="sm" href="/u/{h.handle}/lens">↗ Again</Button>
            </div>
          </li>
        {/each}
      </ul>
    {:else}
      <p class="empty">You haven't hopped any lenses yet.</p>
    {/if}
  {/if}
</section>

<style>
  .explore { padding-top: var(--vb-space-6); padding-bottom: var(--vb-space-7); }
  .head { display: flex; flex-direction: column; gap: var(--vb-space-3); margin-bottom: var(--vb-space-5); }
  .head h1 {
    margin: 0;
    font-size: clamp(2.6rem, 9vw, var(--vb-step-5));
    line-height: 0.96;
    color: var(--vb-mute);
  }
  .head h1 em { color: var(--vb-ink); font-style: italic; padding-left: 0.18em; }
  .head .dek {
    margin: 0;
    max-width: 60ch;
    color: var(--vb-ink-soft);
    line-height: 1.55;
  }

  .tabs {
    display: flex;
    gap: 0;
    flex-wrap: wrap;
    margin: var(--vb-space-5) 0 var(--vb-space-3);
    border-top: 1px solid var(--vb-rule);
    border-bottom: 1px solid var(--vb-rule);
  }
  .tabs button {
    display: inline-flex;
    align-items: baseline;
    gap: 8px;
    padding: 14px 20px 14px 0;
    margin-right: 24px;
    border: 0;
    background: none;
    color: var(--vb-mute);
    font-family: var(--vb-font-mono);
    font-size: 0.74rem;
    letter-spacing: var(--vb-track-wider);
    text-transform: uppercase;
    cursor: pointer;
    position: relative;
    transition: color var(--vb-dur-fast) var(--vb-ease);
  }
  .tabs button .num { color: var(--vb-mute-soft); }
  .tabs button:hover, .tabs button.active { color: var(--vb-ink); }
  .tabs button.active::after {
    content: '';
    position: absolute;
    left: 0; right: 24px;
    bottom: -1px;
    height: 2px;
    background: var(--vb-accent);
  }

  .people { list-style: none; padding: 0; margin: 0; }
  .people li {
    display: grid;
    grid-template-columns: auto 1fr auto;
    gap: 22px;
    align-items: center;
    padding: 22px 0;
    border-bottom: 1px solid var(--vb-rule);
  }
  .who { min-width: 0; display: flex; flex-direction: column; gap: 6px; }
  .name-link { display: flex; align-items: baseline; gap: 12px; color: inherit; text-decoration: none; }
  .name {
    font-family: var(--vb-font-display);
    font-size: var(--vb-step-3);
    font-style: italic;
    line-height: 1;
    letter-spacing: var(--vb-track-snug);
    color: var(--vb-ink);
  }
  .name-link:hover .name { color: var(--vb-accent); }
  .handle {
    font-family: var(--vb-font-mono);
    font-size: 0.72rem;
    letter-spacing: var(--vb-track-wide);
    text-transform: uppercase;
    color: var(--vb-mute);
  }
  .bio {
    margin: 0;
    color: var(--vb-ink-soft);
    font-size: var(--vb-step-0);
    line-height: 1.5;
    max-width: 56ch;
  }
  .stat {
    font-family: var(--vb-font-mono);
    font-size: 0.7rem;
    letter-spacing: var(--vb-track-wide);
    text-transform: uppercase;
    color: var(--vb-mute);
  }
  .stat b { color: var(--vb-ink); font-weight: 500; }

  .taglist {
    display: flex;
    flex-wrap: wrap;
    gap: 18px 28px;
    padding: var(--vb-space-4) 0;
  }
  .tagrow { display: inline-flex; align-items: center; gap: 8px; }
  .follow-tag {
    width: 22px; height: 22px;
    border: 1px solid var(--vb-rule);
    color: var(--vb-mute);
    font-family: var(--vb-font-mono);
    font-size: 0.8rem;
    line-height: 0.9;
    cursor: pointer;
    padding: 0;
    transition: all var(--vb-dur-fast) var(--vb-ease);
  }
  .follow-tag:hover { border-color: var(--vb-accent); color: var(--vb-accent); }

  .empty {
    padding: var(--vb-space-5) 0;
    color: var(--vb-mute);
    font-family: var(--vb-font-display);
    font-size: var(--vb-step-2);
    font-style: italic;
    line-height: 1.4;
  }
  .empty em { color: var(--vb-accent); }

  @media (max-width: 720px) {
    .people li { grid-template-columns: auto 1fr; }
    .people .cta { grid-column: 1 / -1; justify-self: start; }
  }
</style>
