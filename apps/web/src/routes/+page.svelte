<script lang="ts">
  import { me } from "$lib/session";
  import Feed from "$lib/Feed.svelte";
</script>

{#if $me}
  <aside class="lens-explainer">
    <strong>🔭 the lens — your superpower here.</strong>
    Visit anyone's profile and tap <em>"hop on @them"</em> to see the world through their curated network. Trust someone's taste? Adopt their accounts à la carte. No algorithm, no ads.
  </aside>
  <Feed endpoint="/feed" />
{:else}
  <section class="hero">
    <h1>velvet blum</h1>
    <p>A social network with no algorithm and no ads. You curate your network. Hop into someone else's to see through their lens.</p>
    <a class="cta" href="/signin">get in</a>
  </section>
{/if}

<style>
  .hero { max-width: 540px; margin: 60px auto; padding: 0 20px; text-align: center; }
  h1 { font-size: 3rem; margin: 0 0 12px; letter-spacing: -0.02em; }
  p { color: #c4b8de; line-height: 1.5; }
  .cta { display: inline-block; margin-top: 24px; padding: 12px 24px; background: #6c3fc1; color: white; border-radius: 999px; text-decoration: none; }
  .lens-explainer {
    max-width: 600px; margin: 14px auto 0; padding: 12px 16px;
    background: linear-gradient(90deg, rgba(108,63,193,0.15), rgba(42,29,68,0.15));
    border: 1px solid #3a2960; border-radius: 12px;
    color: #c4b8de; line-height: 1.5; font-size: 0.92em;
  }
  .lens-explainer strong { color: #ece6f4; display: block; margin-bottom: 4px; }
  .lens-explainer em { color: #c4a3ff; font-style: normal; font-weight: 500; }
</style>
