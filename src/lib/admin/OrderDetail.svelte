<script lang="ts">
  import { admin, type OrderDetail } from '../api/admin'
  import { days } from '../api'
  import { listHref } from './navigation'
  import Resource from './Resource.svelte'
  import Confirm from './Confirm.svelte'
  import Attempts from './Attempts.svelte'
  import Status from './Status.svelte'
  import { bookingHref, currency, entityHref, fifthLabel, human, monthLabel, productName, shortId, slotLabel, timeLabel, timestamp } from './format'
  let { id = '', area: _area }: { id?: string; area?: string } = $props()
  let refresh = $state(0)
  let target = $state<{ item?: string }>()
  let notice = $state('')
  let review = $state(false)
  async function cancel(reason: string) {
    if (!target) return
    const result = target.item ? await admin.cancelItem(id, target.item, reason) : await admin.cancelOrder(id, reason)
    if (result.cancelled !== true) throw Error('The backend did not confirm the cancellation. Refresh the order before retrying.')
    notice = result.changed ? 'Cancellation confirmed. The affected reservations were released.' : 'This cancellation was already recorded.'
    review = result.requiresRefund
    refresh++
  }
  const warningLabels: Record<string, string> = {
    MULTIPLE_CAPTURES: 'Multiple captured payments recorded.',
    CAPTURE_AFTER_CANCELLATION: 'Payment captured on a cancelled order.',
    AMOUNT_MISMATCH: 'A payment amount differs from the order total.',
    RECONCILIATION_REQUIRED: 'At least one payment has not been reconciled.',
    CANCELLED_ITEMS_REVIEW_REFUND: 'A cancelled item has a captured payment. Review whether a refund is due.',
    HISTORICAL_DAILY_TIME_UNKNOWN: 'A historical daily promotion has an unknown publishing time. Check the original booking snapshot.',
  }
  function capturedPayments(data: OrderDetail) {
    return data.payments.filter(payment => payment.status === 'captured' || payment.status === 'refunded')
  }
  function dailyPublishingSlot(slots: NonNullable<OrderDetail['items'][number]['booking_snapshot']>) {
    const first = slots[0]
    if (first && slots.length === days.length &&
      slots.every(slot => slot.month === first.month && slot.time === first.time) &&
      days.every(day => slots.some(slot => slot.day === day))) return first
  }
</script>

