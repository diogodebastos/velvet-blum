<script lang="ts">
  import { page } from "$app/stores";
  import { api } from "$lib/api";
  import { me } from "$lib/session";
  import Feed from "$lib/Feed.svelte";
  import Avatar from "$lib/Avatar.svelte";

  interface Profile {
    user: { id: string; handle: string; displayName: string; bio: string; avatarKey: string | null };
    followsThem: boolean;
    following: { id: string; handle: string; displayName: string }[];
    followingCount: number;
    mutuals: { id: string; handle: string; displayName: string }[];
  }

  let profile: Profile | null = null;
  let err: string | null = null;
  let busy = false;
  let menuOpen = false;
  let savedLens = false;
  let blocked = false;

  $: handle = $page.params.handle;

  async function load() {
    profile = null;
    try {
      profile = await api<Profile>(`/u/${handle}`);
      if ($me) {
        try {
          const lenses = await api<{ lenses: { handle: string }[] }>("/me/lenses");
          savedLens = lenses.lenses.some((l) => l.handle === handle);
        } catch { /* ignore */ }
      }
    } catch (e) { err = (e as Error).message; }
  }

  $: if (handle) load();

  async function toggleFollow() {
    if (!profile || busy) return;
    busy = true;
    try {
      if (profile.followsThem) {
        await api(`/follow/${handle}`, { method: "DELETE" });
        profile = { ...profile, followsThem: false };
      } else {
        await api(`/follow/${handle}`, { method: "POST" });
        profile = { ...profile, followsThem: true };
      }
    } finally { busy = false; }
  }

  async function toggleSaveLens() {
    if (savedLens) {
      await api(`/lens/${handle}/save`, { method: "DELETE" });
      savedLens = false;
    } else {
      await api(`/lens/${handle}/save`, { method: "POST" });
      savedLens = true;
    }
  }

  async function block() {
    if (!confirm(`Block @${handle}? You won't see their posts.`)) return;
    await api(`/block/${handle}`, { method: "POST" });
    blocked = true;
    menuOpen = false;
  }

  async function report() {
    const reason = prompt(`Why are you reporting @${handle}?`);
    if (!reason) return;
    await api("/report", {
      method: "POST",
      body: JSON.stringify({ targetKind: "user", targetId: profile!.user.id, reason }),
    });
    alert("reported. thanks.");
    menuOpen = false;
  }
</script>

{#if err}
  <p class="err">{err}</p>
{:else if profile}
  <header class="prof">
    <div class="top">
      <Avatar url={profile.user.avatarKey ? `/api/media/${profile.user.avatarKey}` : null} handle={profile.user.handle} size={64} />
      <div class="info">
        <h2>{profile.user.displayName}</h2>
        <p class="handle">@{profile.user.handle}</p>
      </div>
      {#if $me && $me.handle !== handle}
        <button class="dots" on:click={() => menuOpen = !menuOpen} aria-label="more">⋯</button>
        {#if menuOpen}
          <div class="menu">
            <button on:click={report}>report</button>
            <button on:click={block} class="danger">block</button>
          </div>
        {/if}
      {/if}
    </div>
    {#if profile.user.bio}<p class="bio">{profile.user.bio}</p>{/if}
    <p class="meta">curates {profile.followingCount} accounts</p>
    {#if profile.mutuals && profile.mutuals.length}
      <p class="mutuals">
        followed by
        {#each profile.mutuals as m, i}
          <a href="/u/{m.handle}">@{m.handle}</a>{#if i < profile.mutuals.length - 1}, {/if}
        {/each}
        {#if profile.mutuals.length === 5}…{/if}
      </p>
    {/if}
    <div class="actions">
      {#if $me && $me.handle !== handle}
        <button on:click={toggleFollow} disabled={busy} class="primary">
          {profile.followsThem ? "✓ following" : "+ follow"}
        </button>
        <a class="hop" href="/u/{handle}/lens">🔭 hop</a>
        <button on:click={toggleSaveLens} class="bookmark">
          {savedLens ? "★" : "☆"} save lens
        </button>
      {/if}
    </div>
  </header>
  {#if blocked}
    <p style="text-align:center;color:#8a7ea4;padding:40px">@{handle} is blocked.</p>
  {:else}
    {#key handle}
      <Feed endpoint={`/u/${handle}/posts`} readOnly={false} />
    {/key}
  {/if}
{:else}
  <p>loading…</p>
{/if}

<style>
  .prof { max-width: 600px; margin: 20px auto 0; padding: 0 16px; position: relative; }
  .top { display: flex; gap: 14px; align-items: center; }
  .info { flex: 1; }
  h2 { margin: 0; }
  .handle { color: #8a7ea4; margin: 4px 0 0; }
  .bio { margin: 12px 0 4px; color: #ece6f4; }
  .meta { color: #8a7ea4; font-size: 0.9em; margin: 4px 0; }
  .mutuals { color: #c4b8de; font-size: 0.9em; margin: 4px 0; }
  .mutuals a { color: #c4a3ff; text-decoration: none; }
  .actions { display: flex; gap: 8px; margin: 14px 0; flex-wrap: wrap; }
  .actions button, .actions a { padding: 8px 16px; border-radius: 999px; border: 0; cursor: pointer; font: inherit; text-decoration: none; }
  .primary { background: #6c3fc1; color: white; }
  .hop { background: #2a1d44; color: #ece6f4; border: 1px solid #3a2960; }
  .bookmark { background: transparent; border: 1px solid #3a2960; color: #c4b8de; }
  .dots {
    background: #2a1d44; border: 1px solid #3a2960; color: inherit;
    padding: 6px 12px; border-radius: 999px; cursor: pointer; font: inherit;
  }
  .menu {
    position: absolute; top: 70px; right: 16px; z-index: 10;
    background: #2a1d44; border: 1px solid #3a2960; border-radius: 8px;
    padding: 4px; display: flex; flex-direction: column; min-width: 120px;
  }
  .menu button {
    background: transparent; border: 0; color: #ece6f4; padding: 8px 12px;
    text-align: left; cursor: pointer; border-radius: 4px; font: inherit;
  }
  .menu button:hover { background: #3a2960; }
  .menu .danger { color: #ff8aa3; }
  .err { color: #ff8aa3; max-width: 600px; margin: 20px auto; padding: 0 16px; }
</style>
