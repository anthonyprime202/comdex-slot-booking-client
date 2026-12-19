<script lang="ts">
  import { tick } from 'svelte'
  import BookingGrid from './BookingGrid.svelte'
  import SkeletonRows from './SkeletonRows.svelte'
  import ScrollTable from './ScrollTable.svelte'
  import { admin, type Booking, type BookingState } from '../api/admin'
  import { times } from '../api'
  import { ChevronLeft, ChevronRight } from '@lucide/svelte'
  import Resource from './Resource.svelte'
  import Export from './Export.svelte'
  import Status from './Status.svelte'
  import Pagination from './Pagination.svelte'
  import { businessDate, dateLabel, entityHref, fifthLabel, monthLabel, productName, slotLabel, timeLabel, timestamp } from './format'
  let { id: _id, area: _area }: { id?: string; area?: string } = $props()
  const initial = new URLSearchParams(location.search)
  const requestedMonth = initial.get('month') ?? ''
  let month = $state(/^\d{4}-(0[1-9]|1[0-2])$/.test(requestedMonth) ? requestedMonth : businessDate().slice(0, 7))
  let view = $state(initial.get('view') === 'reels' ? 'reels' : initial.get('view') === 'list' ? 'list' : 'grid')
  let selected = $state(initial.get('slot') ?? '')
  let inventoryStatus = $state<BookingState | ''>(initial.get('status') === 'confirmed' ? 'confirmed' : initial.get('status') === 'pending' ? 'pending' : '')
  let refresh = $state(0)
  let page = $state(Math.max(1, Math.min(1000000, Number.parseInt(initial.get('page') ?? '', 10) || 1)))
  const monthQuery = $derived(month + '-01')
  const exportQuery = $derived({ month: monthQuery, status: view === 'list' ? inventoryStatus || undefined : undefined })
  function sync() {
    const params = new URLSearchParams({ month, view })
    if (selected) params.set('slot', selected)
    if (view === 'list' && inventoryStatus) params.set('status', inventoryStatus)
    if (view === 'list' && page > 1) params.set('page', String(page))
    history.replaceState(null, '', '/admin/bookings?' + params)
  }
  function setMonth(value: string) {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) return
    month = value
    selected = ''
    page = 1
    sync()
  }
  function move(delta: number) {
    const next = new Date(monthQuery + 'T00:00:00Z')
    next.setUTCMonth(next.getUTCMonth() + delta)
    setMonth(next.toISOString().slice(0, 7))
  }
  async function select(booking: Booking) {
    selected = booking.id
    sync()
    await tick()
    document.getElementById('booking-detail')?.focus()
  }
</script>

<div class="admin-heading"><h1>Bookings</h1><div class="admin-actions"><button onclick={() => refresh++}>Refresh</button><Export kind="bookings" query={exportQuery} /></div></div>
<section class="admin-panel booking-controls" aria-label="Booking view controls">
  <div class="admin-actions">
    <button aria-label="Previous month" onclick={() => move(-1)}><ChevronLeft size={16} /></button>
    <label>Booking month<input type="month" value={month} onchange={(event) => setMonth(event.currentTarget.value)} /></label>
    <button aria-label="Next month" onclick={() => move(1)}><ChevronRight size={16} /></button>
  </div>
  <div class="admin-actions" aria-label="Booking views">
    <button aria-pressed={view === 'grid'} class:admin-primary={view === 'grid'} onclick={() => { view = 'grid'; sync() }}>Recurring slots</button>
    <button aria-pressed={view === 'reels'} class:admin-primary={view === 'reels'} onclick={() => { view = 'reels'; sync() }}>Reel schedule</button>
    <button aria-pressed={view === 'list'} class:admin-primary={view === 'list'} onclick={() => { view = 'list'; sync() }}>Inventory list</button>
  </div>
</section>

