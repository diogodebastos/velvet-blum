<script lang="ts">
  export let tag: string;
  export let count: number | null = null;
  export let href: string | null = null;
  export let active: boolean = false;
  $: clean = tag.replace(/^#/, '');
  $: target = href ?? `/t/${encodeURIComponent(clean)}`;
</script>

<a class="tag" class:active href={target} on:click>
  <span class="hash">#</span><span class="word">{clean}</span>
  {#if count !== null}<span class="count">{count}</span>{/if}
</a>

<style>
  .tag {
    display: inline-flex;
    align-items: baseline;
    gap: 3px;
    padding: 4px 0;
    font-family: var(--vb-font-mono);
    font-size: 0.78rem;
    letter-spacing: var(--vb-track-snug);
    color: var(--vb-ink-soft);
    text-decoration: none;
    transition: color var(--vb-dur-fast) var(--vb-ease);
    border-bottom: 1px solid transparent;
  }
  .hash { color: var(--vb-mute); }
  .count {
    margin-left: 6px;
    font-size: 0.66rem;
    color: var(--vb-mute);
    letter-spacing: var(--vb-track-wide);
  }
  .tag:hover, .tag.active {
    color: var(--vb-accent);
    border-bottom-color: var(--vb-accent);
  }
  .tag:hover .hash, .tag.active .hash { color: var(--vb-accent); }
</style>
