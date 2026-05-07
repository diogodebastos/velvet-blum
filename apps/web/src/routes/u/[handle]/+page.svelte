<script lang="ts">
  import { page } from "$app/stores";
  import { api } from "$lib/api";
  import { me } from "$lib/session";
  import Feed from "$lib/Feed.svelte";
  import Avatar from "$lib/Avatar.svelte";
  import Button from "$lib/Button.svelte";
  import Rule from "$lib/Rule.svelte";
  import MetaLabel from "$lib/MetaLabel.svelte";
  import Loader from "$lib/Loader.svelte";

  interface Profile {
    user: { id: string; handle: string; displayName: string; bio: string; avatarKey: string | null };
    followsThem: boolean;
    dmAllowed: boolean;
    following: { id: string; handle: string; displayName: string }[];
    followingCount: number;
    lensingCount: number;
    lensedCount: number;
    mutuals: { id: string; handle: string; displayName: string }[];
  }

  type LensUser = { id: string; handle: string; displayName: string; avatarUrl: string | null };

  let profile: Profile | null = null;
  let err: string | null = null;
  let busy = false;
  let menuOpen = false;
  let blocked = false;
  let openList: "lensing" | "lensed" | null = null;
  let listUsers: LensUser[] = [];
  let listLoading = false;

  async function toggleList(which: "lensing" | "lensed") {
    if (openList === which) { openList = null; return; }
    openList = which;
    listLoading = true;
    listUsers = [];
    try {
      const r = await api<{ users: LensUser[] }>(`/u/${handle}/${which}`);
      if (openList === which) listUsers = r.users;
    } finally {
      listLoading = false;
    }
  }

  $: handle = $page.params.handle;

  async function load() {
    profile = null;
    err = null;
    openList = null;
    listUsers = [];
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
      <MetaLabel>Profile</MetaLabel>

      <div class="title-row">
        <h1 class="vb-display">{profile.user.displayName}</h1>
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
        <div>
          <dt>Following</dt>
          <dd>
            <button
              class="stat-btn"
              class:active={openList === "lensing"}
              disabled={profile.lensingCount === 0}
              on:click={() => toggleList("lensing")}
            >{profile.lensingCount}</button>
          </dd>
        </div>
        <div>
          <dt>Followed by</dt>
          <dd>
            <button
              class="stat-btn"
              class:active={openList === "lensed"}
              disabled={profile.lensedCount === 0}
              on:click={() => toggleList("lensed")}
            >{profile.lensedCount}</button>
          </dd>
        </div>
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

      {#if openList}
        <div class="lens-list">
          <p class="lens-list-label">
            {openList === "lensing" ? `@${handle} follows` : `Followed by`}
          </p>
          {#if listLoading}
            <Loader block />
          {:else if listUsers.length === 0}
            <p class="lens-list-empty">— None.</p>
          {:else}
            <ul class="lens-list-items">
              {#each listUsers as u (u.id)}
                <li>
                  <a href="/u/{u.handle}">
                    <Avatar url={u.avatarUrl} handle={u.handle} size={32} ring="rule" />
                    <span class="lens-list-name">{u.displayName}</span>
                    <span class="lens-list-handle">@{u.handle}</span>
                  </a>
                </li>
              {/each}
            </ul>
          {/if}
        </div>
      {/if}

      {#if $me && $me.handle !== handle}
        <div class="actions">
          <Button variant="primary" href="/u/{handle}/lens">↗ Lens @{handle}</Button>
          <Button variant="ghost" on:click={toggleFollow} disabled={busy}>
            {profile.followsThem ? '✓ Following' : '+ Follow'}
          </Button>
          {#if profile.dmAllowed}
            <Button variant="ghost" href="/dm/{handle}">✉ Message</Button>
          {/if}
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
  <div class="loading"><Loader block /></div>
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

    color: var(--vb-ink);
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .stats dd a { color: var(--vb-accent); text-decoration: none; font-style: normal; font-family: var(--vb-font-mono); font-size: 0.8rem; letter-spacing: var(--vb-track-snug); }
  .stats dd a:hover { border-bottom: 1px solid var(--vb-accent); }
  .stats dd .sep { color: var(--vb-mute-soft); font-style: normal; }

  .actions {
    display: flex;
    gap: 18px;
    flex-wrap: nowrap;
    align-items: center;
    margin-top: var(--vb-space-3);
    width: 100%;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .actions::-webkit-scrollbar { display: none; }
  .actions :global(> *) { flex-shrink: 0; }
  @media (max-width: 480px) { .actions { gap: 10px; } }

  .stat-btn {
    background: transparent;
    border: 0;
    padding: 0;
    margin: 0;
    color: var(--vb-ink);
    font: inherit;
    cursor: pointer;
    transition: color var(--vb-dur-fast) var(--vb-ease);
  }
  .stat-btn:hover:not(:disabled) { color: var(--vb-accent); }
  .stat-btn.active { color: var(--vb-accent); }
  .stat-btn:disabled { cursor: default; color: var(--vb-mute); }

  .lens-list {
    margin-top: var(--vb-space-3);
    padding: var(--vb-space-3) 0;
    border-bottom: 1px solid var(--vb-rule);
  }
  .lens-list-label {
    margin: 0 0 var(--vb-space-3);
    font-family: var(--vb-font-mono);
    font-size: 0.66rem;
    letter-spacing: var(--vb-track-wider);
    text-transform: uppercase;
    color: var(--vb-mute);
  }
  .lens-list-empty {
    margin: 0;
    color: var(--vb-mute);
    font-family: var(--vb-font-display);
  }
  .lens-list-items {
    list-style: none;
    padding: 0;
    margin: 0;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
    gap: 10px 18px;
  }
  .lens-list-items a {
    display: flex;
    align-items: center;
    gap: 10px;
    text-decoration: none;
    color: var(--vb-ink);
    padding: 4px 6px;
    transition: background var(--vb-dur-fast) var(--vb-ease);
  }
  .lens-list-items a:hover { background: var(--vb-bg-elev); }
  .lens-list-name {
    font-family: var(--vb-font-display);
    font-size: var(--vb-step-0);
    color: var(--vb-ink);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .lens-list-handle {
    font-family: var(--vb-font-mono);
    font-size: 0.7rem;
    letter-spacing: var(--vb-track-wide);
    color: var(--vb-mute);
    margin-left: auto;
  }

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

  }
  .err { color: var(--vb-danger); }
</style>
