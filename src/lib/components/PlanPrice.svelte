<script lang="ts">
 import { days, times, getCheckoutEstimate, type Availability, type CatalogProduct, type Promotion, type QuoteItem, type PublicOffer } from '../api'
 import { money, discountLabel } from '../checkout/utils'
 let { product, availability, offers, compact = false }: {
   product?: CatalogProduct; availability?: Availability; offers: PublicOffer[]; compact?: boolean
 } = $props()
 let sample = $state<QuoteItem>()
 function example(data: Availability): Promotion | undefined {
   if (product?.code === 'daily_promo') {
     const entry = data.monthly.find(m => m.availableTimes.length)
     if (entry) return {productCode:'daily_promo', month:entry.month, time:entry.availableTimes[0]}
   } else {
     for (const m of data.weekly) {
       if (!m.availableCount) continue
       for (const day of days) for (const time of times) {
         if (!m.bookedSlots.some(s => s.day === day && (!s.time || s.time === time)))
           return { productCode:'weekly_promo', month:m.month, day, time, includeFifthReel:false }
       }
     }
   }
 }
 // Advertised rules can be conditional. Ask the pricing engine for one example schedule.
 $effect(() => {
   sample = undefined
   if (!availability || !product?.isActive || !offers.some(o => o.productCode === product?.code)) return
   const promotion = example(availability)
   if (!promotion) return
   const controller = new AbortController()
   getCheckoutEstimate({promotions:[promotion],includeGroupMembership:false}, controller.signal)
     .then(result => {
       if (!controller.signal.aborted) sample = result.items.find(i => i.productCode === promotion.productCode && i.unitPrice === product?.price)
     }).catch(() => {})
   return () => controller.abort()
 })
 const offer = $derived(offers.find(o => o.productCode === product?.code && (!sample?.discount || sample.discount.code === o.code)))
</script>
<span class="prices" class:compact>
 {#if product}
   {#if sample?.discountAmount}
     <strong>{money(sample.totalAmount)}</strong><s>{money(product.price)}</s>
   {:else}<strong>{money(product.price)}</strong>{/if}
   <small>{product.code === 'weekly_promo' ? 'per slot / month' : 'per month'}</small>
   {#if product.isActive && offer}
     <em>{discountLabel(sample?.discount ?? offer)} off eligible purchases{offer.maxQuantity ? ' · up to ' + offer.maxQuantity : ''}</em>
   {/if}
 {:else}<small>See pricing in checkout</small>{/if}
</span>
<style>
 .prices{display:flex;align-items:baseline;gap:3px 8px;flex-wrap:wrap;font-size:32px;letter-spacing:-.8px;line-height:1.2}
 .compact{font-size:24px}
 small,s,em{font:500 13px/1.3 Inter,sans-serif;letter-spacing:0;opacity:.85}
 em{font-size:12px;color:#59eab0;opacity:1}
 .compact em{color:#13744b}
 .compact small{font-size:12px}
</style>
