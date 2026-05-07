<script lang="ts">
  import { onMount } from "svelte";
  import { api } from "$lib/api";
  import { me } from "$lib/session";
  import Feed from "$lib/Feed.svelte";
  import Avatar from "$lib/Avatar.svelte";
  import Button from "$lib/Button.svelte";
  import Rule from "$lib/Rule.svelte";
  import MetaLabel from "$lib/MetaLabel.svelte";
  import { relativeTime } from "$lib/time";

  interface Curator { id: string; handle: string; displayName: string; bio: string; followingCount: number; avatarUrl?: string | null }
  interface Lens { id: string; handle: string; displayName: string; avatarUrl: string | null; savedAt: number }

  let curators: Curator[] = [];
  let lenses: Lens[] = [];
  type Tab = "curators" | "timeline" | "lenses";
  let tab: Tab = "curators";

  onMount(async () => {
    const c = await api<{ curators: Curator[] }>("/discover/curators");
    curators = c.curators;
    if ($me) {
      try {
        const l = await api<{ lenses: Lens[] }>("/me/lenses");
        lenses = l.lenses;
      } catch { /* ignore */ }
    }
  });

  const tabs: { id: Tab; label: string; num: string; auth?: boolean }[] = [
    { id: "curators", label: "Curators", num: "01" },
    { id: "timeline", label: "Timeline", num: "02" },
    { id: "lenses",   label: "My Lenses", num: "03", auth: true },
  ];
</script>

<section class="vb-shell explore">
  <header class="head">
    <MetaLabel prefix="No. 04">— Discovery</MetaLabel>
    <h1 class="vb-display caps">
      Explore<br />by trust.
    </h1>
    <p class="dek">
      No algorithm sorts this page. Browse curators below, lens through their network, or wander the firehose. The right account finds you when you visit the right person.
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
            <Button variant="ghost" size="sm" href="/u/{c.handle}/lens">↗ Lens</Button>
          </div>
        </li>
      {/each}
    </ul>
  {:else if tab === "timeline"}
    <Rule label="Timeline — every public post, latest first" align="left" />
    <Feed endpoint="/discover/posts" />
  {:else if tab === "lenses"}
    <Rule label="My Lenses" align="left" />
    {#if lenses.length}
      <ul class="people">
        {#each lenses as l (l.id)}
          <li>
            <Avatar url={l.avatarUrl} handle={l.handle} size={56} ring="rule" />
            <div class="who">
              <a href="/u/{l.handle}/lens" class="name-link">
                <span class="name">{l.displayName}</span>
                <span class="handle">@{l.handle}</span>
              </a>
              <span class="stat">Saved {relativeTime(l.savedAt)}</span>
            </div>
            <div class="cta">
              <Button variant="ghost" size="sm" href="/u/{l.handle}/lens">↗ Lens</Button>
            </div>
          </li>
        {/each}
      </ul>
    {:else}
      <p class="empty">No saved lenses yet. Visit a profile and tap <em>★ Save lens</em>.</p>
    {/if}
  {/if}
</section>

<style>
  .explore { padding-top: var(--vb-space-6); padding-bottom: var(--vb-space-7); }
  .head { display: flex; flex-direction: column; gap: var(--vb-space-3); margin-bottom: var(--vb-space-5); }
  .head h1 {
    margin: 0;
    font-size: clamp(2.6rem, 9vw, var(--vb-step-5));
    line-height: 0.9;
    color: var(--vb-ink);
  }
  .head .dek {
    margin: 0;
    max-width: 60ch;
    color: var(--vb-ink-soft);
    line-height: 1.55;
  }

  .tabs {
    display: flex;
    flex-wrap: nowrap;
    gap: 0;
    margin: var(--vb-space-5) 0 var(--vb-space-3);
    border-top: 1px solid var(--vb-rule);
    border-bottom: 1px solid var(--vb-rule);
    overflow: hidden;
  }
  .tabs button {
    flex: 1 1 0;
    min-width: 0;
    display: inline-flex;
    align-items: baseline;
    justify-content: center;
    gap: 8px;
    padding: 14px 12px;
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
    white-space: nowrap;
  }
  .tabs button .lab {
    overflow: hidden;
    text-overflow: ellipsis;
    min-width: 0;
  }
  .tabs button .num { color: var(--vb-mute-soft); flex-shrink: 0; }
  .tabs button:hover, .tabs button.active { color: var(--vb-ink); }
  .tabs button.active::after {
    content: '';
    position: absolute;
    left: 12px; right: 12px;
    bottom: -1px;
    height: 2px;
    background: var(--vb-accent);
  }
  @media (max-width: 480px) {
    .tabs button { padding: 12px 8px; font-size: 0.66rem; letter-spacing: var(--vb-track-wide); }
    .tabs button .num { display: none; }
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

  .empty {
    padding: var(--vb-space-5) 0;
    color: var(--vb-mute);
    font-family: var(--vb-font-display);
    font-size: var(--vb-step-2);

    line-height: 1.4;
  }
  .empty em { color: var(--vb-accent); font-style: normal; font-weight: 600; }

  @media (max-width: 720px) {
    .people li { grid-template-columns: auto 1fr; }
    .people .cta { grid-column: 1 / -1; justify-self: start; }
  }
</style>
