<script lang="ts">
  import Rule from "$lib/Rule.svelte";
  import MetaLabel from "$lib/MetaLabel.svelte";
  import Button from "$lib/Button.svelte";
  import Loader from "$lib/Loader.svelte";
  import { me } from "$lib/session";
</script>

<svelte:head>
  <title>About — Velvet Blum</title>
  <meta name="description" content="A small social network with no algorithm and no ads. You curate your network." />
</svelte:head>

<section class="vb-shell about">
  <header class="head">
    <MetaLabel>About</MetaLabel>
    <h1 class="vb-display caps">A small<br />social network.</h1>
    <p class="dek">
      Velvet Blum is a curated social network with <em>no algorithm</em> and <em>no ads</em>.
      You build your own feed, slowly and deliberately, by choosing the people whose work you want
      to read. When you want to wander, you can lens through someone else's network and see the
      world through their eyes.
    </p>
  </header>

  <Rule label="The thesis — IV chapters" align="left" />

  <div class="thesis">
    <article>
      <span class="num">I.</span>
      <h3>The Lens</h3>
      <p>Lens through a curator's network read-only. See what they see. Adopt accounts you like, leave the rest. The lens never overrides your feed — it stands beside it.</p>
    </article>
    <article>
      <span class="num">II.</span>
      <h3>Slow follow</h3>
      <p>No infinite-scroll incentives. Posts surface chronologically from the people you've chosen. The feed ends. You leave.</p>
    </article>
    <article>
      <span class="num">III.</span>
      <h3>End-to-end encrypted DMs</h3>
      <p>Direct messages are sealed on your device with a key only you hold. The server stores ciphertext — we can't read your conversations, and neither can anyone else.</p>
    </article>
    <article>
      <span class="num">IV.</span>
      <h3>Built to outlast</h3>
      <p>No venture incentives, no dark patterns. A small piece of software that minds its manners and stays out of your way.</p>
    </article>
  </div>

  <Rule label="Colophon" align="left" />

  <div class="colophon">
    <dl>
      <div><dt>Built with</dt><dd>SvelteKit · Cloudflare Workers · D1 · R2</dd></div>
      <div><dt>Type</dt><dd>Schibsted Grotesk · Geist · JetBrains Mono</dd></div>
      <div><dt>Source</dt><dd><a href="https://github.com/diogodebastos/velvet-blum" target="_blank" rel="noopener noreferrer">github.com/diogodebastos/velvet-blum ↗</a></dd></div>
      <div><dt>Author</dt><dd><a href="https://github.com/diogodebastos" target="_blank" rel="noopener noreferrer">Diogo Bastos ↗</a></dd></div>
      <div><dt>Year</dt><dd>MMXXVI</dd></div>
    </dl>
  </div>

  {#if !$me}
    <div class="cta">
      <Button variant="primary" href="/signin">Get in →</Button>
      <Button variant="link" href="/explore">Explore curators</Button>
    </div>
  {/if}

  <div class="sigil" aria-hidden="true">
    <Loader size={2} label="" />
  </div>
</section>

<style>
  .about { padding-top: var(--vb-space-6); padding-bottom: var(--vb-space-7); max-width: 1080px; margin: 0 auto; }
  .head { display: flex; flex-direction: column; gap: var(--vb-space-3); margin-bottom: var(--vb-space-5); }
  .head h1 {
    margin: 0;
    font-size: clamp(2.6rem, 9vw, var(--vb-step-5));
    line-height: 0.9;
    color: var(--vb-ink);
  }
  .dek {
    margin: 0;
    max-width: 64ch;
    color: var(--vb-ink-soft);
    line-height: 1.55;
    font-size: var(--vb-step-1);
  }
  .dek em { color: var(--vb-accent); font-weight: 700; font-style: normal; }

  .thesis {
    margin-top: var(--vb-space-4);
    margin-bottom: var(--vb-space-6);
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: var(--vb-space-5) var(--vb-space-6);
  }
  .thesis article { display: flex; flex-direction: column; gap: 12px; }
  .thesis .num {
    font-family: var(--vb-font-mono);
    font-size: 0.74rem;
    letter-spacing: var(--vb-track-wider);
    color: var(--vb-mute);
  }
  .thesis h3 {
    margin: 0;
    font-family: var(--vb-font-display);
    font-weight: 700;
    font-size: var(--vb-step-2);
    line-height: 1.1;
    letter-spacing: -0.015em;
    text-transform: uppercase;
    color: var(--vb-ink);
  }
  .thesis p { margin: 0; line-height: 1.55; color: var(--vb-ink-soft); }
  .thesis code { font-family: var(--vb-font-mono); font-size: 0.92em; color: var(--vb-accent); }

  .colophon { margin-top: var(--vb-space-4); margin-bottom: var(--vb-space-6); }
  .colophon dl { margin: 0; display: grid; grid-template-columns: 1fr; gap: 0; }
  .colophon dl > div {
    display: grid;
    grid-template-columns: 180px 1fr;
    gap: 24px;
    padding: 14px 0;
    border-bottom: 1px solid var(--vb-rule);
  }
  .colophon dt {
    margin: 0;
    font-family: var(--vb-font-mono);
    font-size: 0.7rem;
    letter-spacing: var(--vb-track-wider);
    text-transform: uppercase;
    color: var(--vb-mute);
  }
  .colophon dd {
    margin: 0;
    color: var(--vb-ink);
    font-size: var(--vb-step-0);
    line-height: 1.5;
  }
  .colophon dd a {
    color: var(--vb-accent);
    text-decoration: none;
    border-bottom: 1px solid var(--vb-rule);
    transition: border-color var(--vb-dur-fast) var(--vb-ease);
  }
  .colophon dd a:hover { border-bottom-color: var(--vb-accent); }

  .cta { display: flex; gap: 22px; align-items: center; margin-top: var(--vb-space-4); }

  .sigil {
    display: flex;
    justify-content: center;
    padding: var(--vb-space-7) 0 var(--vb-space-4);
    opacity: 0.85;
  }

  @media (max-width: 720px) {
    .thesis { grid-template-columns: 1fr; }
    .colophon dl > div { grid-template-columns: 1fr; gap: 4px; }
  }
</style>
