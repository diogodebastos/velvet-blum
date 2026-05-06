<script lang="ts">
  import { me } from "$lib/session";
  import Feed from "$lib/Feed.svelte";
</script>

{#if $me}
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
</style>