{#if selected}
  <section class="admin-panel" id="booking-detail" aria-label="Booking detail" tabindex="-1">
    <div class="admin-heading"><h2>Booking details</h2><button onclick={() => { selected = ''; sync() }}>Close details</button></div>
    <Resource load={(signal) => admin.booking(selected, signal)} revision={refresh}>
      {#snippet children(booking)}
        <dl class="admin-data">
          <div><dt>Business</dt><dd><a href={entityHref('businesses', booking.business_id)}>{booking.firm_name}</a></dd></div>
          <div><dt>GSTIN</dt><dd><Resource load={(signal) => admin.business(booking.business_id, signal)}>{#snippet children(business)}{business.gstin}{/snippet}</Resource></dd></div>
          <div><dt>WhatsApp</dt><dd>{booking.whatsapp || '—'}</dd></div>
          <div><dt>Email</dt><dd>{booking.email || '—'}</dd></div>
          <div><dt>Product</dt><dd>{productName(booking.product_code)}</dd></div>
          <div><dt>Slot (IST)</dt><dd>{slotLabel(booking)}</dd></div>
          <div><dt>Reservation status</dt><dd><Status state={booking.status} label={booking.status === 'pending' ? 'Temporarily reserved' : 'Confirmed booking'} /></dd></div>
          <div><dt>Order status</dt><dd><Resource load={(signal) => admin.order(booking.order_id, signal)} compact>{#snippet children(result)}<Status state={result.order.status} />{/snippet}</Resource></dd></div>
          {#if booking.status === 'pending'}<div><dt>Hold expires (IST)</dt><dd>{timestamp(booking.expires_at)}</dd></div>{/if}
          {#if booking.product_code === 'weekly_promo'}<div><dt>Fifth reel</dt><dd>{fifthLabel(booking.include_fifth_reel)}</dd></div>{/if}
          <div><dt>Order</dt><dd><a href={entityHref('orders', booking.order_id)}>View order and cancellation options</a></dd></div>
        </dl>
      {/snippet}
    </Resource>
  </section>
{/if}

{#if view === 'list'}
  <div class="admin-panel admin-fields"><label>Reservation status<select bind:value={inventoryStatus} onchange={() => { page = 1; sync() }}><option value="">All</option><option value="confirmed">Confirmed</option><option value="pending">Temporarily reserved</option></select></label></div>
  <Resource load={(signal) => admin.bookings({ ...exportQuery, page }, signal)} revision={refresh} scope={JSON.stringify({ exportQuery, page })} retain>
    {#snippet pending()}<ScrollTable label="Inventory results">{@render inventoryHeader()}<SkeletonRows columns={5} /></ScrollTable>{/snippet}
    {#snippet children(result, loading)}
      {#if result.items.length}<ScrollTable label="Inventory results">
        {@render inventoryHeader()}
        <tbody>{#each result.items as booking (booking.id)}<tr><td><button onclick={() => select(booking)}>{slotLabel(booking)}</button></td><td>{booking.firm_name}</td><td>{productName(booking.product_code)}</td><td><Status state={booking.status} label={booking.status === 'pending' ? 'Temporarily reserved' : 'Confirmed'} /></td><td><a href={entityHref('orders', booking.order_id)}>View order</a></td></tr>{/each}</tbody>
      </ScrollTable>{:else if !loading}<p class="admin-message">No reservations match this month and status.</p>{/if}
      <Pagination {result} change={(next) => { page = next; sync() }} />
    {/snippet}
  </Resource>
{:else}
  <Resource load={(signal) => admin.calendar(monthQuery, signal)} revision={refresh} scope={monthQuery} retain>
    {#snippet pending()}
      {#if view === 'grid'}<div class="admin-heading"><h2>{monthLabel(monthQuery)}</h2></div><BookingGrid pick={select} />
      {:else}<ScrollTable label="Reel schedule">{@render reelHeader()}<SkeletonRows columns={5} /></ScrollTable>{/if}
    {/snippet}
    {#snippet children(calendar, loading)}
      {#if calendar.warnings.includes('HISTORICAL_FIFTH_REEL_UNKNOWN')}
        <p class="admin-warning">Some historical weekly bookings have an unknown fifth-reel selection. The schedule omits those uncertain dates. Check the original booking records before publishing.</p>
      {/if}
      {#if view === 'grid'}
        <div class="admin-heading"><h2>{monthLabel(calendar.month)}</h2><div class="admin-actions">
          <Status state="available" label={calendar.slots.filter(slot => !slot.booking).length + ' available'} />
          <Status state="occupied" label={calendar.slots.filter(slot => slot.booking).length + ' occupied'} />
          <Status state="pending" label={calendar.slots.filter(slot => slot.booking?.status === 'pending').length + ' temporarily reserved'} />
          <Status state="confirmed" label={calendar.slots.filter(slot => slot.booking?.status === 'confirmed').length + ' confirmed'} />
        </div></div>
        <BookingGrid slots={calendar.slots} {selected} pick={select} />
      {:else}
        <div class="admin-heading"><h2>Reel schedule · {monthLabel(calendar.month)}</h2></div>
        <p class="admin-muted">Temporarily reserved entries are holds. Full-month entries show reserved inventory. Check the original booking for its publishing commitments.</p>
        {@const sorted = [...calendar.reels].sort((a, b) => a.date.localeCompare(b.date) || times.indexOf(a.time) - times.indexOf(b.time))}
        {#if sorted.length}<ScrollTable label="Reel schedule">
          {@render reelHeader()}
          <tbody>{#each sorted as reel (reel.date + reel.id)}<tr><td class="nowrap">{dateLabel(reel.date)}</td><td class="nowrap">{timeLabel[reel.time]}</td><td><button onclick={() => select(reel)}>{reel.firm_name}</button></td><td>{reel.product_code === 'daily_promo' ? 'Full-month inventory' : productName(reel.product_code)}</td><td><Status state={reel.status} label={reel.status === 'pending' ? 'Temporarily reserved' : 'Confirmed reservation'} /></td></tr>{/each}</tbody>
        </ScrollTable>{:else if !loading}<p class="admin-message">No reel entries for this month.</p>{/if}
      {/if}
    {/snippet}
  </Resource>
{/if}

{#snippet inventoryHeader()}
  <thead><tr><th scope="col">Slot (IST)</th><th scope="col">Business</th><th scope="col">Product</th><th scope="col">Reservation</th><th scope="col">Order</th></tr></thead>
{/snippet}
{#snippet reelHeader()}
  <thead><tr><th scope="col">Date</th><th scope="col">Time (IST)</th><th scope="col">Business</th><th scope="col">Booking type</th><th scope="col">Status</th></tr></thead>
{/snippet}

<style>
  .booking-controls { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: end; gap: 10px; }
  .booking-controls > :first-child { align-items: end; }
</style>

