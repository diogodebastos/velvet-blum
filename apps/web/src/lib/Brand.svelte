<script lang="ts">
  export let variant: 'lockup' | 'mark' | 'wide' = 'lockup';
  export let href: string | null = '/';
  export let size: number = 1;
</script>

{#if href}
  <a {href} class="brand" class:wide={variant === 'wide'} style="--scale:{size}">
    {#if variant !== 'mark'}
      <span class="word">Velvet Blum</span>
    {/if}
    <span class="bars" aria-hidden="true">
      <i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i>
    </span>
    <span class="dot" aria-hidden="true"></span>
  </a>
{:else}
  <span class="brand" class:wide={variant === 'wide'} style="--scale:{size}">
    {#if variant !== 'mark'}
      <span class="word">Velvet Blum</span>
    {/if}
    <span class="bars" aria-hidden="true">
      <i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i>
    </span>
    <span class="dot" aria-hidden="true"></span>
  </span>
{/if}

<style>
  .brand {
    --scale: 1;
    display: inline-flex;
    align-items: center;
    gap: 10px;
    color: var(--vb-ink);
    font-family: var(--vb-font-display);
    font-size: calc(1.18rem * var(--scale));
    letter-spacing: var(--vb-track-snug);
    line-height: 1;
    text-decoration: none;
  }
  .brand.wide {
    font-size: calc(1.6rem * var(--scale));
  }
  .word {
    display: inline-block;
    font-style: italic;
  }
  .bars {
    display: inline-flex;
    flex-direction: column;
    gap: 2px;
    width: calc(22px * var(--scale));
  }
  .bars i {
    display: block;
    height: 1px;
    background: var(--vb-ink);
  }
  .bars i:nth-child(5) { width: 60%; }
  .bars i:nth-child(7) { background: var(--vb-accent); }
  .dot {
    width: 5px; height: 5px;
    background: var(--vb-signal);
    border-radius: 50%;
    transform: translateY(0.4em);
  }
  .brand:hover .bars i { background: var(--vb-accent); transition: background var(--vb-dur-fast) var(--vb-ease); }
  .brand:hover .bars i:nth-child(7) { background: var(--vb-signal); }
</style>
