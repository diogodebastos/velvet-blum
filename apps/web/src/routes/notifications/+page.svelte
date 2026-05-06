<script lang="ts">
  import { onMount } from "svelte";
  import { api } from "$lib/api";
  import Avatar from "$lib/Avatar.svelte";
  import MetaLabel from "$lib/MetaLabel.svelte";
  import { relativeTime } from "$lib/time";

  interface Notif {
    id: string; kind: "follow" | "comment" | "react" | "report_resolved";
    postId: string | null; commentId: string | null;
    createdAt: number; readAt: number | null;
    actorHandle: string | null; actorDisplayName: string | null; actorAvatarUrl: string | null;
    postExcerpt: string | null;
  }

  let items: Notif[] = [];
  let loading = false;

  async function load() {
    loading = true;
    try {
      const r = await api<{ items: Notif[] }>("/notifications");
      items = r.items;
      await api("/notifications/mark-read", { method: "POST" });
    } finally { loading = false; }
  }

  onMount(load);

  function verb(kind: Notif["kind"]): string {
    if (kind === "follow") return "followed you";
    if (kind === "comment") return "commented on your post";
    if (kind === "react") return "reacted to your post";
    return "your report was reviewed";
  }

  function glyph(kind: Notif["kind"]): string {
    if (kind === "follow") return "+";
    if (kind === "comment") return "↳";
    if (kind === "react") return "♡";
    return "✓";
  }

  function href(n: Notif): string {
    if (n.kind === "follow" && n.actorHandle) return `/u/${n.actorHandle}`;
    if (n.postId) return `/p/${n.postId}`;
    return "/";
  }
</script>

<section class="vb-shell notif">
  <header class="head">
    <MetaLabel prefix="No. 03">— Dispatch</MetaLabel>
    <h1 class="vb-display"><span>Your</span><em>notifications.</em></h1>
  </header>

  {#if loading && !items.length}
    <p class="empty">— Loading…</p>
  {:else if !items.length}
    <p class="empty">— Nothing new. Quiet network.</p>
  {:else}
    <ul>
      {#each items as n (n.id)}
        <li class:unread={!n.readAt}>
          <a href={href(n)}>
            <span class="rail">
              <span class="glyph">{glyph(n.kind)}</span>
              <time>{relativeTime(n.createdAt)}</time>
            </span>
            <span class="body">
              <span class="who">
                <Avatar url={n.actorAvatarUrl} handle={n.actorHandle ?? "?"} size={32} ring="rule" />
                <span class="line">
                  <span class="actor">@{n.actorHandle ?? 'system'}</span>
                  <span class="verb">{verb(n.kind)}</span>
                </span>
              </span>
              {#if n.postExcerpt}<p class="excerpt">"{n.postExcerpt}"</p>{/if}
            </span>
            {#if !n.readAt}<span class="unread-dot" aria-label="unread"></span>{/if}
          </a>
        </li>
      {/each}
    </ul>
  {/if}
</section>

<style>
  .notif { padding-top: var(--vb-space-6); padding-bottom: var(--vb-space-7); max-width: 880px; margin: 0 auto; }
  .head { display: flex; flex-direction: column; gap: var(--vb-space-3); margin-bottom: var(--vb-space-5); }
  .head h1 {
    margin: 0;
    font-size: clamp(2.4rem, 8vw, var(--vb-step-5));
    line-height: 0.96;
    color: var(--vb-mute);
  }
  .head h1 em { color: var(--vb-ink); font-style: italic; padding-left: 0.18em; }

  ul { list-style: none; padding: 0; margin: 0; border-top: 1px solid var(--vb-rule); }
  li { border-bottom: 1px solid var(--vb-rule); position: relative; transition: background var(--vb-dur-fast) var(--vb-ease); }
  li:hover { background: var(--vb-bg-elev); }
  li a {
    display: grid;
    grid-template-columns: 100px 1fr auto;
    gap: 22px;
    padding: 18px 0;
    color: inherit;
    text-decoration: none;
    align-items: flex-start;
  }
  .rail { display: flex; flex-direction: column; gap: 4px; align-items: flex-start; }
  .glyph {
    font-family: var(--vb-font-mono);
    font-size: 1rem;
    color: var(--vb-accent);
    line-height: 1;
  }
  .rail time {
    font-family: var(--vb-font-mono);
    font-size: 0.66rem;
    letter-spacing: var(--vb-track-wide);
    text-transform: uppercase;
    color: var(--vb-mute);
  }
  .body { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
  .who { display: flex; align-items: center; gap: 10px; }
  .line { display: inline-flex; flex-wrap: wrap; gap: 6px; align-items: baseline; }
  .actor {
    font-family: var(--vb-font-display);
    font-style: italic;
    font-size: var(--vb-step-1);
    color: var(--vb-ink);
  }
  .verb { color: var(--vb-ink-soft); font-size: var(--vb-step-0); }
  .excerpt {
    margin: 0 0 0 42px;
    color: var(--vb-mute);
    font-family: var(--vb-font-display);
    font-style: italic;
    font-size: var(--vb-step-1);
    line-height: 1.4;
    max-width: 60ch;
  }
  .unread-dot {
    align-self: center;
    width: 6px; height: 6px;
    background: var(--vb-signal);
    border-radius: 50%;
  }
  .empty {
    padding: var(--vb-space-6) 0;
    color: var(--vb-mute);
    font-family: var(--vb-font-display);
    font-size: var(--vb-step-2);
    font-style: italic;
  }

  @media (max-width: 640px) {
    li a { grid-template-columns: 1fr auto; gap: 14px; }
    .rail { flex-direction: row; gap: 12px; align-items: baseline; }
  }
</style>
