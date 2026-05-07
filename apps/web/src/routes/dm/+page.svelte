<script lang="ts">
  import { onMount, onDestroy } from "svelte";
  import { goto } from "$app/navigation";
  import { api } from "$lib/api";
  import Avatar from "$lib/Avatar.svelte";
  import MetaLabel from "$lib/MetaLabel.svelte";
  import { relativeTime } from "$lib/time";
  import { dmKeys, hydrateFromCache, fetchOwnBundle, unlock } from "$lib/dmSession";
  import { events } from "$lib/events";
  import { openSealed } from "$lib/crypto";
  import { me } from "$lib/session";

  interface Member {
    id: string; handle: string; displayName: string;
    avatarUrl: string | null; publicKey: string | null;
    left: boolean; joinedAt: number;
  }
  interface LastMsg {
    id: string; senderId: string; createdAt: number; ciphertext: string | null;
  }
  interface Conv {
    id: string;
    kind: "direct" | "group";
    title: string | null;
    members: Member[];
    lastMessage: LastMsg | null;
    unreadCount: number;
    lastMessageAt: number | null;
  }

  let items: Conv[] = [];
  let loading = true;
  let needsSetup = false;
  let needsPassphrase = false;
  let pass = "";
  let unlockErr = "";
  let unlocking = false;
  let previews: Record<string, string> = {};
  let pollId: ReturnType<typeof setInterval> | null = null;

  function peerOf(c: Conv): Member | null {
    if (c.kind !== "direct") return null;
    return c.members.find((m) => m.id !== $me?.id) ?? null;
  }
  function groupLabel(c: Conv): string {
    if (c.title) return c.title;
    const others = c.members.filter((m) => m.id !== $me?.id && !m.left);
    return others.map((m) => m.displayName).join(", ") || "Group";
  }

  async function decryptPreviews() {
    const k = $dmKeys;
    if (!k) return;
    const next: Record<string, string> = {};
    for (const c of items) {
      const m = c.lastMessage;
      if (!m || !m.ciphertext) continue;
      try {
        next[c.id] = await openSealed(m.ciphertext, k.publicKey, k.privateKey);
      } catch {
        next[c.id] = "[locked]";
      }
    }
    previews = next;
  }

  async function load() {
    loading = true;
    try { await refresh(); } finally { loading = false; }
  }

  async function refresh() {
    try {
      const r = await api<{ items: Conv[] }>("/dm/conversations");
      items = r.items;
      if ($dmKeys) await decryptPreviews();
    } catch {}
  }

  function startPolling() {
    stopPolling();
    pollId = setInterval(() => {
      if (document.visibilityState === "visible" && !needsPassphrase && !needsSetup) refresh();
    }, 10000);
  }
  function stopPolling() {
    if (pollId) { clearInterval(pollId); pollId = null; }
  }
  function onVis() {
    if (document.visibilityState === "visible" && !needsPassphrase && !needsSetup) refresh();
  }

  async function init() {
    const cached = await hydrateFromCache();
    if (!cached) {
      const bundle = await fetchOwnBundle();
      if (!bundle) { needsSetup = true; return; }
      needsPassphrase = true;
    }
    await load();
  }

  async function doUnlock() {
    unlockErr = "";
    unlocking = true;
    try {
      await unlock(pass);
      pass = "";
      needsPassphrase = false;
      await load();
    } catch {
      unlockErr = "Wrong passphrase or corrupted key.";
    } finally {
      unlocking = false;
    }
  }

  let unsubEvents: (() => void) | null = null;

  onMount(() => {
    init();
    startPolling();
    document.addEventListener("visibilitychange", onVis);
    unsubEvents = events.subscribe((e) => {
      if (e && e.type === "dm" && !needsPassphrase && !needsSetup) refresh();
    });
  });
  onDestroy(() => {
    stopPolling();
    if (typeof document !== "undefined") document.removeEventListener("visibilitychange", onVis);
    if (unsubEvents) unsubEvents();
  });

  $: if (needsSetup) goto("/dm/setup");
</script>

