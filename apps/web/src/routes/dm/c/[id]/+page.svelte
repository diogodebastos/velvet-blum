<script lang="ts">
  import { onMount, onDestroy, tick } from "svelte";
  import { page } from "$app/stores";
  import { goto } from "$app/navigation";
  import { api } from "$lib/api";
  import Avatar from "$lib/Avatar.svelte";
  import { relativeTime } from "$lib/time";
  import { dmKeys, hydrateFromCache, fetchOwnBundle, unlock } from "$lib/dmSession";
  import { me } from "$lib/session";
  import { sealForGroup, openSealed } from "$lib/crypto";

  interface Member {
    id: string; handle: string; displayName: string;
    avatarUrl: string | null; publicKey: string | null;
    left: boolean; joinedAt: number;
  }
  interface Msg {
    id: string;
    conversationId: string;
    senderId: string;
    createdAt: number;
    ciphertext: string | null;
  }
  interface ConvHead {
    id: string;
    kind: "direct" | "group";
    title: string | null;
    lastMessageAt: number | null;
  }
  interface ThreadResp {
    conversation: ConvHead;
    members: Member[];
    items: Msg[];
    cursor: string | null;
    myLastReadAt: number;
  }

  $: convId = $page.params.id;

  let conv: ConvHead | null = null;
  let members: Member[] = [];
  let messages: Msg[] = [];
  let plain: Record<string, string> = {};
  let loading = true;
  let needsSetup = false;
  let needsPassphrase = false;
  let pass = "";
  let unlockErr = "";
  let unlocking = false;
  let draft = "";
  let sending = false;
  let sendErr = "";
  let scroller: HTMLElement | null = null;
  let ws: WebSocket | null = null;

  let renaming = false;
  let renameVal = "";
  let renameBusy = false;
  let renameErr = "";

  let showAdd = false;
  let addQ = "";
  let addErr = "";
  let addBusy = false;
  type SearchHit = { id: string; handle: string; displayName: string; avatarUrl?: string | null };
  let addHits: SearchHit[] = [];
  let addSeq = 0;
  let addDebounce: ReturnType<typeof setTimeout> | null = null;

  $: activeMembers = members.filter((m) => !m.left);
  $: peer = conv?.kind === "direct" ? activeMembers.find((m) => m.id !== $me?.id) ?? null : null;
  $: header = conv?.kind === "group"
    ? (conv.title || activeMembers.filter((m) => m.id !== $me?.id).map((m) => m.displayName).join(", ") || "Group")
    : (peer?.displayName ?? "");
  $: amActive = !!members.find((m) => m.id === $me?.id && !m.left);

  async function decryptAll() {
    const k = $dmKeys;
    if (!k) return;
    const next: Record<string, string> = { ...plain };
    for (const m of messages) {
      if (next[m.id]) continue;
      if (!m.ciphertext) { next[m.id] = "[no copy for you]"; continue; }
      try {
        next[m.id] = await openSealed(m.ciphertext, k.publicKey, k.privateKey);
      } catch {
        next[m.id] = "[unable to decrypt]";
      }
    }
    plain = next;
  }

  async function load() {
    loading = true;
    try {
      const r = await api<ThreadResp>(`/dm/conversations/${convId}`);
      conv = r.conversation;
      members = r.members;
      messages = r.items;
      if ($dmKeys) await decryptAll();
      const lastTs = messages.length ? messages[messages.length - 1].createdAt : 0;
      if (lastTs && lastTs > r.myLastReadAt) {
        try { await api(`/dm/conversations/${convId}/read`, { method: "POST", body: JSON.stringify({ upTo: lastTs }) }); } catch {}
      }
    } finally {
      loading = false;
    }
    // Scroller only mounts once loading is false; pin to bottom after the DOM updates.
    await tick();
    if (scroller) scroller.scrollTop = scroller.scrollHeight;
    await connectWs();
  }

  async function connectWs() {
    if (ws) { try { ws.close(); } catch {} ws = null; }
    try {
      const r = await api<{ token: string; conversationId: string }>(`/dm/conversations/${convId}/ws-token`);
      const wsUrl = `${location.origin.replace(/^http/, "ws")}/api/dm/conversations/${convId}/ws?t=${encodeURIComponent(r.token)}`;
      ws = new WebSocket(wsUrl);
      ws.onmessage = async (ev) => {
        try {
          const data = JSON.parse(ev.data);
          if (data.type === "message") {
            const m = data.message as Msg;
            if (messages.some((x) => x.id === m.id)) return;
            const myEnv = (data.envelopes ?? {})[$me?.id ?? ""] ?? null;
            messages = [...messages, { ...m, ciphertext: myEnv }];
            if ($dmKeys) await decryptAll();
            await tick();
            if (scroller) scroller.scrollTop = scroller.scrollHeight;
          } else if (data.type === "member_added" || data.type === "member_left") {
            // Refetch members to stay in sync.
            try {
              const r2 = await api<ThreadResp>(`/dm/conversations/${convId}`);
              members = r2.members;
            } catch {}
          } else if (data.type === "renamed" && conv) {
            conv = { ...conv, title: data.title };
          }
        } catch {}
      };
      ws.onclose = () => { ws = null; };
    } catch (e) {
      console.warn("WS connect failed", e);
    }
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
      await decryptAll();
      if (!messages.length) await load();
    } catch {
      unlockErr = "Wrong passphrase.";
    } finally {
      unlocking = false;
    }
  }

  async function send() {
    sendErr = "";
    if (!draft.trim() || !$dmKeys) return;
    const recipients = activeMembers
      .filter((m) => !!m.publicKey)
      .map((m) => ({ userId: m.id, publicKey: m.publicKey! }));
    if (recipients.length !== activeMembers.length) {
      sendErr = "Some members haven't set up DMs yet.";
      return;
    }
    sending = true;
    try {
      const text = draft;
      const envelopes = await sealForGroup(text, recipients);
      let r: { message: Msg };
      try {
        r = await api<{ message: Msg }>(`/dm/conversations/${convId}/messages`, {
          method: "POST",
          body: JSON.stringify({ envelopes }),
        });
      } catch (e) {
        const msg = (e as Error).message ?? "";
        if (msg.includes("409") || msg.includes("member set mismatch")) {
          // Refresh and retry once.
          const fresh = await api<ThreadResp>(`/dm/conversations/${convId}`);
          members = fresh.members;
          const recipients2 = members
            .filter((m) => !m.left && !!m.publicKey)
            .map((m) => ({ userId: m.id, publicKey: m.publicKey! }));
          const env2 = await sealForGroup(text, recipients2);
          r = await api<{ message: Msg }>(`/dm/conversations/${convId}/messages`, {
            method: "POST",
            body: JSON.stringify({ envelopes: env2 }),
          });
        } else { throw e; }
      }
      if (!messages.some((x) => x.id === r.message.id)) {
        messages = [...messages, r.message];
        plain = { ...plain, [r.message.id]: text };
      }
      draft = "";
      await tick();
      if (scroller) scroller.scrollTop = scroller.scrollHeight;
    } catch (e) {
      sendErr = (e as Error).message ?? "Send failed.";
    } finally {
      sending = false;
    }
  }

  function onAddInput() {
    if (addDebounce) clearTimeout(addDebounce);
    addDebounce = setTimeout(() => runAddSearch(addQ.trim()), 150);
  }
  async function runAddSearch(q: string) {
    const seq = ++addSeq;
    if (!q) { addHits = []; return; }
    try {
      const r = await api<{ users: SearchHit[] }>(`/search?q=${encodeURIComponent(q)}`);
      if (seq !== addSeq) return;
      const memberIds = new Set(activeMembers.map((m) => m.id));
      addHits = r.users.filter((u) => !memberIds.has(u.id)).slice(0, 8);
    } catch {
      if (seq === addSeq) addHits = [];
    }
  }
  async function pickAdd(u: SearchHit) {
    addErr = "";
    addBusy = true;
    try {
      const r = await api<{ members: Member[] }>(`/dm/conversations/${convId}/members`, {
        method: "POST",
        body: JSON.stringify({ handle: u.handle }),
      });
      members = r.members;
      addQ = "";
      addHits = [];
      showAdd = false;
    } catch (e) {
      addErr = (e as Error).message ?? "Could not add.";
    } finally {
      addBusy = false;
    }
  }

  function beginRename() {
    if (!conv || conv.kind !== "group" || !amActive) return;
    renameVal = conv.title ?? "";
    renameErr = "";
    renaming = true;
  }
  async function submitRename() {
    if (!conv) return;
    const t = renameVal.trim();
    if (!t) { renameErr = "Title required."; return; }
    renameBusy = true;
    renameErr = "";
    try {
      const r = await api<{ title: string }>(`/dm/conversations/${convId}`, {
        method: "PATCH",
        body: JSON.stringify({ title: t }),
      });
      conv = { ...conv, title: r.title };
      renaming = false;
    } catch (e) {
      renameErr = (e as Error).message ?? "Rename failed.";
    } finally {
      renameBusy = false;
    }
  }

  async function leave() {
    if (!confirm("Leave this group?")) return;
    try {
      await api(`/dm/conversations/${convId}/leave`, { method: "POST" });
      goto("/dm");
    } catch (e) {
      sendErr = (e as Error).message ?? "Leave failed.";
    }
  }

  onMount(init);
  onDestroy(() => { if (ws) try { ws.close(); } catch {} });

  $: if (needsSetup) goto("/dm/setup");
