<script lang="ts">
  import { page } from "$app/stores";
  import Feed from "$lib/Feed.svelte";
  import Button from "$lib/Button.svelte";
  import MetaLabel from "$lib/MetaLabel.svelte";
  import { api } from "$lib/api";
  import { me } from "$lib/session";
  $: handle = $page.params.handle;
  let copied = false;
  let savedLens = false;
  let saveBusy = false;

  async function loadSaved() {
    if (!$me) { savedLens = false; return; }
    try {
      const r = await api<{ lenses: { handle: string }[] }>("/me/lenses");
      savedLens = r.lenses.some((l) => l.handle === handle);
    } catch { /* ignore */ }
  }
  $: if (handle) loadSaved();

  async function toggleSaveLens() {
    if (saveBusy) return;
    saveBusy = true;
    try {
      if (savedLens) {
        await api(`/lens/${handle}/save`, { method: "DELETE" });
        savedLens = false;
      } else {
        await api(`/lens/${handle}/save`, { method: "POST" });
        savedLens = true;
      }
    } finally { saveBusy = false; }
  }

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
  <title>Lens of @{handle} — Velvet Blum</title>
  <meta property="og:title" content={`@${handle}'s lens on Velvet Blum`} />
  <meta property="og:description" content={`See the world through @${handle}'s curated network. No algorithm, no ads.`} />
  <meta property="og:type" content="profile" />
  <meta name="twitter:card" content="summary_large_image" />
</svelte:head>

<section class="vb-shell lens">
  <header class="head">
    <div class="meta-row">
      <MetaLabel prefix="↗ Lens" intent="accent">— Read-only</MetaLabel>
      <span class="bars" aria-hidden="true">
        <i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i>
      </span>
    </div>

    <h1 class="vb-display caps">Through the<br />eyes of @{handle}.</h1>

    <div class="actions">
      {#if $me && $me.handle !== handle}
        <Button variant="primary" on:click={toggleSaveLens} disabled={saveBusy}>
          {savedLens ? '★ Saved' : '☆ Save lens'}
        </Button>
      {/if}
      <Button variant="ghost" on:click={share}>{copied ? '✓ Copied' : '↗ Share'}</Button>
      <Button variant="link" href="/u/{handle}">← Exit lens</Button>
    </div>
  </header>

  <Feed endpoint={`/lens/${handle}`} readOnly={true} />
</section>

<style>
  .lens { padding-top: var(--vb-space-6); padding-bottom: var(--vb-space-7); }
  .head { display: flex; flex-direction: column; gap: var(--vb-space-3); margin-bottom: var(--vb-space-5); padding-bottom: var(--vb-space-4); border-bottom: 2px solid var(--vb-accent); }

  .meta-row { display: flex; align-items: center; gap: 18px; }
  .bars {
    display: inline-flex;
    flex-direction: column;
    gap: 2px;
    width: 50px;
  }
  .bars i {
    height: 2px;
    background: var(--vb-accent);
    transform-origin: left;
    animation: vb-rule-grow 0.5s var(--vb-ease-out) both;
    transition: background var(--vb-dur-fast) var(--vb-ease);
  }
  .meta-row:hover .bars i { background: var(--vb-ink); }
  .meta-row:hover .bars i:nth-child(6) { background: var(--vb-accent); }
  .bars i:nth-child(1) { animation-delay: 0ms; }
  .bars i:nth-child(2) { animation-delay: 50ms; }
  .bars i:nth-child(3) { animation-delay: 100ms; }
  .bars i:nth-child(4) { animation-delay: 150ms; width: 60%; }
  .bars i:nth-child(5) { animation-delay: 200ms; }
  .bars i:nth-child(6) { animation-delay: 250ms; background: var(--vb-signal); }
  .bars i:nth-child(7) { animation-delay: 300ms; }
  .bars i:nth-child(8) { animation-delay: 350ms; width: 40%; }

  .head h1 {
    margin: 0;
    font-size: clamp(2.4rem, 8vw, var(--vb-step-5));
    line-height: 0.9;
    color: var(--vb-ink);
  }

  .actions { display: flex; gap: 18px; align-items: center; margin-top: var(--vb-space-2); }
</style>
