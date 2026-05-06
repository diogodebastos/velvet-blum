<script lang="ts">
  export let bars: number = 8;
  export let gap: string = 'var(--vb-scan-gap)';
  export let bar: string = 'var(--vb-scan-bar)';
  export let color: string = 'currentColor';
  export let width: string = '100%';
  export let animated: boolean = false;
  export let intent: 'ink' | 'accent' | 'signal' | 'mute' = 'ink';

  const intents = {
    ink: 'var(--vb-ink)',
    accent: 'var(--vb-accent)',
    signal: 'var(--vb-signal)',
    mute: 'var(--vb-mute)',
  };
  $: paint = color === 'currentColor' ? intents[intent] : color;
</script>

<span
  class="scan"
  class:animated
  style="--bars:{bars}; --gap:{gap}; --bar:{bar}; --paint:{paint}; --w:{width};"
  aria-hidden="true"
></span>

<style>
  .scan {
    display: block;
    width: var(--w);
    height: calc(var(--bars) * var(--bar) + (var(--bars) - 1) * var(--gap));
    background-image: repeating-linear-gradient(
      to bottom,
      var(--paint) 0,
      var(--paint) var(--bar),
      transparent var(--bar),
      transparent calc(var(--bar) + var(--gap))
    );
    background-size: 100% calc(var(--bar) + var(--gap));
  }
  .scan.animated {
    background-size: 200% calc(var(--bar) + var(--gap));
    animation: vb-scan-sweep 3.4s var(--vb-ease) infinite;
  }
</style>
