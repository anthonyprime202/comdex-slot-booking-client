<script lang="ts">
  import { admin, type Business } from '../api/admin'
  import { errorMessage } from './format'
  let { business, saved }: { business: Business; saved: () => void } = $props()
  let editing = $state(false)
  let firmName = $state('')
  let contactPerson = $state('')
  let productsDealtIn = $state('')
  let whatsapp = $state('')
  let email = $state('')
  let feedback = $state('')
  let error = $state('')
  let busy = $state(false)
  function edit() {
    contactPerson = business.contact_person ?? ''
    productsDealtIn = business.products_dealt_in ?? ''
    firmName = business.firm_name; whatsapp = business.whatsapp; email = business.email
    error = ''; feedback = ''; editing = true
  }
  async function save(event: SubmitEvent) {
    event.preventDefault()
    if (busy) return
    if (!firmName.trim()) { error = 'Enter a firm name.'; return }
    busy = true
    error = ''
    try {
      const result = await admin.updateBusiness(business.id, { firmName: firmName.trim(), whatsapp: whatsapp.trim(), email: email.trim(), contactPerson: contactPerson.trim() || undefined, productsDealtIn: productsDealtIn.trim() || undefined })
      if (result.id !== business.id) throw Error('The backend could not confirm the contact update.')
      editing = false
      saved()
    } catch (cause) { error = errorMessage(cause) }
    finally { busy = false }
  }
  async function copy() {
    feedback = ''
    error = ''
    try { await navigator.clipboard.writeText([business.firm_name, business.gstin, business.whatsapp, business.email].join('\n')); feedback = 'Contact copied.' }
    catch { error = 'Could not copy the contact information.' }
  }
  const whatsappLink = $derived((business.whatsapp.length === 10 ? '91' : '') + business.whatsapp.replace(/^\+/, ''))
</script>
{#if editing}
  <form onsubmit={save}>
    <div class="admin-fields">
      <label>Firm name<input required maxlength="200" bind:value={firmName} disabled={busy} /></label>
      <label>Contact person<input maxlength="120" bind:value={contactPerson} disabled={busy} required={!!business.contact_person} pattern=".*\S.*" /></label>
      <label>Products dealt in<input maxlength="500" bind:value={productsDealtIn} disabled={busy} required={!!business.products_dealt_in} pattern=".*\S.*" /></label>
      <label>WhatsApp<input type="tel" required pattern={'[+]?[0-9]{10,15}'} bind:value={whatsapp} disabled={busy} /></label>
      <label>Email<input type="email" required maxlength="254" bind:value={email} disabled={busy} /></label>
    </div>
    <div class="admin-actions"><button class="admin-primary" disabled={busy}>{busy ? 'Saving…' : 'Save contact'}</button><button type="button" disabled={busy} onclick={() => { editing = false; error = '' }}>Cancel edit</button></div>
  </form>
{:else}
  <div class="admin-actions"><button onclick={edit}>Edit contact</button><button onclick={copy}>Copy contact</button>
    {#if /^\d{10,15}$/.test(whatsappLink)}<a class="admin-button" href={'https://wa.me/' + whatsappLink} target="_blank" rel="noopener noreferrer">Open WhatsApp</a>{/if}
  </div>
{/if}
{#if error}<p class="admin-error" role="alert">{error}</p>{/if}
{#if feedback}<p role="status">{feedback}</p>{/if}

