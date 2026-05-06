<script lang="ts">
  import { api } from "$lib/api";
  import Button from "$lib/Button.svelte";
  import Field from "$lib/Field.svelte";
  import MetaLabel from "$lib/MetaLabel.svelte";

  let email = "";
  let sent = false;
  let busy = false;
  let err: string | null = null;

  async function submit(e: Event) {
    e.preventDefault();
    err = null;
    busy = true;
    try {
      await api("/auth/magic-link", { method: "POST", body: JSON.stringify({ email }) });
      sent = true;
    } catch (e) {
      err = (e as Error).message;
    } finally {
      busy = false;
    }
  }
</script>

<section class="vb-shell auth">
  <div class="card">
    <header>
      <MetaLabel prefix="No. 02">— Authenticate</MetaLabel>
      <h1 class="vb-display">
        {#if sent}
          <span>Mail.</span><em>Sent.</em>
        {:else}
          <span>Welcome</span><em>back.</em>
        {/if}
      </h1>
      <p class="dek">
        {#if sent}
          A magic link is on its way to <span class="mono">{email}</span>. It expires in fifteen minutes.
        {:else}
          We use one-time magic links — no passwords. Drop in your address and we'll send you a key to the door.
        {/if}
      </p>
    </header>

    <span class="bars" aria-hidden="true">
      <i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i>
    </span>

    {#if sent}
      <p class="hint">In dev with no Resend key, the link is logged to the wrangler console.</p>
      <Button variant="ghost" href="/">← Back home</Button>
    {:else}
      <form on:submit={submit} novalidate>
        <Field
          label="Email address"
          type="email"
          bind:value={email}
          placeholder="you@example.com"
          autocomplete="email"
          required
          error={err}
        />
        <div class="actions">
          <Button variant="primary" type="submit" disabled={busy}>
            {busy ? 'Sending…' : 'Send link →'}
          </Button>
          <Button variant="link" href="/">Cancel</Button>
        </div>
      </form>
    {/if}
  </div>
</section>

<style>
  .auth {
    padding-top: var(--vb-space-7);
    padding-bottom: var(--vb-space-7);
    display: flex;
    justify-content: center;
  }
  .card {
    width: 100%;
    max-width: 540px;
    padding: var(--vb-space-6) 0;
    border-top: 1px solid var(--vb-rule);
    border-bottom: 1px solid var(--vb-rule);
  }
  header { margin-bottom: var(--vb-space-4); display: flex; flex-direction: column; gap: var(--vb-space-3); }
  h1 {
    margin: 0;
    font-size: clamp(2.6rem, 8vw, var(--vb-step-5));
    line-height: 0.96;
  }
  h1 span { color: var(--vb-mute); }
  h1 em { color: var(--vb-ink); font-style: italic; padding-left: 0.18em; }
  .dek {
    margin: 0;
    max-width: 44ch;
    color: var(--vb-ink-soft);
    line-height: 1.55;
  }
  .mono { font-family: var(--vb-font-mono); font-size: 0.9em; color: var(--vb-accent); }

  .bars {
    display: flex;
    flex-direction: column;
    gap: 3px;
    width: 80px;
    margin: var(--vb-space-4) 0;
  }
  .bars i {
    height: 2px;
    background: var(--vb-rule);
    transform-origin: left;
    animation: vb-rule-grow 0.6s var(--vb-ease-out) both;
  }
  .bars i:nth-child(1) { animation-delay: 0ms; background: var(--vb-ink); }
  .bars i:nth-child(2) { animation-delay: 60ms; background: var(--vb-ink); }
  .bars i:nth-child(3) { animation-delay: 120ms; background: var(--vb-ink); }
  .bars i:nth-child(4) { animation-delay: 180ms; }
  .bars i:nth-child(5) { animation-delay: 240ms; background: var(--vb-accent); }
  .bars i:nth-child(6) { animation-delay: 300ms; }
  .bars i:nth-child(7) { animation-delay: 360ms; }
  .bars i:nth-child(8) { animation-delay: 420ms; }

  form { display: flex; flex-direction: column; gap: var(--vb-space-4); }
  .actions { display: flex; align-items: center; gap: 18px; }

  .hint {
    margin: 0 0 var(--vb-space-4);
    font-family: var(--vb-font-mono);
    font-size: 0.7rem;
    letter-spacing: var(--vb-track-wide);
    text-transform: uppercase;
    color: var(--vb-mute);
  }
</style>
