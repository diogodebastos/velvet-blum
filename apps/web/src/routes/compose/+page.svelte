<script lang="ts">
  import { goto } from "$app/navigation";
  import { api } from "$lib/api";
  import Button from "$lib/Button.svelte";
  import MetaLabel from "$lib/MetaLabel.svelte";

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

  const kinds: { id: 'text' | 'photo' | 'video'; num: string; label: string }[] = [
    { id: 'text', num: '01', label: 'Words' },
    { id: 'photo', num: '02', label: 'Photo' },
    { id: 'video', num: '03', label: 'Video' },
  ];

  $: placeholder = kind === 'text'
    ? 'Write something worth keeping.'
    : kind === 'photo'
      ? 'A line about the picture (optional).'
      : 'A line about the video (optional).';
</script>

<section class="vb-shell compose">
  <header class="head">
    <MetaLabel prefix="No. 05">— Compose</MetaLabel>
    <h1 class="vb-display"><span>A new</span><em>entry.</em></h1>
  </header>

  <form on:submit={submit} novalidate>
    <div class="kinds" role="tablist" aria-label="post kind">
      {#each kinds as k}
        <button
          type="button"
          role="tab"
          aria-selected={kind === k.id}
          class:active={kind === k.id}
          on:click={() => (kind = k.id)}
        >
          <span class="num">{k.num}</span>
          <span class="lab">{k.label}</span>
        </button>
      {/each}
    </div>

    {#if kind !== 'text'}
      <label class="filefield">
        <span class="filelabel">Attach {kind}</span>
        <input
          type="file"
          accept={kind === 'photo' ? 'image/*' : 'video/*'}
          on:change={pickFile}
          required
        />
        {#if file}
          <span class="filename">{file.name}</span>
        {/if}
      </label>
    {/if}

    <label class="bodyfield">
      <span class="lab">{kind === 'text' ? 'Body' : 'Caption'}</span>
      <textarea bind:value={body} {placeholder} rows="6"></textarea>
      <span class="under" aria-hidden="true"></span>
    </label>

    {#if err}<p class="err">▲ {err}</p>{/if}

    <div class="actions">
      <Button variant="link" href="/">Cancel</Button>
      <Button variant="primary" type="submit" disabled={busy}>
        {busy ? 'Posting…' : 'Publish →'}
      </Button>
    </div>
  </form>
</section>

<style>
  .compose { padding-top: var(--vb-space-6); padding-bottom: var(--vb-space-7); max-width: 760px; margin: 0 auto; }
  .head { display: flex; flex-direction: column; gap: var(--vb-space-3); margin-bottom: var(--vb-space-5); }
  .head h1 {
    margin: 0;
    font-size: clamp(2.4rem, 8vw, var(--vb-step-5));
    line-height: 0.96;
    color: var(--vb-mute);
  }
  .head h1 em { color: var(--vb-ink); font-style: italic; padding-left: 0.18em; }

  form { display: flex; flex-direction: column; gap: var(--vb-space-5); }

  .kinds {
    display: flex;
    gap: 0;
    border-top: 1px solid var(--vb-rule);
    border-bottom: 1px solid var(--vb-rule);
  }
  .kinds button {
    flex: 1;
    display: inline-flex;
    align-items: baseline;
    justify-content: center;
    gap: 8px;
    padding: 14px;
    background: none;
    border: 0;
    color: var(--vb-mute);
    font-family: var(--vb-font-mono);
    font-size: 0.74rem;
    letter-spacing: var(--vb-track-wider);
    text-transform: uppercase;
    cursor: pointer;
    position: relative;
    transition: color var(--vb-dur-fast) var(--vb-ease);
  }
  .kinds button + button { border-left: 1px solid var(--vb-rule); }
  .kinds button .num { color: var(--vb-mute-soft); }
  .kinds button:hover, .kinds button.active { color: var(--vb-ink); }
  .kinds button.active::after {
    content: '';
    position: absolute;
    left: 0; right: 0; bottom: -1px;
    height: 2px;
    background: var(--vb-accent);
  }

  .filefield {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 16px;
    border: 1px dashed var(--vb-rule);
    cursor: pointer;
    transition: border-color var(--vb-dur-fast) var(--vb-ease);
  }
  .filefield:hover { border-color: var(--vb-accent); }
  .filelabel {
    font-family: var(--vb-font-mono);
    font-size: 0.7rem;
    letter-spacing: var(--vb-track-wider);
    text-transform: uppercase;
    color: var(--vb-mute);
  }
  .filefield input[type='file'] {
    color: var(--vb-ink);
    font: inherit;
    padding: 0;
  }
  .filename {
    font-family: var(--vb-font-mono);
    font-size: 0.78rem;
    color: var(--vb-accent);
  }

  .bodyfield {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .bodyfield .lab {
    font-family: var(--vb-font-mono);
    font-size: 0.66rem;
    letter-spacing: var(--vb-track-wider);
    text-transform: uppercase;
    color: var(--vb-mute);
  }
  textarea {
    width: 100%;
    padding: 14px 0;
    background: transparent;
    color: var(--vb-ink);
    border: 0;
    border-bottom: 1px solid var(--vb-rule);
    font-family: var(--vb-font-display);
    font-size: clamp(1.2rem, 2.4vw, var(--vb-step-3));
    line-height: 1.4;
    letter-spacing: var(--vb-track-snug);
    resize: vertical;
    min-height: 160px;
  }
  textarea::placeholder { color: var(--vb-mute-soft); font-style: italic; }
  textarea:focus { outline: 0; border-bottom-color: var(--vb-ink); }
  .under {
    position: absolute;
    left: 0; right: 0;
    bottom: 0;
    height: 1px;
    background: var(--vb-accent);
    transform: scaleX(0);
    transform-origin: left;
    transition: transform var(--vb-dur-base) var(--vb-ease-out);
  }
  .bodyfield:focus-within .under { transform: scaleX(1); }

  .err {
    margin: 0;
    font-family: var(--vb-font-mono);
    font-size: 0.72rem;
    letter-spacing: var(--vb-track-wide);
    color: var(--vb-danger);
  }

  .actions {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 18px;
    padding-top: var(--vb-space-3);
    border-top: 1px solid var(--vb-rule);
  }
</style>
