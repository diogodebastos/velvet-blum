<script lang="ts">
  import { onMount } from "svelte";
  import { writable } from "svelte/store";
  import { me, refreshMe } from "$lib/session";
  import { api } from "$lib/api";
  import Avatar from "$lib/Avatar.svelte";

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

  $: if ($me) refreshUnread();
</script>

<svelte:head>
  <link rel="manifest" href="/manifest.webmanifest" />
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
</svelte:head>

<nav>
  <a href="/" class="brand">velvet blum</a>
  <a href="/explore">explore</a>
  <a href="/search">🔍</a>
  <div class="spacer"></div>
  {#if $me}
    <a href="/notifications" class="bell">
      🔔
      {#if $unread > 0}<span class="badge">{$unread > 9 ? "9+" : $unread}</span>{/if}
    </a>
    <a href="/compose">＋</a>
    <a href="/settings" class="me">
      <Avatar url={$me.avatarKey ? `/api/media/${$me.avatarKey}` : null} handle={$me.handle} size={28} />
    </a>
  {:else}
    <a href="/signin">sign in</a>
  {/if}
</nav>

<main>
  <slot />
</main>

<style>
  :global(body) {
    margin: 0;
    background: #0e0716;
    color: #ece6f4;
    font-family: ui-sans-serif, system-ui, -apple-system, sans-serif;
  }
  :global(a) { color: #c4b8de; }
  nav {
    display: flex; align-items: center; gap: 14px;
    padding: 12px 16px;
    background: #14091f;
    border-bottom: 1px solid #2a1d44;
    position: sticky; top: 0; z-index: 10;
  }
  nav a { text-decoration: none; color: #ece6f4; }
  .brand { font-weight: 700; letter-spacing: 0.04em; }
  .spacer { flex: 1; }
  .bell { position: relative; }
  .badge {
    position: absolute; top: -6px; right: -8px;
    background: #ff5577; color: white; font-size: 0.7em;
    border-radius: 999px; padding: 1px 6px; min-width: 16px; text-align: center;
  }
  .me { display: inline-flex; }
</style>
