<script lang="ts">
  import { admin } from '../api/admin'
  import Resource from './Resource.svelte'
  let { value = $bindable('') }: { value?: string } = $props()
  let search = $state('')
  let term = $state('')
  let selectedName = $state('')
  $effect(() => {
    const query = search.trim()
    const timer = setTimeout(() => term = query, 300)
    return () => clearTimeout(timer)
  })
</script>
<div class="admin-business-filter">
  <label>Find a business<input type="search" placeholder="Firm name or GSTIN" maxlength="200" bind:value={search} /></label>
  <div>
    <Resource load={(signal) => admin.businesses({ search: term, pageSize: 20 }, signal)} compact>
      {#snippet pending()}<label>Business<select disabled><option>Loading businesses…</option></select></label>{/snippet}
      {#snippet children(result)}
        <label>Business<select value={value} onchange={(event) => {
          value = event.currentTarget.value
          selectedName = result.items.find(item => item.id === value)?.firm_name ?? ''
        }}>
          <option value="">All businesses</option>
          {#if value && !result.items.some(business => business.id === value)}<option {value}>{selectedName || 'Selected business'}</option>{/if}
          {#each result.items as business (business.id)}<option value={business.id}>{business.firm_name} · {business.gstin}</option>{/each}
        </select></label>
        {#if !result.items.length}<small class="admin-filter-note">No businesses match.</small>{/if}
      {/snippet}
    </Resource>
    {#if value && !selectedName}<Resource load={(signal) => admin.business(value, signal)} compact>{#snippet children(business)}<small class="admin-filter-note">{business.firm_name}</small>{/snippet}</Resource>{/if}
    {#if value}<button type="button" class="admin-quiet" onclick={() => { value = ''; selectedName = '' }}>Clear business</button>{/if}
  </div>
</div>
