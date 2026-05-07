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

  function pick(u: UserHit) {
    goto(`/dm/${u.handle}`);
  }

  function onKey(e: KeyboardEvent) {
    if (e.key === "Enter" && hits.length) {
      e.preventDefault();
      pick(hits[0]);
    }
  }
</script>

<section class="vb-shell new-dm">
  <header class="head">
    <MetaLabel>New message</MetaLabel>
    <h1 class="vb-display caps">Start a thread.</h1>
  </header>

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
  {:else if !q}
    <p class="hint">Type a handle to find someone to message.</p>
  {:else}
    <ul class="list">
      {#each hits as u}
        <li>
          <button type="button" class="row" on:click={() => pick(u)}>
            <Avatar url={u.avatarUrl ?? null} handle={u.handle} size={40} ring="rule" />
            <div class="meta">
              <div class="name">{u.displayName}</div>
              <div class="handle">@{u.handle}</div>
              {#if u.bio}<div class="bio">{u.bio}</div>{/if}
            </div>
          </button>
        </li>
      {/each}
    </ul>
  {/if}
</section>

<style>
  .new-dm { padding-top: 24px; padding-bottom: 64px; }
  .head { margin-bottom: 20px; }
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
  .list { list-style: none; margin: 0; padding: 0; }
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
  .meta { flex: 1; min-width: 0; }
  .name { font-weight: 600; }
  .handle { color: var(--vb-mute); font-family: var(--vb-font-mono); font-size: 0.78rem; }
  .bio { color: var(--vb-mute); font-size: 0.85rem; margin-top: 2px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
</style>
