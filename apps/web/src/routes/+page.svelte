<script lang="ts">
  import { me } from "$lib/session";
  import Feed from "$lib/Feed.svelte";
  import Button from "$lib/Button.svelte";
  import Rule from "$lib/Rule.svelte";
  import MetaLabel from "$lib/MetaLabel.svelte";
  import Loader from "$lib/Loader.svelte";
</script>

{#if $me}
  <section class="vb-shell home-feed">
    <header class="home-head">
      <MetaLabel prefix="№.001">— Curated by people, not algorithms</MetaLabel>
      <h1 class="vb-display">
        Good to see you,
        <span class="hand">@{$me.handle}.</span>
      </h1>
    </header>

    <Rule label="Feed" align="left" />
    <Feed endpoint="/feed" />
  </section>
{:else}
  <section class="hero vb-shell">
    <div class="grid">
      <div class="meta">
        <MetaLabel prefix="№.001 ·">A curated network</MetaLabel>
        <p class="folio">EST. MMXXVI</p>
      </div>

      <h1 class="title">
        <span class="line one">Velvet</span>
        <span class="line two">Blum<span class="stop">.</span></span>
      </h1>

      <div class="lede">
        <p class="dek">
          A social network with <em>no algorithm</em> and <em>no ads</em>. You curate your own network — slowly, deliberately. When you want to wander, lens through someone else's to see the world through their eyes.
        </p>
        <p class="dek-2">
          Three principles: human-paced. Reader-first. Recommendation by trust, not by feed.
        </p>
      </div>

      <div class="cta">
        <Button variant="primary" href="/signin">Get in →</Button>
        <Button variant="link" href="/explore">Explore curators</Button>
      </div>

      <div class="margin">
        <span class="m-row"><span class="k">01</span> No algorithm</span>
        <span class="m-row"><span class="k">02</span> No ads, ever</span>
        <span class="m-row"><span class="k">03</span> Adopt by trust</span>
        <span class="m-row"><span class="k">04</span> Read-only lenses</span>
      </div>
    </div>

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
        <p>No infinite scroll incentives. Posts surface chronologically from the people you've chosen. The feed ends. You leave.</p>
      </article>
      <article>
        <span class="num">III.</span>
        <h3>Tags, not topics</h3>
        <p>A loose taxonomy of <code>#hashtags</code> threads conversations together without forcing communities or groups. Lightweight by design.</p>
      </article>
      <article>
        <span class="num">IV.</span>
        <h3>Built to outlast</h3>
        <p>No venture incentives, no dark patterns. A small piece of software that minds its manners and stays out of your way.</p>
      </article>
    </div>

    <div class="sigil" aria-hidden="true">
      <Loader size={2} label="" />
    </div>
  </section>
{/if}

<style>
  /* ---------- signed-in home ---------- */
  .home-feed { padding-top: var(--vb-space-6); padding-bottom: var(--vb-space-7); }
  .home-head { margin-bottom: var(--vb-space-5); display: flex; flex-direction: column; gap: var(--vb-space-3); }
  .home-head h1 {
    margin: 0;
    font-size: clamp(2.4rem, 6vw, var(--vb-step-5));
    line-height: 0.98;
  }
  .home-head h1 { color: var(--vb-ink); }
  .home-head .hand { color: var(--vb-accent); }

  /* ---------- signed-out hero ---------- */
  .hero { padding-top: var(--vb-space-7); padding-bottom: var(--vb-space-7); }
  .grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(220px, 280px);
    gap: var(--vb-space-6);
    align-items: start;
  }
  .meta {
    grid-column: 1 / -1;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-bottom: var(--vb-space-5);
    border-bottom: 1px solid var(--vb-rule);
  }
  .folio {
    margin: 0;
    font-family: var(--vb-font-mono);
    font-size: 0.7rem;
    letter-spacing: var(--vb-track-wider);
    text-transform: uppercase;
    color: var(--vb-mute);
  }

  .title {
    grid-column: 1;
    margin: var(--vb-space-5) 0 0;
    font-family: var(--vb-font-display);
    font-weight: 900;
    font-size: clamp(3.6rem, 16vw, var(--vb-step-7));
    line-height: 0.86;
    letter-spacing: -0.045em;
    color: var(--vb-ink);
    text-transform: uppercase;
  }
  .title .line { display: block; }
  .title .one { animation: vb-fade-up 0.8s var(--vb-ease-out) both; }
  .title .two { animation: vb-fade-up 0.8s 0.12s var(--vb-ease-out) both; padding-left: 0.6em; }
  .title .stop { color: var(--vb-signal); }

  .lede {
    grid-column: 1;
    max-width: 56ch;
    margin-top: var(--vb-space-5);
    animation: vb-fade-up 0.8s 0.36s var(--vb-ease-out) both;
  }
  .dek {
    margin: 0;
    font-family: var(--vb-font-display);
    font-size: clamp(1.32rem, 2.2vw, var(--vb-step-3));
    line-height: 1.32;
    letter-spacing: var(--vb-track-snug);
    color: var(--vb-ink-soft);
  }
  .dek em { color: var(--vb-accent); font-weight: 700; }
  .dek-2 {
    margin: 18px 0 0;
    font-family: var(--vb-font-body);
    font-size: var(--vb-step-1);
    line-height: 1.55;
    color: var(--vb-mute);
  }

  .cta {
    grid-column: 1;
    display: flex;
    align-items: center;
    gap: 22px;
    margin-top: var(--vb-space-5);
    animation: vb-fade-up 0.8s 0.5s var(--vb-ease-out) both;
  }

  .margin {
    grid-column: 2;
    grid-row: 2 / span 3;
    align-self: stretch;
    margin-top: var(--vb-space-5);
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: var(--vb-space-3);
    padding-left: 28px;
  }
  .m-row {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 4px;
    font-family: var(--vb-font-display);
    font-weight: 700;
    font-size: clamp(1.1rem, 1.6vw, var(--vb-step-2));
    line-height: 1.1;
    letter-spacing: var(--vb-track-snug);
    text-transform: none;
    color: var(--vb-ink);
    opacity: 0;
    animation: vb-fade-up 0.7s var(--vb-ease-out) forwards;
  }
  .m-row::before {
    content: "";
    position: absolute;
    left: -28px;
    top: 0;
    bottom: 0;
    width: 1px;
    background: var(--vb-accent);
    transform: scaleY(0);
    transform-origin: top;
    animation: vb-mark-grow 0.55s var(--vb-ease-out) forwards;
  }
  .m-row:nth-child(1) { animation-delay: 0.7s; }
  .m-row:nth-child(2) { animation-delay: 0.85s; }
  .m-row:nth-child(3) { animation-delay: 1.0s; }
  .m-row:nth-child(4) { animation-delay: 1.15s; }
  .m-row:nth-child(1)::before { animation-delay: 0.75s; }
  .m-row:nth-child(2)::before { animation-delay: 0.9s; background: var(--vb-accent); }
  .m-row:nth-child(3)::before { animation-delay: 1.05s; }
  .m-row:nth-child(4)::before { animation-delay: 1.2s; background: var(--vb-signal); }
  .m-row .k {
    font-family: var(--vb-font-mono);
    font-weight: 500;
    font-size: 0.66rem;
    letter-spacing: var(--vb-track-wider);
    text-transform: uppercase;
    color: var(--vb-mute);
  }
  .m-row:nth-child(2) .k { color: var(--vb-accent); }
  .m-row:nth-child(4) .k { color: var(--vb-signal); }

  @keyframes vb-mark-grow {
    from { transform: scaleY(0); }
    to   { transform: scaleY(1); }
  }
  @media (prefers-reduced-motion: reduce) {
    .m-row, .m-row::before { animation: none; opacity: 1; transform: none; }
  }

  .thesis {
    margin-top: var(--vb-space-5);
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: var(--vb-space-5);
    padding-bottom: var(--vb-space-7);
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
  .thesis p {
    margin: 0;
    font-size: var(--vb-step-0);
    line-height: 1.55;
    color: var(--vb-ink-soft);
  }
  .thesis code {
    font-family: var(--vb-font-mono);
    font-size: 0.92em;
    color: var(--vb-accent);
  }

  .sigil {
    display: flex;
    justify-content: center;
    padding: var(--vb-space-6) 0 var(--vb-space-4);
    opacity: 0.85;
  }

  @media (max-width: 880px) {
    .grid { grid-template-columns: 1fr; }
    .margin {
      grid-column: 1;
      grid-row: auto;
      padding-left: 0;
      border-left: 0;
      border-top: 1px solid var(--vb-rule);
      padding-top: 18px;
    }
    .m-row { padding-left: 18px; }
    .m-row::before { left: 0; }
    .thesis { grid-template-columns: 1fr 1fr; }
  }
  @media (max-width: 540px) {
    .thesis { grid-template-columns: 1fr; }
  }
</style>
