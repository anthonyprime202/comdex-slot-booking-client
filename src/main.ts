import { mount } from 'svelte'
import './app.css'
const isAdmin = /^\/admin(?:\/|$)/.test(location.pathname)
const application = isAdmin ? import('./lib/admin/Admin.svelte') : import('./App.svelte')
void application.then(({ default: App }) => {
  mount(App, { target: document.getElementById('app')! })
})