<section class="vb-shell dm-list">
  <header class="head">
    <div class="head-row">
      <div>
        <MetaLabel>Encrypted DMs</MetaLabel>
        <h1 class="vb-display caps">Messages.</h1>
      </div>
      <a class="new-cta" href="/dm/new" aria-label="New message" title="New message">
        <span class="plus" aria-hidden="true">＋</span><span class="lab">New</span>
      </a>
    </div>
  </header>

  {#if needsPassphrase}
    <form class="unlock" on:submit|preventDefault={doUnlock}>
      <p class="lede">Enter your passphrase to unlock DMs on this device.</p>
      <input type="password" bind:value={pass} placeholder="Passphrase" autocomplete="current-password" required />
      {#if unlockErr}<p class="err">{unlockErr}</p>{/if}
      <button type="submit" disabled={unlocking}>{unlocking ? "Unlocking…" : "Unlock"}</button>
    </form>
  {:else if loading}
    <p class="empty">— Loading…</p>
  {:else if !items.length}
    <div class="empty-block">
      <p class="empty">— No conversations yet.</p>
      <a class="new-cta" href="/dm/new"><span class="plus" aria-hidden="true">＋</span><span class="lab">Start a thread</span></a>
    </div>
  {:else}
    <ul class="list">
      {#each items as c (c.id)}
        {@const peer = peerOf(c)}
        <li>
          <a class="row" href={`/dm/c/${c.id}`}>
            {#if c.kind === "direct" && peer}
              <Avatar url={peer.avatarUrl} handle={peer.handle} size={40} ring="rule" />
              <div class="meta">
                <div class="top">
                  <span class="name">{peer.displayName}</span>
                  <span class="handle">@{peer.handle}</span>
                  {#if c.lastMessage}<span class="time">{relativeTime(c.lastMessage.createdAt)}</span>{/if}
                </div>
                <div class="prev">{previews[c.id] ?? (c.lastMessage ? "[locked]" : "—")}</div>
              </div>
            {:else}
              <div class="group-icon" aria-hidden="true">◇</div>
              <div class="meta">
                <div class="top">
                  <span class="name">{groupLabel(c)}</span>
                  <span class="handle group-tag">group · {c.members.filter((m) => !m.left).length}</span>
                  {#if c.lastMessage}<span class="time">{relativeTime(c.lastMessage.createdAt)}</span>{/if}
                </div>
                <div class="prev">{previews[c.id] ?? (c.lastMessage ? "[locked]" : "—")}</div>
              </div>
            {/if}
            {#if c.unreadCount > 0}<span class="unread">{c.unreadCount}</span>{/if}
          </a>
        </li>
      {/each}
    </ul>
  {/if}
</section>

<style>
  .dm-list { padding-top: 24px; padding-bottom: 64px; }
  .head { margin-bottom: 24px; }
  .head-row { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; }
  .empty { color: var(--vb-mute); }
  .empty-block { display: flex; flex-direction: column; align-items: flex-start; gap: 14px; }
  .new-cta {
    display: inline-flex; align-items: center; gap: 8px;
    padding: 8px 12px;
    border: 1px solid var(--vb-rule);
    color: var(--vb-ink);
    font-family: var(--vb-font-mono); font-size: 0.7rem;
    letter-spacing: var(--vb-track-wider); text-transform: uppercase;
    text-decoration: none;
    transition: border-color var(--vb-dur-fast) var(--vb-ease), color var(--vb-dur-fast) var(--vb-ease);
  }
  .new-cta .plus { color: var(--vb-accent); font-size: 1rem; line-height: 0.6; }
  .new-cta:hover { border-color: var(--vb-ink); }
  .unlock { display: grid; gap: 12px; max-width: 420px; }
  .unlock input { padding: 10px 12px; background: var(--vb-bg-elev); border: 1px solid var(--vb-rule); color: var(--vb-ink); }
  .unlock button { padding: 10px 16px; background: var(--vb-accent); border: 0; color: var(--vb-bg); font-family: var(--vb-font-mono); text-transform: uppercase; letter-spacing: var(--vb-track-wider); cursor: pointer; }
  .err { color: var(--vb-signal); font-size: 0.85rem; }
  .list { list-style: none; margin: 0; padding: 0; }
  .row { display: flex; align-items: center; gap: 12px; padding: 12px 0; border-bottom: 1px solid var(--vb-rule-soft); text-decoration: none; color: var(--vb-ink); }
  .row:hover { background: var(--vb-bg-sink); }
  .meta { flex: 1; min-width: 0; }
  .top { display: flex; gap: 8px; align-items: baseline; }
  .name { font-weight: 600; }
  .handle { color: var(--vb-mute); font-family: var(--vb-font-mono); font-size: 0.78rem; }
  .group-tag { text-transform: uppercase; letter-spacing: var(--vb-track-wider); }
  .group-icon {
    width: 40px; height: 40px; display: grid; place-items: center;
    border: 1px solid var(--vb-rule); color: var(--vb-accent);
    font-size: 1.2rem;
  }
  .time { margin-left: auto; color: var(--vb-mute); font-family: var(--vb-font-mono); font-size: 0.7rem; }
  .prev { color: var(--vb-mute); font-size: 0.9rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .unread { background: var(--vb-signal); color: var(--vb-bg); padding: 2px 8px; font-family: var(--vb-font-mono); font-size: 0.72rem; font-weight: 700; }
</style>
