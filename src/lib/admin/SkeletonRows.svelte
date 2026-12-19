<script lang="ts">
  let { columns, rows = 5, numeric = [] }: { columns: number; rows?: number; numeric?: number[] } = $props()
</script>
<tbody aria-hidden="true">
  {#each Array.from({ length: rows }) as _}
    <tr class="admin-skeleton-row">{#each Array.from({ length: columns }) as _, index}<td class:money={numeric.includes(index)}><span class="admin-skeleton"></span></td>{/each}</tr>
  {/each}
</tbody>
