<script lang="ts">
  import { onMount } from "svelte";
  import { page } from "$app/stores";
  import { api } from "$lib/api";
  import { me } from "$lib/session";

  interface Detail {
    post: { id: string; body: string; kind: string; mediaUrl: string | null; streamUid: string | null; handle: string; displayName: string; createdAt: number };
    comments: { id: string; body: string; handle: string; displayName: string; createdAt: number }[];
    reactionCounts: Record<string, number>;
  }

  let data: Detail | null = null;
  let body = "";
  let err: string | null = null;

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
</script>

{#if data}
  <article>
    <header>
      <a href="/u/{data.post.handle}"><strong>{data.post.displayName}</strong> @{data.post.handle}</a>
    </header>
    {#if data.post.kind === "photo" && data.post.mediaUrl}
      <img src={data.post.mediaUrl} alt="" />
    {/if}
    {#if data.post.body}<p>{data.post.body}</p>{/if}

    <h3>comments</h3>
    {#each data.comments as c (c.id)}
      <div class="comment">
        <strong>@{c.handle}</strong>
        <p>{c.body}</p>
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
  <p>loading…</p>
{/if}

<style>
  article { max-width: 600px; margin: 20px auto; padding: 0 16px; }
  img { width: 100%; border-radius: 8px; }
  header a { color: inherit; text-decoration: none; }
  .comment { padding: 10px 0; border-bottom: 1px solid #2a1d44; }
  .comment p { margin: 4px 0 0; }
  form { display: flex; gap: 8px; margin-top: 16px; }
  input { flex: 1; padding: 10px; background: #1a0e2e; border: 1px solid #3a2960; color: white; border-radius: 8px; }
  button { padding: 10px 16px; background: #6c3fc1; color: white; border: 0; border-radius: 8px; cursor: pointer; }
  .err { color: #ff8aa3; }
</style>
