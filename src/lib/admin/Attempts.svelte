<script lang="ts">
  import ScrollTable from './ScrollTable.svelte'
  import type { OrderDetail } from '../api/admin'
  import { currency, entityHref, refundedAmount, shortId, timestamp } from './format'
  import Status from './Status.svelte'
  import Refunds from './Refunds.svelte'
  let { payments, currentId, showRefunds = true }: { payments: OrderDetail['payments']; currentId?: string; showRefunds?: boolean } = $props()
</script>
{#if payments.length}<ScrollTable label="Payment attempts">
  <thead><tr><th scope="col">Payment</th><th scope="col">Status</th><th scope="col" class="money">Amount</th><th scope="col" class="money">Refunded</th><th scope="col">Created (IST)</th><th scope="col">Reconciled (IST)</th></tr></thead>
  <tbody>{#each payments as payment (payment.id)}<tr>
    <td><a href={entityHref('payments', payment.id)} title={payment.id} aria-current={payment.id === currentId ? 'page' : undefined}>{payment.razorpay_payment_id ?? shortId(payment.id)}</a>{#if payment.id === currentId}<small>Current payment</small>{/if}</td>
    <td><Status state={payment.status} /></td><td class="money">{currency(payment.amount)}</td><td class="money">{refundedAmount(payment)}</td><td class="nowrap">{timestamp(payment.created_at)}</td><td class="nowrap">{timestamp(payment.reconciled_at)}</td>
  </tr>{/each}</tbody>
</ScrollTable>{:else}<p class="admin-message">No payment attempts recorded.</p>{/if}
{#if showRefunds}{#each payments.filter(payment => payment.refunds.length) as payment (payment.id)}
  <h3>Refunds · {payment.razorpay_payment_id ?? shortId(payment.id)}</h3><Refunds refunds={payment.refunds} />
{/each}{/if}

