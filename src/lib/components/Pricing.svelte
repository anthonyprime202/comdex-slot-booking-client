<script lang="ts">
 import { Check, ArrowUpRight, Clock3, ArrowDown } from '@lucide/svelte'
 import { plans } from '../data/plans'
 import { customUrl, featuredVideo } from '../data/brand'
 import { onMount } from 'svelte'
 import { getProductCatalog, type CatalogProduct } from '../api'
 import PlanPrice from './PlanPrice.svelte'
 import GroupInvitation from './GroupInvitation.svelte'
 import { getOffers, getCheckoutAvailability, type Availability, type PublicOffer } from '../api'
 let offers = $state<PublicOffer[]>([])
 let availability = $state<Availability>()
 const groupOffer = $derived(offers.find(o => o.productCode === 'group_membership'))
 import { money, discountLabel } from '../checkout/utils'
 let catalog = $state<CatalogProduct[]>([])
 const membership = $derived(catalog.find(product => product.code === 'group_membership'))
 onMount(() => {
   const controller = new AbortController()
   void getOffers(controller.signal).then(data => offers = data).catch(() => {})
   void getCheckoutAvailability(controller.signal).then(data => availability = data).catch(() => {})
   void getProductCatalog(controller.signal).then(products => { catalog = products }).catch(() => {})
   return () => controller.abort()
 })
