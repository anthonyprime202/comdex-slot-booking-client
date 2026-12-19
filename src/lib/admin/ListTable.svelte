<script lang="ts" generics="T extends { id: string }">
  import type { Snippet } from 'svelte'
  import type { Page } from '../api/admin'
  import Resource from './Resource.svelte'
  import ScrollTable from './ScrollTable.svelte'
  import SkeletonRows from './SkeletonRows.svelte'
  import Pagination from './Pagination.svelte'
  let { load, revision, scope, label, headings, row, empty, change }: {
    load: (signal: AbortSignal) => Promise<Page<T>>; revision: number; scope: string; label: string;
    headings: (string | { money: string })[]; row: Snippet<[T]>; empty: string; change: (page: number) => void;
  } = $props()
  const numeric = $derived(headings.flatMap((column, index) => typeof column === 'string' ? [] : [index]))
</script>
{#snippet header()}
  <thead><tr>{#each headings as column}<th scope="col" class:money={typeof column !== 'string'}>{typeof column === 'string' ? column : column.money}</th>{/each}</tr></thead>
{/snippet}
<Resource {load} {revision} {scope} retain>
  {#snippet pending()}
    <ScrollTable {label}>{@render header()}<SkeletonRows columns={headings.length} {numeric} /></ScrollTable>
  {/snippet}
  {#snippet children(result, loading)}
    <ScrollTable {label}>
      {@render header()}
      {#if result.items.length}<tbody>{#each result.items as item (item.id)}{@render row(item)}{/each}</tbody>
      {:else if loading}<SkeletonRows columns={headings.length} {numeric} />
      {:else}<tbody><tr><td colspan={headings.length} class="admin-empty">{empty}</td></tr></tbody>{/if}
    </ScrollTable>
    <Pagination {result} {change} />
  {/snippet}
</Resource>
