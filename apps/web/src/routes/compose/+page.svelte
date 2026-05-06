<script lang="ts">
  import { goto } from "$app/navigation";
  import { api } from "$lib/api";

  let kind: "text" | "photo" | "video" = "text";
  let body = "";
  let file: File | null = null;
  let busy = false;
  let err: string | null = null;

  function pickFile(e: Event) {
    const t = e.target as HTMLInputElement;
    file = t.files?.[0] ?? null;
  }

  async function submit(e: Event) {
    e.preventDefault();
    busy = true; err = null;
    try {
      if (kind === "text") {
        await api("/posts", { method: "POST", body: JSON.stringify({ kind, body }) });
      } else {
        const fd = new FormData();
        fd.set("kind", kind); fd.set("body", body);
        if (file) fd.set("file", file);
        await api("/posts", { method: "POST", body: fd });
      }
      goto("/");
    } catch (e) { err = (e as Error).message; }
    finally { busy = false; }
  }
</script>

<form on:submit={submit}>
  <div class="kinds">
    {#each ["text", "photo", "video"] as k}
      <button type="button" class:active={kind === k} on:click={() => (kind = k)}>{k}</button>
    {/each}
  </div>

  {#if kind !== "text"}
    <input type="file" accept={kind === "photo" ? "image/*" : "video/*"} on:change={pickFile} required={kind !== "text"} />
  {/if}

  <textarea bind:value={body} placeholder={kind === "text" ? "what's on your mind?" : "caption (optional)"} rows="5"></textarea>

  <button type="submit" disabled={busy}>{busy ? "posting…" : "post"}</button>
  {#if err}<p class="err">{err}</p>{/if}
</form>

<style>
  form { max-width: 600px; margin: 20px auto; padding: 0 16px; display: flex; flex-direction: column; gap: 12px; }
  .kinds { display: flex; gap: 8px; }
  .kinds button {
    flex: 1; padding: 10px; background: #1a0e2e;
    border: 1px solid #3a2960; color: #c4b8de; border-radius: 8px; cursor: pointer;
  }
  .kinds .active { background: #6c3fc1; color: white; border-color: #6c3fc1; }
  textarea, input[type="file"] {
    padding: 12px; border-radius: 8px; border: 1px solid #3a2960;
    background: #1a0e2e; color: white; font: inherit;
  }
  button[type="submit"] { padding: 12px; background: #6c3fc1; color: white; border: 0; border-radius: 8px; cursor: pointer; }
  .err { color: #ff8aa3; }
</style>