</script>
{#if membership?.isActive}
 <GroupInvitation price={membership.price}/>
{/if}
<section id="plans" class="section wrap reveal">
 <div class="text-center section-heading">
  <span class="eyebrow">YOUR BRAND. A BIGGER AUDIENCE.</span>
  <h2>Choose Your Advertising Plan</h2>
  <p>One month of promotion. No automatic renewal.</p>
 </div>
 <div class="plans-layout"><div class="promotion-column">
 <div class="booking-grid promotion-scroller" aria-label="Advertising plans">
  {#each plans as plan}
   {@const product = catalog.find(item => item.code === (plan.id === 'weekly' ? 'weekly_promo' : 'daily_promo'))}
   <article class="booking-card" class:daily={plan.id==='daily'}>
    <div class="card-heading"><h3>{plan.name} Plan</h3><p>{plan.intro}</p></div>
    <div class="booking-price"><PlanPrice {product} {availability} {offers}/></div>
    <div class="offer-line">Estimated prices · Final offers confirmed in checkout.</div>
    <ul>{#each plan.features as feature}<li><Check size={17}/><span>{feature}</span></li>{/each}</ul><p class="access-note">Paid ads excluded. Views are not guaranteed.</p>
    <div class="booking-details"><div class="publishing"><span><Clock3 size={15}/> {plan.id === 'daily' ? 'Choose one daily time' : 'Publishing times'}</span><strong>9:00 AM · 2:00 PM · 7:00 PM</strong></div><p>{plan.booking}</p></div>
    {#if product?.isActive === false}<p>Currently unavailable</p>{:else}<a class="button primary booking-cta" href={`/checkout?plan=${plan.id}`}>Book {plan.id==='daily'?'Daily':'Weekly'} Plan <ArrowUpRight size={18}/></a>{/if}
   </article>
  {/each}
 </div>
 <p class="weekly-note mobile-note">Weekly plan: {plans[0].note}</p>
 <a class="continue-link" href="#community-music">More with COMDEX <span>Community & custom music <ArrowDown size={15}/></span></a>
 </div>
 <section id="community-music" class="extras-section" aria-label="Community and custom music">
 <div class="extras-heading"><span class="eyebrow">MORE WITH COMDEX</span><h2>Connect. Create. Grow.</h2><p>More ways to make your brand part of the community.</p></div>
 <div class="booking-grid supplementary">
  <article class="booking-card">
   <div class="card-heading"><span class="eyebrow">THE STEEL COMMUNITY</span><h3>Join India's Steel Community</h3><p>Connect with a nationwide network of steel traders and manufacturers.</p></div>
   <div class="community-price">{#if membership}<strong>{money(membership.price)}</strong>{/if}<span>One-time membership</span></div>
   <p class="access-note">Lifetime GST-verified WhatsApp group for steel buyers and sellers. {#if groupOffer}{discountLabel(groupOffer)} off with a qualifying promotion.{/if} Admission managed by COMDEX.</p>
   {#if membership?.isActive === false}<p>Currently unavailable</p>{:else}<a class="button primary booking-cta" href="/checkout?plan=membership">Join the Community <ArrowUpRight size={18}/></a>{/if}
  </article>
  <article class="booking-card">
   <div class="card-heading"><span class="eyebrow">CUSTOM BRAND MUSIC</span><h3>Your brand. Its own sound.</h3><p>Personalized music videos for your steel business. Let's create a custom advertising plan around your brand.</p></div>
   {#if featuredVideo}<video controls preload="none"><source src={featuredVideo}/><track kind="captions"/></video>{:else}<div class="video-placeholder"><div class="music-wave" aria-hidden="true">{#each Array.from({length:21}) as _, i}<i style={`--bar-height:${14 + Math.sin(i * 1.9) ** 2 * 30}px;--bar-delay:${i * -.13}s`}></i>{/each}</div><span>Featured video coming soon</span></div>{/if}
   <a class="button primary booking-cta" href={customUrl} target="_blank" rel="noopener noreferrer">Discuss Your Custom Plan <ArrowUpRight size={18}/></a>
  </article>
 </div>
 </section></div>
 <p class="weekly-note desktop-note">Weekly plan: {plans[0].note}</p>
 <details><summary>How are promotion and membership discounts applied?</summary>
   <p>Checkout estimates savings for your schedules. Your GSTIN determines the final quote. Membership is optional and paid separately when purchased alone. {#if groupOffer}Eligible promotions can include {discountLabel(groupOffer)} off membership.{/if}</p>
 </details>
</section>
<style>
 details{margin-top:24px;color:#ced3eb}summary{cursor:pointer;font-weight:600}
 #plans{min-height:var(--screen);padding-block:32px;--card-padding:24px;--card-gap:20px}
 .booking-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--card-gap);width:100%;max-width:1040px;margin-inline:auto}
 .booking-card{display:flex;flex-direction:column;min-width:0;padding:var(--card-padding);border:1px solid var(--border);border-radius:10px;background:linear-gradient(135deg,#1b1e31,#151928);transition:transform .25s,border-color .25s}
 .booking-card.daily{border-color:#7950f266}
 .booking-card:hover{border-color:#9175cc;transform:translateY(-3px)}
 .card-heading h3{font-size:22px;line-height:1.4;margin:0 0 8px;letter-spacing:-.6px}
 .card-heading p{font-size:13px;line-height:1.7;margin:0}
 .card-heading .eyebrow{display:block;margin-bottom:12px;font-size:9px;letter-spacing:1.6px}
 .booking-price{font-size:42px;font-weight:600;letter-spacing:-1.5px;line-height:1.2;margin-top:22px}
 .offer-line{display:flex;flex-wrap:wrap;align-items:center;gap:10px;min-height:24px;margin-top:8px;font-size:11px;line-height:1.5}
 ul{display:grid;gap:12px;border-top:1px solid var(--border);padding:22px 0;margin:22px 0 0;list-style:none}
 li{display:flex;gap:10px;align-items:flex-start;font-size:13px;line-height:1.5;color:#ced0de}
 li :global(svg){flex-shrink:0;color:#af95f6;margin-top:2px}
 .booking-details{border-top:1px solid var(--border);padding-top:18px;margin-top:auto}
 .publishing{display:flex;flex-wrap:wrap;justify-content:space-between;gap:10px;font-size:11px}
 .publishing span{display:flex;align-items:center;gap:7px;color:#a4a9bd}.publishing strong{font-weight:500}
 .booking-details p{font-size:12px;line-height:1.5;margin:14px 0 20px}
 #plans .booking-cta{width:100%;min-height:48px;padding:13px 16px;font-size:12px;margin:0;justify-content:space-between;gap:12px;border-radius:6px}
 .weekly-note{max-width:1040px;width:100%;margin:14px auto 0;font-size:11px;line-height:1.6}
 .supplementary .booking-cta{margin-top:auto!important}
 .community-price{display:flex;align-items:center;gap:12px;margin:20px 0 12px}.community-price strong{font-size:30px;line-height:1.2}.community-price span{font-size:12px;color:#a4a9bd}
 .access-note{font-size:11px;line-height:1.5;margin:10px 0 22px}
 .video-placeholder{display:flex;align-items:center;gap:12px;min-height:100px;color:#ac92df;margin-block:12px}.video-placeholder span{font-size:11px;color:#a4a9bd}
 video{width:100%;max-height:180px;margin-block:18px}
 .plans-layout{display:grid;grid-template-columns:minmax(0,2fr) minmax(260px,.9fr);gap:var(--card-gap);align-items:stretch}
 .promotion-column{min-width:0;display:flex;flex-direction:column}.promotion-scroller{align-items:stretch;max-width:none;flex:1}
 .extras-section{display:flex;flex-direction:column}.supplementary{flex:1}
 .mobile-note{display:none}.desktop-note{max-width:none}
 .music-wave{display:flex;align-items:center;justify-content:center;gap:3px;height:48px;flex-shrink:0}
 .music-wave i{width:2px;height:var(--bar-height);border-radius:2px;background:linear-gradient(#a582fa,#478cf5);opacity:.7;animation:music-pulse 2.8s var(--bar-delay) ease-in-out infinite alternate}
 @keyframes music-pulse{from{transform:scaleY(.45);opacity:.45}to{transform:scaleY(1);opacity:.8}}
 .supplementary{grid-template-columns:1fr;gap:var(--card-gap)}
 .supplementary .card-heading h3{font-size:20px}
 .supplementary .card-heading p{font-size:12px}
 .supplementary .booking-card{padding:var(--card-padding)}
 .supplementary .video-placeholder{min-height:54px}
 .continue-link,.extras-heading{display:none}
 .promotion-scroller .card-heading{min-height:84px}
 .promotion-scroller .booking-price{margin-top:16px}
 .promotion-scroller li{font-size:12px}
 .promotion-scroller ul{gap:12px;padding-block:20px;margin-top:20px}
 @media(min-width:768px) and (max-width:1000px){
  #plans{--card-padding:20px;--card-gap:16px}
  .plans-layout{grid-template-columns:minmax(0,1.8fr) minmax(230px,1fr)}
  .card-heading h3{font-size:19px}.booking-price{font-size:34px}
  #plans .booking-cta{font-size:11px;gap:8px;padding-inline:12px}
 }
 @media(max-width:767px){
  #plans{padding-block:36px;--card-padding:24px;--card-gap:18px}
  .mobile-note{display:block}.desktop-note{display:none}
  .plans-layout{display:block}.booking-grid{grid-template-columns:1fr}
  .promotion-scroller{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;gap:14px;width:calc(100% + 18px);max-width:none;margin:0;padding:4px 18px 4px 0;scroll-padding-left:0;overscroll-behavior-x:contain}
  .promotion-scroller .booking-card{flex:0 0 90%;scroll-snap-align:start}
  .promotion-scroller .card-heading{min-height:0}
  .promotion-scroller .card-heading h3{font-size:20px}
  .promotion-scroller .card-heading p{font-size:12px}
  .promotion-scroller .booking-price{font-size:36px}
  .promotion-scroller .publishing{flex-direction:column;gap:8px}
  .promotion-scroller .booking-details p{font-size:11px}
  #plans .booking-cta{font-size:12px;padding-inline:14px}
  .continue-link{display:flex;justify-content:space-between;gap:12px;align-items:center;border-top:1px solid var(--border);padding:18px 0 8px;font-size:11px;color:#bca5f5}
  .continue-link span{display:flex;gap:8px;align-items:center;color:#a4a9bd;font-size:10px}
  .extras-section{margin-top:30px;padding-top:28px;border-top:1px solid var(--border);scroll-margin-top:80px}
  .extras-heading{display:block;margin-bottom:22px}
  .extras-heading h2{font-size:28px;margin:8px 0}
  .extras-heading p{font-size:12px}
  .supplementary .booking-card{padding:24px}
  .supplementary .card-heading h3{font-size:21px}
  .supplementary .video-placeholder{min-height:80px}
  .card-heading h3{font-size:21px}.card-heading p{font-size:13px}
  .booking-price{font-size:38px;margin-top:20px}
  ul{gap:12px;padding-block:20px;margin-top:20px}
  li{font-size:13px}
  .weekly-note{font-size:11px;margin-block:14px 24px}
  .booking-card:hover{transform:none}
  .video-placeholder{min-height:80px}
 }
 @media(prefers-reduced-motion:reduce){.music-wave i{animation:none}.booking-card{transition:none}.booking-card:hover{transform:none}}
</style>

