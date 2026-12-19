<script lang="ts">
  import { admin, type Session } from '../api/admin'
  import Confirm from './Confirm.svelte'
  import { timestamp } from './format'
  let { session, logout, signedOut, refresh }: {
    session: Session; logout: () => Promise<void>; signedOut: () => void; refresh: () => Promise<void>
  } = $props()
  let revoking = $state(false)
</script>
<div class="admin-heading"><h1>Settings</h1><button onclick={refresh}>Refresh session</button></div>
<section class="admin-panel">
  <h2>Administrator session</h2>
  <dl class="admin-data">
    <div><dt>Status</dt><dd>Authenticated</dd></div>
    <div><dt>Created (IST)</dt><dd>{timestamp(session.createdAt)}</dd></div>
    <div><dt>Expires (IST)</dt><dd>{timestamp(session.expiresAt)}</dd></div>
  </dl>
  <div class="admin-actions"><button onclick={logout}>Sign out</button><button class="admin-danger" onclick={() => revoking = true}>Revoke all sessions</button></div>
</section>
{#if revoking}
  <Confirm title="Revoke all sessions?" message="This signs out every administrator session, including this one." label="Revoke all sessions" close={() => revoking = false} submit={async () => {
    const result = await admin.revoke()
    if (result.authenticated !== false) throw Error('The backend could not confirm session revocation.')
    signedOut()
  }} />
{/if}

