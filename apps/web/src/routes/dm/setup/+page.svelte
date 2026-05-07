<script lang="ts">
  import { onMount } from "svelte";
  import { goto } from "$app/navigation";
  import { api } from "$lib/api";
  import MetaLabel from "$lib/MetaLabel.svelte";
  import { generateKeypair, wrapPrivateKey, cacheKeys } from "$lib/crypto";
  import { dmKeys, fetchOwnBundle } from "$lib/dmSession";

  let pass = "";
  let pass2 = "";
  let busy = false;
  let err = "";

  onMount(async () => {
    const existing = await fetchOwnBundle();
    if (existing) goto("/dm");
  });

  async function setup() {
    err = "";
    if (pass.length < 10) { err = "Passphrase must be at least 10 characters."; return; }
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
      goto("/dm");
    } catch (e) {
      err = (e as Error).message ?? "Setup failed.";
    } finally {
      busy = false;
    }
  }
</script>

<section class="vb-shell setup">
  <MetaLabel>Encryption setup</MetaLabel>
  <h1 class="vb-display caps">Pick a passphrase.</h1>
  <p class="lede">
    DMs are end-to-end encrypted. Your private key will be wrapped with this passphrase
    so you can unlock messages on any device. We can't recover it — write it down.
  </p>
  <form on:submit|preventDefault={setup}>
    <label>
      <span>Passphrase</span>
      <input type="password" bind:value={pass} autocomplete="new-password" minlength="10" required />
    </label>
    <label>
      <span>Confirm</span>
      <input type="password" bind:value={pass2} autocomplete="new-password" required />
    </label>
    {#if err}<p class="err">{err}</p>{/if}
    <button type="submit" disabled={busy}>{busy ? "Generating…" : "Generate keys"}</button>
  </form>
</section>

<style>
  .setup { max-width: 560px; padding-top: 32px; padding-bottom: 64px; }
  .lede { color: var(--vb-mute); margin: 12px 0 24px; }
  form { display: grid; gap: 14px; }
  label { display: grid; gap: 6px; }
  label span { font-family: var(--vb-font-mono); font-size: 0.7rem; letter-spacing: var(--vb-track-wider); text-transform: uppercase; color: var(--vb-mute); }
  input { padding: 10px 12px; background: var(--vb-bg-elev); border: 1px solid var(--vb-rule); color: var(--vb-ink); }
  button { padding: 12px 18px; background: var(--vb-accent); border: 0; color: var(--vb-bg); font-family: var(--vb-font-mono); text-transform: uppercase; letter-spacing: var(--vb-track-wider); cursor: pointer; }
  button:disabled { opacity: 0.6; cursor: progress; }
  .err { color: var(--vb-signal); font-size: 0.85rem; }
</style>
