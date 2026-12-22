<script lang="ts">
  import { onMount } from 'svelte'
  import { ArrowRight, MessageCircle, X } from '@lucide/svelte'
  import { money } from '../checkout/utils'
  import ComdexLogo from './ComdexLogo.svelte'

  let { price }: { price: number } = $props()
  let dialog: HTMLDialogElement
  const sessionKey = 'comdex-group-invitation'

  onMount(() => {
    try {
      if (sessionStorage.getItem(sessionKey)) return
    } catch { /* Storage may be unavailable in private browsing. */ }
    if (location.hash || document.querySelector('dialog[open]')) return
    dialog.showModal()
    try { sessionStorage.setItem(sessionKey, 'shown') } catch {}
    return () => dialog?.close()
  })
</script>

<dialog bind:this={dialog} aria-labelledby="group-title" aria-describedby="group-description">
  <div class="content">
    <div class="top">
      <ComdexLogo />
      <button aria-label="Close invitation" onclick={() => dialog.close()}><X size={19}/></button>
    </div>
    <div class="community"><MessageCircle size={17}/> Steel community</div>
    <h2 id="group-title">Join the Steel<br/>WhatsApp group</h2>
    <p id="group-description">Get the latest steel industry updates and connect with buyers and sellers across India.</p>
    <div class="membership-price"><strong>{money(price)}</strong><span>One-time payment · Lifetime access</span></div>
    <a href="/checkout?plan=membership&step=business" onclick={() => dialog.close()}>
      Join the group <ArrowRight size={18}/>
    </a>
    <button class="later" onclick={() => dialog.close()}>Maybe later</button>
  </div>
</dialog>

<style>
  :global(html:has(dialog[open])) { overflow:hidden }
  dialog {
    --comdex-logo-width:104px;
    width:min(448px,calc(100% - 32px));
    max-height:90dvh;
    margin:auto;
    padding:0;
    border:1px solid var(--border);
    border-radius:14px;
    background:linear-gradient(135deg,#1b1e31,#151928);
    color:white;
    box-shadow:0 28px 90px #03051580;
  }
  dialog[open] {animation:enter .22s ease-out}
  dialog::backdrop {background:#050818b8;backdrop-filter:blur(7px)}
  .content {padding:24px 30px 12px}
  .top,.community,.membership-price,a,button {display:flex;align-items:center;gap:9px}
  .top {justify-content:space-between}
  button {justify-content:center;color:#c7cbe0;min-height:44px;min-width:44px;border-radius:8px;background:transparent}
  .top button {border-radius:50%;background:#ffffff0c}
  button:hover {color:white;background:#ffffff16}
  .community {color:#6ee4b1;font-size:11px;text-transform:uppercase;letter-spacing:1.6px;font-weight:700;margin-top:22px}
  h2 {font-size:clamp(26px,7.5vw,34px);line-height:1.16;letter-spacing:-1px;margin:10px 0}
  p {font-size:15px;line-height:1.5;color:#bfc4d8;margin:0}
  .membership-price {margin:20px 0 14px;color:#bfc4d8;font-size:13px;line-height:1.4;letter-spacing:normal;gap:14px}
  .membership-price span {text-wrap:balance}
  strong {font-size:28px;letter-spacing:-.6px;color:white}
  a {background:linear-gradient(110deg,#7950f2,#5e65ec);border-radius:8px;min-height:48px;justify-content:center;font-size:15px;font-weight:600}
  a:hover {filter:brightness(1.1)}
  .later {margin:2px auto 0;padding:0 14px;font-size:13px}
  @keyframes enter {from{opacity:0;transform:translateY(8px) scale(.98)}}
  @media(max-width:640px) {
    dialog {
      inset:auto 0 0;
      margin:0;
      width:100%;
      max-width:none;
      border-radius:20px 20px 0 0;
      overflow-y:auto;
      overscroll-behavior:contain;
    }
    dialog[open] {animation:slide-up .24s cubic-bezier(.2,.75,.3,1)}
    .content {padding:18px clamp(20px,6vw,32px) calc(10px + env(safe-area-inset-bottom))}
    .community {margin-top:16px}
  }
  @keyframes slide-up {from{transform:translateY(100%)}}
  @media(prefers-reduced-motion:reduce){dialog[open]{animation:none}}
</style>
