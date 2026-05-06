<script lang="ts">
  export let url: string | null = null;
  export let handle: string;
  export let size = 32;

  $: initials = (handle ?? "?").slice(0, 2).toUpperCase();
  $: hue = [...handle].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
</script>

{#if url}
  <img src={url} alt="" style="width:{size}px;height:{size}px" class="av" />
{:else}
  <span class="av fallback" style="width:{size}px;height:{size}px;font-size:{Math.floor(size*0.4)}px;background:hsl({hue} 40% 30%)">{initials}</span>
{/if}

<style>
  .av {
    border-radius: 50%; display: inline-flex; align-items: center; justify-content: center;
    color: white; font-weight: 600; flex-shrink: 0; object-fit: cover;
    border: 1px solid #2a1d44;
  }
</style>
