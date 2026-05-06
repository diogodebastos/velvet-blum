<script lang="ts">
  export let label: string | null = null;
  export let align: 'left' | 'center' | 'right' = 'left';
  export let weight: 'hair' | 'thick' = 'hair';
  export let intent: 'rule' | 'ink' | 'accent' = 'rule';

  const colors = {
    rule: 'var(--vb-rule)',
    ink: 'var(--vb-ink)',
    accent: 'var(--vb-accent)',
  };
</script>

<div class="rule" data-align={align} style="--c:{colors[intent]}; --w:{weight === 'thick' ? '2px' : '1px'};">
  {#if label && align !== 'left'}<span class="line"></span>{/if}
  {#if label}<span class="label">{label}</span>{/if}
  <span class="line"></span>
</div>

<style>
  .rule {
    display: flex;
    align-items: center;
    gap: 14px;
    width: 100%;
    margin: 0;
  }
  .line {
    flex: 1;
    height: var(--w);
    background: var(--c);
    transform-origin: left;
  }
  .label {
    font-family: var(--vb-font-mono);
    font-size: 0.7rem;
    letter-spacing: var(--vb-track-wider);
    text-transform: uppercase;
    color: var(--vb-mute);
    white-space: nowrap;
  }
  [data-align='left']  { justify-content: flex-start; }
  [data-align='center'] .label { order: 2; }
  [data-align='center'] .line:nth-of-type(1) { order: 1; }
  [data-align='center'] .line:nth-of-type(2) { order: 3; }
  [data-align='right'] .line:last-child { display: none; }
  [data-align='right'] .label { order: 2; }
</style>
