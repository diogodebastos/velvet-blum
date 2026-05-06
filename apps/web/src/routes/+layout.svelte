<script lang="ts">
  import { onMount } from "svelte";
  import { writable } from "svelte/store";
  import { page } from "$app/stores";
  import { me, refreshMe } from "$lib/session";
  import { api } from "$lib/api";
  import Avatar from "$lib/Avatar.svelte";
  import Brand from "$lib/Brand.svelte";
  import "../app.css";

  const unread = writable(0);

  async function refreshUnread() {
    if (!$me) { unread.set(0); return; }
    try {
      const r = await api<{ count: number }>("/notifications/unread-count");
      unread.set(r.count);
    } catch { unread.set(0); }
  }

  onMount(async () => {
    await refreshMe();
    await refreshUnread();
    setInterval(refreshUnread, 60000);
  });

  $: pathname = $page.url.pathname;
  $: if ($me) refreshUnread();
</script>

<svelte:head>
  <link rel="manifest" href="/manifest.webmanifest" />
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
</svelte:head>

<header class="masthead">
  <div class="bar">
    <div class="left">
      <Brand href="/" variant="lockup" />
    </div>

    <nav class="links" aria-label="primary">
      <a href="/explore" class:active={pathname.startsWith('/explore')}>
        <span class="num">01</span><span class="name">Explore</span>
      </a>
      <a href="/search" class:active={pathname.startsWith('/search')}>
        <span class="num">02</span><span class="name">Search</span>
      </a>
      {#if $me}
        <a href="/notifications" class:active={pathname.startsWith('/notifications')}>
          <span class="num">03</span>
          <span class="name">Notifs</span>
          {#if $unread > 0}<span class="bell-dot" aria-label="{$unread} unread"></span>{/if}
        </a>
      {/if}
    </nav>

    <div class="right">
      {#if $me}
        <a href="/compose" class="compose" title="Compose">
          <span class="plus">＋</span><span class="lab">Compose</span>
        </a>
        <a href="/settings" class="me" title={$me.handle}>
          <Avatar url={$me.avatarKey ? `/api/media/${$me.avatarKey}` : null} handle={$me.handle} size={30} ring="rule" />
        </a>
      {:else}
        <a href="/signin" class="signin">
          Sign in →
        </a>
      {/if}
    </div>
  </div>

  <div class="ticker" aria-hidden="true">
    <span class="dot"></span>
    <span class="t">Velvet Blum · №.001 · A curated network · Est. 2026 · MMXXVI ·</span>
    <span class="t alt">Velvet Blum · №.001 · A curated network · Est. 2026 · MMXXVI ·</span>
  </div>
</header>

<main>
  <slot />
</main>

<footer class="foot">
  <div class="vb-shell foot-grid">
    <Brand href="/" variant="mark" size={0.85} />
    <span class="cite">Velvet Blum, MMXXVI · A curated network</span>
    <span class="links">
      <a href="/explore">Explore</a>
      <a href="/search">Search</a>
      <a href="/settings">Settings</a>
    </span>
  </div>
</footer>

<style>
  .masthead {
    position: sticky;
    top: 0;
    z-index: 20;
    background: color-mix(in oklab, var(--vb-bg) 92%, transparent);
    backdrop-filter: blur(10px);
    -webkit-backdrop-filter: blur(10px);
    border-bottom: 1px solid var(--vb-rule);
  }
  .bar {
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    align-items: center;
    gap: 24px;
    max-width: var(--vb-max);
    margin: 0 auto;
    padding: 14px var(--vb-gutter);
  }
  .left { justify-self: start; }
  .right { justify-self: end; display: flex; align-items: center; gap: 16px; }

  .links {
    display: flex;
    gap: 22px;
    align-items: baseline;
  }
  .links a {
    position: relative;
    display: inline-flex;
    align-items: baseline;
    gap: 6px;
    color: var(--vb-ink-soft);
    text-decoration: none;
    font-family: var(--vb-font-mono);
    font-size: 0.72rem;
    letter-spacing: var(--vb-track-wider);
    text-transform: uppercase;
    padding: 6px 0;
    transition: color var(--vb-dur-fast) var(--vb-ease);
  }
  .links a .num { color: var(--vb-mute); }
  .links a:hover, .links a.active { color: var(--vb-ink); }
  .links a.active::after {
    content: '';
    position: absolute;
    left: 0; right: 0; bottom: 0;
    height: 1px;
    background: var(--vb-accent);
  }
  .bell-dot {
    width: 6px; height: 6px;
    background: var(--vb-signal);
    border-radius: 50%;
    margin-left: 4px;
    transform: translateY(-0.6em);
  }

  .compose {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 8px 12px;
    border: 1px solid var(--vb-rule);
    color: var(--vb-ink);
    font-family: var(--vb-font-mono);
    font-size: 0.7rem;
    letter-spacing: var(--vb-track-wider);
    text-transform: uppercase;
    text-decoration: none;
    transition: border-color var(--vb-dur-fast) var(--vb-ease), color var(--vb-dur-fast) var(--vb-ease);
  }
  .compose .plus { color: var(--vb-accent); font-size: 1rem; line-height: 0.6; }
  .compose:hover { border-color: var(--vb-ink); }

  .signin {
    color: var(--vb-ink);
    font-family: var(--vb-font-mono);
    font-size: 0.74rem;
    letter-spacing: var(--vb-track-wider);
    text-transform: uppercase;
    text-decoration: none;
    border-bottom: 1px solid var(--vb-rule);
    padding-bottom: 2px;
    transition: border-color var(--vb-dur-fast) var(--vb-ease);
  }
  .signin:hover { border-bottom-color: var(--vb-accent); color: var(--vb-accent); }

  .me { display: inline-flex; }

  .ticker {
    position: relative;
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 6px var(--vb-gutter);
    border-top: 1px solid var(--vb-rule-soft);
    overflow: hidden;
    white-space: nowrap;
    color: var(--vb-mute);
    font-family: var(--vb-font-mono);
    font-size: 0.66rem;
    letter-spacing: var(--vb-track-wider);
    text-transform: uppercase;
  }
  .ticker .dot {
    width: 6px; height: 6px;
    background: var(--vb-signal);
    border-radius: 50%;
    flex-shrink: 0;
    animation: vb-shimmer 2.4s var(--vb-ease) infinite;
  }
  .ticker .t {
    display: inline-block;
    animation: tickslide 60s linear infinite;
    flex-shrink: 0;
  }
  .ticker .t.alt { animation-delay: -30s; }
  @keyframes tickslide {
    from { transform: translateX(0); }
    to   { transform: translateX(-100%); }
  }

  main {
    min-height: calc(100vh - 200px);
  }

  .foot {
    margin-top: var(--vb-space-8);
    padding: var(--vb-space-6) 0 var(--vb-space-5);
    border-top: 1px solid var(--vb-rule);
  }
  .foot-grid {
    display: flex;
    align-items: center;
    gap: 24px;
    flex-wrap: wrap;
  }
  .foot .cite {
    font-family: var(--vb-font-mono);
    font-size: 0.7rem;
    letter-spacing: var(--vb-track-wider);
    text-transform: uppercase;
    color: var(--vb-mute);
  }
  .foot .links {
    margin-left: auto;
    display: flex;
    gap: 18px;
  }
  .foot .links a {
    color: var(--vb-mute);
    font-family: var(--vb-font-mono);
    font-size: 0.7rem;
    letter-spacing: var(--vb-track-wider);
    text-transform: uppercase;
    text-decoration: none;
    transition: color var(--vb-dur-fast) var(--vb-ease);
  }
  .foot .links a:hover { color: var(--vb-ink); }

  @media (max-width: 720px) {
    .bar { grid-template-columns: auto 1fr; }
    .links { display: none; }
    .right { grid-column: 2; }
  }
</style>
