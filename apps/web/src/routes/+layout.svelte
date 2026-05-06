<script lang="ts">
  import { onMount } from "svelte";
  import { me, refreshMe } from "$lib/session";
  onMount(() => { refreshMe(); });
</script>

<svelte:head>
  <link rel="manifest" href="/manifest.webmanifest" />
</svelte:head>

<nav>
  <a href="/" class="brand">velvet&nbsp;blum</a>
  <a href="/explore">explore</a>
  <a href="/search">🔍</a>
  <div class="spacer"></div>
  {#if $me}
    <a href="/compose">＋</a>
    <a href="/u/{$me.handle}">@{$me.handle}</a>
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
</style>
