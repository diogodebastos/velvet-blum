<script lang="ts">
  import { goto } from "$app/navigation";
  import { api } from "$lib/api";
  import Button from "$lib/Button.svelte";
  import MetaLabel from "$lib/MetaLabel.svelte";

  type UserHit = { id: string; handle: string; displayName: string; bio?: string };

  let kind: "text" | "photo" | "video" = "text";
  let body = "";
  let file: File | null = null;
  let busy = false;
  let err: string | null = null;

  let textarea: HTMLTextAreaElement | null = null;
  let mentionOpen = false;
  let mentionQuery = "";
  let mentionStart = -1;
  let mentionHits: UserHit[] = [];
  let mentionIdx = 0;
  let searchSeq = 0;

  function pickFile(e: Event) {
    const t = e.target as HTMLInputElement;
    file = t.files?.[0] ?? null;
  }

  function detectMention() {
    if (!textarea) return;
    const pos = textarea.selectionStart ?? body.length;
    const upto = body.slice(0, pos);
    const m = upto.match(/(?:^|\s)@([A-Za-z0-9_]{0,32})$/);
    if (!m) {
      mentionOpen = false;
      mentionStart = -1;
      return;
    }
    mentionQuery = m[1];
    mentionStart = pos - mentionQuery.length - 1;
    mentionOpen = true;
    mentionIdx = 0;
    runSearch(mentionQuery);
  }

  async function runSearch(q: string) {
    const seq = ++searchSeq;
    if (!q) { mentionHits = []; return; }
    try {
      const r = await api<{ users: UserHit[] }>(`/search?q=${encodeURIComponent(q)}`);
      if (seq !== searchSeq) return;
      mentionHits = r.users.slice(0, 6);
    } catch {
      if (seq === searchSeq) mentionHits = [];
    }
  }

  function applyMention(u: UserHit) {
    if (mentionStart < 0 || !textarea) return;
    const before = body.slice(0, mentionStart);
    const after = body.slice(textarea.selectionStart ?? body.length);
    const insert = `@${u.handle} `;
    body = `${before}${insert}${after}`;
    mentionOpen = false;
    mentionStart = -1;
    requestAnimationFrame(() => {
      if (!textarea) return;
      const cursor = before.length + insert.length;
      textarea.focus();
      textarea.setSelectionRange(cursor, cursor);
    });
  }

  function onKey(e: KeyboardEvent) {
    if (!mentionOpen || mentionHits.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      mentionIdx = (mentionIdx + 1) % mentionHits.length;
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      mentionIdx = (mentionIdx - 1 + mentionHits.length) % mentionHits.length;
    } else if (e.key === "Enter" || e.key === "Tab") {
      e.preventDefault();
      applyMention(mentionHits[mentionIdx]);
    } else if (e.key === "Escape") {
      mentionOpen = false;
    }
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
    ? 'Write something worth keeping. Use @handle to mention. #tag to tag.'
    : kind === 'photo'
      ? 'A line about the picture (optional).'
      : 'A line about the video (optional).';
</script>

<section class="vb-shell compose">
  <header class="head">
    <MetaLabel prefix="No. 05">— Compose</MetaLabel>
    <h1 class="vb-display caps">A new<br />entry.</h1>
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
      <div class="ta-wrap">
        <textarea
          bind:this={textarea}
          bind:value={body}
          on:input={detectMention}
          on:keyup={detectMention}
          on:click={detectMention}
          on:keydown={onKey}
          on:blur={() => setTimeout(() => mentionOpen = false, 120)}
          {placeholder}
          rows="6"
        ></textarea>
        {#if mentionOpen && mentionHits.length > 0}
          <ul class="mentions" role="listbox" aria-label="mention suggestions">
            {#each mentionHits as u, i (u.id)}
              <li
                class:active={i === mentionIdx}
                role="option"
                aria-selected={i === mentionIdx}
                on:mousedown|preventDefault={() => applyMention(u)}
                on:mouseenter={() => mentionIdx = i}
              >
                <span class="mh-handle">@{u.handle}</span>
                <span class="mh-name">{u.displayName}</span>
              </li>
            {/each}
          </ul>
        {/if}
      </div>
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
    line-height: 0.9;
    color: var(--vb-ink);
  }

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
  .ta-wrap { position: relative; }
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
  textarea::placeholder { color: var(--vb-mute-soft);}
  textarea:focus { outline: 0; border-bottom-color: var(--vb-ink); }

  .mentions {
    position: absolute;
    z-index: 30;
    left: 0;
    bottom: calc(100% - 8px);
    min-width: 240px;
    list-style: none;
    margin: 0;
    padding: 4px;
    background: var(--vb-bg-elev);
    border: 1px solid var(--vb-rule);
    box-shadow: 0 8px 24px rgba(0,0,0,0.25);
  }
  .mentions li {
    display: flex;
    align-items: baseline;
    gap: 10px;
    padding: 8px 10px;
    cursor: pointer;
    font-family: var(--vb-font-mono);
    font-size: 0.78rem;
    color: var(--vb-ink);
  }
  .mentions li.active { background: var(--vb-bg-sink); color: var(--vb-accent); }
  .mh-handle { color: var(--vb-accent); letter-spacing: var(--vb-track-snug); }
  .mh-name {
    color: var(--vb-mute);
    font-family: var(--vb-font-display);
    font-size: 0.85rem;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    max-width: 200px;
  }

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
