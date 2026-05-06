<script lang="ts">
  import { onMount } from "svelte";
  import { api } from "$lib/api";
  import Avatar from "$lib/Avatar.svelte";
  import { relativeTime } from "$lib/time";

  interface Notif {
    id: string; kind: "follow" | "comment" | "react" | "report_resolved";
    postId: string | null; commentId: string | null;
    createdAt: number; readAt: number | null;
    actorHandle: string | null; actorDisplayName: string | null; actorAvatarUrl: string | null;
    postExcerpt: string | null;
  }

  let items: Notif[] = [];
  let loading = false;

  async function load() {
    loading = true;
    try {
      const r = await api<{ items: Notif[] }>("/notifications");
      items = r.items;
      await api("/notifications/mark-read", { method: "POST" });
    } finally { loading = false; }
  }

  onMount(load);

  function verb(kind: Notif["kind"]): string {
    if (kind === "follow") return "followed you";
    if (kind === "comment") return "commented on your post";
    if (kind === "react") return "reacted to your post";
    return "your report was reviewed";
  }

  function href(n: Notif): string {
    if (n.kind === "follow" && n.actorHandle) return `/u/${n.actorHandle}`;
    if (n.postId) return `/p/${n.postId}`;
    return "/";
  }
</script>

<section>
  <h2>notifications</h2>
  {#if loading && !items.length}
    <p class="hint">loading…</p>
  {:else if !items.length}
    <p class="hint">no notifications yet</p>
  {:else}
    <ul>
      {#each items as n (n.id)}
        <li class:unread={!n.readAt}>
          <a href={href(n)}>
            <Avatar url={n.actorAvatarUrl} handle={n.actorHandle ?? "?"} size={36} />
            <div>
              <strong>@{n.actorHandle ?? "system"}</strong> {verb(n.kind)}
              {#if n.postExcerpt}<p class="excerpt">"{n.postExcerpt}"</p>{/if}
              <time>{relativeTime(n.createdAt)}</time>
            </div>
          </a>
        </li>
      {/each}
    </ul>
  {/if}
</section>

<style>
  section { max-width: 600px; margin: 20px auto; padding: 0 16px; }
  .hint { color: #8a7ea4; text-align: center; padding: 40px; }
  ul { list-style: none; padding: 0; margin: 0; }
  li { border-bottom: 1px solid #2a1d44; }
  li.unread { background: linear-gradient(90deg, rgba(108,63,193,0.08), transparent); }
  li a { display: flex; gap: 12px; padding: 14px 12px; color: inherit; text-decoration: none; align-items: flex-start; }
  li > a > div { flex: 1; }
  .excerpt { color: #8a7ea4; margin: 4px 0; font-style: italic; }
  time { color: #8a7ea4; font-size: 0.85em; }
</style>