</script>

<section class="vb-shell dm-thread">
  {#if conv}
    <header class="phead">
      <a class="back" href="/dm">← All</a>
      {#if conv.kind === "direct" && peer}
        <Avatar url={peer.avatarUrl} handle={peer.handle} size={36} ring="rule" />
        <div class="who">
          <div class="name">{peer.displayName}</div>
          <a class="handle" href="/u/{peer.handle}">@{peer.handle}</a>
        </div>
      {:else}
        <div class="group-icon" aria-hidden="true">◇</div>
        <div class="who">
          <button
            type="button"
            class="name title-btn"
            disabled={!amActive}
            title={amActive ? "Rename group" : ""}
            on:click={beginRename}
          >{header}</button>
          <div class="member-strip">
            {#each activeMembers as m (m.id)}
              <span class="member" title={m.displayName}>
                <Avatar url={m.avatarUrl} handle={m.handle} size={20} ring="rule" />
              </span>
            {/each}
          </div>
        </div>
        <div class="actions">
          {#if amActive}
            <button type="button" class="hbtn" on:click={() => { showAdd = !showAdd; }}>＋ Add</button>
            <button type="button" class="hbtn danger" on:click={leave}>Leave</button>
          {/if}
        </div>
      {/if}
    </header>

    {#if conv.kind === "group" && renaming}
      <form class="add-box" on:submit|preventDefault={submitRename}>
        <input
          type="text"
          bind:value={renameVal}
          maxlength="80"
          placeholder="Group name"
          autocomplete="off"
        />
        <div class="rename-row">
          <button type="submit" class="hbtn" disabled={renameBusy}>{renameBusy ? "Saving…" : "Save"}</button>
          <button type="button" class="hbtn" on:click={() => { renaming = false; }}>Cancel</button>
          {#if renameErr}<span class="err">{renameErr}</span>{/if}
        </div>
      </form>
    {/if}
    {#if conv.kind === "group" && showAdd}
      <div class="add-box">
        <input type="text" bind:value={addQ} on:input={onAddInput} placeholder="Search a handle to add…" autocomplete="off" />
        {#if addErr}<p class="err">{addErr}</p>{/if}
        {#if addHits.length}
          <ul class="add-list">
            {#each addHits as u (u.id)}
              <li>
                <button type="button" class="add-row" disabled={addBusy} on:click={() => pickAdd(u)}>
                  <Avatar url={u.avatarUrl ?? null} handle={u.handle} size={28} ring="rule" />
                  <span class="name">{u.displayName}</span>
                  <span class="handle">@{u.handle}</span>
                </button>
              </li>
            {/each}
          </ul>
        {/if}
      </div>
    {/if}
  {/if}

  {#if needsPassphrase}
    <form class="unlock" on:submit|preventDefault={doUnlock}>
      <p>Enter your passphrase to unlock DMs.</p>
      <input type="password" bind:value={pass} autocomplete="current-password" required />
      {#if unlockErr}<p class="err">{unlockErr}</p>{/if}
      <button type="submit" disabled={unlocking}>{unlocking ? "Unlocking…" : "Unlock"}</button>
    </form>
  {:else if loading}
    <p class="empty">— Loading…</p>
  {:else}
    <div class="scroll" bind:this={scroller}>
      {#if !messages.length}
        <p class="empty">— No messages yet.</p>
      {/if}
      {#each messages as m (m.id)}
        <div class="msg" class:mine={m.senderId === $me?.id}>
          {#if conv?.kind === "group" && m.senderId !== $me?.id}
            {@const sender = members.find((x) => x.id === m.senderId)}
            {#if sender}<div class="sender">{sender.displayName}</div>{/if}
          {/if}
          <div class="bubble">{plain[m.id] ?? "…"}</div>
          <div class="ts">{relativeTime(m.createdAt)}</div>
        </div>
      {/each}
    </div>

    {#if amActive}
      <form class="composer" on:submit|preventDefault={send}>
        <div class="row">
          <textarea
            bind:value={draft}
            placeholder="Encrypted message…"
            rows="1"
            on:keydown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
          ></textarea>
          <button type="submit" disabled={sending || !draft.trim()}>{sending ? "…" : "Send"}</button>
        </div>
        {#if sendErr}<p class="err">{sendErr}</p>{/if}
      </form>
    {:else}
      <p class="left-note">— You left this group. View only.</p>
    {/if}
  {/if}
</section>

<style>
  .dm-thread { padding-top: 16px; padding-bottom: 0; display: grid; grid-template-rows: auto auto 1fr auto; height: calc(100dvh - 120px); min-height: 0; }
  .phead { display: flex; align-items: center; gap: 12px; padding-bottom: 12px; border-bottom: 1px solid var(--vb-rule); }
  .back { color: var(--vb-mute); font-family: var(--vb-font-mono); text-decoration: none; font-size: 0.8rem; }
  .who { display: grid; flex: 1; min-width: 0; }
  .name { font-weight: 600; }
  .handle { color: var(--vb-mute); font-family: var(--vb-font-mono); font-size: 0.78rem; text-decoration: none; }
  .group-icon { width: 36px; height: 36px; display: grid; place-items: center; border: 1px solid var(--vb-rule); color: var(--vb-accent); }
  .member-strip { display: flex; gap: 4px; margin-top: 2px; }
  .actions { display: flex; gap: 6px; }
  .hbtn {
    border: 1px solid var(--vb-rule); background: transparent; color: var(--vb-ink);
    padding: 4px 10px; font-family: var(--vb-font-mono); font-size: 0.72rem;
    text-transform: uppercase; letter-spacing: var(--vb-track-wider); cursor: pointer;
  }
  .hbtn:hover { border-color: var(--vb-ink); }
  .hbtn.danger:hover { border-color: var(--vb-signal); color: var(--vb-signal); }
  .add-box { display: grid; gap: 8px; padding: 10px 0; border-bottom: 1px solid var(--vb-rule-soft); }
  .rename-row { display: flex; align-items: center; gap: 8px; }
  .title-btn { background: transparent; border: 0; padding: 0; color: inherit; font: inherit; font-weight: 600; cursor: pointer; text-align: left; }
  .title-btn:disabled { cursor: default; }
  .title-btn:hover:not(:disabled) { color: var(--vb-accent); }
  .add-box input { padding: 8px 10px; background: var(--vb-bg-elev); border: 1px solid var(--vb-rule); color: var(--vb-ink); }
  .add-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; }
  .add-row {
    width: 100%; display: flex; align-items: center; gap: 8px;
    padding: 6px 8px; border: 1px solid var(--vb-rule-soft);
    background: transparent; color: var(--vb-ink); cursor: pointer; text-align: left;
  }
  .add-row:hover { background: var(--vb-bg-sink); }
  .empty { color: var(--vb-mute); padding: 24px 0; }
  .left-note { color: var(--vb-mute); font-style: italic; padding: 12px 0; }
  .unlock { display: grid; gap: 10px; max-width: 360px; padding: 24px 0; }
  .unlock input { padding: 10px 12px; background: var(--vb-bg-elev); border: 1px solid var(--vb-rule); color: var(--vb-ink); }
  .unlock button { padding: 10px 16px; background: var(--vb-accent); border: 0; color: var(--vb-bg); cursor: pointer; }
  .err { color: var(--vb-signal); font-size: 0.85rem; }
  .scroll { overflow-y: auto; padding: 16px 0; display: flex; flex-direction: column; gap: 8px; min-height: 0; }
  .msg { max-width: 70%; }
  .msg.mine { align-self: flex-end; text-align: right; }
  .sender { color: var(--vb-mute); font-family: var(--vb-font-mono); font-size: 0.7rem; margin-bottom: 2px; }
  .bubble { display: inline-block; padding: 8px 12px; background: var(--vb-bg-elev); border: 1px solid var(--vb-rule); white-space: pre-wrap; word-wrap: break-word; }
  .msg.mine .bubble { background: var(--vb-accent); color: var(--vb-bg); border-color: var(--vb-accent); }
  .ts { color: var(--vb-mute); font-family: var(--vb-font-mono); font-size: 0.68rem; margin-top: 2px; }
  .composer { display: grid; gap: 6px; padding: 12px 0; border-top: 1px solid var(--vb-rule); }
  .composer .row { display: grid; grid-template-columns: 1fr auto; gap: 8px; align-items: end; }
  textarea { resize: none; padding: 10px 12px; background: var(--vb-bg-elev); border: 1px solid var(--vb-rule); color: var(--vb-ink); font: inherit; height: 44px; max-height: 140px; line-height: 1.3; }
  .composer button { padding: 8px 16px; background: var(--vb-accent); border: 0; color: var(--vb-bg); cursor: pointer; font-family: var(--vb-font-mono); font-size: 0.75rem; text-transform: uppercase; letter-spacing: var(--vb-track-wider); height: 44px; }
  .composer button:disabled { opacity: 0.5; cursor: not-allowed; }
</style>
