<script lang="ts">
  import { me } from "$lib/session";
  import Feed from "$lib/Feed.svelte";
  import Button from "$lib/Button.svelte";
  import Rule from "$lib/Rule.svelte";
  import MetaLabel from "$lib/MetaLabel.svelte";
  import Loader from "$lib/Loader.svelte";

  const greetings = [
    "Good to see you,",
    "Welcome back,",
    "There you are,",
    "Hello again,",
    "Glad you're here,",
    "Pull up a chair,",
    "Right on time,",
    "Nice to have you,",
    "Step inside,",
    "Take your time,",
  ];
  const greeting = greetings[Math.floor(Math.random() * greetings.length)];
</script>

{#if $me}
  <section class="vb-shell home-feed">
    <header class="home-head">
      <MetaLabel>Curated by people, not algorithms</MetaLabel>
      <h1 class="vb-display">
        {greeting}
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
        <MetaLabel>A curated network</MetaLabel>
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
        <a class="cta-secondary" href="/explore">Explore curators</a>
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
        <h3>End-to-end encrypted DMs</h3>
        <p>Direct messages are sealed on your device with a key only you hold. The server stores ciphertext — we can't read your conversations, and neither can anyone else.</p>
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
    color: var(--vb-ink);
  }
  .home-head .hand { color: var(--vb-accent); }

  /* ---------- signed-out hero ---------- */
  .hero { padding-top: var(--vb-space-7); padding-bottom: var(--vb-space-7); }
  .grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: var(--vb-space-5);
    align-items: start;
  }
  .meta {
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
    margin: var(--vb-space-3) 0 0;
    font-family: var(--vb-font-display);
    font-weight: 900;
    font-size: clamp(3.6rem, 16vw, var(--vb-step-7));
    line-height: 0.86;
    letter-spacing: -0.045em;
    color: var(--vb-ink);
    text-transform: uppercase;
  }
  .title .line { display: block; }
  .title .one { animation: vb-fade-up 0.32s var(--vb-ease-out) both; }
  .title .two { animation: vb-fade-up 0.32s 0.08s var(--vb-ease-out) both; padding-left: 0.6em; }
  .title .stop { color: var(--vb-signal); }

  .lede {
    max-width: 56ch;
    margin-top: var(--vb-space-4);
    animation: vb-fade-up 0.32s 0.16s var(--vb-ease-out) both;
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
    display: flex;
    align-items: center;
    gap: 22px;
    margin-top: var(--vb-space-5);
    animation: vb-fade-up 0.32s 0.24s var(--vb-ease-out) both;
  }
  .cta-secondary {
    color: var(--vb-mute);
    font-family: var(--vb-font-mono);
    font-size: 0.74rem;
    letter-spacing: var(--vb-track-wider);
    text-transform: uppercase;
    text-decoration: none;
    border-bottom: 1px solid var(--vb-rule);
    padding-bottom: 2px;
    transition: color var(--vb-dur-fast) var(--vb-ease), border-color var(--vb-dur-fast) var(--vb-ease);
  }
  .cta-secondary:hover { color: var(--vb-accent); border-bottom-color: var(--vb-accent); }

  @media (prefers-reduced-motion: reduce) {
    .title .one, .title .two, .lede, .cta { animation: none; opacity: 1; transform: none; }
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
    .thesis { grid-template-columns: 1fr 1fr; }
  }
  @media (max-width: 540px) {
    .thesis { grid-template-columns: 1fr; }
  }
</style>
