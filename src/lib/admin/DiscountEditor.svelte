<script lang="ts">
  import { admin, type Discount, type DiscountInput, type DiscountRule, type Product } from '../api/admin'
  import Confirm from './Confirm.svelte'
  import { errorMessage, parseRupees, productName, rupees } from './format'
  import { listHref } from './navigation'
  type DraftRule = { key: number; productId: string; type: DiscountRule['type']; value: string; maxQuantity: string }
  let { discount, products, saved }: { discount?: Discount; products: Product[]; saved: (id: string) => void } = $props()
  let code = $state('')
  let once = $state(false)
  let active = $state(true)
  let expiration = $state('')
  let requirements = $state<string[]>([])
  let rules = $state<DraftRule[]>([])
  let nextRule = 0
  let busy = $state(false)
  let error = $state('')
  let confirmation = $state<DiscountInput>()
  const storedExpiration = $derived(discount?.expires_at
    ? new Date(Date.parse(discount.expires_at) + 330 * 60000).toISOString().slice(0, 19)
    : '')

  function newRule(rule?: DiscountRule): DraftRule {
    return {
      key: nextRule++, productId: rule?.productId ?? '', type: rule?.type ?? 'percentage',
      value: rule ? (rule.type === 'fixed' ? rupees(rule.value) : String(rule.value)) : '',
      maxQuantity: rule?.maxQuantity == null ? '' : String(rule.maxQuantity),
    }
  }
  $effect(() => {
    code = discount?.code ?? ''
    once = discount?.once ?? false
    active = discount?.is_active ?? true
    expiration = storedExpiration
    requirements = [...(discount?.requirements ?? [])]
    rules = discount ? discount.rules.map(newRule) : [newRule()]
  })
  function integer(input: string, min: number, max: number, label: string) {
    const number = Number(input)
    if (!/^\d+$/.test(input) || number < min || number > max) throw Error(label + ' must be a whole number from ' + min + ' to ' + max + '.')
    return number
  }
  function payload(): DiscountInput {
    if (!/^[A-Za-z0-9_-]{1,100}$/.test(code)) throw Error('Use letters, numbers, underscores or hyphens for the discount code.')
    if (!requirements.length || requirements.length > 3 || new Set(requirements).size !== requirements.length) throw Error('Choose one to three different qualifying products.')
    if (!rules.length || rules.length > 3 || rules.some(rule => !rule.productId) ||
      new Set(rules.map(rule => rule.productId)).size !== rules.length) throw Error('Choose one to three different target products.')
    return {
      code, once, expiresAt: expiration === storedExpiration ? discount?.expires_at ?? null
        : expiration ? new Date(expiration + '+05:30').toISOString() : null,
      isActive: active, requirements: [...requirements],
      rules: rules.map(rule => ({
        productId: rule.productId,
        type: rule.type,
        value: rule.type === 'fixed' ? parseRupees(rule.value) : integer(rule.value, 0, 100, 'Percentage'),
        maxQuantity: rule.maxQuantity === '' ? null : integer(rule.maxQuantity, 1, 100, 'Maximum quantity'),
      })),
    }
  }
  async function persist(input: DiscountInput) {
    if (busy) return
    busy = true
    try {
      const result = discount ? await admin.updateDiscount(discount.id, input) : await admin.createDiscount(input)
      if (!result.id || (discount && result.id !== discount.id)) throw Error('The backend could not confirm the discount update.')
      saved(result.id)
    } finally { busy = false }
  }
  async function submit(event: SubmitEvent) {
    event.preventDefault()
    if (busy) return
    error = ''
    try {
      const input = payload()
      if (discount?.is_active && !input.isActive) confirmation = input
      else await persist(input)
    } catch (cause) { error = errorMessage(cause) }
  }
</script>
<form class="admin-panel" onsubmit={submit}>
  <div class="admin-fields">
    <label>Discount code<input required maxlength="100" pattern="[A-Za-z0-9_\-]+" bind:value={code} disabled={busy || !!discount} /></label>
    <label>Expiration (IST, optional)<input type="datetime-local" step="1" bind:value={expiration} disabled={busy} /></label>
    <label><input type="checkbox" bind:checked={active} disabled={busy} />Enabled</label>
    <label><input type="checkbox" bind:checked={once} disabled={busy || !!discount} />Once per business</label>
  </div>
  <fieldset disabled={busy}>
    <legend>Qualifying products</legend>
    <p>Any one of the selected products can qualify the purchase.</p>
    {#each products as product (product.id)}
      <label><input type="checkbox" bind:group={requirements} value={product.id} />{productName(product.code)}</label>
    {/each}
  </fieldset>
  <fieldset disabled={busy}>
    <legend>Discount rules</legend>
    {#each rules as rule, index (rule.key)}
      <div class="rule">
        <h3>Rule {index + 1}</h3>
        <div class="admin-fields">
          <label>Target product<select bind:value={rule.productId} required><option value="">Choose a product</option>
            {#each products as product (product.id)}<option value={product.id} disabled={rules.some(other => other.key !== rule.key && other.productId === product.id)}>{productName(product.code)}</option>{/each}
          </select></label>
          <label>Type<select bind:value={rule.type}><option value="percentage">Percentage</option><option value="fixed">Fixed amount</option></select></label>
          <label>{rule.type === 'fixed' ? 'Amount (₹)' : 'Percentage (0–100)'}<input required inputmode={rule.type === 'fixed' ? 'decimal' : 'numeric'} maxlength="12" bind:value={rule.value} /></label>
          <label>Maximum quantity<input inputmode="numeric" maxlength="3" placeholder="Unlimited" bind:value={rule.maxQuantity} /></label>
          <button type="button" disabled={rules.length === 1} onclick={() => rules = rules.filter(other => other.key !== rule.key)}>Remove rule</button>
        </div>
      </div>
    {/each}
    <button type="button" disabled={rules.length >= Math.min(products.length, 3)} onclick={() => rules.push(newRule())}>Add rule</button>
    <p class="admin-muted">Use 100% for a free product. A blank maximum quantity means unlimited.</p>
  </fieldset>
  {#if error}<p class="admin-error" role="alert">{error}</p>{/if}
  <div class="admin-actions"><button class="admin-primary" disabled={busy}>{busy ? 'Saving…' : discount ? 'Save configuration' : 'Create discount'}</button><a href={listHref('discounts')}>Back to discounts</a></div>
</form>
{#if confirmation}
  <Confirm title="Deactivate this discount?" message="New purchases will stop qualifying for this offer. Existing orders retain their recorded discounts." label="Deactivate discount" close={() => confirmation = undefined} submit={async () => { if (confirmation) await persist(confirmation) }} />
{/if}
<style>
  fieldset { margin-top: 14px; }
  .rule { padding: 10px 0; margin-bottom: 8px; border-bottom: 1px solid var(--admin-border); }
</style>

