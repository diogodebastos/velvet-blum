<script lang="ts">
  import { avatarGradient, initials as toInitials } from './tokens';

  export let url: string | null = null;
  export let handle: string;
  export let size: number = 36;
  export let ring: 'none' | 'rule' | 'accent' | 'scan' = 'rule';

  $: text = toInitials(handle ?? '·');
  $: gradient = avatarGradient(handle ?? '·');
</script>

<span
  class="av"
  data-ring={ring}
  style="--s:{size}px"
>
  {#if url}
    <img src={url} alt="" loading="lazy" />
  {:else}
    <span class="fb" style="background-image:{gradient}; font-size:{Math.floor(size * 0.36)}px;">
      <span class="fb-text">{text}</span>
    </span>
  {/if}
</span>

<style>
  .av {
    position: relative;
    display: inline-flex;
    width: var(--s);
    height: var(--s);
    flex-shrink: 0;
  }
  img, .fb {
    width: 100%;
    height: 100%;
    border-radius: 50%;
    object-fit: cover;
  }
  .fb {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-family: var(--vb-font-mono);
    font-weight: 500;
    letter-spacing: 0.02em;
    line-height: 1;
    background-color: var(--vb-bg-elev);
    background-size: cover;
    overflow: hidden;
    color: var(--vb-ink);
  }
  .fb-text {
    position: relative;
    z-index: 1;
    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.45);
    mix-blend-mode: normal;
  }
  [data-ring='rule'] img,
  [data-ring='rule'] .fb { box-shadow: 0 0 0 1px var(--vb-rule); }
  [data-ring='accent'] img,
  [data-ring='accent'] .fb { box-shadow: 0 0 0 1px var(--vb-accent); }
  [data-ring='scan']::after {
    content: '';
    position: absolute;
    inset: -3px;
    border-radius: 50%;
    background: repeating-conic-gradient(var(--vb-accent) 0 6deg, transparent 6deg 12deg);
    -webkit-mask: radial-gradient(circle, transparent calc(50% - 2px), #000 calc(50% - 2px), #000 50%, transparent 50%);
            mask: radial-gradient(circle, transparent calc(50% - 2px), #000 calc(50% - 2px), #000 50%, transparent 50%);
    pointer-events: none;
  }
</style>
