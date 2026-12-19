<script lang="ts">
  import { admin } from '../api/admin'
  import { listHref } from './navigation'
  import Resource from './Resource.svelte'
  import Attempts from './Attempts.svelte'
  import Refunds from './Refunds.svelte'
  import Status from './Status.svelte'
  import { currency, entityHref, errorMessage, refundedAmount, timestamp } from './format'
  let { id = '', area: _area }: { id?: string; area?: string } = $props()
  let refresh = $state(0)
  let busy = $state(false)
  let error = $state('')
  let notice = $state('')
  async function load(signal: AbortSignal) {
    const [payment, refunds] = await Promise.all([admin.payment(id, signal), admin.refunds(id, signal)])
    const order = await admin.order(payment.order_id, signal)
    return { payment, refunds, order }
  }
  async function reconcile(orderId: string) {
    if (busy) return
    busy = true
    error = ''
    notice = ''
    try {
      const result = await admin.reconcile(id)
      if (result.orderId !== orderId || !result.paymentStatus) throw Error('The backend could not confirm reconciliation.')
      notice = result.requiresRefund ? 'Reconciliation confirmed. Review the captured payment for a possible refund.' : 'Reconciliation confirmed.'
    } catch (cause) {
      error = errorMessage(cause) + ' Check the refreshed records before retrying.'
    } finally { refresh++; busy = false }
  }
</script>

<div class="admin-heading"><div><a href={listHref('payments')}>Payments</a><h1>Payment details</h1></div><button disabled={busy} onclick={() => refresh++}>Refresh</button></div>
{#if error}<p class="admin-error" role="alert">{error}</p>{/if}
{#if notice}<p class="admin-success" role="status">{notice}</p>{/if}
<Resource {load} revision={refresh}>
  {#snippet children({ payment, refunds, order })}
    <section class="admin-panel">
      <div class="admin-heading"><h2>Gateway payment</h2>
        <button class="admin-primary" disabled={busy || !payment.razorpay_payment_id} onclick={() => reconcile(payment.order_id)}>{busy ? 'Reconciling…' : 'Reconcile payment'}</button>
      </div>
      {#if !payment.razorpay_payment_id}<p class="admin-warning">No Razorpay payment ID is attached. There is no gateway payment to reconcile.</p>{/if}
      {#if payment.status === 'captured' && payment.order_status === 'cancelled'}<p class="admin-warning">A captured payment is attached to this cancelled order. Review whether a refund is due.</p>{/if}
      {#if order.warnings.includes('MULTIPLE_CAPTURES')}<p class="admin-warning">Multiple captures are recorded for this order. Review each payment attempt.</p>{/if}
      {#if payment.amount !== payment.total_amount}<p class="admin-warning">The payment amount differs from the order total.</p>{/if}
      {#if !payment.reconciled_at || refunds.some(refund => refund.status === 'pending')}<p class="admin-warning">Payment or refund information needs reconciliation.</p>{/if}
      <dl class="admin-data">
        <div><dt>Internal payment ID</dt><dd>{payment.id}</dd></div>
        <div><dt>Razorpay payment ID</dt><dd>{payment.razorpay_payment_id ?? '—'}</dd></div>
        <div><dt>Payment status</dt><dd><Status state={payment.status} /></dd></div>
        <div><dt>Payment amount</dt><dd>{currency(payment.amount)}</dd></div>
        <div><dt>Confirmed refunded amount</dt><dd>{refundedAmount(payment)}</dd></div>
        <div><dt>Created (IST)</dt><dd>{timestamp(payment.created_at)}</dd></div>
        <div><dt>Last reconciliation (IST)</dt><dd>{timestamp(payment.reconciled_at)}</dd></div>
      </dl>
    </section>
    <section class="admin-panel">
      <h2>Associated order</h2>
      <dl class="admin-data">
        <div><dt>Internal order ID</dt><dd><a href={entityHref('orders', payment.order_id)}>{payment.order_id}</a></dd></div>
        <div><dt>Razorpay order ID</dt><dd>{payment.razorpay_order_id ?? '—'}</dd></div>
        <div><dt>Status</dt><dd><Status state={payment.order_status} /></dd></div>
        <div><dt>Order value</dt><dd>{currency(payment.total_amount)}</dd></div>
        <div><dt>Business</dt><dd><a href={entityHref('businesses', order.business.id)}>{order.business.firm_name}</a></dd></div>
      </dl>
    </section>
    <h2>Order payment attempts</h2>
    <Attempts payments={order.payments} currentId={id} showRefunds={false} />
    <h2>Cached refunds</h2>
    <Refunds {refunds} />
    <section class="admin-panel">
      <h2>Refund in Razorpay</h2>
      <ol>
        <li>Locate the payment by its Razorpay payment ID.</li>
        <li>Open the <a href="https://dashboard.razorpay.com/" target="_blank" rel="noopener noreferrer">Razorpay Dashboard</a> and issue the refund there.</li>
        <li>Return here and select <strong>Reconcile payment</strong> to refresh the refund records.</li>
      </ol>
    </section>
  {/snippet}
</Resource>

