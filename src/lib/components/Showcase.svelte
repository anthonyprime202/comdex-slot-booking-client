<script lang="ts">
 import { ArrowLeft, ArrowRight } from '@lucide/svelte'
 import { filters, reels } from '../data/reels'
 import ReelCard from './ReelCard.svelte'
 let selected = $state('All'); let catalogue: HTMLDivElement
 let visible = $derived(reels.filter(r=>selected==='All'||r.brand===selected))
 function select(filter:string){selected=filter; catalogue?.scrollTo({left:0,behavior:'instant'})}
</script>
<section id="showcase" class="section wrap reveal">
 <div class="section-top"><div><span class="eyebrow">THE COMDEX SPOTLIGHT</span><h2>See Our Work<span class="accent">.</span></h2><p>Explore previous brand collaborations and see how we bring steel businesses to life.</p></div><div class="arrows"><button aria-label="Previous reels" onclick={()=>catalogue.scrollBy({left:-560,behavior:'smooth'})}><ArrowLeft size={20}/></button><button aria-label="Next reels" onclick={()=>catalogue.scrollBy({left:560,behavior:'smooth'})}><ArrowRight size={20}/></button></div></div>
 <div class="filters" aria-label="Filter reels by brand">{#each filters as filter}<button class:active={selected===filter} aria-pressed={selected===filter} onclick={()=>select(filter)}>{filter}</button>{/each}</div>
 <div class="catalogue" bind:this={catalogue} role="region" aria-label="Instagram reel catalogue">{#each visible as reel (reel.id)}<ReelCard {reel}/>{/each}</div>
 <div class="catalogue-foot"><span>Steel businesses. Their stories. Our platform.</span><span>{visible.length.toString().padStart(2,'0')} REELS <span aria-hidden="true">↗</span></span></div>
</section>

