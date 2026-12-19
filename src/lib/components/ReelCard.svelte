<script lang="ts">
 import { Play, ArrowUpRight } from '@lucide/svelte'
 import type { Reel } from '../types'
 let {reel}: {reel:Reel} = $props()
</script>
<a class="reel" href={reel.url} target="_blank" rel="noopener noreferrer" aria-label={`Watch ${reel.brand} reel on Instagram (new tab), ${reel.views} views`}>
 <div class="thumbnail" class:blue={reel.tone % 2 === 1}>
  <img src={reel.thumbnail} alt="" loading="lazy" width="360" height="640" />
  <div class="reel-overlay" aria-hidden="true">
   <span class="play"><Play size={17} fill="currentColor" /></span>
   <span class="reel-views">{reel.views} views</span>
  </div>
 </div>
 <div class="flex items-center justify-between gap-3 mt-4"><h3>{reel.brand}</h3><ArrowUpRight size={17}/></div>
</a>

<style>
 .thumbnail::after {
  position: absolute;
  inset: auto 0 0;
  height: 100px;
  background: linear-gradient(transparent, #090b14e6);
  content: '';
  pointer-events: none;
 }
 .reel-overlay {
  position: absolute;
  z-index: 1;
  bottom: 15px;
  left: 17px;
  display: grid;
  justify-items: center;
  gap: 6px;
  color: #fff;
 }
 .reel-overlay .play { position: static; background: #141728a6; }
 .reel:hover .reel-overlay .play, .reel:focus-visible .reel-overlay .play { background: #6548b5; }
 .reel-views { font: 500 12px/1.2 Inter, sans-serif; font-variant-numeric: tabular-nums; }
</style>
