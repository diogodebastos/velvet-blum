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
  import { themePref, type ThemePref } from "$lib/theme";
  import { relativeTime } from "$lib/time";

  interface LogEntry { handle: string; displayName: string; avatarUrl: string | null; lastAt: number; count: number }
  let lensLog: LogEntry[] = [];

  const themes: { id: ThemePref; label: string; hint: string }[] = [
    { id: 'system', label: 'System', hint: 'Match OS' },
    { id: 'dark',   label: 'Dark',   hint: 'Velvet'  },
    { id: 'light',  label: 'Light',  hint: 'Bone'    },
  ];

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
    try {
      const r = await api<{ entries: LogEntry[] }>("/me/lens-log");
      lensLog = r.entries;
    } catch { /* ignore */ }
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
    <h1 class="vb-display caps">Your<br />presence.</h1>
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

        <div class="theme-zone">
          <Rule label="Appearance" align="left" />
          <div class="theme-row">
            <span class="lab">Theme</span>
            <div class="seg" role="radiogroup" aria-label="Theme">
              {#each themes as t}
                <button
                  type="button"
                  role="radio"
                  aria-checked={$themePref === t.id}
                  class:active={$themePref === t.id}
                  on:click={() => themePref.set(t.id)}
                >
                  <span class="seg-lab">{t.label}</span>
                  <span class="seg-hint">{t.hint}</span>
                </button>
              {/each}
            </div>
          </div>
        </div>

        <div class="lens-log-zone">
          <Rule label="Lens log" align="left" />
          {#if lensLog.length}
            <ul class="ll-list">
              {#each lensLog as h}
                <li>
                  <Avatar url={h.avatarUrl} handle={h.handle} size={36} ring="rule" />
                  <a href="/u/{h.handle}" class="ll-name">{h.displayName}</a>
                  <span class="ll-handle">@{h.handle}</span>
                  <span class="ll-stat">{h.count}× · {relativeTime(h.lastAt)}</span>
                  <a href="/u/{h.handle}/lens" class="ll-cta">↗ Lens again</a>
                </li>
              {/each}
            </ul>
          {:else}
            <p class="dz-text">You haven't lensed anyone yet.</p>
          {/if}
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
    line-height: 0.9;
    color: var(--vb-ink);
  }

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

  .theme-zone {
    margin-top: var(--vb-space-5);
    display: flex;
    flex-direction: column;
    gap: var(--vb-space-3);
  }
  .theme-row {
    display: flex;
    align-items: center;
    gap: var(--vb-space-3);
    flex-wrap: wrap;
  }
  .theme-row .lab {
    font-family: var(--vb-font-mono);
    font-size: 0.7rem;
    letter-spacing: var(--vb-track-wider);
    text-transform: uppercase;
    color: var(--vb-mute);
    min-width: 80px;
  }
  .seg {
    display: inline-flex;
    border: 1px solid var(--vb-rule);
  }
  .seg button {
    display: inline-flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 2px;
    padding: 10px 16px;
    background: transparent;
    border: 0;
    cursor: pointer;
    transition: background var(--vb-dur-fast) var(--vb-ease), color var(--vb-dur-fast) var(--vb-ease);
  }
  .seg button + button { border-left: 1px solid var(--vb-rule); }
  .seg button:hover { background: var(--vb-bg-elev); }
  .seg button.active {
    background: var(--vb-ink);
    color: var(--vb-bg);
  }
  .seg .seg-lab {
    font-family: var(--vb-font-mono);
    font-size: 0.74rem;
    font-weight: 500;
    letter-spacing: var(--vb-track-wide);
    text-transform: uppercase;
    color: inherit;
  }
  .seg .seg-hint {
    font-family: var(--vb-font-mono);
    font-size: 0.62rem;
    letter-spacing: var(--vb-track-wide);
    text-transform: uppercase;
    color: var(--vb-mute);
  }
  .seg button.active .seg-hint { color: color-mix(in oklab, var(--vb-bg) 70%, var(--vb-ink)); }

  .lens-log-zone {
    margin-top: var(--vb-space-5);
    display: flex;
    flex-direction: column;
    gap: var(--vb-space-3);
  }
  .ll-list { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; }
  .ll-list li {
    display: grid;
    grid-template-columns: auto 1fr auto auto;
    align-items: center;
    gap: 12px;
    padding: 10px 0;
    border-bottom: 1px solid var(--vb-rule);
  }
  .ll-name { color: var(--vb-ink); text-decoration: none; font-family: var(--vb-font-display); font-size: var(--vb-step-1); }
  .ll-name:hover { color: var(--vb-accent); }
  .ll-handle {
    font-family: var(--vb-font-mono); font-size: 0.7rem;
    letter-spacing: var(--vb-track-wide); text-transform: uppercase;
    color: var(--vb-mute);
  }
  .ll-stat {
    font-family: var(--vb-font-mono); font-size: 0.68rem;
    letter-spacing: var(--vb-track-wide); text-transform: uppercase;
    color: var(--vb-mute);
  }
  .ll-cta {
    font-family: var(--vb-font-mono); font-size: 0.7rem;
    letter-spacing: var(--vb-track-wider); text-transform: uppercase;
    color: var(--vb-mute); text-decoration: none;
    border-bottom: 1px solid var(--vb-rule);
    padding-bottom: 2px;
    transition: color var(--vb-dur-fast) var(--vb-ease), border-color var(--vb-dur-fast) var(--vb-ease);
  }
  .ll-cta:hover { color: var(--vb-accent); border-bottom-color: var(--vb-accent); }
  @media (max-width: 560px) {
    .ll-list li { grid-template-columns: auto 1fr auto; }
    .ll-list .ll-handle { display: none; }
  }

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
