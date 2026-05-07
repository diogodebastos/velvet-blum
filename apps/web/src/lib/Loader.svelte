<script lang="ts">
  export let label: string = "Loading";
  export let size: number = 1;
  export let block: boolean = false;
</script>

<span class="loader" class:block style="--scale:{size}" aria-label={label} role="status">
  <span class="bars" aria-hidden="true">
    <i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i>
  </span>
  <span class="dot" aria-hidden="true"></span>
</span>

<style>
  .loader {
    --scale: 1;
    display: inline-flex;
    align-items: center;
    gap: 10px;
  }
  .loader.block {
    display: flex;
    justify-content: center;
    padding: var(--vb-space-5) 0;
    width: 100%;
  }
  .bars {
    display: inline-flex;
    flex-direction: column;
    gap: 2px;
    width: calc(48px * var(--scale));
  }
  .bars i {
    display: block;
    height: 2px;
    background: var(--vb-accent);
    transform-origin: left;
    transform: scaleX(0);
    animation: vb-loader 1.6s var(--vb-ease-out) infinite;
    transition: background var(--vb-dur-fast) var(--vb-ease);
  }
  .loader:hover .bars i { background: var(--vb-ink); }
  .loader:hover .bars i:nth-child(6) { background: var(--vb-accent); }
  .bars i:nth-child(1) { animation-delay: 0ms; }
  .bars i:nth-child(2) { animation-delay: 60ms; }
  .bars i:nth-child(3) { animation-delay: 120ms; }
  .bars i:nth-child(4) { animation-delay: 180ms; width: 60%; }
  .bars i:nth-child(5) { animation-delay: 240ms; }
  .bars i:nth-child(6) { animation-delay: 300ms; background: var(--vb-signal); }
  .bars i:nth-child(7) { animation-delay: 360ms; }
  .bars i:nth-child(8) { animation-delay: 420ms; width: 40%; }

  .dot {
    width: 5px; height: 5px;
    background: var(--vb-signal);
    border-radius: 50%;
    transform: translateY(0.4em);
    animation: vb-loader-dot 1.6s var(--vb-ease) infinite;
  }

  @keyframes vb-loader {
    0%   { transform: scaleX(0); }
    35%  { transform: scaleX(1); }
    65%  { transform: scaleX(1); }
    100% { transform: scaleX(0); transform-origin: right; }
  }
  @keyframes vb-loader-dot {
    0%, 100% { opacity: 0.3; }
    50%      { opacity: 1; }
  }

  @media (prefers-reduced-motion: reduce) {
    .bars i, .dot { animation: none; }
    .bars i { transform: scaleX(1); opacity: 0.5; }
  }
</style>
