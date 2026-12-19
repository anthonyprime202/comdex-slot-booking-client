<script lang="ts">
  import { onMount, tick } from 'svelte'
  import { LayoutDashboard, CalendarDays, ClipboardList, Building2, Package, Tag, CreditCard, History, Settings as SettingsIcon, Menu, X, LogOut, ExternalLink, LockKeyhole } from '@lucide/svelte'
  import { admin, AdminError, type Session } from '../api/admin'
  import { errorMessage } from './format'
  import ComdexLogo from '../components/ComdexLogo.svelte'
  import Settings from './Settings.svelte'
  import { rememberList } from './navigation'
  import './admin.css'

  const nav = [
    { key: '', label: 'Overview', icon: LayoutDashboard },
    { key: 'bookings', label: 'Bookings', icon: CalendarDays },
    { key: 'orders', label: 'Orders', icon: ClipboardList },
    { key: 'businesses', label: 'Businesses', icon: Building2 },
    { key: 'products', label: 'Products', icon: Package },
    { key: 'discounts', label: 'Discounts', icon: Tag },
    { key: 'payments', label: 'Payments', icon: CreditCard },
    { key: 'activity', label: 'Activity log', icon: History },
    { key: 'settings', label: 'Settings', icon: SettingsIcon },
  ]
  const dashboard = () => import('./Dashboard.svelte')
  const list = () => import('./Collection.svelte')
  const bookings = () => import('./Bookings.svelte')
  const order = () => import('./OrderDetail.svelte')
  const business = () => import('./BusinessDetail.svelte')
  const products = () => import('./Products.svelte')
  const discounts = () => import('./Discounts.svelte')
  const payment = () => import('./PaymentDetail.svelte')

  let path = $state(location.pathname.replace(/\/$/, '') || '/admin')
  let parts = $derived(path.split('/').slice(2))
  let area = $derived(parts[0] ?? '')
  let id = $derived(parts[1])
  let page = $derived.by(() => {
    if (parts.length > 2) return undefined
    switch (area) {
      case '': return dashboard
      case 'bookings': return id ? undefined : bookings
      case 'orders': return id ? order : list
      case 'businesses': return id ? business : list
      case 'payments': return id ? payment : list
      case 'activity': return id ? undefined : list
      case 'products': return products
      case 'discounts': return discounts
    }
  })
  let routeKey = $state(0)
  let session = $state<Session>()
  let checking = $state(true)
  let sessionError = $state('')
  let authNotice = $state('')
  let password = $state('')
  let authBusy = $state(false)
  let mobile = $state(false)
  let returnTo = location.pathname === '/admin/login' ? '/admin' : location.pathname + location.search
  let sessionRequest: AbortController | undefined

  function navigate(href: string, replace = false) {
    rememberList()
    if (replace) history.replaceState(null, '', href)
    else history.pushState(null, '', href)
    syncRoute()
    window.scrollTo(0, 0)
    void tick().then(() => document.getElementById('admin-main')?.focus({ preventScroll: true }))
  }
  function syncRoute() {
    path = location.pathname.replace(/\/$/, '')
    routeKey++
    mobile = false
  }
  function click(event: MouseEvent) {
    const a = event.target instanceof Element ? event.target.closest('a') : null
    if (!a || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || a.target || a.hasAttribute('download')) return
    if (a.origin !== location.origin || !/^\/admin(?:\/|$)/.test(a.pathname)) return
    event.preventDefault()
    navigate(a.pathname + a.search + a.hash)
  }
  function signedOut() {
    sessionRequest?.abort()
    session = undefined
    checking = false
    password = ''
    navigate('/admin/login', true)
  }
  function expired() {
    if (path !== '/admin/login') {
      returnTo = location.pathname + location.search
      if (session) authNotice = 'Your session ended. Sign in to continue.'
      signedOut()
    }
  }
  async function verify(showLoading = true) {
    sessionRequest?.abort()
    const controller = new AbortController()
    sessionRequest = controller
    if (showLoading) checking = true
    sessionError = ''
    try {
      const result = await admin.session(controller.signal)
      if (controller.signal.aborted) return false
      if (result.authenticated !== true || !Number.isFinite(Date.parse(result.expiresAt))) {
        throw Error('The admin API could not verify this session.')
      }
      session = result
      if (path === '/admin/login') navigate(returnTo, true)
      return true
    } catch (cause) {
      if (controller.signal.aborted) return false
      if (cause instanceof AdminError && cause.status === 401) expired()
      else sessionError = errorMessage(cause)
      return false
    } finally {
      if (!controller.signal.aborted) checking = false
    }
  }
  async function login(event: SubmitEvent) {
    event.preventDefault()
    if (authBusy) return
    authBusy = true
    sessionError = ''
    authNotice = ''
    try {
      await admin.login(password)
      password = ''
      if (!await verify(false) && !sessionError) {
        sessionError = 'The browser could not establish an admin session. Check cookie and frontend origin configuration.'
      }
    } catch (cause) { sessionError = errorMessage(cause) }
    finally { authBusy = false }
  }
  async function logout() {
    if (authBusy) return
    authBusy = true
    sessionError = ''
    try {
      const result = await admin.logout()
      if (result.authenticated !== false) throw Error('The backend could not confirm sign out.')
      authNotice = ''; returnTo = '/admin'; signedOut()
    }
    catch (cause) { if (session) sessionError = errorMessage(cause) }
    finally { authBusy = false }
  }
  onMount(() => {
    function restored(event: PageTransitionEvent) { if (event.persisted) void verify() }
    window.addEventListener('popstate', syncRoute)
    window.addEventListener('pageshow', restored)
    window.addEventListener('comdex-admin-expired', expired)
    document.addEventListener('click', click)
    void verify()
    return () => {
      sessionRequest?.abort()
      window.removeEventListener('popstate', syncRoute)
      window.removeEventListener('pageshow', restored)
      window.removeEventListener('comdex-admin-expired', expired)
      document.removeEventListener('click', click)
    }
  })
  $effect(() => {
    if (!session) return
    const timeout = setTimeout(expired, Math.max(0, Date.parse(session.expiresAt) - Date.now()))
    return () => clearTimeout(timeout)
  })
