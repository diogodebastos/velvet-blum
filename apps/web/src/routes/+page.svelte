<script lang="ts">
  import { me } from "$lib/session";
  import Feed from "$lib/Feed.svelte";
  import Button from "$lib/Button.svelte";
  import Rule from "$lib/Rule.svelte";
  import MetaLabel from "$lib/MetaLabel.svelte";
</script>

{#if $me}
  <section class="vb-shell home-feed">
    <header class="home-head">
      <MetaLabel prefix="№.001">— Curated by people, not algorithms</MetaLabel>
      <h1 class="vb-display">
        <span class="welcome">Good to see you,</span>
        <em class="hand">@{$me.handle}.</em>
      </h1>
    </header>

    <aside class="lens">
      <span class="ribbon" aria-hidden="true">
        <i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i>
      </span>
      <div class="lens-body">
        <span class="kicker">The Lens — your superpower here</span>
        <p>
          Visit anyone's profile and tap <em>Hop on @them</em> to see the world through their curated network.
          Trust someone's taste? Adopt their accounts à la carte. No algorithm. No ads.
        </p>
      </div>
    </aside>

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
        <span class="line two">
          <span class="ampersand">&amp;</span>
          <em>Blum.</em>
        </span>
        <span class="bars" aria-hidden="true">
          <i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i>
        </span>
      </h1>

      <div class="lede">
        <p class="dek">
          A social network with <em>no algorithm</em> and <em>no ads</em>. You curate your own network — slowly, deliberately. When you want to wander, hop into someone else's to see the world through their lens.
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
        <p>Hop into a curator's network read-only. See what they see. Adopt accounts you like, leave the rest. The lens never overrides your feed — it stands beside it.</p>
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
  .home-head .welcome { color: var(--vb-mute); }
  .home-head .hand { color: var(--vb-ink); font-style: italic; }

  .lens {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 22px;
    align-items: start;
    margin: var(--vb-space-4) 0 var(--vb-space-6);
    padding: 22px 0;
    border-top: 1px solid var(--vb-rule);
    border-bottom: 1px solid var(--vb-rule);
  }
  .ribbon {
    display: inline-flex;
    flex-direction: column;
    gap: 3px;
    width: 60px;
    padding-top: 6px;
  }
  .ribbon i {
    height: 2px;
    background: var(--vb-ink);
    transform-origin: left;
    animation: vb-rule-grow 0.6s var(--vb-ease-out) both;
  }
  .ribbon i:nth-child(1) { animation-delay: 0ms; }
  .ribbon i:nth-child(2) { animation-delay: 60ms; }
  .ribbon i:nth-child(3) { animation-delay: 120ms; }
  .ribbon i:nth-child(4) { animation-delay: 180ms; }
  .ribbon i:nth-child(5) { animation-delay: 240ms; width: 60%; }
  .ribbon i:nth-child(6) { animation-delay: 300ms; }
  .ribbon i:nth-child(7) { animation-delay: 360ms; background: var(--vb-accent); }
  .ribbon i:nth-child(8) { animation-delay: 420ms; }

  .lens-body { display: flex; flex-direction: column; gap: 8px; }
  .lens .kicker {
    font-family: var(--vb-font-mono);
    font-size: 0.7rem;
    letter-spacing: var(--vb-track-wider);
    text-transform: uppercase;
    color: var(--vb-mute);
  }
  .lens p {
    margin: 0;
    font-family: var(--vb-font-display);
    font-size: var(--vb-step-2);
    line-height: 1.35;
    letter-spacing: var(--vb-track-snug);
    color: var(--vb-ink-soft);
  }
  .lens em { color: var(--vb-accent); font-style: italic; }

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
    position: relative;
    font-family: var(--vb-font-display);
    font-weight: 400;
    font-size: clamp(3.2rem, 14vw, var(--vb-step-7));
    line-height: 0.86;
    letter-spacing: -0.04em;
    color: var(--vb-ink);
  }
  .title .line { display: block; }
  .title .one { animation: vb-fade-up 0.8s var(--vb-ease-out) both; }
  .title .two { animation: vb-fade-up 0.8s 0.12s var(--vb-ease-out) both; padding-left: 0.6em; }
  .title .ampersand {
    font-style: italic;
    color: var(--vb-accent);
    margin-right: 0.18em;
  }
  .title em { font-style: italic; }
  .title .bars {
    position: absolute;
    right: 0;
    top: 0;
    display: inline-flex;
    flex-direction: column;
    gap: 4px;
    width: 100px;
  }
  .title .bars i {
    height: 2px;
    background: var(--vb-ink);
    transform-origin: right;
    animation: vb-rule-grow 0.6s var(--vb-ease-out) both;
    transform-origin: right;
  }
  .title .bars i:nth-child(1) { animation-delay: 200ms; }
  .title .bars i:nth-child(2) { animation-delay: 260ms; }
  .title .bars i:nth-child(3) { animation-delay: 320ms; }
  .title .bars i:nth-child(4) { animation-delay: 380ms; width: 70%; align-self: flex-end; }
  .title .bars i:nth-child(5) { animation-delay: 440ms; }
  .title .bars i:nth-child(6) { animation-delay: 500ms; background: var(--vb-accent); }
  .title .bars i:nth-child(7) { animation-delay: 560ms; }
  .title .bars i:nth-child(8) { animation-delay: 620ms; width: 40%; align-self: flex-end; background: var(--vb-signal); }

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
  .dek em { color: var(--vb-accent); font-style: italic; }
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
    margin-top: var(--vb-space-5);
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding-left: 22px;
    border-left: 1px solid var(--vb-rule);
    animation: vb-fade-up 0.8s 0.6s var(--vb-ease-out) both;
  }
  .m-row {
    display: flex;
    gap: 14px;
    font-family: var(--vb-font-mono);
    font-size: 0.74rem;
    letter-spacing: var(--vb-track-wide);
    text-transform: uppercase;
    color: var(--vb-ink-soft);
  }
  .m-row .k { color: var(--vb-mute); }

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
    font-style: italic;
    font-weight: 400;
    font-size: var(--vb-step-3);
    line-height: 1.05;
    letter-spacing: var(--vb-track-snug);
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

  @media (max-width: 880px) {
    .grid { grid-template-columns: 1fr; }
    .margin { grid-column: 1; padding-left: 0; border-left: 0; border-top: 1px solid var(--vb-rule); padding-top: 18px; }
    .title .bars { display: none; }
    .thesis { grid-template-columns: 1fr 1fr; }
  }
  @media (max-width: 540px) {
    .thesis { grid-template-columns: 1fr; }
  }
</style>
