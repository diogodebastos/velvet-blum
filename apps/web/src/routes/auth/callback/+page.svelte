<script lang="ts">
  import { onMount } from "svelte";
  import { goto } from "$app/navigation";
  import { page } from "$app/stores";
  import { api } from "$lib/api";
  import { refreshMe } from "$lib/session";
  import Button from "$lib/Button.svelte";
  import Field from "$lib/Field.svelte";
  import MetaLabel from "$lib/MetaLabel.svelte";
  import { generateKeypair, wrapPrivateKey, cacheKeys } from "$lib/crypto";
  import { dmKeys } from "$lib/dmSession";

  let needsProfile = false;
  let step: "handle" | "passphrase" = "handle";
  let token = "";
  let email = "";
  let handle = "";
  let displayName = "";
  let pass = "";
  let pass2 = "";
  let err: string | null = null;
  let busy = false;

  onMount(async () => {
    const t = $page.url.searchParams.get("token");
    if (!t) { err = "missing token"; return; }
    try {
      const r = await api<{ status: string; token?: string; email?: string }>(`/auth/callback?token=${t}`);
      if (r.status === "signed_in") {
        await refreshMe();
        goto("/");
      } else {
        needsProfile = true;
        token = r.token!;
        email = r.email!;
      }
    } catch (e) { err = (e as Error).message; }
  });

  async function complete(e: Event) {
    e.preventDefault();
    err = null;
    busy = true;
    try {
      await api("/auth/complete", { method: "POST", body: JSON.stringify({ token, handle, displayName }) });
      await refreshMe();
      step = "passphrase";
      busy = false;
    } catch (e) { err = (e as Error).message; busy = false; }
  }

  async function setupPassphrase(e: Event) {
    e.preventDefault();
    err = null;
    if (pass.length < 4) { err = "Passphrase must be at least 4 characters."; return; }
    if (pass !== pass2) { err = "Passphrases don't match."; return; }
    busy = true;
    try {
      const kp = await generateKeypair();
      const bundle = await wrapPrivateKey(kp.privateKey, pass);
      await api("/dm/keys", {
        method: "POST",
        body: JSON.stringify({
          publicKey: bundle.publicKey,
          wrappedPrivKey: bundle.wrappedPrivKey,
          kdfSalt: bundle.kdfSalt,
          kdfParams: bundle.kdfParams,
        }),
      });
      await cacheKeys(bundle.publicKey, kp.privateKey);
      dmKeys.set({ publicKey: bundle.publicKey, privateKey: kp.privateKey });
      goto("/");
    } catch (e) {
      err = (e as Error).message ?? "Setup failed.";
      busy = false;
    }
  }

  function skipPassphrase() {
    goto("/");
  }
</script>

<section class="vb-shell auth">
  <div class="card">
    {#if needsProfile && step === "handle"}
      <header>
        <MetaLabel>Finish setup</MetaLabel>
        <h1 class="vb-display caps">Pick a<br />handle.</h1>
        <p class="dek">Signing in as <span class="mono">{email}</span>. This is the public name your network will know you by.</p>
      </header>

      <form on:submit={complete} novalidate>
        <Field
          label="Handle"
          bind:value={handle}
          placeholder="lowercase, underscores ok"
          required
          hint="Two to twenty-four characters · a-z, 0-9, _"
        />
        <Field
          label="Display name"
          bind:value={displayName}
          placeholder="Your name in print"
          required
        />
        {#if err}<p class="err">▲ {err}</p>{/if}
        <div class="actions">
          <Button variant="primary" type="submit" disabled={busy}>
            {busy ? 'Creating…' : 'Continue →'}
          </Button>
        </div>
      </form>
    {:else if needsProfile && step === "passphrase"}
      <header>
        <MetaLabel>Encryption setup</MetaLabel>
        <h1 class="vb-display caps">Pick a<br />passphrase.</h1>
        <p class="dek">DMs are end-to-end encrypted. Your private key will be wrapped with this passphrase so you can unlock messages on any device. We can't recover it — write it down.</p>
      </header>

      <form on:submit={setupPassphrase} novalidate>
        <Field
          label="Passphrase"
          type="password"
          bind:value={pass}
          autocomplete="new-password"
          required
          hint="At least four characters"
        />
        <Field
          label="Confirm"
          type="password"
          bind:value={pass2}
          autocomplete="new-password"
          required
        />
        {#if err}<p class="err">▲ {err}</p>{/if}
        <div class="actions">
          <Button variant="primary" type="submit" disabled={busy}>
            {busy ? 'Generating…' : 'Generate keys →'}
          </Button>
          <Button variant="ghost" type="button" on:click={skipPassphrase} disabled={busy}>
            Skip for now
          </Button>
        </div>
      </form>
    {:else if err}
      <header>
        <MetaLabel prefix="▲" intent="signal">Error</MetaLabel>
        <h1 class="vb-display caps">Something<br />broke.</h1>
        <p class="dek">{err}</p>
      </header>
      <Button variant="ghost" href="/signin">← Try again</Button>
    {:else}
      <header>
        <MetaLabel prefix="…">Authenticating</MetaLabel>
        <h1 class="vb-display caps">One<br />moment.</h1>
      </header>
      <span class="loader" aria-hidden="true">
        <i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i>
      </span>
    {/if}
  </div>
</section>

<style>
  .auth { padding-top: var(--vb-space-7); padding-bottom: var(--vb-space-7); display: flex; justify-content: center; }
  .card { width: 100%; max-width: 540px; padding: var(--vb-space-6) 0; border-top: 1px solid var(--vb-rule); border-bottom: 1px solid var(--vb-rule); }
  header { margin-bottom: var(--vb-space-5); display: flex; flex-direction: column; gap: var(--vb-space-3); }
  h1 { margin: 0; font-size: clamp(2.4rem, 8vw, var(--vb-step-5)); line-height: 0.9; color: var(--vb-ink); }
  .dek { margin: 0; max-width: 44ch; color: var(--vb-ink-soft); line-height: 1.55; }
  .mono { font-family: var(--vb-font-mono); font-size: 0.9em; color: var(--vb-accent); }
  form { display: flex; flex-direction: column; gap: var(--vb-space-4); }
  .actions { display: flex; gap: 14px; align-items: center; }
  .err {
    margin: 0;
    font-family: var(--vb-font-mono);
    font-size: 0.72rem;
    letter-spacing: var(--vb-track-wide);
    color: var(--vb-danger);
  }
  .loader {
    display: flex;
    flex-direction: column;
    gap: 3px;
    width: 80px;
  }
  .loader i {
    height: 2px;
    background: var(--vb-mute);
    animation: vb-shimmer 1.4s var(--vb-ease) infinite;
  }
  .loader i:nth-child(2) { animation-delay: 100ms; }
  .loader i:nth-child(3) { animation-delay: 200ms; }
  .loader i:nth-child(4) { animation-delay: 300ms; }
  .loader i:nth-child(5) { animation-delay: 400ms; background: var(--vb-accent); }
  .loader i:nth-child(6) { animation-delay: 500ms; }
  .loader i:nth-child(7) { animation-delay: 600ms; }
  .loader i:nth-child(8) { animation-delay: 700ms; }
</style>
