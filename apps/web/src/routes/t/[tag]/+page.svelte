<script lang="ts">
  import { page } from "$app/stores";
  import Feed from "$lib/Feed.svelte";
  $: tag = $page.params.tag;
</script>

<section class="head">
  <h2>#{tag}</h2>
  <p>posts tagged <code>#{tag}</code></p>
</section>

{#key tag}
  <Feed endpoint={`/tags/${tag}`} />
{/key}

<style>
  .head { max-width: 600px; margin: 20px auto 0; padding: 0 16px; }
  h2 { margin: 0; }
  p { color: #8a7ea4; margin: 4px 0 0; }
  code { color: #c4b8de; }
</style>
