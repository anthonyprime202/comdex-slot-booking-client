<script lang="ts">
 import { tick } from 'svelte'
 import Checkout from './lib/checkout/Checkout.svelte'
 import PolicyPage from './lib/components/PolicyPage.svelte'
 import { publicPages } from './lib/data/policies'
 let pathname = $state(location.pathname)
 const page = $derived(publicPages.find(item => item.path === pathname.replace(/\/$/, '')))

 async function openPolicy(event: MouseEvent, path: string) {
  if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  if (location.pathname !== path) history.pushState(null, '', path)
  pathname = path
  menu = false
  await tick()
  document.getElementById('main')?.focus({preventScroll:true})
  window.scrollTo({top:0, behavior:'instant'})
 }
 import { Menu, X, ArrowUpRight, ArrowRight, MessageCircle, Camera, Globe } from '@lucide/svelte'
 import ComdexLogo from './lib/components/ComdexLogo.svelte'
 import Showcase from './lib/components/Showcase.svelte'
 import Pricing from './lib/components/Pricing.svelte'
 import MarketChart from './lib/components/MarketChart.svelte'
 import { brand, customUrl } from './lib/data/brand'
 const heroAnimationDuration = 2600
 let menu=$state(false); let progress=$state(0)
 const checkout = window.location.pathname==='/checkout'


 let metrics = $state<HTMLDivElement>()
 $effect(()=>{
  if (page || checkout) return
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const observer=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('visible');observer.unobserve(e.target)}}),{threshold:.08})
  document.querySelectorAll('.reveal').forEach(el=>{if(!reduced)el.classList.add('pending');observer.observe(el)})
  let frame=0
  const counters=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){counters.disconnect();const start=performance.now();const animate=(time:number)=>{progress=Math.min((time-start)/heroAnimationDuration,1);if(progress<1)frame=requestAnimationFrame(animate)};frame=requestAnimationFrame(animate)}},{threshold:.5})
  if(reduced){progress=1}else if(metrics){counters.observe(metrics)}
  return ()=>{observer.disconnect();counters.disconnect();cancelAnimationFrame(frame)}
 })
</script>
<svelte:window onpopstate={() => pathname = location.pathname}/>
<svelte:head>
  {#if !page && !checkout}
    <title>COMDEX — Advertising for India's Steel Businesses</title>
    <meta name="description" content="Promote your steel business with COMDEX. Explore promotional reels, custom brand music videos and monthly advertising plans."/>
  {/if}
</svelte:head>
{#if checkout}<Checkout/>{:else}
<a class="skip-link" href="#main">Skip to content</a>
<header><nav class="wrap nav" aria-label="Main navigation"><a class="wordmark" href="/" aria-label="COMDEX home"><ComdexLogo alt="" /></a><div class="desktop-nav"><a href="/#showcase">Showcase</a><a href="/#plans">Plans</a><a class="contact" href={brand.whatsapp} target="_blank" rel="noopener noreferrer"><MessageCircle size={17}/> Let's talk <ArrowUpRight size={15}/></a></div><button class="mobile-toggle" aria-label={menu?'Close menu':'Open menu'} aria-expanded={menu} aria-controls="mobile-nav" onclick={()=>menu=!menu}>{#if menu}<X/>{:else}<Menu/>{/if}</button></nav>{#if menu}<div id="mobile-nav" class="mobile-nav"><a onclick={()=>menu=false} href="/#showcase">Showcase</a><a onclick={()=>menu=false} href="/#plans">Plans</a><a href={brand.whatsapp} target="_blank" rel="noopener noreferrer">Contact on WhatsApp</a></div>{/if}</header>
<main id="main" tabindex="-1">
{#if page}
  <PolicyPage {page}/>
{:else}

<section class="hero"><div class="hero-grid" aria-hidden="true"></div><div class="orb" aria-hidden="true"></div><MarketChart duration={heroAnimationDuration}/><div class="wrap hero-content"><div class="hero-kicker"><span></span> CONNECTING INDIA'S STEEL COMMUNITY</div><h1>Promote your steel<br class="desktop-break"/> business with <span class="gradient">COMDEX.</span></h1><p class="hero-copy">Reach a nationwide network of steel traders and manufacturers through powerful promotional reels and custom brand music videos.</p><div class="actions"><a class="button primary" href="#plans">Explore Advertising Plans <ArrowRight size={18}/></a><a class="button" href={brand.whatsapp} target="_blank" rel="noopener noreferrer"><MessageCircle size={18}/> Discuss a Custom Plan</a></div><div class="hero-note"><Globe size={15}/> Associated with steel communities across India</div><div class="metrics" bind:this={metrics} aria-label="4 Lakh monthly views, 5.4K Instagram followers, 6,000 steel traders and manufacturers"><div><strong aria-hidden="true">{progress===1?'4':(4*progress).toFixed(1)}<span> Lakh</span></strong><p>Monthly views</p></div><div><strong aria-hidden="true">{(5.4*progress).toFixed(1)}<span>K</span></strong><p>Instagram followers</p></div><div><strong aria-hidden="true">{Math.round(6000*progress).toLocaleString('en-IN')}</strong><p>Steel traders and manufacturers</p></div></div></div></section>
<Showcase/><Pricing/>
{/if}


</main>
<footer class="wrap" id="site-footer">
  <div class="footer-brand">
    <a href="/" aria-label="COMDEX home"><ComdexLogo alt="" /></a>
    <p>Connecting steel. Creating possibilities.</p>
  </div>
  <div class="footer-links">
    <a href={brand.instagram} target="_blank" rel="noopener noreferrer"><Camera size={16}/> Instagram</a>
    <a href={brand.whatsapp} target="_blank" rel="noopener noreferrer"><MessageCircle size={16}/> WhatsApp</a>
    <a href={brand.website} target="_blank" rel="noopener noreferrer">comdex.in <ArrowUpRight size={16}/></a>
  </div>
  <nav class="policy-links" aria-label="Policies and contact">
    {#each publicPages as link}
      <a href={link.path} onclick={event => openPolicy(event, link.path)} aria-current={page?.path === link.path ? 'page' : undefined}>{link.title}</a>
    {/each}
  </nav>
  <div class="copyright">
    © {new Date().getFullYear()} COMDEX. All rights reserved.
    <span>Built for India's steel community.</span>
  </div>
</footer>



{/if}

<style>
  .wordmark { --comdex-logo-width: clamp(112px, 13vw, 154px); display: inline-flex; align-items: center; min-height: 44px; }
  footer { scroll-snap-align: end; }
  .footer-brand { --comdex-logo-width: clamp(144px, 16vw, 168px); }
  .footer-brand a { display: inline-flex; align-items: center; min-height: 44px; }
  .footer-brand p { margin-top: 4px; }
  .footer-links, .copyright { flex-wrap: wrap; }
  .policy-links { width:100%;display:flex;flex-wrap:wrap;gap:6px 24px;color:#ced3eb;font-size:13px }
  .policy-links a { padding:8px 0 }
  .policy-links a:hover,.policy-links a[aria-current] { color:white;text-decoration:underline;text-underline-offset:4px }
  .copyright { column-gap: 16px; row-gap: 6px; }
  @media (max-width: 560px) {
    footer { gap: 12px; }
    .footer-links { column-gap: 16px; row-gap: 0; }
    .copyright { padding-top: 14px; }
  }
</style>
