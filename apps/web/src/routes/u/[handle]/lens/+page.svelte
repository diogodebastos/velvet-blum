<script lang="ts">
  import { page } from "$app/stores";
  import Feed from "$lib/Feed.svelte";
  $: handle = $page.params.handle;
  let copied = false;

  async function share() {
    const url = `${location.origin}/u/${handle}/lens`;
    const data = { title: `@${handle}'s lens — Velvet Blum`, text: `See the world through @${handle}`, url };
    if (navigator.share) {
      try { await navigator.share(data); return; } catch { /* fall through */ }
    }
    await navigator.clipboard.writeText(url);
    copied = true;
    setTimeout(() => (copied = false), 2000);
  }
</script>

<svelte:head>
  <title>@{handle}'s lens — Velvet Blum</title>
  <meta property="og:title" content={`@${handle}'s lens on Velvet Blum`} />
  <meta property="og:description" content={`See the world through @${handle}'s curated network. No algorithm, no ads.`} />
  <meta property="og:type" content="profile" />
  <meta name="twitter:card" content="summary_large_image" />
</svelte:head>

<aside class="banner">
  <div>
    <strong>🔭 viewing through @{handle}'s network</strong>
    <span> — read-only. tap "+ follow" on any post to copy that account into yours.</span>
  </div>
  <button class="share" on:click={share}>{copied ? "✓ copied" : "share"}</button>
  <a href="/u/{handle}">exit</a>
</aside>

<Feed endpoint={`/lens/${handle}`} readOnly={true} />

<style>
  .banner {
    display: flex; gap: 12px; align-items: center;
    max-width: 600px; margin: 14px auto 0; padding: 12px 16px;
    background: linear-gradient(90deg, #6c3fc1, #2a1d44);
    border-radius: 12px;
    color: white;
  }
  .banner > div { flex: 1; line-height: 1.4; }
  .banner span { color: #e6dcff; font-size: 0.9em; }
  .banner a, .share {
    color: white; text-decoration: none; padding: 6px 12px;
    background: rgba(0,0,0,0.3); border-radius: 999px;
    border: 0; font: inherit; cursor: pointer;
  }
</style>
