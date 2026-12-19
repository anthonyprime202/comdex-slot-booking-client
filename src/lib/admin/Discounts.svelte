<script lang="ts">
  import SkeletonRows from './SkeletonRows.svelte'
  import ScrollTable from './ScrollTable.svelte'
  import { admin, type Discount } from '../api/admin'
  import Resource from './Resource.svelte'
  import Pagination from './Pagination.svelte'
  import Status from './Status.svelte'
  import DiscountEditor from './DiscountEditor.svelte'
  import { currency, entityHref, productName, timestamp } from './format'
  import { listHref } from './navigation'
  let { id, area: _area }: { id?: string; area?: string } = $props()
  let revision = $state(0)
  let notice = $state('')
  let createdId = $state('')
  const pageSize = 25
  let page = $state(Math.max(1, Number.parseInt(new URLSearchParams(location.search).get('page') ?? '', 10) || 1))
  const editingId = $derived(createdId || id)
  const creating = $derived(editingId === 'new')
  const status = (discount: Discount) => !discount.is_active ? 'inactive' : discount.expires_at && Date.parse(discount.expires_at) <= Date.now() ? 'expired' : 'active'
  function change(next: number) {
    page = next
    history.replaceState(null, '', '/admin/discounts' + (next > 1 ? '?page=' + next : ''))
  }
  function saved(result: string) {
    if (creating) {
      createdId = result
      history.replaceState(null, '', entityHref('discounts', result))
      notice = 'Discount created.'
    } else notice = 'Discount configuration saved.'
    revision++
  }
</script>
<div class="admin-heading">
  <div>{#if editingId}<a href={listHref('discounts')}>Discounts</a>{/if}<h1>{creating ? 'Create discount' : editingId ? 'Discount details' : 'Discounts'}</h1></div>
  <div class="admin-actions"><button onclick={() => revision++}>Refresh</button>{#if !editingId}<a class="admin-button admin-primary" href="/admin/discounts/new">Create discount</a>{/if}</div>
</div>
{#if notice}<p class="admin-success" role="status">{notice}</p>{/if}
{#if editingId}
  <Resource load={async (signal) => {
    const [products, discount] = await Promise.all([admin.products(signal), creating ? undefined : admin.discount(editingId, signal)])
    return { products, discount }
  }} {revision}>
    {#snippet children({ products, discount })}
      {#if discount}<p><Status state={status(discount)} /></p>{/if}
      {#if products.length}<DiscountEditor {products} {discount} {saved} />{:else}<p class="admin-message">Configure the supported products before managing discounts.</p>{/if}
    {/snippet}
  </Resource>
{:else}
  <Resource load={async (signal) => {
    const [products, discounts] = await Promise.all([admin.products(signal), admin.discounts(signal)])
    return { names: new Map(products.map(product => [product.id, productName(product.code)])), discounts }
  }} {revision} retain>
    {#snippet pending()}<ScrollTable label="Discount results">{@render tableHeader()}<SkeletonRows columns={6} /></ScrollTable>{/snippet}
    {#snippet children({ names, discounts }, loading)}
      {@const shown = Math.min(page, Math.max(1, Math.ceil(discounts.length / pageSize)))}
      {#if discounts.length}<ScrollTable label="Discount results">
        {@render tableHeader()}
        <tbody>{#each discounts.slice((shown - 1) * pageSize, shown * pageSize) as discount (discount.id)}<tr>
          <td><a href={entityHref('discounts', discount.id)}>{discount.code}</a></td><td><Status state={status(discount)} /></td>
          <td>{discount.requirements.map(product => names.get(product) ?? product).join(', ')}</td>
          <td>{#each discount.rules as rule (rule.productId)}<div>{names.get(rule.productId) ?? rule.productId} · {rule.type === 'fixed' ? currency(rule.value) : rule.value + '%'}{rule.maxQuantity == null ? '' : ' · max ' + rule.maxQuantity}</div>{/each}</td>
          <td>{discount.once ? 'Once per business' : 'Repeatable'}</td><td>{timestamp(discount.expires_at)}</td>
        </tr>{/each}</tbody>
      </ScrollTable>{:else if !loading}<p class="admin-message">No discounts configured.</p>{/if}
      <Pagination result={{ total: discounts.length, page: shown, pageSize, totalPages: Math.ceil(discounts.length / pageSize) }} {change} />
    {/snippet}
  </Resource>
{/if}


{#snippet tableHeader()}
  <thead><tr><th scope="col">Code</th><th scope="col">Status</th><th scope="col">Any qualifying product</th><th scope="col">Target products and values</th><th scope="col">Repeatability</th><th scope="col">Expires (IST)</th></tr></thead>
{/snippet}
