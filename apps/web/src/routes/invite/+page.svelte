<script lang="ts">
  import { page } from "$app/stores";
  import Brand from "$lib/Brand.svelte";
  import Button from "$lib/Button.svelte";
  import Field from "$lib/Field.svelte";
  import Loader from "$lib/Loader.svelte";
  import MetaLabel from "$lib/MetaLabel.svelte";

  let email = "";
  let busy = false;
  let err: string | null = null;
  let result: { url: string; email: string; expiresAt: number } | null = null;
  let copied = false;

  $: key = $page.url.searchParams.get("key") ?? "";

  async function submit(e: Event) {
    e.preventDefault();
    if (!key) {
      err = "Missing invite key in URL.";
      return;
    }
    err = null;
    busy = true;
    try {
      const res = await fetch("/api/admin/invite", {
        method: "POST",
        credentials: "include",
        headers: {
          "content-type": "application/json",
          "x-invite-secret": key,
        },
        body: JSON.stringify({ email }),
      });
      const text = await res.text();
      const data = text ? JSON.parse(text) : null;
      if (!res.ok) throw new Error((data && data.error) ?? `HTTP ${res.status}`);
      result = data;
    } catch (e) {
      err = (e as Error).message;
    } finally {
      busy = false;
    }
  }

  async function copy() {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.url);
      copied = true;
      setTimeout(() => (copied = false), 1800);
    } catch {}
  }
</script>

<section class="vb-shell auth">
  <div class="card">
    <header>
      <MetaLabel>Invitation</MetaLabel>
      <h1 class="vb-display caps">
        {#if result}
          You're<br />in.
        {:else}
          Welcome<br />aboard.
        {/if}
      </h1>
      <p class="dek">
        {#if result}
          Your sign-in link is ready. Open it on the device you want to use — it works once and expires in fourteen days.
        {:else if !key}
          This invite link is missing its key. Ask whoever sent it for the full URL.
        {:else}
          Drop your email below and we'll mint a one-time sign-in link for you. No password — the link is the key.
        {/if}
      </p>
    </header>

    <div class="mark">
      <Brand variant="lockup" size={1.4} href={null} />
    </div>

    {#if result}
      <div class="result">
        <span class="label">Sign-in URL</span>
        <a class="url" href={result.url}>{result.url}</a>
        <div class="actions">
          <Button variant="primary" href={result.url}>Continue →</Button>
          <Button variant="ghost" type="button" on:click={copy}>
            {copied ? "Copied ✓" : "Copy link"}
          </Button>
        </div>
      </div>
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
          <Button variant="primary" type="submit" disabled={busy || !key}>
            {busy ? "Generating…" : "Generate link →"}
          </Button>
          <Button variant="link" href="/">Cancel</Button>
        </div>
        <div class="outro" aria-hidden="true">
          <Loader label="Ready" size={1.4} block />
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
    line-height: 0.9;
    color: var(--vb-ink);
  }
  .dek {
    margin: 0;
    max-width: 44ch;
    color: var(--vb-ink-soft);
    line-height: 1.55;
  }

  .mark { margin: var(--vb-space-4) 0; }

  form { display: flex; flex-direction: column; gap: var(--vb-space-4); }
  .actions { display: flex; align-items: center; gap: 18px; flex-wrap: wrap; }

  .result { display: flex; flex-direction: column; gap: var(--vb-space-3); }
  .label {
    font-family: var(--vb-font-mono);
    font-size: 0.7rem;
    letter-spacing: var(--vb-track-wide);
    text-transform: uppercase;
    color: var(--vb-mute);
  }
  .url {
    display: block;
    font-family: var(--vb-font-mono);
    font-size: 0.85rem;
    color: var(--vb-accent);
    word-break: break-all;
    padding: var(--vb-space-3);
    border: 1px solid var(--vb-rule);
    background: var(--vb-bg-soft, transparent);
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .url:hover { color: var(--vb-ink); }
  .outro { margin-top: var(--vb-space-4); }
</style>
