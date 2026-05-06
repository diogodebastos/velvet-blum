<script lang="ts">
  import { api } from "$lib/api";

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

<section>
  <h2>search</h2>
  <input bind:value={q} on:input={onInput} placeholder="handle, name, or #tag…" autofocus />

  {#if loading}<p class="hint">searching…</p>{/if}

  {#if tags.length}
    <h3>tags</h3>
    <div class="tags">
      {#each tags as t (t.tag)}
        <a href="/t/{t.tag}" class="chip">#{t.tag} <span>{t.count}</span></a>
      {/each}
    </div>
  {/if}

  {#if users.length}
    <h3>people</h3>
    <ul>
      {#each users as u (u.id)}
        <li>
          <a href="/u/{u.handle}">
            <strong>{u.displayName}</strong>
            <span>@{u.handle}</span>
            {#if u.bio}<p>{u.bio}</p>{/if}
          </a>
        </li>
      {/each}
    </ul>
  {/if}

  {#if q && !loading && !users.length && !tags.length}
    <p class="hint">nothing found</p>
  {/if}
</section>

<style>
  section { max-width: 600px; margin: 20px auto; padding: 0 16px; }
  input { width: 100%; padding: 12px; background: #1a0e2e; border: 1px solid #3a2960; color: white; border-radius: 8px; box-sizing: border-box; }
  h3 { margin-top: 24px; color: #c4b8de; font-weight: 500; font-size: 0.9em; text-transform: uppercase; letter-spacing: 0.05em; }
  .tags { display: flex; flex-wrap: wrap; gap: 8px; }
  .chip {
    background: #2a1d44; padding: 6px 12px; border-radius: 999px;
    color: #ece6f4; text-decoration: none; border: 1px solid #3a2960;
  }
  .chip span { color: #8a7ea4; margin-left: 6px; }
  ul { list-style: none; padding: 0; }
  li { padding: 12px; background: #1a0e2e; border: 1px solid #2a1d44; border-radius: 12px; margin-bottom: 8px; }
  li a { color: inherit; text-decoration: none; }
  li span { color: #8a7ea4; margin-left: 8px; }
  li p { margin: 4px 0 0; color: #c4b8de; font-size: 0.9em; }
  .hint { color: #8a7ea4; }
</style>
