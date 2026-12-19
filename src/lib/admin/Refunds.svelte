<script lang="ts">
  import ScrollTable from './ScrollTable.svelte'
  import type { Refund } from '../api/admin'
  import Status from './Status.svelte'
  import { currency, timestamp } from './format'
  let { refunds }: { refunds: Refund[] } = $props()
</script>
{#if refunds.length}
  <ScrollTable label="Cached refunds">
    <thead><tr><th scope="col">Razorpay refund</th><th scope="col" class="money">Amount</th><th scope="col">Status</th><th scope="col">Gateway created (IST)</th><th scope="col">Reconciled (IST)</th></tr></thead>
    <tbody>{#each refunds as refund (refund.id)}<tr><td>{refund.id}</td><td class="money">{currency(refund.amount)}</td><td><Status state={refund.status} /></td><td class="nowrap">{timestamp(refund.gateway_created_at)}</td><td class="nowrap">{timestamp(refund.reconciled_at)}</td></tr>{/each}</tbody>
  </ScrollTable>
{:else}<p class="admin-muted">No cached refund records.</p>{/if}

