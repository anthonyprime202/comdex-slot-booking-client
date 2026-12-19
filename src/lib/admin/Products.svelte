<script lang="ts">
  import SkeletonRows from './SkeletonRows.svelte'
  import ScrollTable from './ScrollTable.svelte'
  import { admin } from '../api/admin'
  import ProductEditor from './ProductEditor.svelte'
  import Resource from './Resource.svelte'
  import Status from './Status.svelte'
  import { currency, entityHref, productName } from './format'
  let { id, area: _area }: { id?: string; area?: string } = $props()
  let revision = $state(0)
  let notice = $state('')
</script>
<div class="admin-heading"><div>{#if id}<a href="/admin/products">Products</a>{/if}<h1>{id ? 'Product details' : 'Products'}</h1></div><button onclick={() => revision++}>Refresh</button></div>
<p class="admin-muted">Price and availability changes apply to new purchases. Existing orders retain their recorded prices.</p>
{#if notice}<p role="status" class="admin-success">{notice}</p>{/if}
{#if id}
  <Resource load={(signal) => admin.product(id, signal)} {revision}>{#snippet children(product)}<ProductEditor {product} saved={() => { notice = 'Product updated.'; revision++ }} />{/snippet}</Resource>
{:else}
  <Resource load={admin.products} {revision} retain>
    {#snippet pending()}<ScrollTable label="Product results">{@render tableHeader()}<SkeletonRows columns={5} rows={3} /></ScrollTable>{/snippet}
    {#snippet children(products, loading)}
    {#if products.length}<ScrollTable label="Product results">
      {@render tableHeader()}
      <tbody>{#each products as product (product.id)}<tr><td><a href={entityHref('products', product.id)}>{productName(product.code)}</a></td><td>{product.code}</td><td class="money">{currency(product.price)}</td><td><Status state={product.is_active ? 'active' : 'disabled'} /></td><td>{product.sales_count}</td></tr>{/each}</tbody>
    </ScrollTable>{:else if !loading}<p class="admin-message">No supported products are configured.</p>{/if}
  {/snippet}</Resource>
{/if}


{#snippet tableHeader()}
  <thead><tr><th scope="col">Product</th><th scope="col">Code</th><th scope="col" class="money">Base price</th><th scope="col">Availability</th><th scope="col">Sales count</th></tr></thead>
{/snippet}
