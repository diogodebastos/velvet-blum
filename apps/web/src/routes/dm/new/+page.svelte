<script lang="ts">
  import { goto } from "$app/navigation";
  import { api } from "$lib/api";
  import Avatar from "$lib/Avatar.svelte";
  import MetaLabel from "$lib/MetaLabel.svelte";

  type UserHit = { id: string; handle: string; displayName: string; bio?: string; avatarUrl?: string | null };

  let q = "";
  let hits: UserHit[] = [];
  let loading = false;
  let searchSeq = 0;
  let debounceId: ReturnType<typeof setTimeout> | null = null;

  let selected: UserHit[] = [];
  let title = "";
  let creating = false;
  let createErr = "";

  function isSelected(u: UserHit) { return selected.some((s) => s.id === u.id); }

  function toggle(u: UserHit) {
    if (isSelected(u)) selected = selected.filter((s) => s.id !== u.id);
    else selected = [...selected, u];
  }
  function removeOne(u: UserHit) {
    selected = selected.filter((s) => s.id !== u.id);
  }

  function onInput() {
    if (debounceId) clearTimeout(debounceId);
    debounceId = setTimeout(() => runSearch(q.trim()), 150);
  }

  async function runSearch(query: string) {
    const seq = ++searchSeq;
    if (!query) { hits = []; loading = false; return; }
    loading = true;
    try {
      const r = await api<{ users: UserHit[] }>(`/search?q=${encodeURIComponent(query)}`);
      if (seq !== searchSeq) return;
      hits = r.users.slice(0, 12);
    } catch {
      if (seq === searchSeq) hits = [];
    } finally {
      if (seq === searchSeq) loading = false;
    }
  }

  async function startConversation() {
    createErr = "";
    if (selected.length === 0) return;
    if (selected.length === 1) {
      // Direct: resolve handle → conversation id (creates if missing).
      try {
        const r = await api<{ conversationId: string }>(`/dm/direct/${selected[0].handle}`);
        goto(`/dm/c/${r.conversationId}`);
      } catch (e) {
        createErr = (e as Error).message ?? "Failed to start";
      }
      return;
    }
    creating = true;
    try {
      const r = await api<{ conversation: { id: string } }>("/dm/conversations", {
        method: "POST",
        body: JSON.stringify({
          memberHandles: selected.map((u) => u.handle),
          title: title.trim() || undefined,
        }),
      });
      goto(`/dm/c/${r.conversation.id}`);
    } catch (e) {
      createErr = (e as Error).message ?? "Failed to create group";
    } finally {
      creating = false;
    }
  }

  function onKey(e: KeyboardEvent) {
    if (e.key === "Enter" && hits.length) {
      e.preventDefault();
      toggle(hits[0]);
      q = "";
      hits = [];
    }
  }
</script>

