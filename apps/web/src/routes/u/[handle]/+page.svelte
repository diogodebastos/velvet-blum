<script lang="ts">
  import { onMount } from "svelte";
  import { page } from "$app/stores";
  import { api } from "$lib/api";
  import { me } from "$lib/session";
  import Feed from "$lib/Feed.svelte";

  interface Profile {
    user: { id: string; handle: string; displayName: string; bio: string };
    followsThem: boolean;
    following: { id: string; handle: string; displayName: string }[];
    followingCount: number;
    mutuals: { id: string; handle: string; displayName: string }[];
  }

  let profile: Profile | null = null;
  let err: string | null = null;
  let busy = false;

  $: handle = $page.params.handle;

  async function load() {
    profile = null;
    try {
      profile = await api<Profile>(`/u/${handle}`);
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
</script>

{#if err}
  <p class="err">{err}</p>
{:else if profile}
  <header class="prof">
    <h2>{profile.user.displayName}</h2>
    <p class="handle">@{profile.user.handle}</p>
    {#if profile.user.bio}<p>{profile.user.bio}</p>{/if}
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
        <button on:click={toggleFollow} disabled={busy}>
          {profile.followsThem ? "✓ following" : "+ follow"}
        </button>
        <a class="hop" href="/u/{handle}/lens">🔭 hop on @{handle}</a>
      {/if}
    </div>
  </header>
  {#key handle}
    <Feed endpoint={`/u/${handle}/posts`} readOnly={false} />
  {/key}
{:else}
  <p>loading…</p>
{/if}

<style>
  .prof { max-width: 600px; margin: 20px auto 0; padding: 0 16px; }
  h2 { margin: 0; }
  .handle { color: #8a7ea4; margin: 4px 0 12px; }
  .meta { color: #8a7ea4; font-size: 0.9em; margin: 4px 0; }
  .mutuals { color: #c4b8de; font-size: 0.9em; margin: 4px 0; }
  .mutuals a { color: #c4a3ff; text-decoration: none; }
  .actions { display: flex; gap: 10px; margin: 14px 0; }
  button { background: #6c3fc1; color: white; border: 0; padding: 8px 16px; border-radius: 999px; cursor: pointer; }
  .hop { background: #2a1d44; color: #ece6f4; padding: 8px 16px; border-radius: 999px; text-decoration: none; border: 1px solid #3a2960; }
  .err { color: #ff8aa3; max-width: 600px; margin: 20px auto; padding: 0 16px; }
</style>
