<script lang="ts" generics="T">
  import type { Snippet } from 'svelte'
  import { AdminError } from '../api/admin'
  import { errorMessage } from './format'
  let { load, children, revision = 0, pending, compact = false, retain = false, scope = '' }: {
    load: (signal: AbortSignal) => Promise<T>; children: Snippet<[T, boolean]>; revision?: number;
    pending?: Snippet; compact?: boolean; retain?: boolean; scope?: string
  } = $props()
  let value = $state.raw<T>()
  let loading = $state(true)
  let error = $state('')
  let retry = $state(0)
  let recoverable = $state(false)
  let previousScope: string | undefined

  $effect(() => {
    revision
    retry
    const abort = new AbortController()
    loading = true
    error = ''
    if (!retain || previousScope !== scope) value = undefined
    previousScope = scope
    load(abort.signal).then(result => {
      if (!abort.signal.aborted) value = result
    }).catch(cause => {
      if (!abort.signal.aborted) {
        error = errorMessage(cause)
        recoverable = !(cause instanceof AdminError) || cause.status === 0 || cause.status === 429 ||
          (cause.status >= 500 && cause.code !== 'ADMIN_NOT_CONFIGURED')
      }
    }).finally(() => {
      if (!abort.signal.aborted) loading = false
    })
    return () => abort.abort()
  })
</script>

{#if loading && value === undefined}
  {#if pending}<p class="admin-visually-hidden" role="status">Loading…</p>{@render pending()}
  {:else}<p class:admin-message={!compact} class:admin-filter-note={compact} role="status">Loading…</p>{/if}
{:else}
  {#if loading}<div class="admin-refreshing" role="status">Refreshing…</div>{/if}
  {#if error}<div class:admin-message={!compact} class:admin-filter-error={compact} role="alert">
    {error} {#if recoverable}<button type="button" onclick={() => retry++}>Retry</button>{/if}
  </div>{/if}
  {#if value !== undefined}{@render children(value, loading)}{/if}
{/if}

