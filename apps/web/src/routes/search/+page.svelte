<script lang="ts">
  import { api } from "$lib/api";
  import Tag from "$lib/Tag.svelte";
  import Rule from "$lib/Rule.svelte";
  import MetaLabel from "$lib/MetaLabel.svelte";

  let q = "";
  let users: { id: string; handle: string; displayName: string; bio: string }[] = [];
  let tags: { tag: string; count: number }[] = [];
  let loading = false;
  let timer: ReturnType<typeof setTimeout> | null = null;

  async function run() {
    if (q.trim().length < 1) { users = []; tags = []; return; }
    loading = true;
    try {
      const r = await api<{ users: typeof users; tags: typeof tags }>(`/search?q=${encodeURIComponent(q.trim())}`);
      users = r.users; tags = r.tags;
    } finally { loading = false; }
  }

  function onInput() {
    if (timer) clearTimeout(timer);
    timer = setTimeout(run, 200);
  }
</script>

<section class="vb-shell search">
  <header class="head">
    <MetaLabel prefix="No. 02">— Search the index</MetaLabel>
    <h1 class="vb-display"><span>Find</span><em>someone.</em></h1>
  </header>

  <label class="bar">
    <span class="prefix">⌕</span>
    <input
      bind:value={q}
      on:input={onInput}
      placeholder="handle, name, or #tag…"
      autocomplete="off"
      autocorrect="off"
      autocapitalize="off"
      spellcheck="false"
    />
    {#if loading}
      <span class="status">— searching</span>
    {:else if q}
      <span class="status">— {users.length + tags.length} results</span>
    {/if}
  </label>

  {#if tags.length}
    <Rule label="Tags" align="left" />
    <div class="taglist">
      {#each tags as t (t.tag)}
        <Tag tag={t.tag} count={t.count} />
      {/each}
    </div>
  {/if}

  {#if users.length}
    <Rule label="People" align="left" />
    <ul class="people">
      {#each users as u (u.id)}
        <li>
          <a href="/u/{u.handle}">
            <span class="name">{u.displayName}</span>
            <span class="handle">@{u.handle}</span>
            {#if u.bio}<p class="bio">{u.bio}</p>{/if}
          </a>
        </li>
      {/each}
    </ul>
  {/if}

  {#if q && !loading && !users.length && !tags.length}
    <p class="empty">— Nothing found.</p>
  {/if}

  {#if !q}
    <p class="empty muted">Start typing to search.</p>
  {/if}
</section>

<style>
  .search { padding-top: var(--vb-space-6); padding-bottom: var(--vb-space-7); }
  .head { display: flex; flex-direction: column; gap: var(--vb-space-3); margin-bottom: var(--vb-space-5); }
  .head h1 {
    margin: 0;
    font-size: clamp(2.4rem, 8vw, var(--vb-step-5));
    line-height: 0.96;
    color: var(--vb-mute);
  }
  .head h1 em { color: var(--vb-ink); font-style: italic; padding-left: 0.18em; }

  .bar {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 14px 0;
    border-bottom: 1px solid var(--vb-rule);
    margin-bottom: var(--vb-space-5);
    transition: border-color var(--vb-dur-fast) var(--vb-ease);
  }
  .bar:focus-within { border-bottom-color: var(--vb-ink); }
  .prefix {
    font-family: var(--vb-font-mono);
    color: var(--vb-mute);
    font-size: 1.4rem;
  }
  .bar input {
    flex: 1;
    background: transparent;
    border: 0;
    color: var(--vb-ink);
    font-family: var(--vb-font-display);
    font-size: clamp(1.4rem, 3.5vw, var(--vb-step-3));
    font-style: italic;
    line-height: 1;
    letter-spacing: var(--vb-track-snug);
  }
  .bar input::placeholder { color: var(--vb-mute-soft); font-style: italic; }
  .status {
    font-family: var(--vb-font-mono);
    font-size: 0.7rem;
    letter-spacing: var(--vb-track-wider);
    text-transform: uppercase;
    color: var(--vb-mute);
    white-space: nowrap;
  }

  .taglist {
    display: flex;
    flex-wrap: wrap;
    gap: 18px 28px;
    padding: var(--vb-space-4) 0;
  }

  .people { list-style: none; padding: 0; margin: 0; }
  .people li { padding: 18px 0; border-bottom: 1px solid var(--vb-rule); }
  .people a { color: inherit; text-decoration: none; display: flex; flex-direction: column; gap: 4px; }
  .name {
    font-family: var(--vb-font-display);
    font-style: italic;
    font-size: var(--vb-step-3);
    line-height: 1.05;
    letter-spacing: var(--vb-track-snug);
    color: var(--vb-ink);
  }
  .people a:hover .name { color: var(--vb-accent); }
  .handle {
    font-family: var(--vb-font-mono);
    font-size: 0.72rem;
    letter-spacing: var(--vb-track-wide);
    text-transform: uppercase;
    color: var(--vb-mute);
  }
  .bio {
    margin: 6px 0 0;
    color: var(--vb-ink-soft);
    line-height: 1.5;
    font-size: var(--vb-step-0);
    max-width: 56ch;
  }

  .empty {
    padding: var(--vb-space-5) 0;
    color: var(--vb-mute);
    font-family: var(--vb-font-display);
    font-size: var(--vb-step-2);
    font-style: italic;
  }
  .empty.muted { color: var(--vb-mute-soft); }
</style>
