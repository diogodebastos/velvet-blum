<script lang="ts">
  import { onMount } from "svelte";
  import { page } from "$app/stores";
  import { goto } from "$app/navigation";
  import { api } from "$lib/api";

  let err = "";

  onMount(async () => {
    const handle = $page.params.handle;
    try {
      const r = await api<{ conversationId: string }>(`/dm/direct/${handle}`);
      goto(`/dm/c/${r.conversationId}`, { replaceState: true });
    } catch (e) {
      err = (e as Error).message ?? "Could not open conversation.";
    }
  });
</script>

<section class="vb-shell">
  {#if err}
    <p class="err">{err}</p>
    <a href="/dm">← All messages</a>
  {:else}
    <p class="muted">— Opening…</p>
  {/if}
</section>

<style>
  .err { color: var(--vb-signal); }
  .muted { color: var(--vb-mute); padding: 24px 0; }
</style>
