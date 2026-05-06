<script lang="ts">
  export let variant: 'primary' | 'ghost' | 'link' | 'danger' = 'primary';
  export let size: 'sm' | 'md' = 'md';
  export let href: string | null = null;
  export let type: 'button' | 'submit' | 'reset' = 'button';
  export let disabled: boolean = false;
  export let block: boolean = false;
  export let title: string | undefined = undefined;
</script>

{#if href}
  <a
    {href}
    {title}
    class="btn"
    data-variant={variant}
    data-size={size}
    class:block
    class:disabled
    aria-disabled={disabled || undefined}
    on:click
  >
    <span class="label"><slot /></span>
    <span class="sweep" aria-hidden="true"></span>
  </a>
{:else}
  <button
    {type}
    {title}
    class="btn"
    data-variant={variant}
    data-size={size}
    class:block
    {disabled}
    on:click
  >
    <span class="label"><slot /></span>
    <span class="sweep" aria-hidden="true"></span>
  </button>
{/if}

<style>
  .btn {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 12px 18px;
    border: 1px solid transparent;
    border-radius: 0;
    font-family: var(--vb-font-mono);
    font-size: 0.74rem;
    font-weight: 500;
    letter-spacing: var(--vb-track-wider);
    text-transform: uppercase;
    cursor: pointer;
    overflow: hidden;
    isolation: isolate;
    transition: color var(--vb-dur-fast) var(--vb-ease),
                background var(--vb-dur-fast) var(--vb-ease),
                border-color var(--vb-dur-fast) var(--vb-ease);
    text-decoration: none;
  }
  .btn[data-size='sm'] { padding: 8px 12px; font-size: 0.66rem; }
  .btn.block { display: flex; width: 100%; }
  .btn:disabled, .btn.disabled { opacity: 0.45; cursor: not-allowed; pointer-events: none; }

  .label { position: relative; z-index: 2; }
  .sweep {
    position: absolute;
    inset: 0;
    z-index: 1;
    pointer-events: none;
    background: repeating-linear-gradient(
      to bottom,
      currentColor 0,
      currentColor 2px,
      transparent 2px,
      transparent 6px
    );
    opacity: 0;
    transform: translateX(-100%);
    transition: transform var(--vb-dur-base) var(--vb-ease-out), opacity var(--vb-dur-fast) var(--vb-ease);
  }
  .btn:hover .sweep { opacity: 0.18; transform: translateX(0); }

  /* primary */
  [data-variant='primary'] {
    background: var(--vb-ink);
    color: var(--vb-bg);
    border-color: var(--vb-ink);
  }
  [data-variant='primary']:hover { background: var(--vb-accent); border-color: var(--vb-accent); color: var(--vb-accent-ink); }

  /* ghost */
  [data-variant='ghost'] {
    background: transparent;
    color: var(--vb-ink);
    border-color: var(--vb-rule);
  }
  [data-variant='ghost']:hover {
    border-color: var(--vb-ink);
    background: var(--vb-bg-elev);
  }

  /* danger */
  [data-variant='danger'] {
    background: transparent;
    color: var(--vb-danger);
    border-color: var(--vb-rule);
  }
  [data-variant='danger']:hover {
    background: var(--vb-danger-bg);
    border-color: var(--vb-danger);
  }

  /* link */
  [data-variant='link'] {
    padding: 4px 0;
    border: 0;
    background: none;
    color: var(--vb-ink);
    text-transform: none;
    font-family: var(--vb-font-body);
    font-size: var(--vb-step-0);
    letter-spacing: 0;
  }
  [data-variant='link']::after {
    content: '';
    position: absolute;
    left: 0; right: 0; bottom: 2px;
    height: 1px;
    background: var(--vb-ink);
    transform: scaleX(0.18);
    transform-origin: left;
    transition: transform var(--vb-dur-base) var(--vb-ease-out);
  }
  [data-variant='link']:hover::after { transform: scaleX(1); }
  [data-variant='link']:hover { color: var(--vb-accent); }
  [data-variant='link'] .sweep { display: none; }
</style>
