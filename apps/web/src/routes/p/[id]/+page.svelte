<script lang="ts">
  import { onMount } from "svelte";
  import { page } from "$app/stores";
  import { api } from "$lib/api";
  import { me } from "$lib/session";
  import Avatar from "$lib/Avatar.svelte";
  import { relativeTime } from "$lib/time";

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
    alert("reported. thanks.");
  }
</script>

{#if data}
  <article>
    <header class="phead">
      <a href="/u/{data.post.handle}" class="auth">
        <Avatar url={data.post.avatarKey ? `/api/media/${data.post.avatarKey}` : null} handle={data.post.handle} size={36} />
        <div><strong>{data.post.displayName}</strong> <span>@{data.post.handle}</span></div>
      </a>
      <time>{relativeTime(data.post.createdAt)}{#if data.post.editedAt} · edited{/if}</time>
    </header>
    {#if data.post.kind === "photo" && data.post.mediaUrl}
      <img src={data.post.mediaUrl} alt="" />
    {/if}
    {#if data.post.body}<p class="body">{data.post.body}</p>{/if}

    <h3>comments</h3>
    {#each data.comments as c (c.id)}
      <div class="comment" class:deleted={c.deletedAt}>
        <div class="chead">
          <strong>@{c.handle}</strong>
          <time>{relativeTime(c.createdAt)}{#if c.editedAt} · edited{/if}</time>
        </div>
        {#if c.deletedAt}
          <p class="ghost">[deleted]</p>
        {:else if editingId === c.id}
          <div class="edit">
            <textarea bind:value={editBody}></textarea>
            <button on:click={saveEdit}>save</button>
            <button on:click={() => editingId = null}>cancel</button>
          </div>
        {:else}
          <p>{c.body}</p>
          <div class="cact">
            {#if $me?.id === c.authorId}
              <button on:click={() => { editingId = c.id; editBody = c.body; }}>edit</button>
              <button on:click={() => delComment(c.id)} class="danger">delete</button>
            {:else if $me}
              <button on:click={() => reportComment(c.id)}>report</button>
            {/if}
          </div>
        {/if}
      </div>
    {/each}

    {#if $me}
      <form on:submit={submit}>
        <input bind:value={body} placeholder="add a comment…" />
        <button>send</button>
      </form>
      {#if err}<p class="err">{err}</p>{/if}
    {/if}
  </article>
{:else}
  <p style="text-align:center;padding:40px">loading…</p>
{/if}

<style>
  article { max-width: 600px; margin: 20px auto; padding: 0 16px; }
  .phead { display: flex; gap: 10px; align-items: center; margin-bottom: 12px; }
  .auth { display: flex; gap: 10px; align-items: center; color: inherit; text-decoration: none; flex: 1; }
  .auth span { color: #8a7ea4; }
  .phead time { color: #8a7ea4; font-size: 0.85em; }
  img { width: 100%; border-radius: 8px; }
  .body { line-height: 1.45; }
  .comment { padding: 10px 0; border-bottom: 1px solid #2a1d44; }
  .chead { display: flex; gap: 8px; align-items: baseline; }
  .chead time { color: #8a7ea4; font-size: 0.85em; }
  .comment p { margin: 4px 0; }
  .ghost { color: #8a7ea4; font-style: italic; }
  .cact { display: flex; gap: 8px; margin-top: 4px; }
  .cact button { background: transparent; color: #8a7ea4; border: 0; padding: 0; font: inherit; cursor: pointer; font-size: 0.85em; }
  .cact button:hover { color: #c4a3ff; }
  .cact .danger:hover { color: #ff8aa3; }
  .edit textarea { width: 100%; padding: 8px; background: #1a0e2e; color: white; border: 1px solid #3a2960; border-radius: 6px; }
  .edit button { background: #2a1d44; color: white; border: 0; padding: 6px 12px; border-radius: 6px; cursor: pointer; margin-right: 6px; }
  form { display: flex; gap: 8px; margin-top: 16px; }
  input { flex: 1; padding: 10px; background: #1a0e2e; border: 1px solid #3a2960; color: white; border-radius: 8px; }
  form button { padding: 10px 16px; background: #6c3fc1; color: white; border: 0; border-radius: 8px; cursor: pointer; }
  .err { color: #ff8aa3; }
</style>