</script>

<svelte:head><title>{nav.find(item => item.key === area)?.label ?? 'Sign in'} · COMDEX Admin</title><meta name="robots" content="noindex,nofollow" /></svelte:head>
<div class="admin-shell">
  {#if checking || !session || path === '/admin/login'}
    <main class="admin-access">
      <section class="admin-panel admin-login">
        <a class="admin-brand" href="/" aria-label="COMDEX home"><ComdexLogo alt="" lightSurface /></a>
        {#if checking}<p role="status">Checking administrator session…</p>
        {:else if path === '/admin/login'}
          <h1>Administrator sign in</h1>
          {#if authNotice}<p role="status">{authNotice}</p>{/if}
          <form onsubmit={login}>
            <label>Password<input type="password" autocomplete="current-password" required maxlength="256" bind:value={password} disabled={authBusy} /></label>
            <button class="admin-primary" disabled={authBusy}><LockKeyhole size={16} />{authBusy ? 'Signing in…' : 'Sign in'}</button>
          </form>
        {:else}
          <h1>Session verification unavailable</h1>
          <button onclick={() => verify()}>Retry session check</button>
        {/if}
        {#if sessionError}<p class="admin-error" role="alert">{sessionError}</p>{/if}
        <a href="/">Back to COMDEX</a>
      </section>
    </main>
  {:else}
    <div class="admin-layout">
      <a href="#admin-main" class="admin-skip">Skip to content</a>
      <div class="admin-mobile-bar"><a class="admin-brand" href="/admin" aria-label="COMDEX admin overview"><ComdexLogo alt="" lightSurface /></a><button aria-label={mobile ? 'Close navigation' : 'Open navigation'} aria-controls="admin-sidebar" aria-expanded={mobile} onclick={() => mobile = !mobile}>{#if mobile}<X size={20} />{:else}<Menu size={20} />{/if}</button></div>
      <aside class="admin-sidebar" id="admin-sidebar" class:mobile>
        <a class="admin-brand" href="/admin" aria-label="COMDEX admin overview"><ComdexLogo alt="" lightSurface /></a>
        <nav aria-label="Administration">
          {#each nav as item (item.key)}
            <a href={'/admin' + (item.key ? '/' + item.key : '')} aria-current={area === item.key ? 'page' : undefined}><item.icon size={18} />{item.label}</a>
          {/each}
        </nav>
        <div class="admin-sidebar-footer">
          <a href="/"><ExternalLink size={17} />Public website</a>
          <button onclick={logout} disabled={authBusy}><LogOut size={17} />Sign out</button>
        </div>
      </aside>
      <main id="admin-main" class="admin-main" tabindex="-1">
        {#if sessionError}<p role="alert" class="admin-error">{sessionError}</p>{/if}
        {#key routeKey}
          {#if area === 'settings' && !id}
            <Settings {session} {logout} {signedOut} refresh={async () => { await verify(false) }} />
          {:else if page}
            {#await page()}<p class="admin-message" role="status">Loading page…</p>
            {:then module}<module.default {id} {area} />
            {:catch cause}<p class="admin-error" role="alert">{errorMessage(cause)} <button onclick={() => location.reload()}>Reload page</button></p>{/await}
          {:else}
            <h1>Page not found</h1><a href="/admin">Return to overview</a>
          {/if}
        {/key}
      </main>
    </div>
  {/if}
</div>

