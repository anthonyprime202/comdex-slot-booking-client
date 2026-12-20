<script lang="ts">
  import ScrollTable from './ScrollTable.svelte'
  import { admin, type Booking, type OrderSummary, type Page } from '../api/admin'
  import { listHref } from './navigation'
  import BusinessEditor from './BusinessEditor.svelte'
  import Resource from './Resource.svelte'
  import Pagination from './Pagination.svelte'
  import Status from './Status.svelte'
  import { bookingHref, currency, entityHref, productName, shortId, slotLabel, timestamp } from './format'

  let { id = '', area: _area }: { id?: string; area?: string } = $props()
  let refresh = $state(0)
  let highlight = $state('')
  const initial = new URLSearchParams(location.search)
  const parsePage = (value: string | null) => Math.max(1, Math.min(1000000, Number.parseInt(value ?? '', 10) || 1))
  let orderPage = $state(parsePage(initial.get('ordersPage')))
  let bookingPage = $state(parsePage(initial.get('bookingsPage')))
  function historyPage(kind: 'orders' | 'bookings', page: number) {
    if (kind === 'orders') orderPage = page; else bookingPage = page
    const params = new URLSearchParams()
    if (orderPage > 1) params.set('ordersPage', String(orderPage))
    if (bookingPage > 1) params.set('bookingsPage', String(bookingPage))
    history.replaceState(null, '', location.pathname + (params.size ? '?' + params : ''))
  }
</script>
<div class="admin-heading"><div><a href={listHref('businesses')}>Businesses</a><h1>Business details</h1></div><button onclick={() => refresh++}>Refresh</button></div>
{#if highlight}<p class="admin-success" role="status">{highlight}</p>{/if}
<Resource load={(signal) => admin.business(id, signal)} revision={refresh}>
  {#snippet children(data)}
    <section class="admin-panel">
      <h2>{data.firm_name}</h2>
      <dl class="admin-data">
        <div><dt>Business ID</dt><dd>{data.id}</dd></div><div><dt>GSTIN</dt><dd>{data.gstin}</dd></div><div><dt>Contact person</dt><dd>{data.contact_person || '—'}</dd></div>
        <div><dt>Products dealt in</dt><dd>{data.products_dealt_in || '—'}</dd></div>
        <div><dt>WhatsApp</dt><dd>{data.whatsapp}</dd></div><div><dt>Email</dt><dd><a href={'mailto:' + data.email}>{data.email}</a></dd></div>
        <div><dt>Registered (IST)</dt><dd>{timestamp(data.created_at)}</dd></div><div><dt>Captured payments</dt><dd>{currency(data.captured_paise)}</dd></div><div><dt>Refunded</dt><dd>{currency(data.refunded_paise)}</dd></div><div><dt>WhatsApp membership</dt><dd>{data.hasMembership ? 'Member' : 'No membership'}</dd></div>
      </dl>
      <BusinessEditor business={data} saved={() => { highlight = 'Contact information saved.'; refresh++ }} />
    </section>
    <div class="admin-heading"><h2>Order history</h2><a href={'/admin/orders?businessId=' + encodeURIComponent(id)}>Filter all orders for this business</a></div>
    {#if orderPage === 1}{@render orders(data.orders)}
    {:else}<Resource load={(signal) => admin.businessOrders(id, { page: orderPage, pageSize: 10 }, signal)}>{#snippet children(result)}{@render orders(result)}{/snippet}</Resource>{/if}
    <h2>Current booking history</h2>
    {#if bookingPage === 1}{@render bookings(data.bookings)}
    {:else}<Resource load={(signal) => admin.businessBookings(id, { page: bookingPage, pageSize: 21 }, signal)}>{#snippet children(result)}{@render bookings(result)}{/snippet}</Resource>{/if}
  {/snippet}
</Resource>

{#snippet orders(result: Page<OrderSummary>)}
  {#if result.items.length}<ScrollTable label="Business order history">
    <thead><tr><th scope="col">Order</th><th scope="col">Created (IST)</th><th scope="col" class="money">Order value</th><th scope="col" class="money">Captured</th><th scope="col" class="money">Refunded</th><th scope="col">Status</th></tr></thead>
    <tbody>{#each result.items as row (row.id)}<tr><td><a href={entityHref('orders', row.id)} title={row.id}>{shortId(row.id)}</a></td><td>{timestamp(row.created_at)}</td><td class="money">{currency(row.total_amount)}</td><td class="money">{currency(row.captured_paise)}</td><td class="money">{currency(row.refunded_paise)}</td><td><Status state={row.status} /></td></tr>{/each}</tbody>
  </ScrollTable>{:else}<p class="admin-message">No orders on this page.</p>{/if}
  <Pagination {result} change={(next) => historyPage('orders', next)} />
{/snippet}
{#snippet bookings(result: Page<Booking>)}
  {#if result.items.length}<ScrollTable label="Business booking history">
    <thead><tr><th scope="col">Slot (IST)</th><th scope="col">Product</th><th scope="col">Reservation</th><th scope="col">Order</th></tr></thead>
    <tbody>{#each result.items as row (row.id)}<tr><td><a href={bookingHref(row.month, row.id)}>{slotLabel(row)}</a></td><td>{productName(row.product_code)}</td><td><Status state={row.status} label={row.status === 'pending' ? 'Temporarily reserved' : 'Confirmed'} /></td><td><a href={entityHref('orders', row.order_id)} title={row.order_id}>{shortId(row.order_id)}</a></td></tr>{/each}</tbody>
  </ScrollTable>{:else}<p class="admin-message">No current bookings on this page.</p>{/if}
  <Pagination {result} change={(next) => historyPage('bookings', next)} />
{/snippet}

