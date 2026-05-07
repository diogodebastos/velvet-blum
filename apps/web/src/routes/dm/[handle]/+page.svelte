<script lang="ts">
  import { onMount, onDestroy, tick } from "svelte";
  import { page } from "$app/stores";
  import { goto } from "$app/navigation";
  import { api, wsUrl } from "$lib/api";
  import Avatar from "$lib/Avatar.svelte";
  import MetaLabel from "$lib/MetaLabel.svelte";
  import { relativeTime } from "$lib/time";
  import { dmKeys, hydrateFromCache, fetchOwnBundle, unlock } from "$lib/dmSession";
  import { me } from "$lib/session";
  import { sealForRecipient, openSealed } from "$lib/crypto";
  import { ensurePermission, notify } from "$lib/notify";

  interface Msg {
    id: string;
    conversationId: string;
    senderId: string;
    ciphertext: string;
    ciphertextSelf: string | null;
    createdAt: number;
    readAt: number | null;
  }
  interface ThreadResp {
    conversationId: string;
    peer: { id: string; handle: string; displayName: string; avatarUrl: string | null; publicKey: string | null };
    items: Msg[];
    cursor: string | null;
  }

  $: handle = $page.params.handle;

  let peer: ThreadResp["peer"] | null = null;
  let conversationId = "";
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
  let wsReconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let wsClosing = false;

  async function decryptAll() {
    const k = $dmKeys;
    if (!k) return;
    const next: Record<string, string> = { ...plain };
    for (const m of messages) {
      if (next[m.id]) continue;
      const ct = m.senderId === peer?.id ? m.ciphertext : m.ciphertextSelf;
      if (!ct) { next[m.id] = "[no copy for sender]"; continue; }
      try {
        next[m.id] = await openSealed(ct, k.publicKey, k.privateKey);
      } catch {
        next[m.id] = "[unable to decrypt]";
      }
    }
    plain = next;
  }

  async function load() {
    loading = true;
    try {
      const r = await api<ThreadResp>(`/dm/${handle}`);
      peer = r.peer;
      conversationId = r.conversationId;
      messages = r.items;
      if ($dmKeys) await decryptAll();
      // mark read
      const lastTs = messages.length ? messages[messages.length - 1].createdAt : 0;
      if (lastTs) {
        try { await api(`/dm/${handle}/read`, { method: "POST", body: JSON.stringify({ upTo: lastTs }) }); } catch {}
      }
      await tick();
      if (scroller) scroller.scrollTop = scroller.scrollHeight;
      await connectWs();
    } finally {
      loading = false;
    }
  }

  async function refetchSince(lastTs: number) {
    try {
      const r = await api<ThreadResp>(`/dm/${handle}`);
      const fresh = r.items.filter((m) => m.createdAt > lastTs && !messages.some((x) => x.id === m.id));
      if (!fresh.length) return;
      messages = [...messages, ...fresh];
      if ($dmKeys) await decryptAll();
      await tick();
      if (scroller) scroller.scrollTop = scroller.scrollHeight;
      const newest = messages[messages.length - 1]?.createdAt ?? 0;
      if (newest) {
        try { await api(`/dm/${handle}/read`, { method: "POST", body: JSON.stringify({ upTo: newest }) }); } catch {}
      }
    } catch {}
  }

  async function connectWs() {
    if (wsReconnectTimer) { clearTimeout(wsReconnectTimer); wsReconnectTimer = null; }
    if (ws) { try { wsClosing = true; ws.close(); } catch {} ws = null; wsClosing = false; }
    try {
      const r = await api<{ token: string; conversationId: string }>(`/dm/${handle}/ws-token`);
      const url = `${wsUrl(`/dm/${handle}/ws`)}?t=${encodeURIComponent(r.token)}`;
      const sock = new WebSocket(url);
      ws = sock;
      sock.onmessage = async (ev) => {
        try {
          const data = JSON.parse(ev.data);
          if (data.type === "message") {
            const m: Msg = data.message;
            if (messages.some((x) => x.id === m.id)) return;
            messages = [...messages, m];
            let plainText = "";
            if ($dmKeys) {
              await decryptAll();
              plainText = plain[m.id] ?? "";
            }
            await tick();
            if (scroller) scroller.scrollTop = scroller.scrollHeight;
            // mark read if visible
            if (document.visibilityState === "visible") {
              try { await api(`/dm/${handle}/read`, { method: "POST", body: JSON.stringify({ upTo: m.createdAt }) }); } catch {}
            }
            // desktop notification when not focused or hidden
            if (m.senderId !== $me?.id && peer) {
              notify(`@${peer.handle}`, {
                body: plainText || "New encrypted message",
                tag: `dm-${peer.handle}`,
                onClick: () => goto(`/dm/${peer!.handle}`),
              });
            }
          }
        } catch {}
      };
      sock.onclose = () => {
        if (sock !== ws) return;
        ws = null;
        if (wsClosing) return;
        // auto-reconnect with backoff and refetch any missed messages
        wsReconnectTimer = setTimeout(async () => {
          const lastTs = messages.length ? messages[messages.length - 1].createdAt : 0;
          await connectWs();
          if (lastTs) await refetchSince(lastTs);
        }, 2000);
      };
    } catch (e) {
      console.warn("WS connect failed", e);
      wsReconnectTimer = setTimeout(connectWs, 5000);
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
    if (!draft.trim() || !peer || !$dmKeys) return;
    if (!peer.publicKey) { sendErr = "Recipient hasn't set up DMs yet."; return; }
    sending = true;
    try {
      const text = draft;
      const ciphertext = await sealForRecipient(text, peer.publicKey);
      const ciphertextSelf = await sealForRecipient(text, $dmKeys.publicKey);
      const r = await api<{ message: Msg }>(`/dm/${handle}`, {
        method: "POST",
        body: JSON.stringify({ ciphertext, ciphertextSelf }),
      });
      // optimistic / dedupe with WS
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

  onMount(() => { ensurePermission(); init(); });
  onDestroy(() => {
    wsClosing = true;
    if (wsReconnectTimer) { clearTimeout(wsReconnectTimer); wsReconnectTimer = null; }
    if (ws) try { ws.close(); } catch {}
    ws = null;
  });

  $: if (needsSetup) goto("/dm/setup");
</script>

<section class="vb-shell dm-thread">
  {#if peer}
    <header class="phead">
      <a class="back" href="/dm">← All</a>
      <Avatar url={peer.avatarUrl} handle={peer.handle} size={36} ring="rule" />
      <div class="who">
        <div class="name">{peer.displayName}</div>
        <a class="handle" href="/u/{peer.handle}">@{peer.handle}</a>
      </div>
    </header>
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
        <p class="empty">— No messages yet. Say hi.</p>
      {/if}
      {#each messages as m (m.id)}
        <div class="msg" class:mine={m.senderId === $me?.id}>
          <div class="bubble">{plain[m.id] ?? "…"}</div>
          <div class="ts">{relativeTime(m.createdAt)}</div>
        </div>
      {/each}
    </div>

    <form class="composer" on:submit|preventDefault={send}>
      <textarea
        bind:value={draft}
        placeholder="Encrypted message…"
        rows="2"
        on:keydown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
      ></textarea>
      {#if sendErr}<p class="err">{sendErr}</p>{/if}
      <button type="submit" disabled={sending || !draft.trim()}>{sending ? "Sending…" : "Send"}</button>
    </form>
  {/if}
</section>

<style>
  .dm-thread { padding-top: 16px; padding-bottom: 64px; display: grid; grid-template-rows: auto 1fr auto; min-height: calc(100vh - 200px); }
  .phead { display: flex; align-items: center; gap: 12px; padding-bottom: 12px; border-bottom: 1px solid var(--vb-rule); }
  .back { color: var(--vb-mute); font-family: var(--vb-font-mono); text-decoration: none; font-size: 0.8rem; }
  .who { display: grid; }
  .name { font-weight: 600; }
  .handle { color: var(--vb-mute); font-family: var(--vb-font-mono); font-size: 0.78rem; text-decoration: none; }
  .empty { color: var(--vb-mute); padding: 24px 0; }
  .unlock { display: grid; gap: 10px; max-width: 360px; padding: 24px 0; }
  .unlock input { padding: 10px 12px; background: var(--vb-bg-elev); border: 1px solid var(--vb-rule); color: var(--vb-ink); }
  .unlock button { padding: 10px 16px; background: var(--vb-accent); border: 0; color: var(--vb-bg); cursor: pointer; }
  .err { color: var(--vb-signal); font-size: 0.85rem; }
  .scroll { overflow-y: auto; padding: 16px 0; display: flex; flex-direction: column; gap: 8px; }
  .msg { max-width: 70%; }
  .msg.mine { align-self: flex-end; text-align: right; }
  .bubble { display: inline-block; padding: 8px 12px; background: var(--vb-bg-elev); border: 1px solid var(--vb-rule); white-space: pre-wrap; word-wrap: break-word; }
  .msg.mine .bubble { background: var(--vb-accent); color: var(--vb-bg); border-color: var(--vb-accent); }
  .ts { color: var(--vb-mute); font-family: var(--vb-font-mono); font-size: 0.68rem; margin-top: 2px; }
  .composer { display: grid; gap: 8px; padding: 12px 0; border-top: 1px solid var(--vb-rule); }
  textarea { resize: vertical; padding: 10px 12px; background: var(--vb-bg-elev); border: 1px solid var(--vb-rule); color: var(--vb-ink); font: inherit; }
  .composer button { justify-self: end; padding: 8px 16px; background: var(--vb-accent); border: 0; color: var(--vb-bg); cursor: pointer; font-family: var(--vb-font-mono); text-transform: uppercase; letter-spacing: var(--vb-track-wider); }
  .composer button:disabled { opacity: 0.5; cursor: not-allowed; }
</style>
