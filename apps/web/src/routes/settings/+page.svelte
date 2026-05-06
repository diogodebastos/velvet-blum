<script lang="ts">
  import { onMount } from "svelte";
  import { goto } from "$app/navigation";
  import { api } from "$lib/api";
  import { me, refreshMe } from "$lib/session";
  import Avatar from "$lib/Avatar.svelte";
  import Button from "$lib/Button.svelte";
  import Field from "$lib/Field.svelte";
  import Rule from "$lib/Rule.svelte";
  import MetaLabel from "$lib/MetaLabel.svelte";

  let displayName = "";
  let bio = "";
  let avatarUrl: string | null = null;
  let saving = false;
  let msg = "";
  let msgIntent: 'ok' | 'err' = 'ok';

  onMount(async () => {
    const u = await refreshMe();
    if (!u) { goto("/signin"); return; }
    displayName = u.displayName;
    bio = u.bio ?? "";
    avatarUrl = u.avatarKey ? `/api/media/${u.avatarKey}` : null;
  });

  async function save() {
    saving = true; msg = "";
    try {
      await api("/me", { method: "PATCH", body: JSON.stringify({ displayName, bio }) });
      await refreshMe();
      msg = "Saved."; msgIntent = 'ok';
    } catch (e) { msg = (e as Error).message; msgIntent = 'err'; }
    finally { saving = false; }
  }

  async function uploadAvatar(e: Event) {
    const f = (e.target as HTMLInputElement).files?.[0];
    if (!f) return;
    if (f.size > 5 * 1024 * 1024) { msg = "Max 5 MB."; msgIntent = 'err'; return; }
    const fd = new FormData();
    fd.set("file", f);
    saving = true;
    try {
      const r = await api<{ avatarKey: string; avatarUrl: string }>("/me/avatar", { method: "POST", body: fd });
      avatarUrl = `/api/media/${r.avatarKey}`;
      await refreshMe();
      msg = "Avatar updated."; msgIntent = 'ok';
    } catch (e) { msg = (e as Error).message; msgIntent = 'err'; }
    finally { saving = false; }
  }

  async function signOut() {
    if (!confirm('Sign out of Velvet Blum?')) return;
    await api("/auth/logout", { method: "POST" });
    me.set(null);
    goto("/");
  }
</script>

<section class="vb-shell settings">
  <header class="head">
    <MetaLabel prefix="No. 06">— Settings</MetaLabel>
    <h1 class="vb-display"><span>Your</span><em>presence.</em></h1>
  </header>

  {#if $me}
    <div class="grid">
      <aside class="side">
        <div class="avatar-wrap">
          <Avatar url={avatarUrl} handle={$me.handle} size={140} ring="rule" />
          <label class="upload">
            <span>↑ Replace avatar</span>
            <input type="file" accept="image/*" on:change={uploadAvatar} hidden />
          </label>
        </div>

        <dl class="facts">
          <div><dt>Handle</dt><dd>@{$me.handle}</dd></div>
          <div><dt>Status</dt><dd>Active</dd></div>
        </dl>
      </aside>

      <div class="form">
        <Rule label="Identity" align="left" />
        <Field label="Display name" bind:value={displayName} placeholder="Your name in print" />
        <Field label="Bio" bind:value={bio} multiline rows={4} maxlength={280} hint="Up to 280 characters" placeholder="A short line about yourself…" />

        {#if msg}
          <p class="msg" class:err={msgIntent === 'err'}>
            <span class="dot"></span>{msg}
          </p>
        {/if}

        <div class="actions">
          <Button variant="primary" on:click={save} disabled={saving}>
            {saving ? 'Saving…' : 'Save changes →'}
          </Button>
        </div>

        <div class="danger-zone">
          <Rule label="Danger zone" align="left" intent="rule" />
          <p class="dz-text">Sign out of this browser. You can come back any time with a new magic link.</p>
          <Button variant="danger" on:click={signOut}>Sign out</Button>
        </div>
      </div>
    </div>
  {/if}
</section>

<style>
  .settings { padding-top: var(--vb-space-6); padding-bottom: var(--vb-space-7); }
  .head { display: flex; flex-direction: column; gap: var(--vb-space-3); margin-bottom: var(--vb-space-5); }
  .head h1 {
    margin: 0;
    font-size: clamp(2.4rem, 8vw, var(--vb-step-5));
    line-height: 0.96;
    color: var(--vb-mute);
  }
  .head h1 em { color: var(--vb-ink); font-style: italic; padding-left: 0.18em; }

  .grid {
    display: grid;
    grid-template-columns: 220px 1fr;
    gap: var(--vb-space-6);
    align-items: start;
    border-top: 1px solid var(--vb-rule);
    padding-top: var(--vb-space-5);
  }

  .side { display: flex; flex-direction: column; gap: var(--vb-space-4); }
  .avatar-wrap { display: flex; flex-direction: column; gap: 12px; align-items: flex-start; }
  .upload {
    cursor: pointer;
    font-family: var(--vb-font-mono);
    font-size: 0.7rem;
    letter-spacing: var(--vb-track-wider);
    text-transform: uppercase;
    color: var(--vb-mute);
    border-bottom: 1px solid var(--vb-rule);
    padding-bottom: 2px;
    transition: color var(--vb-dur-fast) var(--vb-ease), border-color var(--vb-dur-fast) var(--vb-ease);
  }
  .upload:hover { color: var(--vb-accent); border-bottom-color: var(--vb-accent); }

  .facts {
    margin: 0;
    padding: var(--vb-space-3) 0;
    border-top: 1px solid var(--vb-rule);
    border-bottom: 1px solid var(--vb-rule);
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .facts > div { display: flex; justify-content: space-between; gap: 12px; }
  .facts dt {
    font-family: var(--vb-font-mono);
    font-size: 0.66rem;
    letter-spacing: var(--vb-track-wider);
    text-transform: uppercase;
    color: var(--vb-mute);
    margin: 0;
  }
  .facts dd {
    font-family: var(--vb-font-mono);
    font-size: 0.78rem;
    letter-spacing: var(--vb-track-snug);
    color: var(--vb-ink);
    margin: 0;
  }

  .form { display: flex; flex-direction: column; gap: var(--vb-space-4); min-width: 0; }
  .actions { display: flex; gap: 14px; }

  .msg {
    margin: 0;
    display: inline-flex;
    align-items: center;
    gap: 10px;
    font-family: var(--vb-font-mono);
    font-size: 0.7rem;
    letter-spacing: var(--vb-track-wide);
    text-transform: uppercase;
    color: var(--vb-mute);
  }
  .msg .dot {
    width: 6px; height: 6px;
    background: var(--vb-accent);
    border-radius: 50%;
  }
  .msg.err { color: var(--vb-danger); }
  .msg.err .dot { background: var(--vb-danger); }

  .danger-zone {
    margin-top: var(--vb-space-5);
    display: flex;
    flex-direction: column;
    gap: var(--vb-space-3);
  }
  .dz-text {
    margin: 0;
    color: var(--vb-mute);
    font-size: var(--vb-step-0);
    line-height: 1.5;
    max-width: 50ch;
  }

  @media (max-width: 720px) {
    .grid { grid-template-columns: 1fr; }
  }
</style>
