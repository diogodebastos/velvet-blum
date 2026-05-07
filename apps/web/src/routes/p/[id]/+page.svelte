<script lang="ts">
  import { onMount } from "svelte";
  import { page } from "$app/stores";
  import { api } from "$lib/api";
  import { me } from "$lib/session";
  import Avatar from "$lib/Avatar.svelte";
  import Button from "$lib/Button.svelte";
  import Rule from "$lib/Rule.svelte";
  import MetaLabel from "$lib/MetaLabel.svelte";
  import { relativeTime } from "$lib/time";
  import { renderBody } from "$lib/format";

  interface Detail {
    post: { id: string; authorId: string; body: string; kind: string; mediaUrl: string | null; streamUid: string | null; handle: string; displayName: string; avatarKey: string | null; createdAt: number; editedAt: number | null };
    comments: { id: string; authorId: string; body: string; handle: string; displayName: string; createdAt: number; editedAt: number | null; deletedAt: number | null }[];
    reactionCounts: Record<string, number>;
  }

  let data: Detail | null = null;
  let body = "";
  let err: string | null = null;
  let editingId: string | null = null;
  let editBody = "";

  async function load() {
    data = await api<Detail>(`/posts/${$page.params.id}`);
  }
  onMount(load);

  async function submit(e: Event) {
    e.preventDefault();
    if (!body.trim()) return;
    try {
      await api(`/posts/${$page.params.id}/comments`, { method: "POST", body: JSON.stringify({ body }) });
      body = "";
      await load();
    } catch (e) { err = (e as Error).message; }
  }

  async function delComment(id: string) {
    if (!confirm("Delete this comment?")) return;
    await api(`/comments/${id}`, { method: "DELETE" });
    await load();
  }

  async function saveEdit() {
    if (!editingId) return;
    await api(`/comments/${editingId}`, { method: "PATCH", body: JSON.stringify({ body: editBody }) });
    editingId = null;
    await load();
  }

  async function reportComment(id: string) {
    const reason = prompt("Why are you reporting this comment?");
    if (!reason) return;
    await api("/report", {
      method: "POST",
      body: JSON.stringify({ targetKind: "comment", targetId: id, reason }),
    });
    alert("Reported. Thanks.");
  }

  function fmtDate(ts: number): string {
    return new Date(ts * 1000).toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase();
  }
</script>

