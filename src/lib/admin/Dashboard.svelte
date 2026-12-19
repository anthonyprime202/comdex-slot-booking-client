<script lang="ts">
  import ScrollTable from './ScrollTable.svelte'
  import { admin } from '../api/admin'
  import Resource from './Resource.svelte'
  import Status from './Status.svelte'
  import { bookingHref, businessDate, currency, entityHref, monthLabel, productName, shiftDate, shortId, slotLabel, timestamp } from './format'
  let { id: _id, area: _area }: { id?: string; area?: string } = $props()
  const today = businessDate()
  let preset = $state('30')
  let from = $state(shiftDate(today, -29))
  let to = $state(today)
  let range = $state({ from: shiftDate(today, -29), to: today })
  let refresh = $state(0)
  let error = $state('')
  function applyPreset() {
    error = ''
    if (preset === 'custom') return
    from = preset === 'month' ? today.slice(0, 7) + '-01' : shiftDate(today, 1 - Number(preset))
    to = today
    range = { from, to }
  }
  function apply(event: SubmitEvent) {
    event.preventDefault()
    if (from > to) { error = 'The end date must be on or after the start date.'; return }
    error = ''
    range = { from, to }
  }
</script>
<div class="admin-heading"><h1>Overview</h1><button onclick={() => refresh++}>Refresh</button></div>
<form class="admin-panel" onsubmit={apply}>
  <div class="admin-fields">
    <label>Date range (IST)<select bind:value={preset} onchange={applyPreset}><option value="1">Today</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="month">This month</option><option value="custom">Custom range</option></select></label>
    {#if preset === 'custom'}
      <label>From<input required type="date" bind:value={from} /></label><label>To<input required type="date" min={from} bind:value={to} /></label><button class="admin-primary">Apply range</button>
    {/if}
  </div>
  {#if error}<p role="alert" class="admin-error">{error}</p>{/if}
</form>
<Resource load={(signal) => admin.dashboard(range, signal)} revision={refresh} scope={JSON.stringify(range)} retain>
  {#snippet pending()}
    <h2>Payments created in the selected period</h2>
    {#each [3, 8] as count}<div class="admin-metrics" aria-hidden="true">{#each Array.from({ length: count }) as _}<div class="admin-metric"><span class="admin-skeleton"></span><span class="admin-skeleton stat"></span></div>{/each}</div>{/each}
  {/snippet}
  {#snippet children(data)}
    <h2>Payments created in the selected period</h2>
    <div class="admin-metrics">
      {#each [['Captured payments', data.revenue.captured_paise], ['Confirmed refunds', data.revenue.confirmed_refunds_paise], ['Net collected', data.revenue.net_collected_paise]] as [label, amount]}
        <div class="admin-metric">{label}<strong>{currency(amount)}</strong></div>
      {/each}
    </div>
    <p class="admin-muted">Totals use payment creation dates and the latest confirmed refunds for those payments.</p>
    {#if data.revenue.legacy_refunds_needing_reconciliation}<p class="admin-warning">{data.revenue.legacy_refunds_needing_reconciliation} historical refunded payments need reconciliation before their refund totals can be confirmed.</p>{/if}
    <div class="admin-metrics">
      {#each [['Total orders', data.orders.total], ['Paid orders', data.orders.paid], ['Pending orders', data.orders.pending], ['Cancelled orders', data.orders.cancelled], ['Registered businesses', data.businesses], ['Order value', currency(data.orders.order_value_paise)], ['Discounts on paid orders', currency(data.orders.discounts_paise)], ['Surcharges on paid orders', currency(data.orders.surcharges_paise)]] as [label, value]}
        <div class="admin-metric">{label}<strong>{value}</strong></div>
      {/each}
    </div>
    <div class="admin-columns">
      <section class="admin-panel"><h2>Product sales</h2>
        {#each data.productSales as product (product.code)}
          <div>{productName(product.code)} <span class="admin-muted">{product.items} items · {product.orders} paid orders</span>
            <div class="admin-bar" aria-hidden="true"><span style:width={(100 * product.items / Math.max(...data.productSales.map(item => item.items), 1)) + '%'}></span></div>
          </div>
        {:else}<p>No product sales in this range.</p>{/each}
      </section>
      <section class="admin-panel"><h2>Monthly booking occupancy</h2>
        {#each data.occupancy as month (month.month)}
          <div><a href={'/admin/bookings?month=' + month.month.slice(0, 7)}>{monthLabel(month.month)}</a><span class="admin-muted">{month.confirmed} confirmed · {month.occupied - month.confirmed} held · {month.available} available</span>
            <div class="admin-bar" aria-hidden="true"><span style:width={(100 * month.confirmed / 21) + '%'}></span><span class="held" style:width={(100 * (month.occupied - month.confirmed) / 21) + '%'}></span></div>
          </div>
        {:else}<p>No active reservations for booking months in this range.</p>{/each}
      </section>
    </div>
    <h2>Upcoming recurring bookings</h2><p class="admin-muted">Current and future booking months across all dates.</p>
    {#if data.upcomingBookings.length}<ScrollTable label="Upcoming recurring bookings">
      <thead><tr><th scope="col">Slot (IST)</th><th scope="col">Business</th><th scope="col">Product</th><th scope="col">Status</th></tr></thead>
      <tbody>{#each data.upcomingBookings as booking (booking.id)}<tr><td><a href={bookingHref(booking.month, booking.id)}>{slotLabel(booking)}</a></td><td><a href={entityHref('businesses', booking.business_id)}>{booking.firm_name}</a></td><td>{productName(booking.product_code)}</td><td><Status state={booking.status} label={booking.status === 'pending' ? 'Temporarily reserved' : 'Confirmed'} /></td></tr>{/each}</tbody>
    </ScrollTable>{:else}<p class="admin-message">No upcoming reservations.</p>{/if}
    <h2>Recent orders</h2>
    {#if data.recentOrders.length}<ScrollTable label="Recent orders">
      <thead><tr><th scope="col">Order</th><th scope="col">Business</th><th scope="col">Created (IST)</th><th class="money" scope="col">Order value</th><th scope="col">Status</th></tr></thead>
      <tbody>{#each data.recentOrders as order (order.id)}<tr><td><a href={entityHref('orders', order.id)} title={order.id}>{shortId(order.id)}</a></td><td>{order.firm_name}</td><td>{timestamp(order.created_at)}</td><td class="money">{currency(order.total_amount)}</td><td><Status state={order.status} /></td></tr>{/each}</tbody>
    </ScrollTable>{:else}<p class="admin-message">No orders in this date range.</p>{/if}
    <h2>Payments requiring reconciliation</h2><p class="admin-muted">Current review queue across all dates.</p>
    {#if data.reconciliation.length}<ScrollTable label="Payments requiring reconciliation">
      <thead><tr><th scope="col">Payment</th><th scope="col">Order</th><th scope="col">Status</th></tr></thead>
      <tbody>{#each data.reconciliation as payment (payment.id)}<tr><td><a href={entityHref('payments', payment.id)}>{payment.razorpay_payment_id ?? shortId(payment.id)}</a></td><td><a href={entityHref('orders', payment.order_id)} title={payment.order_id}>{shortId(payment.order_id)}</a></td><td><Status state={payment.status} /></td></tr>{/each}</tbody>
    </ScrollTable>{:else}<p class="admin-message">No payments are flagged for reconciliation.</p>{/if}
  {/snippet}
</Resource>

