<script lang="ts">
  import { onMount } from 'svelte'
  import { errorMessage } from './format'
  let { title, message, label, close, submit, needsReason = false }: {
    title: string; message: string; label: string; close: () => void;
    submit: (reason: string) => Promise<void>; needsReason?: boolean
  } = $props()
  let dialog: HTMLDialogElement
  let reason = $state('')
  let busy = $state(false)
  let error = $state('')
  onMount(() => { dialog.showModal() })
  async function confirm(event: SubmitEvent) {
    event.preventDefault()
    if (busy) return
    if (needsReason && reason.trim().length < 3) { error = 'Enter at least three characters for the reason.'; return }
    busy = true
    error = ''
    try { await submit(reason.trim()); close() }
    catch (cause) { error = errorMessage(cause) }
    finally { busy = false }
  }
</script>
<dialog bind:this={dialog} class="admin-dialog" aria-labelledby="admin-confirm-title" oncancel={(event) => { event.preventDefault(); if (!busy) close() }}>
  <form onsubmit={confirm}>
    <h2 id="admin-confirm-title">{title}</h2>
    <p>{message}</p>
    {#if needsReason}<label>Cancellation reason<textarea bind:value={reason} required minlength="3" maxlength="500" disabled={busy}></textarea></label>{/if}
    {#if error}<p class="admin-error" role="alert">{error}</p>{/if}
    <div class="admin-actions">
      <button type="button" disabled={busy} onclick={close}>Go back</button>
      <button class="admin-danger" disabled={busy}>{busy ? 'Submitting…' : label}</button>
    </div>
  </form>
</dialog>

