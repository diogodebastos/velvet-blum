<script lang="ts">
  import { api } from "$lib/api";

  let email = "";
  let sent = false;
  let err: string | null = null;

  async function submit(e: Event) {
    e.preventDefault();
    err = null;
    try {
      await api("/auth/magic-link", { method: "POST", body: JSON.stringify({ email }) });
      sent = true;
    } catch (e) {
      err = (e as Error).message;
    }
  }
</script>

<section>
  <h2>sign in</h2>
  {#if sent}
    <p>Check your inbox for the sign-in link.</p>
    <p class="hint">In dev with no Resend key, the link is logged to the wrangler console.</p>
  {:else}
    <form on:submit={submit}>
      <input type="email" bind:value={email} placeholder="you@example.com" required />
      <button>send link</button>
    </form>
    {#if err}<p class="err">{err}</p>{/if}
  {/if}
</section>

<style>
  section { max-width: 420px; margin: 60px auto; padding: 0 20px; }
  form { display: flex; gap: 8px; }
  input { flex: 1; padding: 10px; border-radius: 8px; border: 1px solid #3a2960; background: #1a0e2e; color: white; }
  button { padding: 10px 16px; background: #6c3fc1; color: white; border: 0; border-radius: 8px; cursor: pointer; }
  .err { color: #ff8aa3; }
  .hint { color: #8a7ea4; font-size: 0.9em; }
</style>
