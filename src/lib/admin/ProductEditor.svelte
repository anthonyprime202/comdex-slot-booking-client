<script lang="ts">
  import { admin, type Product } from '../api/admin'
  import { errorMessage, parseRupees, productName, rupees } from './format'
  import Confirm from './Confirm.svelte'
  let { product, saved }: { product: Product; saved: () => void } = $props()
  let price = $state('')
  let active = $state(false)
  let busy = $state(false)
  let error = $state('')
  let disabling = $state<number>()
  $effect(() => { price = rupees(product.price); active = product.is_active })
  async function persist(paise: number) {
    if (busy) return
    busy = true
    try {
      const result = await admin.updateProduct(product.id, { price: paise, isActive: active })
      if (result.id !== product.id) throw Error('The backend could not confirm the product update.')
      saved()
    } finally { busy = false }
  }
  async function submit(event: SubmitEvent) {
    event.preventDefault()
    if (busy) return
    error = ''
    try {
      const paise = parseRupees(price, 1)
      if (product.is_active && !active) disabling = paise
      else await persist(paise)
    } catch (cause) { error = errorMessage(cause) }
  }
</script>
<section class="admin-panel">
  <h2>{productName(product.code)}</h2>
  <p class="admin-muted">{product.code} · {product.sales_count} placed items on paid orders</p>
  <form onsubmit={submit}>
    <div class="admin-fields"><label>Base price (₹)<input inputmode="decimal" maxlength="12" required bind:value={price} disabled={busy} /></label><label><input type="checkbox" bind:checked={active} disabled={busy} />Available for new purchases</label></div>
    {#if error}<p role="alert" class="admin-error">{error}</p>{/if}
    <div class="admin-actions"><button class="admin-primary" disabled={busy}>{busy ? 'Saving…' : 'Save product'}</button></div>
  </form>
</section>
{#if disabling !== undefined}
  <Confirm title={'Disable ' + productName(product.code).toLowerCase() + '?'} message="Customers will be unable to add this product to new quotations. Existing purchases retain their original prices." label="Disable product" close={() => disabling = undefined} submit={async () => { if (disabling !== undefined) await persist(disabling) }} />
{/if}

