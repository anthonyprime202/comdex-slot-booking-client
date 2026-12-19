<script lang="ts">
  import { Check, Clock3 } from '@lucide/svelte'
  import { days, times } from '../api'
  import type { Booking, Calendar } from '../api/admin'
  import { human, timeLabel } from './format'
  let { slots, selected, pick }: { slots?: Calendar['slots']; selected?: string; pick: (booking: Booking) => void } = $props()
</script>
<div class="admin-panel booking-grid">
  <table aria-label="Recurring booking grid">
    <thead><tr><th scope="col">Weekday</th>{#each times as time}<th scope="col">{timeLabel[time]}</th>{/each}</tr></thead>
    <tbody>{#each days as day}<tr>
      <th scope="row">{human(day)}</th>
      {#each times as time}
        {@const slot = slots?.find(slot => slot.day === day && slot.time === time)}
        {@const booking = slot?.booking}
        <td>
          {#if !slots}<div class="booking-cell available" aria-hidden="true"><span class="admin-skeleton"></span></div>
          {:else if booking}
            <button class={'booking-cell ' + booking.status} aria-pressed={selected === booking.id} onclick={() => pick(booking)}>
              <span class="booking-state">{#if booking.status === 'pending'}<Clock3 size={13} /> Reserved{:else}<Check size={13} /> Confirmed{/if}</span>
              <strong>{booking.firm_name}</strong>
            </button>
          {:else}<div class="booking-cell available">{slot ? 'Available' : 'Unavailable'}</div>{/if}
        </td>
      {/each}
    </tr>{/each}</tbody>
  </table>
</div>
<style>
  .booking-grid { padding: 8px 10px; }
  table { width: 100%; table-layout: fixed; border-spacing: 6px; border-collapse: separate; }
  th { font-size: 12px; font-weight: 600; text-align: center; }
  th:first-child { width: clamp(60px, 12%, 106px); text-align: left; }
  td { padding: 0; vertical-align: top; }
  .booking-grid .booking-cell { display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 58px; width: 100%; border-radius: 8px; padding: 6px; gap: 2px; text-align: center; line-height: 1.25; font-size: 12px; font-weight: 500; overflow-wrap: anywhere; }
  .available { border: 1px solid #e0d8ee; background: #fcfbfe; color: #615672; }
  .booking-grid .confirmed { background: #e8f5ef; border-color: #aed7c4; color: #225c47; }
  .booking-grid .pending { background: #fff6e4; border-color: #e8c88b; color: #754d0a; }
  .booking-grid button:hover, .booking-grid button[aria-pressed=true] { border-color: #9678c6; box-shadow: inset 0 0 0 1px #9678c6; }
  .booking-state { display: inline-flex; align-items: center; gap: 4px; font-size: 11px; }
  @media (max-width: 520px) {
    .booking-grid { padding: 4px; }
    table { border-spacing: 4px; }
    th, .booking-grid .booking-cell { font-size: 11px; }
    .booking-state :global(svg) { display: none; }
  }
</style>
