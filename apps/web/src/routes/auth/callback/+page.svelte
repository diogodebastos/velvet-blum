<script lang="ts">
  import { onMount } from "svelte";
  import { goto } from "$app/navigation";
  import { page } from "$app/stores";
  import { api } from "$lib/api";
  import { refreshMe } from "$lib/session";

  let needsProfile = false;
  let token = "";
  let email = "";
  let handle = "";
  let displayName = "";
  let err: string | null = null;

  onMount(async () => {
    const t = $page.url.searchParams.get("token");
    if (!t) { err = "missing token"; return; }
    try {
      const r = await api<{ status: string; token?: string; email?: string }>(`/auth/callback?token=${t}`);
      if (r.status === "signed_in") {
        await refreshMe();
        goto("/");
      } else {
        needsProfile = true;
        token = r.token!;
        email = r.email!;
      }
    } catch (e) { err = (e as Error).message; }
  });

  async function complete(e: Event) {
    e.preventDefault();
    try {
      await api("/auth/complete", { method: "POST", body: JSON.stringify({ token, handle, displayName }) });
      await refreshMe();
      goto("/");
    } catch (e) { err = (e as Error).message; }
  }
</script>

<section>
  {#if needsProfile}
    <h2>finish your profile</h2>
    <p>signing in as <code>{email}</code></p>
    <form on:submit={complete}>
      <label>handle <input bind:value={handle} pattern="[a-z0-9_]{`{2,24}`}" placeholder="lowercase, _ ok" required /></label>
      <label>display name <input bind:value={displayName} required /></label>
      <button>create account</button>
    </form>
  {:else if err}
    <p class="err">{err}</p>
  {:else}
    <p>signing in…</p>
  {/if}
</section>

<style>
  section { max-width: 420px; margin: 60px auto; padding: 0 20px; }
  form { display: flex; flex-direction: column; gap: 10px; }
  label { display: flex; flex-direction: column; gap: 4px; color: #c4b8de; }
  input { padding: 10px; border-radius: 8px; border: 1px solid #3a2960; background: #1a0e2e; color: white; }
  button { padding: 10px; background: #6c3fc1; color: white; border: 0; border-radius: 8px; cursor: pointer; }
  .err { color: #ff8aa3; }
</style>
