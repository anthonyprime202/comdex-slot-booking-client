<script lang="ts">
  import ListTable from './ListTable.svelte'
  import BusinessFilter from './BusinessFilter.svelte'
  import { getProductCatalog } from '../api'
  import { onDestroy, untrack } from 'svelte'
  import { admin, type AuditQuery, type OrdersQuery, type PaymentsQuery, type Search } from '../api/admin'
  import Resource from './Resource.svelte'
  import Export from './Export.svelte'
  import Status from './Status.svelte'
  import { currency, entityHref, human, refundedAmount, shortId, timestamp, productName } from './format'

  let { area }: { area: string; id?: string } = $props()
  const query = new URLSearchParams(location.search)
  const initial = (key: string) => query.get(key) ?? ''
  let page = $state(Math.max(1, Math.min(1000000, Number.parseInt(initial('page'), 10) || 1)))
  let search = $state(initial('search'))
  let status = $state(initial('status'))
  let paymentStatus = $state(initial('paymentStatus'))
  let productId = $state(initial('productId'))
  let businessId = $state(initial('businessId'))
  let month = $state(initial('month').slice(0, 7))
  let from = $state(initial('from'))
  let to = $state(initial('to'))
  let direction = $state(initial('direction') === 'asc' ? 'asc' : 'desc')
  let sort = $state(initial('sort') === 'value' ? 'value' : 'date')
  let action = $state(initial('action'))
  let entityType = $state(initial('entityType'))
  let entityId = $state(initial('entityId'))
  const collection = untrack(() => area)
  const filterKeys = ['from', 'to', 'direction',
    ...(collection === 'activity' ? ['action', 'entityType', 'entityId'] :
      collection === 'orders' ? ['search', 'status', 'paymentStatus', 'productId', 'businessId', 'month', 'sort'] :
        collection === 'payments' ? ['search', 'status'] : ['search'])]
  let committed = $state<Record<string, string | number>>(Object.fromEntries(filterKeys.map(key => [key, initial(key)])))
  let refresh = $state(0)
  let visitedAdvanced = $state(false)
  const activeCount = $derived(Object.entries(committed).filter(([key, value]) => value && !(key === 'sort' && value === 'date') && !(key === 'direction' && value === 'desc')).length)
  let formError = $state('')
  let debounce: ReturnType<typeof setTimeout>
  const paymentStates = ['pending', 'authorized', 'captured', 'failed', 'refunded']
  const actions: Record<string, string> = {
    login: 'Sign in', logout: 'Sign out', 'sessions.revoke-all': 'Revoke all sessions',
    'product.update': 'Update product', 'business.update': 'Update business',
    'discount.create': 'Create discount', 'discount.update': 'Update discount',
    'order.cancel': 'Cancel order', 'order.item.cancel': 'Cancel order item', 'payment.reconcile': 'Reconcile payment',
  }
  const entityRoutes: Record<string, string> = { order: 'orders', business: 'businesses', product: 'products', discount: 'discounts', payment: 'payments' }
  const titles: Record<string, string> = { orders: 'Orders', businesses: 'Businesses', payments: 'Payments', activity: 'Activity log' }

  function address() {
    const params = new URLSearchParams()
    for (const [key, value] of Object.entries(committed)) if (value !== '') params.set(key, String(value))
    if (page > 1) params.set('page', String(page)); else params.delete('page')
    history.replaceState(null, '', location.pathname + (params.size ? '?' + params.toString() : ''))
  }
  function apply(event: SubmitEvent) {
    event.preventDefault()
    clearTimeout(debounce)
    if (from && to && from > to) { formError = 'The end date must be on or after the start date.'; return }
    formError = ''
    const common = { from, to, direction }
    if (area === 'orders') committed = { ...common, search: search.trim(), status, paymentStatus, productId, businessId, month: month ? month + '-01' : '', sort }
    else if (area === 'payments') committed = { ...common, search: search.trim(), status }
    else if (area === 'activity') committed = { ...common, action, entityType, entityId: entityId.trim() }
    else committed = { ...common, search: search.trim() }
    page = 1
    address()
  }
  function searchLater() {
    clearTimeout(debounce)
    debounce = setTimeout(() => {
      committed = { ...committed, search: search.trim() }
      page = 1
      address()
    }, 350)
  }
  function change(value: number) { page = value; address() }
  const filters = $derived({ ...committed, page, pageSize: 25 })
  onDestroy(() => clearTimeout(debounce))
