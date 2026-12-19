<script lang="ts">
  import type { Page } from '../api/admin'
  let { result, change }: { result: Omit<Page<unknown>, 'items'>; change: (page: number) => void } = $props()
</script>
{#if result.total > 0 || result.page > 1}
  <nav class="admin-pagination" aria-label="Pagination">
    <span>{result.total} records · Page {result.page} of {Math.max(1, result.totalPages)}</span>
    <button disabled={result.page <= 1} onclick={() => change(result.page - 1)}>Previous</button>
    <button disabled={result.page >= result.totalPages} onclick={() => change(result.page + 1)}>Next</button>
  </nav>
{/if}

