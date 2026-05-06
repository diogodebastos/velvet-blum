<script lang="ts">
  import { page } from "$app/stores";
  import Feed from "$lib/Feed.svelte";
  import Rule from "$lib/Rule.svelte";
  import MetaLabel from "$lib/MetaLabel.svelte";
  $: tag = $page.params.tag;
</script>

<section class="vb-shell tagpage">
  <header class="head">
    <MetaLabel prefix="No. 07">— Tag index</MetaLabel>
    <h1 class="vb-display">
      <span class="hash">#</span><em>{tag}</em>
    </h1>
    <p class="dek">Every public post threaded with this tag — chronological, no filter.</p>
  </header>

  <Rule label="Posts" align="left" />

  {#key tag}
    <Feed endpoint={`/tags/${tag}`} />
  {/key}
</section>

<style>
  .tagpage { padding-top: var(--vb-space-6); padding-bottom: var(--vb-space-7); }
  .head { display: flex; flex-direction: column; gap: var(--vb-space-3); margin-bottom: var(--vb-space-5); }
  .head h1 {
    margin: 0;
    font-size: clamp(3rem, 13vw, var(--vb-step-7));
    line-height: 0.86;
    color: var(--vb-ink);
    display: inline-flex;
    align-items: baseline;
    gap: 0.04em;
  }
  .head h1 .hash {
    color: var(--vb-mute);
    font-family: var(--vb-font-mono);
    font-size: 0.6em;
    font-style: normal;
    letter-spacing: 0;
    transform: translateY(-0.1em);
  }
  .head h1 em {
    font-style: italic;
    letter-spacing: var(--vb-track-tight);
  }
  .dek { margin: 0; color: var(--vb-ink-soft); max-width: 60ch; line-height: 1.55; }
</style>
