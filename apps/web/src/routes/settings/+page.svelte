<script lang="ts">
  import { onMount } from "svelte";
  import { goto } from "$app/navigation";
  import { api } from "$lib/api";
  import { me, refreshMe } from "$lib/session";
  import Avatar from "$lib/Avatar.svelte";

  let displayName = "";
  let bio = "";
  let avatarUrl: string | null = null;
  let saving = false;
  let msg = "";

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
      msg = "saved.";
    } catch (e) { msg = (e as Error).message; }
    finally { saving = false; }
  }

  async function uploadAvatar(e: Event) {
    const f = (e.target as HTMLInputElement).files?.[0];
    if (!f) return;
    if (f.size > 5 * 1024 * 1024) { msg = "max 5MB"; return; }
    const fd = new FormData();
    fd.set("file", f);
    saving = true;
    try {
      const r = await api<{ avatarKey: string; avatarUrl: string }>("/me/avatar", { method: "POST", body: fd });
      avatarUrl = `/api/media/${r.avatarKey}`;
      await refreshMe();
      msg = "avatar updated.";
    } catch (e) { msg = (e as Error).message; }
    finally { saving = false; }
  }

  async function signOut() {
    await api("/auth/logout", { method: "POST" });
    me.set(null);
    goto("/");
  }
</script>

<section>
  <h2>settings</h2>

  {#if $me}
    <div class="row">
      <Avatar url={avatarUrl} handle={$me.handle} size={80} />
      <label class="upload">
        change avatar
        <input type="file" accept="image/*" on:change={uploadAvatar} hidden />
      </label>
    </div>

    <label>handle <input value={"@" + $me.handle} disabled /></label>
    <label>display name <input bind:value={displayName} /></label>
    <label>bio <textarea bind:value={bio} rows="3" maxlength="280"></textarea></label>

    <div class="actions">
      <button on:click={save} disabled={saving} class="primary">{saving ? "saving…" : "save"}</button>
      <button on:click={signOut} class="danger">sign out</button>
    </div>
    {#if msg}<p class="msg">{msg}</p>{/if}
  {/if}
</section>

<style>
  section { max-width: 540px; margin: 24px auto; padding: 0 16px; display: flex; flex-direction: column; gap: 12px; }
  .row { display: flex; align-items: center; gap: 16px; margin-bottom: 12px; }
  .upload { background: #2a1d44; padding: 10px 16px; border-radius: 999px; cursor: pointer; color: #ece6f4; }
  label { display: flex; flex-direction: column; gap: 4px; color: #c4b8de; }
  input, textarea { padding: 10px; border-radius: 8px; border: 1px solid #3a2960; background: #1a0e2e; color: white; font: inherit; }
  input:disabled { opacity: 0.6; }
  .actions { display: flex; gap: 8px; margin-top: 8px; }
  .actions button { padding: 10px 16px; border: 0; border-radius: 8px; cursor: pointer; font: inherit; color: white; }
  .primary { background: #6c3fc1; }
  .danger { background: #5a1d2a; margin-left: auto; }
  .msg { color: #c4b8de; }
</style>
