<script lang="ts">
  export let label: string | null = null;
  export let value: string = '';
  export let type: string = 'text';
  export let placeholder: string = '';
  export let multiline: boolean = false;
  export let rows: number = 4;
  export let id: string | undefined = undefined;
  export let name: string | undefined = undefined;
  export let required: boolean = false;
  export let autocomplete: AutoFill | undefined = undefined;
  export let maxlength: number | undefined = undefined;
  export let hint: string | null = null;
  export let error: string | null = null;
</script>

<label class="field" class:has-error={!!error}>
  {#if label}<span class="label">{label}</span>{/if}
  {#if multiline}
    <textarea
      bind:value
      {placeholder}
      {rows}
      {id}
      {name}
      {required}
      {maxlength}
      on:input
      on:change
      on:focus
      on:blur
    ></textarea>
  {:else}
    <input
      bind:value
      {type}
      {placeholder}
      {id}
      {name}
      {required}
      {autocomplete}
      {maxlength}
      on:input
      on:change
      on:focus
      on:blur
      on:keydown
    />
  {/if}
  <span class="under" aria-hidden="true"></span>
  {#if error}
    <span class="msg err">{error}</span>
  {:else if hint}
    <span class="msg hint">{hint}</span>
  {/if}
</label>

<style>
  .field {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 6px;
    width: 100%;
  }
  .label {
    font-family: var(--vb-font-mono);
    font-size: 0.66rem;
    letter-spacing: var(--vb-track-wider);
    text-transform: uppercase;
    color: var(--vb-mute);
  }
  input, textarea {
    width: 100%;
    padding: 10px 0;
    background: transparent;
    color: var(--vb-ink);
    border: 0;
    border-bottom: 1px solid var(--vb-rule);
    font-family: var(--vb-font-body);
    font-size: var(--vb-step-1);
    line-height: 1.45;
    transition: border-color var(--vb-dur-fast) var(--vb-ease);
  }
  textarea {
    resize: vertical;
    min-height: 96px;
  }
  input::placeholder, textarea::placeholder {
    color: var(--vb-mute-soft);
  }
  input:focus, textarea:focus {
    outline: 0;
    border-bottom-color: var(--vb-ink);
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
    pointer-events: none;
  }
  .field:focus-within .under { transform: scaleX(1); }

  .has-error input, .has-error textarea { border-bottom-color: var(--vb-danger); }
  .has-error .under { background: var(--vb-danger); transform: scaleX(1); }

  .msg {
    font-family: var(--vb-font-mono);
    font-size: 0.66rem;
    letter-spacing: var(--vb-track-wide);
    text-transform: uppercase;
  }
  .msg.hint { color: var(--vb-mute); }
  .msg.err  { color: var(--vb-danger); }
</style>