<section class="vb-shell new-dm">
  <header class="head">
    <MetaLabel>New message</MetaLabel>
    <h1 class="vb-display caps">Start a thread.</h1>
    <p class="lede">Pick one person for a direct chat, or several to start a group.</p>
  </header>

  {#if selected.length}
    <ul class="chips" aria-label="Selected">
      {#each selected as u (u.id)}
        <li>
          <button type="button" class="chip" on:click={() => removeOne(u)} title="Remove">
            <Avatar url={u.avatarUrl ?? null} handle={u.handle} size={20} ring="rule" />
            <span>@{u.handle}</span>
            <span class="x" aria-hidden="true">×</span>
          </button>
        </li>
      {/each}
    </ul>
  {/if}

  <input
    type="text"
    bind:value={q}
    on:input={onInput}
    on:keydown={onKey}
    placeholder="Search by handle or name…"
    autocomplete="off"
    autofocus
  />

  {#if loading}
    <p class="hint">— Searching…</p>
  {:else if q && !hits.length}
    <p class="hint">— No matches.</p>
  {:else if !q && !selected.length}
    <p class="hint">Type a handle to find someone to message.</p>
  {:else if hits.length}
    <ul class="list">
      {#each hits as u (u.id)}
        <li>
          <button type="button" class="row" class:on={isSelected(u)} on:click={() => toggle(u)}>
            <Avatar url={u.avatarUrl ?? null} handle={u.handle} size={40} ring="rule" />
            <div class="meta">
              <div class="name">{u.displayName}</div>
              <div class="handle">@{u.handle}</div>
              {#if u.bio}<div class="bio">{u.bio}</div>{/if}
            </div>
            <span class="check" aria-hidden="true">{isSelected(u) ? "✓" : "+"}</span>
          </button>
        </li>
      {/each}
    </ul>
  {/if}

  {#if selected.length >= 2}
    <div class="group-opts">
      <label class="grp-label" for="group-title">Group name (optional)</label>
      <input id="group-title" type="text" bind:value={title} placeholder="e.g. Roadtrip planning" maxlength="80" />
    </div>
  {/if}

  {#if selected.length}
    {#if createErr}<p class="err">{createErr}</p>{/if}
    <button class="cta" type="button" on:click={startConversation} disabled={creating}>
      {selected.length === 1 ? "Open chat" : creating ? "Creating…" : `Create group (${selected.length})`}
    </button>
  {/if}
</section>

<style>
  .new-dm { padding-top: 24px; padding-bottom: 64px; }
  .head { margin-bottom: 16px; }
  .lede { color: var(--vb-mute); margin-top: 6px; }
  .chips { list-style: none; margin: 0 0 12px; padding: 0; display: flex; flex-wrap: wrap; gap: 6px; }
  .chip {
    display: inline-flex; align-items: center; gap: 6px;
    padding: 4px 8px; border: 1px solid var(--vb-rule); background: var(--vb-bg-elev);
    color: var(--vb-ink); font-family: var(--vb-font-mono); font-size: 0.75rem; cursor: pointer;
  }
  .chip:hover { border-color: var(--vb-signal); color: var(--vb-signal); }
  .chip .x { color: var(--vb-mute); }
  input {
    width: 100%;
    padding: 12px 14px;
    background: var(--vb-bg-elev);
    border: 1px solid var(--vb-rule);
    color: var(--vb-ink);
    font-family: inherit;
    font-size: 1rem;
    margin-bottom: 16px;
  }
  input:focus { outline: 0; border-color: var(--vb-accent); }
  .hint { color: var(--vb-mute); }
  .list { list-style: none; margin: 0 0 16px; padding: 0; }
  .row {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px 0;
    border: 0;
    border-bottom: 1px solid var(--vb-rule-soft);
    background: transparent;
    color: var(--vb-ink);
    text-align: left;
    cursor: pointer;
  }
  .row:hover { background: var(--vb-bg-sink); }
  .row.on { background: var(--vb-bg-sink); }
  .check { color: var(--vb-accent); font-family: var(--vb-font-mono); font-size: 1rem; padding: 0 8px; }
  .meta { flex: 1; min-width: 0; }
  .name { font-weight: 600; }
  .handle { color: var(--vb-mute); font-family: var(--vb-font-mono); font-size: 0.78rem; }
  .bio { color: var(--vb-mute); font-size: 0.85rem; margin-top: 2px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .group-opts { display: grid; gap: 6px; margin-bottom: 12px; }
  .grp-label { color: var(--vb-mute); font-family: var(--vb-font-mono); font-size: 0.72rem; text-transform: uppercase; letter-spacing: var(--vb-track-wider); }
  .cta {
    padding: 10px 16px; background: var(--vb-accent); border: 0; color: var(--vb-bg);
    font-family: var(--vb-font-mono); text-transform: uppercase; letter-spacing: var(--vb-track-wider); cursor: pointer;
  }
  .cta:disabled { opacity: 0.5; cursor: not-allowed; }
  .err { color: var(--vb-signal); font-size: 0.85rem; margin-bottom: 8px; }
</style>
