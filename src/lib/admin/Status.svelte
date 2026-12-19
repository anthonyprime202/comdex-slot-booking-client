<script lang="ts">
  import { human } from './format'
  let { state, label }: { state: string; label?: string } = $props()
  const positive = ['paid', 'captured', 'confirmed', 'processed', 'active', 'placed', 'success']
  const attention = ['pending', 'authorized', 'review']
  const negative = ['cancelled', 'failed', 'expired', 'failure']
</script>
<span class="admin-status" class:positive={positive.includes(state)} class:attention={attention.includes(state)} class:negative={negative.includes(state)}>{label ?? human(state)}</span>

