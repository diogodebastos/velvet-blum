<script lang="ts">
  import { page } from "$app/stores";
  import { api } from "$lib/api";
  import { me } from "$lib/session";
  import Feed from "$lib/Feed.svelte";
  import Avatar from "$lib/Avatar.svelte";
  import Button from "$lib/Button.svelte";
  import Rule from "$lib/Rule.svelte";
  import MetaLabel from "$lib/MetaLabel.svelte";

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
    err = null;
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
    alert("Reported. Thanks.");
    menuOpen = false;
  }
</script>

{#if err}
  <p class="err">▲ {err}</p>
{:else if profile}
  <section class="vb-shell prof">
    <header class="head">
      <MetaLabel prefix="No. {profile.user.id.slice(0, 4).toUpperCase()}">— Profile</MetaLabel>

      <div class="title-row">
        <h1 class="vb-display">
          <em>{profile.user.displayName}</em>
        </h1>
        {#if $me && $me.handle !== handle}
          <button class="dots" on:click={() => menuOpen = !menuOpen} aria-label="more">⋯</button>
          {#if menuOpen}
            <div class="menu">
              <button on:click={report}>Report</button>
              <button on:click={block} class="danger">Block</button>
            </div>
          {/if}
        {/if}
      </div>

      <div class="ident">
        <Avatar url={profile.user.avatarKey ? `/api/media/${profile.user.avatarKey}` : null} handle={profile.user.handle} size={72} ring="rule" />
        <span class="handle">@{profile.user.handle}</span>
      </div>

      {#if profile.user.bio}<p class="bio">{profile.user.bio}</p>{/if}

      <dl class="stats">
        <div><dt>Curates</dt><dd>{profile.followingCount}</dd></div>
        {#if profile.mutuals && profile.mutuals.length}
          <div class="muts">
            <dt>Mutuals</dt>
            <dd>
              {#each profile.mutuals as m, i}
                <a href="/u/{m.handle}">@{m.handle}</a>{#if i < profile.mutuals.length - 1}<span class="sep">·</span>{/if}
              {/each}{#if profile.mutuals.length === 5}…{/if}
            </dd>
          </div>
        {/if}
      </dl>

      {#if $me && $me.handle !== handle}
        <div class="actions">
          <Button variant="primary" on:click={toggleFollow} disabled={busy}>
            {profile.followsThem ? '✓ Following' : '+ Follow'}
          </Button>
          <Button variant="ghost" href="/u/{handle}/lens">↗ Hop into lens</Button>
          <Button variant="link" on:click={toggleSaveLens}>
            {savedLens ? '★ Saved' : '☆ Save lens'}
          </Button>
        </div>
      {/if}
    </header>

    <Rule label="Posts" align="left" />

    {#if blocked}
      <p class="blocked">— @{handle} is blocked.</p>
    {:else}
      {#key handle}
        <Feed endpoint={`/u/${handle}/posts`} readOnly={false} />
      {/key}
    {/if}
  </section>
{:else}
  <p class="loading">— Loading…</p>
{/if}

<style>
  .prof { padding-top: var(--vb-space-6); padding-bottom: var(--vb-space-7); position: relative; }
  .head { display: flex; flex-direction: column; gap: var(--vb-space-3); margin-bottom: var(--vb-space-5); }

  .title-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 14px; }
  .head h1 {
    margin: 0;
    font-size: clamp(2.6rem, 11vw, var(--vb-step-6));
    line-height: 0.92;
    color: var(--vb-ink);
  }
  .head h1 em { font-style: italic; }

  .dots {
    width: 36px; height: 36px;
    border: 1px solid var(--vb-rule);
    color: var(--vb-mute);
    font-size: 1.2rem;
    line-height: 1;
    cursor: pointer;
    transition: color var(--vb-dur-fast) var(--vb-ease), border-color var(--vb-dur-fast) var(--vb-ease);
  }
  .dots:hover { color: var(--vb-ink); border-color: var(--vb-ink); }

  .ident {
    display: flex;
    align-items: center;
    gap: 18px;
    margin-top: var(--vb-space-2);
  }
  .handle {
    font-family: var(--vb-font-mono);
    font-size: 0.78rem;
    letter-spacing: var(--vb-track-wider);
    text-transform: uppercase;
    color: var(--vb-mute);
  }

  .bio {
    margin: var(--vb-space-3) 0 0;
    max-width: 60ch;
    font-family: var(--vb-font-display);
    font-size: var(--vb-step-2);
    line-height: 1.4;
    letter-spacing: var(--vb-track-snug);
    color: var(--vb-ink-soft);
  }

  .stats {
    display: flex;
    flex-wrap: wrap;
    gap: 28px;
    margin: var(--vb-space-4) 0 0;
    padding: var(--vb-space-3) 0;
    border-top: 1px solid var(--vb-rule);
    border-bottom: 1px solid var(--vb-rule);
  }
  .stats > div { display: flex; flex-direction: column; gap: 4px; }
  .stats > .muts { flex: 1; min-width: 0; }
  .stats dt {
    margin: 0;
    font-family: var(--vb-font-mono);
    font-size: 0.66rem;
    letter-spacing: var(--vb-track-wider);
    text-transform: uppercase;
    color: var(--vb-mute);
  }
  .stats dd {
    margin: 0;
    font-family: var(--vb-font-display);
    font-size: var(--vb-step-2);
    font-style: italic;
    color: var(--vb-ink);
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .stats dd a { color: var(--vb-accent); text-decoration: none; font-style: normal; font-family: var(--vb-font-mono); font-size: 0.8rem; letter-spacing: var(--vb-track-snug); }
  .stats dd a:hover { border-bottom: 1px solid var(--vb-accent); }
  .stats dd .sep { color: var(--vb-mute-soft); font-style: normal; }

  .actions { display: flex; gap: 18px; flex-wrap: wrap; align-items: center; margin-top: var(--vb-space-3); }

  .menu {
    position: absolute;
    top: 130px; right: var(--vb-gutter);
    z-index: 10;
    background: var(--vb-bg-elev);
    border: 1px solid var(--vb-rule);
    padding: 4px;
    display: flex;
    flex-direction: column;
    min-width: 140px;
  }
  .menu button {
    background: transparent;
    border: 0;
    color: var(--vb-ink);
    padding: 9px 12px;
    text-align: left;
    cursor: pointer;
    font-family: var(--vb-font-mono);
    font-size: 0.7rem;
    letter-spacing: var(--vb-track-wider);
    text-transform: uppercase;
  }
  .menu button:hover { background: var(--vb-bg-sink); color: var(--vb-accent); }
  .menu .danger:hover { color: var(--vb-danger); }

  .blocked,
  .loading,
  .err {
    text-align: center;
    padding: 60px var(--vb-gutter);
    color: var(--vb-mute);
    font-family: var(--vb-font-display);
    font-size: var(--vb-step-2);
    font-style: italic;
  }
  .err { color: var(--vb-danger); }
</style>