<div class="admin-heading"><div><a href={listHref('orders')}>Orders</a><h1>Order details</h1></div><button onclick={() => refresh++}>Refresh</button></div>
{#if notice}<p class="admin-success" role="status">{notice}</p>{/if}
<Resource load={(signal) => admin.order(id, signal)} revision={refresh}>
  {#snippet children(data)}
    {@const order = data.order}
    {#if review || data.warnings.length}
      <section class="admin-warning" aria-label="Order warnings">
        {#if review}<p>Review the payment for a possible refund.</p>{/if}
        {#each data.warnings as warning}<p>{warningLabels[warning] ?? human(warning)}</p>{/each}
        {#each capturedPayments(data) as payment (payment.id)}
          <p><a href={entityHref('payments', payment.id)}>Review payment {payment.razorpay_payment_id ?? shortId(payment.id)}</a></p>
        {/each}
      </section>
    {/if}
    <section class="admin-panel">
      <h2>Order and business</h2>
      <dl class="admin-data">
        <div><dt>Internal order ID</dt><dd>{order.id}</dd></div>
        <div><dt>Razorpay order ID</dt><dd>{order.razorpay_order_id ?? '—'}</dd></div>
        <div><dt>Status</dt><dd><Status state={order.status} /></dd></div>
        <div><dt>Created (IST)</dt><dd>{timestamp(order.created_at)}</dd></div>
        <div><dt>Reservation expiry (IST)</dt><dd>{timestamp(order.expires_at)}</dd></div>
        <div><dt>Business</dt><dd><a href={entityHref('businesses', data.business.id)}>{data.business.firm_name}</a></dd></div>
        <div><dt>GSTIN</dt><dd>{data.business.gstin}</dd></div>
        <div><dt>Contact person</dt><dd>{data.business.contact_person || '—'}</dd></div>
        <div><dt>Products dealt in</dt><dd>{data.business.products_dealt_in || '—'}</dd></div>
        <div><dt>WhatsApp</dt><dd>{data.business.whatsapp}</dd></div>
        <div><dt>Email</dt><dd>{data.business.email}</dd></div>
        {#if order.cancelled_at || order.cancellation_reason}<div><dt>Cancelled (IST)</dt><dd>{timestamp(order.cancelled_at)}</dd></div><div><dt>Cancellation reason</dt><dd>{order.cancellation_reason ?? '—'}</dd></div>{/if}
      </dl>
      {#if order.status !== 'cancelled'}<div class="admin-actions"><button class="admin-danger" onclick={() => target = {}}>Cancel entire order</button></div>{/if}
    </section>

    <section class="admin-panel">
      <h2>Order value</h2>
      <dl class="admin-data"><div><dt>Subtotal including surcharges</dt><dd>{currency(order.subtotal_amount)}</dd></div><div><dt>Discounts</dt><dd>{currency(order.discount_amount)}</dd></div><div><dt>Order total</dt><dd>{currency(order.total_amount)}</dd></div></dl>
    </section>
    <h2>Purchased items</h2>
    {#if order.status === 'pending'}<p class="admin-muted">Cancel the entire pending order to release its reserved items.</p>{/if}
    {#each data.items as item (item.id)}
      {@const slots = data.slots.filter(slot => slot.order_item_id === item.id)}
      {@const dailySlot = item.product_code === 'daily_promo' ? dailyPublishingSlot(item.booking_snapshot ?? slots) : undefined}
      <section class="admin-panel">
        <div class="admin-heading"><h3>{productName(item.product_code)}</h3><Status state={item.status} /></div>
        <dl class="admin-data">
          <div><dt>Original unit price</dt><dd>{currency(item.unit_price)}</dd></div><div><dt>Discount</dt><dd>{currency(item.discount_amount)}</dd></div><div><dt>Fifth-reel surcharge</dt><dd>{currency(item.surcharge_amount)}</dd></div><div><dt>Final item value</dt><dd>{currency(item.total_amount)}</dd></div>
          {#if item.product_code === 'weekly_promo'}<div><dt>Fifth reel</dt><dd>{fifthLabel(item.include_fifth_reel)}</dd></div>{/if}
          {#if dailySlot}<div><dt>Daily publishing (IST)</dt><dd>{monthLabel(dailySlot.month)} · {timeLabel[dailySlot.time]}</dd></div>{/if}
          {#if item.cancelled_at || item.cancellation_reason}<div><dt>Cancelled (IST)</dt><dd>{timestamp(item.cancelled_at)}</dd></div><div><dt>Cancellation reason</dt><dd>{item.cancellation_reason ?? '—'}</dd></div>{/if}
        </dl>
        {#if slots.length}<details><summary>Current reservations ({slots.length})</summary><ul>{#each slots as slot (slot.id)}<li><a href={bookingHref(slot.month, slot.id)}>{slotLabel(slot)}</a></li>{/each}</ul></details>
        {:else}<p class="admin-muted">No current reservations for this item.</p>{/if}
        {#if item.booking_snapshot?.length}<details><summary>Historical booking snapshot ({item.booking_snapshot.length})</summary><ul>{#each item.booking_snapshot as slot}<li>{slotLabel(slot)}</li>{/each}</ul></details>
        {:else if item.product_code !== 'group_membership'}<p class="admin-muted">No historical booking snapshot available.</p>{/if}
        {#if order.status === 'paid' && item.status === 'placed'}<div class="admin-actions"><button class="admin-danger" onclick={() => target = { item: item.id }}>Cancel item</button></div>{/if}
      </section>
    {:else}<p class="admin-message">No items recorded.</p>{/each}
    <h2>Payment attempts and refunds</h2>
    <Attempts payments={data.payments} />
  {/snippet}
</Resource>
{#if target}
  <Confirm title={target.item ? 'Cancel this item?' : 'Cancel this order?'} message="Cancellation releases the affected reservations. Any refund must be reviewed separately in Razorpay." label="Confirm cancellation" needsReason close={() => target = undefined} submit={cancel} />
{/if}