{#if data}
  <article class="vb-shell post">
    <header class="phead">
      <MetaLabel prefix="↗ p/{data.post.id.slice(0, 8)}">— {fmtDate(data.post.createdAt)}</MetaLabel>
      <a href="/u/{data.post.handle}" class="byline">
        <Avatar url={data.post.avatarKey ? `/api/media/${data.post.avatarKey}` : null} handle={data.post.handle} size={48} ring="rule" />
        <span class="who">
          <span class="name">{data.post.displayName}</span>
          <span class="line">
            <span class="handle">@{data.post.handle}</span>
            <span class="dot">·</span>
            <time>{relativeTime(data.post.createdAt)}{#if data.post.editedAt} · edited{/if}</time>
          </span>
        </span>
      </a>
    </header>

    {#if data.post.kind === "photo" && data.post.mediaUrl}
      <figure class="media">
        <img src={data.post.mediaUrl} alt="" />
      </figure>
    {/if}

    {#if data.post.body}<p class="body">{@html renderBody(data.post.body)}</p>{/if}

    <Rule label="Comments — {data.comments.length}" align="left" />

    <ul class="comments">
      {#each data.comments as c (c.id)}
        <li class:deleted={c.deletedAt}>
          <span class="rail">
            <span class="mark">↳</span>
            <time>{relativeTime(c.createdAt)}</time>
          </span>
          <div class="content">
            <span class="meta-row">
              <a href="/u/{c.handle}" class="actor">@{c.handle}</a>
              {#if c.editedAt}<span class="edited">— edited</span>{/if}
            </span>
            {#if c.deletedAt}
              <p class="ghost">[deleted]</p>
            {:else if editingId === c.id}
              <div class="edit">
                <textarea bind:value={editBody} rows="3"></textarea>
                <div class="ed-act">
                  <Button variant="ghost" size="sm" on:click={() => editingId = null}>Cancel</Button>
                  <Button variant="primary" size="sm" on:click={saveEdit}>Save</Button>
                </div>
              </div>
            {:else}
              <p>{@html renderBody(c.body)}</p>
              <div class="cact">
                {#if $me?.id === c.authorId}
                  <button on:click={() => { editingId = c.id; editBody = c.body; }}>Edit</button>
                  <button on:click={() => delComment(c.id)} class="danger">Delete</button>
                {:else if $me}
                  <button on:click={() => reportComment(c.id)}>Report</button>
                {/if}
              </div>
            {/if}
          </div>
        </li>
      {/each}
    </ul>

    {#if $me}
      <form on:submit={submit} class="composer">
        <input bind:value={body} placeholder="Add a comment…" />
        <Button variant="ghost" size="sm" type="submit">Send →</Button>
      </form>
      {#if err}<p class="err">▲ {err}</p>{/if}
    {/if}
  </article>
{:else}
  <p class="loading">— Loading…</p>
{/if}

<style>
  .post { padding-top: var(--vb-space-6); padding-bottom: var(--vb-space-7); max-width: 760px; margin: 0 auto; }
  .phead { display: flex; flex-direction: column; gap: var(--vb-space-3); margin-bottom: var(--vb-space-5); padding-bottom: var(--vb-space-4); border-bottom: 1px solid var(--vb-rule); }

  .byline { display: flex; gap: 14px; align-items: center; color: inherit; text-decoration: none; }
  .who { display: flex; flex-direction: column; gap: 4px; }
  .name {
    font-family: var(--vb-font-display);

    font-size: var(--vb-step-3);
    line-height: 1.05;
    letter-spacing: var(--vb-track-snug);
    color: var(--vb-ink);
  }
  .byline:hover .name { color: var(--vb-accent); }
  .line {
    display: inline-flex;
    align-items: baseline;
    gap: 8px;
    font-family: var(--vb-font-mono);
    font-size: 0.7rem;
    letter-spacing: var(--vb-track-wide);
    text-transform: uppercase;
    color: var(--vb-mute);
  }
  .handle { color: var(--vb-ink-soft); }
  .dot { color: var(--vb-mute-soft); }

  .media { margin: 0 0 var(--vb-space-4); }
  .media img { width: 100%; display: block; }

  .body {
    margin: 0 0 var(--vb-space-5);
    font-family: var(--vb-font-display);
    font-size: clamp(1.32rem, 2.4vw, var(--vb-step-3));
    line-height: 1.45;
    letter-spacing: var(--vb-track-snug);
    color: var(--vb-ink);
    max-width: 60ch;
    white-space: pre-wrap;
  }
  .body :global(.mention),
  .body :global(.tag) {
    color: var(--vb-accent);
    font-family: var(--vb-font-mono);
    font-size: 0.82em;
    letter-spacing: var(--vb-track-snug);
    text-decoration: none;
    border-bottom: 1px solid transparent;
    transition: border-color var(--vb-dur-fast) var(--vb-ease);
  }
  .body :global(.mention:hover),
  .body :global(.tag:hover) { border-bottom-color: var(--vb-accent); }
  .content :global(.mention),
  .content :global(.tag) {
    color: var(--vb-accent);
    font-family: var(--vb-font-mono);
    font-size: 0.92em;
    text-decoration: none;
    border-bottom: 1px solid transparent;
  }
  .content :global(.mention:hover),
  .content :global(.tag:hover) { border-bottom-color: var(--vb-accent); }

  .comments { list-style: none; padding: 0; margin: var(--vb-space-3) 0 var(--vb-space-5); }
  .comments li {
    display: grid;
    grid-template-columns: 90px 1fr;
    gap: 22px;
    padding: 18px 0;
    border-bottom: 1px solid var(--vb-rule);
  }
  .rail { display: flex; flex-direction: column; gap: 4px; align-items: flex-start; }
  .rail .mark { color: var(--vb-accent); font-family: var(--vb-font-mono); font-size: 1rem; line-height: 1; }
  .rail time {
    font-family: var(--vb-font-mono);
    font-size: 0.66rem;
    letter-spacing: var(--vb-track-wide);
    text-transform: uppercase;
    color: var(--vb-mute);
  }
  .content { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
  .meta-row {
    display: inline-flex;
    align-items: baseline;
    gap: 10px;
    font-family: var(--vb-font-mono);
    font-size: 0.7rem;
    letter-spacing: var(--vb-track-wide);
    text-transform: uppercase;
  }
  .actor { color: var(--vb-ink); text-decoration: none; }
  .actor:hover { color: var(--vb-accent); }
  .edited { color: var(--vb-mute); }
  .content p {
    margin: 4px 0 0;
    line-height: 1.55;
    color: var(--vb-ink);
    white-space: pre-wrap;
  }
  .ghost { color: var(--vb-mute);}

  .cact { display: flex; gap: 14px; margin-top: 8px; }
  .cact button {
    background: transparent;
    border: 0;
    color: var(--vb-mute);
    font-family: var(--vb-font-mono);
    font-size: 0.66rem;
    letter-spacing: var(--vb-track-wider);
    text-transform: uppercase;
    cursor: pointer;
    padding: 0;
    border-bottom: 1px solid transparent;
    transition: color var(--vb-dur-fast) var(--vb-ease), border-color var(--vb-dur-fast) var(--vb-ease);
  }
  .cact button:hover { color: var(--vb-ink); border-bottom-color: var(--vb-rule); }
  .cact .danger:hover { color: var(--vb-danger); border-bottom-color: var(--vb-danger); }

  .edit textarea {
    width: 100%;
    padding: 10px;
    background: var(--vb-bg-elev);
    color: var(--vb-ink);
    border: 1px solid var(--vb-rule);
    font: inherit;
    line-height: 1.55;
  }
  .edit textarea:focus { outline: 0; border-color: var(--vb-ink); }
  .ed-act { display: flex; gap: 8px; margin-top: 8px; }

  .composer {
    display: flex;
    gap: 14px;
    align-items: center;
    margin-top: var(--vb-space-4);
    padding-top: var(--vb-space-4);
    border-top: 1px solid var(--vb-rule);
  }
  .composer input {
    flex: 1;
    padding: 10px 0;
    background: transparent;
    color: var(--vb-ink);
    border: 0;
    border-bottom: 1px solid var(--vb-rule);
    font: inherit;
  }
  .composer input:focus { outline: 0; border-bottom-color: var(--vb-ink); }
  .composer input::placeholder { color: var(--vb-mute-soft);}

  .err {
    margin-top: 12px;
    font-family: var(--vb-font-mono);
    font-size: 0.72rem;
    color: var(--vb-danger);
  }

  .loading {
    text-align: center;
    padding: 60px;
    color: var(--vb-mute);
    font-family: var(--vb-font-mono);
    font-size: 0.72rem;
    letter-spacing: var(--vb-track-wider);
    text-transform: uppercase;
  }

  @media (max-width: 540px) {
    .comments li { grid-template-columns: 1fr; gap: 8px; }
    .rail { flex-direction: row; gap: 12px; }
  }
</style>