</script>

<div class="admin-heading"><h1>{titles[area]}</h1><div class="admin-actions">
  <button onclick={() => refresh++}>Refresh</button>
  {#if area === 'orders' || area === 'payments' || area === 'businesses'}<Export kind={area} query={committed} />{/if}
</div></div>

<form class="admin-filterbar" onsubmit={apply}>
  <div class="admin-filter-top">
    <div class="admin-filter-fields">
    {#if area !== 'activity'}<label>Search<input type="search" maxlength="200" bind:value={search} oninput={searchLater}
      placeholder={area === 'payments' ? 'Razorpay payment ID or order ID' : area === 'orders' ? 'Order or business details' : 'Name, GSTIN or contact'} /></label>{/if}
    {#if area === 'orders' || area === 'payments'}
      <label>{area === 'orders' ? 'Order status' : 'Payment status'}<select bind:value={status}><option value="">All</option>{#each area === 'orders' ? ['pending', 'paid', 'cancelled'] : paymentStates as value}<option {value}>{human(value)}</option>{/each}</select></label>
    {/if}

      {#if area === 'activity'}
      <label>Action<select bind:value={action}><option value="">All</option>{#each Object.entries(actions) as [value, label]}<option {value}>{label}</option>{/each}</select></label>
      <label>Entity type<select bind:value={entityType}><option value="">All</option>{#each Object.keys(entityRoutes) as value}<option {value}>{human(value)}</option>{/each}<option value="order_item">Order item</option><option value="authentication">Authentication</option></select></label>
      {/if}
    </div>
    <div class="admin-actions"><button class="admin-primary">Apply filters</button><a class="admin-button admin-quiet" href={location.pathname}>Reset</a></div>
  </div>
  <details class="admin-advanced" ontoggle={(event) => { if (event.currentTarget.open) visitedAdvanced = true }}>
    <summary>Advanced filters{#if activeCount}<span class="admin-filter-count">{activeCount} active</span>{/if}</summary>
    <div class="admin-fields">
      {#if area === 'orders'}
        <label>Payment status<select bind:value={paymentStatus}><option value="">All</option>{#each paymentStates as value}<option {value}>{human(value)}</option>{/each}</select></label>
        <label>Booking month<input type="month" bind:value={month} /></label>
        <label>Sort by<select bind:value={sort}><option value="date">Creation date</option><option value="value">Order value</option></select></label>
      {:else if area === 'activity'}<label>Entity ID<input bind:value={entityId} maxlength="100" /></label>{/if}
    <label>From (IST)<input type="date" bind:value={from} /></label>
    <label>To (IST)<input type="date" bind:value={to} min={from || undefined} /></label>
    <label>Sort direction<select bind:value={direction}><option value="desc">Descending</option><option value="asc">Ascending</option></select></label>

    </div>
    {#if area === 'orders' && visitedAdvanced}
      <div class="admin-fields admin-lookup-fields">
        <div><span class="admin-filter-label">Product</span>
          <Resource load={getProductCatalog} compact>
            {#snippet pending()}<select aria-label="Product" disabled><option>Loading products…</option></select>{/snippet}
            {#snippet children(products)}
              <select aria-label="Product" bind:value={productId}><option value="">All products</option>{#each products as product (product.id)}<option value={product.id}>{productName(product.code)}</option>{/each}</select>
            {/snippet}
          </Resource>
        </div>
        <BusinessFilter bind:value={businessId} />
      </div>
    {/if}
  </details>
  {#if formError}<p class="admin-error" role="alert">{formError}</p>{/if}
</form>
{#if area === 'orders'}
  <ListTable load={(signal) => admin.orders(filters as OrdersQuery, signal)} revision={refresh} scope={JSON.stringify(filters)}
    label="Order results" empty="No orders match these filters." headings={["Order","Business","Items","Created (IST)",{"money":"Order value"},{"money":"Captured"},{"money":"Refunded"},"Order status"]} {change}>
    {#snippet row(row)}<tr>
            <td><a href={entityHref('orders', row.id)} title={row.id}>{shortId(row.id)}</a><small>{row.razorpay_order_id ?? ''}</small></td>
            <td><a href={entityHref('businesses', row.business_id)}>{row.firm_name}</a><small>{row.gstin}</small></td><td>{row.item_count}</td>
            <td class="nowrap">{timestamp(row.created_at)}</td><td class="money">{currency(row.total_amount)}</td><td class="money">{currency(row.captured_paise)}</td><td class="money">{currency(row.refunded_paise)}</td><td><Status state={row.status} /></td>
          </tr>{/snippet}
  </ListTable>
{:else if area === 'businesses'}
  <ListTable load={(signal) => admin.businesses(filters as Search, signal)} revision={refresh} scope={JSON.stringify(filters)}
    label="Business results" empty="No businesses match these filters." headings={["Firm","GSTIN","WhatsApp","Email","Registered (IST)"]} {change}>
    {#snippet row(row)}<tr><td><a href={entityHref('businesses', row.id)}>{row.firm_name}</a></td><td>{row.gstin}</td><td>{row.whatsapp}</td><td><a href={'mailto:' + row.email}>{row.email}</a></td><td>{timestamp(row.created_at)}</td></tr>{/snippet}
  </ListTable>
{:else if area === 'payments'}
  <ListTable load={(signal) => admin.payments(filters as PaymentsQuery, signal)} revision={refresh} scope={JSON.stringify(filters)}
    label="Payment results" empty="No payments match these filters." headings={["Payment","Order","Razorpay payment ID",{"money":"Amount"},{"money":"Refunded"},"Payment status","Order status","Created (IST)","Reconciled (IST)"]} {change}>
    {#snippet row(row)}<tr>
          <td><a href={entityHref('payments', row.id)} title={row.id}>{shortId(row.id)}</a>{#if row.requires_review}<small><Status state="review" label="Review required" /></small>{/if}</td>
          <td><a href={entityHref('orders', row.order_id)} title={row.order_id}>{shortId(row.order_id)}</a></td><td>{row.razorpay_payment_id ?? '—'}</td>
          <td class="money">{currency(row.amount)}</td><td class="money">{refundedAmount(row)}</td><td><Status state={row.status} /></td><td><Status state={row.order_status} /></td><td class="nowrap">{timestamp(row.created_at)}</td><td class="nowrap">{timestamp(row.reconciled_at)}</td>
        </tr>{/snippet}
  </ListTable>
{:else}
  <ListTable load={(signal) => admin.audit(filters as AuditQuery, signal)} revision={refresh} scope={JSON.stringify(filters)}
    label="Activity results" empty="No activity matches these filters." headings={["Timestamp (IST)","Actor","Action","Entity","Outcome","Reason and changes"]} {change}>
    {#snippet row(row)}<tr>
          <td class="nowrap">{timestamp(row.created_at)}</td><td>{human(row.actor)}</td><td>{actions[row.action] ?? human(row.action)}</td>
          <td>{human(row.entity_type)}{#if row.entity_id}<small>{#if entityRoutes[row.entity_type]}<a href={entityHref(entityRoutes[row.entity_type], row.entity_id)} title={row.entity_id}>{shortId(row.entity_id)}</a>{:else}{row.entity_id}{/if}</small>{/if}</td>
          <td><Status state={row.outcome} /></td><td>{row.reason ?? '—'}{#if row.changes != null}<details><summary>View changes</summary><pre>{JSON.stringify(row.changes, null, 2)}</pre></details>{/if}</td>
        </tr>{/snippet}
  </ListTable>
{/if}
