<script lang="ts">
  import { Download } from '@lucide/svelte'
  import { fetchCsv } from '../api/admin'
  import { errorMessage } from './format'
  let { kind, query }: { kind: Parameters<typeof fetchCsv>[0]; query: object } = $props()
  let busy = $state(false)
  let error = $state('')
  async function download() {
    if (busy) return
    busy = true
    error = ''
    try {
      const { blob, filename } = await fetchCsv(kind, query)
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = filename
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (cause) { error = errorMessage(cause) }
    finally { busy = false }
  }
</script>
<button disabled={busy} onclick={download}><Download size={16} />{busy ? 'Exporting…' : 'Export CSV'}</button>
{#if error}<p class="admin-error" role="alert">{error}</p>{/if}

