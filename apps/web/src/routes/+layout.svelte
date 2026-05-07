<script lang="ts">
  import { onMount, onDestroy } from "svelte";
  import { writable } from "svelte/store";
  import { goto } from "$app/navigation";
  import { page } from "$app/stores";
  import { me, refreshMe } from "$lib/session";
  import { api } from "$lib/api";
  import { events, startEventStream, stopEventStream } from "$lib/events";
  import Avatar from "$lib/Avatar.svelte";
  import Brand from "$lib/Brand.svelte";
  import "../app.css";

  const unread = writable(0);
  const dmUnread = writable(0);
  let menuOpen = false;
  let intervalId: ReturnType<typeof setInterval> | null = null;

  async function refreshUnread() {
    if (!$me) { unread.set(0); dmUnread.set(0); return; }
    try {
      const [n, d] = await Promise.all([
        api<{ count: number }>("/notifications/unread-count"),
        api<{ count: number }>("/dm/unread-count"),
      ]);
      unread.set(n.count);
      dmUnread.set(d.count);
    } catch { unread.set(0); dmUnread.set(0); }
  }

  function startPolling() {
    stopPolling();
    refreshUnread();
    intervalId = setInterval(refreshUnread, 15000);
  }
  function stopPolling() {
    if (intervalId) { clearInterval(intervalId); intervalId = null; }
  }
  function onVisibility() {
    if (document.visibilityState === "visible") startPolling();
    else stopPolling();
  }

  function onKeydown(e: KeyboardEvent) {
    if (!$me) return;
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === "c" || e.key === "C") {
      e.preventDefault();
      goto("/compose");
    }
    if (e.key === "m" || e.key === "M") {
      e.preventDefault();
      goto("/dm");
    }
  }

  function onDocClick(e: MouseEvent) {
    if (!menuOpen) return;
    const t = e.target as HTMLElement | null;
    if (t && t.closest(".avatar-menu-wrap")) return;
    menuOpen = false;
  }

  let unsubEvents: (() => void) | null = null;

  onMount(async () => {
    await refreshMe();
    startPolling();
    if ($me) startEventStream();
    unsubEvents = events.subscribe((e) => { if (e) refreshUnread(); });
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("keydown", onKeydown);
    document.addEventListener("click", onDocClick);
  });

  onDestroy(() => {
    stopPolling();
    stopEventStream();
    if (unsubEvents) unsubEvents();
    if (typeof document !== "undefined") {
      document.removeEventListener("visibilitychange", onVisibility);
      document.removeEventListener("click", onDocClick);
    }
    if (typeof window !== "undefined") {
      window.removeEventListener("keydown", onKeydown);
    }
  });

  $: pathname = $page.url.pathname;
  $: if ($me) refreshUnread();
  $: if ($me) startEventStream(); else stopEventStream();

  async function signOut() {
    try { await api("/auth/logout", { method: "POST" }); } catch {}
    menuOpen = false;
    location.href = "/";
  }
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

    <nav class="links" class:auth={!!$me} aria-label="primary">
      <a href="/explore" class:active={pathname.startsWith('/explore')}>
        <span class="num">01</span><span class="name">Explore</span>
      </a>
      <a href="/search" class:active={pathname.startsWith('/search')}>
        <span class="num">02</span><span class="name">Search</span>
      </a>
    </nav>

    <div class="right">
      {#if $me}
        <a href="/dm" class="compose messages" aria-label="Messages{$dmUnread ? `, ${$dmUnread} unread` : ''}" title="Messages (m)">
          <span class="plus" aria-hidden="true">✉</span><span class="lab">Messages</span>
          {#if $dmUnread > 0}<span class="badge">{$dmUnread}</span>{/if}
        </a>
        <a href="/compose" class="compose" aria-label="Compose post" title="Compose (c)">
          <span class="plus" aria-hidden="true">＋</span><span class="lab">Compose</span>
        </a>
        <div class="avatar-menu-wrap">
          <button
            type="button"
            class="me"
            aria-label="Account menu for @{$me.handle}"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            on:click={() => menuOpen = !menuOpen}
          >
            <Avatar url={$me.avatarKey ? `/api/media/${$me.avatarKey}` : null} handle={$me.handle} size={30} ring="rule" />
            {#if $unread > 0}<span class="me-dot" aria-label="{$unread} unread notifications"></span>{/if}
          </button>
          {#if menuOpen}
            <div class="amenu" role="menu">
              <a role="menuitem" href="/u/{$me.handle}" on:click={() => menuOpen = false}>
                <span class="num">01</span><span class="lab">Profile</span>
              </a>
              <a role="menuitem" href="/notifications" on:click={() => menuOpen = false}>
                <span class="num">02</span><span class="lab">Notifs</span>
                {#if $unread > 0}<span class="badge">{$unread}</span>{/if}
              </a>
              <a role="menuitem" href="/dm" on:click={() => menuOpen = false}>
                <span class="num">03</span><span class="lab">Messages</span>
                {#if $dmUnread > 0}<span class="badge">{$dmUnread}</span>{/if}
              </a>
              <a role="menuitem" href="/settings" on:click={() => menuOpen = false}>
                <span class="num">04</span><span class="lab">Settings</span>
              </a>
              <button role="menuitem" type="button" on:click={signOut}>
                <span class="num">05</span><span class="lab">Sign out</span>
              </button>
            </div>
          {/if}
        </div>
      {:else}
        <a href="/signin" class="signin">
          Sign in →
        </a>
      {/if}
    </div>
  </div>
</header>

<main>
  <slot />
</main>

{#if $me}
  <a href="/dm" class="fab fab-dm" aria-label="Messages" title="Messages (m)">
    <span aria-hidden="true">✉</span>
  </a>
  <a href="/compose" class="fab" aria-label="Compose post" title="Compose (c)">
    <span aria-hidden="true">＋</span>
  </a>

  <nav class="tabbar" aria-label="primary mobile">
    <a href="/" class:active={pathname === '/'} aria-label="Home">
      <span class="g" aria-hidden="true">◐</span>
      <span class="t">Home</span>
    </a>
    <a href="/explore" class:active={pathname.startsWith('/explore')} aria-label="Explore">
      <span class="g" aria-hidden="true">◇</span>
      <span class="t">Explore</span>
    </a>
    <a href="/dm" class:active={pathname.startsWith('/dm')} aria-label="Messages{$dmUnread ? `, ${$dmUnread} unread` : ''}">
      <span class="g" aria-hidden="true">
        ✉
        {#if $dmUnread > 0}<span class="tab-dot"></span>{/if}
      </span>
      <span class="t">DMs</span>
    </a>
    <a href="/notifications" class:active={pathname.startsWith('/notifications')} aria-label="Notifications{$unread ? `, ${$unread} unread` : ''}">
      <span class="g" aria-hidden="true">
        ◉
        {#if $unread > 0}<span class="tab-dot"></span>{/if}
      </span>
      <span class="t">Notifs</span>
    </a>
    <a href="/u/{$me.handle}" class:active={pathname.startsWith('/u/')} aria-label="Profile">
      <span class="g" aria-hidden="true">○</span>
      <span class="t">You</span>
    </a>
  </nav>
{/if}

<footer class="foot">
  <div class="vb-shell foot-grid">
    <Brand href="/" variant="mark" size={0.85} />
    <span class="cite">Velvet Blum, MMXXVI · A curated network</span>
    <a class="about-link" href="/about">About</a>
    <a class="made" href="https://github.com/diogodebastos" target="_blank" rel="noopener noreferrer">
      Made by <span class="who">db</span> <span class="arrow">↗</span>
    </a>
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
    gap: 26px;
    align-items: baseline;
  }
  .links a {
    position: relative;
    display: inline-flex;
    align-items: baseline;
    gap: 6px;
    color: var(--vb-ink);
    text-decoration: none;
    font-family: var(--vb-font-mono);
    font-size: 0.76rem;
    font-weight: 500;
    letter-spacing: var(--vb-track-wider);
    text-transform: uppercase;
    padding: 6px 0;
    transition: color var(--vb-dur-fast) var(--vb-ease);
  }
  .links a .num { color: var(--vb-mute); font-weight: 400; }
  .links a:hover { color: var(--vb-accent); }
  .links a:hover .num { color: var(--vb-accent); }
  .links a.active { color: var(--vb-accent); font-weight: 700; }
  .links a.active .num { color: var(--vb-accent); }
  .links a.active::after {
    content: '';
    position: absolute;
    left: 0; right: 0; bottom: 0;
    height: 2px;
    background: var(--vb-accent);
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
  .compose .badge {
    background: var(--vb-signal);
    color: var(--vb-bg);
    font-size: 0.62rem;
    padding: 2px 6px;
    font-weight: 700;
    margin-left: 4px;
  }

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

  .avatar-menu-wrap { position: relative; display: inline-flex; }
  .me {
    position: relative;
    background: transparent;
    border: 0;
    padding: 0;
    cursor: pointer;
    display: inline-flex;
  }
  .me-dot {
    position: absolute;
    top: -2px; right: -2px;
    width: 8px; height: 8px;
    background: var(--vb-signal);
    border-radius: 50%;
    border: 2px solid var(--vb-bg);
  }

  .amenu {
    position: absolute;
    top: calc(100% + 10px);
    right: 0;
    z-index: 30;
    min-width: 180px;
    background: var(--vb-bg-elev);
    border: 1px solid var(--vb-rule);
    padding: 4px;
    display: flex;
    flex-direction: column;
  }
  .amenu a, .amenu button {
    display: flex;
    align-items: center;
    gap: 10px;
    background: transparent;
    border: 0;
    color: var(--vb-ink);
    padding: 10px 12px;
    text-align: left;
    text-decoration: none;
    cursor: pointer;
    font-family: var(--vb-font-mono);
    font-size: 0.7rem;
    letter-spacing: var(--vb-track-wider);
    text-transform: uppercase;
  }
  .amenu .num { color: var(--vb-mute); }
  .amenu .lab { flex: 1; }
  .amenu .badge {
    background: var(--vb-signal);
    color: var(--vb-bg);
    font-size: 0.62rem;
    padding: 2px 6px;
    font-weight: 700;
  }
  .amenu a:hover, .amenu button:hover { background: var(--vb-bg-sink); color: var(--vb-accent); }
  .amenu a:hover .num, .amenu button:hover .num { color: var(--vb-accent); }

  main {
    min-height: calc(100vh - 200px);
  }

  /* mobile bottom tab bar */
  .tabbar { display: none; }
  .fab { display: none; }

  @media (max-width: 820px) {

    .tabbar {
      position: fixed;
      bottom: 0; left: 0; right: 0;
      z-index: 25;
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      background: color-mix(in oklab, var(--vb-bg) 96%, transparent);
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
      border-top: 1px solid var(--vb-rule);
      padding-bottom: env(safe-area-inset-bottom, 0);
    }
    .tabbar a {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 4px;
      padding: 8px 4px 10px;
      color: var(--vb-mute);
      text-decoration: none;
      min-height: 60px;
    }
    .tabbar a .g { font-size: 1.15rem; line-height: 1; position: relative; }
    .tabbar a .t {
      font-family: var(--vb-font-mono);
      font-size: 0.62rem;
      letter-spacing: var(--vb-track-wide);
      text-transform: uppercase;
      line-height: 1;
    }
    .tabbar a:hover { color: var(--vb-ink); }
    .tabbar a.active { color: var(--vb-accent); }
    .tabbar a.active::before {
      content: '';
      position: absolute;
      left: 30%; right: 30%;
      top: 0;
      height: 2px;
      background: var(--vb-accent);
    }
    .tab-dot {
      position: absolute;
      top: -2px; right: -6px;
      width: 6px; height: 6px;
      background: var(--vb-signal);
      border-radius: 50%;
    }

    .fab {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      position: fixed;
      right: 18px;
      bottom: calc(72px + env(safe-area-inset-bottom, 0));
      z-index: 26;
      width: 52px; height: 52px;
      background: var(--vb-accent);
      color: var(--vb-bg);
      border: 0;
      border-radius: 50%;
      font-size: 1.7rem;
      line-height: 1;
      text-decoration: none;
      box-shadow: 0 6px 20px rgba(0,0,0,0.25);
      transition: transform var(--vb-dur-fast) var(--vb-ease);
    }
    .fab:hover { transform: scale(1.05); }
    .fab-dm {
      bottom: calc(134px + env(safe-area-inset-bottom, 0));
      background: var(--vb-bg-elev);
      color: var(--vb-ink);
      border: 1px solid var(--vb-rule);
      font-size: 1.4rem;
    }

    /* hide top compose + avatar dropdown on mobile (use FAB + tabbar) */
    .compose { display: none; }

    /* signed-in: bottom tabbar replaces top nav links */
    .links.auth { display: none; }

    .bar {
      grid-template-columns: 1fr auto;
      grid-template-areas:
        "brand right"
        "links links";
      gap: 10px 16px;
      padding: 12px var(--vb-gutter);
    }
    .left  { grid-area: brand; }
    .right { grid-area: right; gap: 12px; }
    .links {
      grid-area: links;
      gap: 18px;
      padding: 8px 0 0;
      border-top: 1px solid var(--vb-rule-soft);
      justify-content: flex-start;
    }
    .links a {
      padding: 6px 0;
      font-size: 0.74rem;
    }
  }
  @media (max-width: 380px) {
    .links a .num { display: none; }
    .tabbar a .t { font-size: 0.58rem; letter-spacing: var(--vb-track-snug); }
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
  .foot .about-link {
    margin-left: auto;
    color: var(--vb-ink-soft);
    font-family: var(--vb-font-mono);
    font-size: 0.7rem;
    letter-spacing: var(--vb-track-wider);
    text-transform: uppercase;
    text-decoration: none;
    border-bottom: 1px solid var(--vb-rule);
    padding-bottom: 1px;
    transition: color var(--vb-dur-fast) var(--vb-ease), border-color var(--vb-dur-fast) var(--vb-ease);
  }
  .foot .about-link:hover { color: var(--vb-accent); border-bottom-color: var(--vb-accent); }

  .foot .made {
    display: inline-flex;
    align-items: baseline;
    gap: 6px;
    color: var(--vb-mute);
    font-family: var(--vb-font-mono);
    font-size: 0.7rem;
    letter-spacing: var(--vb-track-wider);
    text-transform: uppercase;
    text-decoration: none;
    transition: color var(--vb-dur-fast) var(--vb-ease);
  }
  .foot .made .who {
    color: var(--vb-ink);
    border-bottom: 1px solid var(--vb-rule);
    transition: border-color var(--vb-dur-fast) var(--vb-ease), color var(--vb-dur-fast) var(--vb-ease);
  }
  .foot .made .arrow { color: var(--vb-accent); }
  .foot .made:hover .who { color: var(--vb-accent); border-bottom-color: var(--vb-accent); }

  @media (max-width: 820px) {
    .foot {
      padding-bottom: calc(var(--vb-space-5) + 200px + env(safe-area-inset-bottom, 0));
    }
  }
</style>
