<script lang="ts">
  export let prefix: string | null = null;
  export let intent: 'mute' | 'ink' | 'accent' | 'signal' = 'mute';
  const colors = {
    mute: 'var(--vb-mute)',
    ink: 'var(--vb-ink)',
    accent: 'var(--vb-accent)',
    signal: 'var(--vb-signal)',
  };
</script>

<span class="meta" style="color:{colors[intent]}">
  {#if prefix}<span class="prefix">{prefix}</span>{/if}
  <slot />
</span>

<style>
  .meta {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font-family: var(--vb-font-mono);
    font-size: 0.7rem;
    font-weight: 500;
    letter-spacing: var(--vb-track-wider);
    text-transform: uppercase;
    line-height: 1;
  }
  .prefix {
    opacity: 0.7;
  }
</style>
