<script lang="ts">
  import { brand } from '../data/brand'
  import { company, pages, publicPages } from '../data/policies'

  let { page }: { page: typeof publicPages[number] } = $props()
  const contact = $derived(page.path === pages.contact.path)
</script>

<svelte:head>
  <title>{page.title} | COMDEX</title>
  <meta name="description" content={page.description}/>
  <link rel="canonical" href={brand.website + page.path}/>
</svelte:head>

{#snippet support()}
  <section class="support">
    <h2>{contact ? 'COMDEX support' : 'Contact us'}</h2>
    <p>{company.name}<br/>{company.location}</p>
    <dl>
      <div><dt>Email</dt><dd><a href={'mailto:' + company.email}>{company.email}</a></dd></div>
      <div><dt>WhatsApp</dt><dd><a href={brand.whatsapp} target="_blank" rel="noopener noreferrer">{company.phone}</a></dd></div>
      <div><dt>Website</dt><dd><a href={brand.website}>comdex.in</a></dd></div>
    </dl>
  </section>
{/snippet}

<div class="paper">
  <article>
    <a href="/" class="home">← COMDEX home</a>
    <h1>{page.title}</h1>
    {#if contact}
      <p>{page.description}</p>
      {@render support()}
    {:else}
      <p class="date">Last updated <time datetime="2026-12-22">22 December 2026</time></p>
    {/if}
    {#each page.sections as [heading, ...paragraphs]}
      <section>
        <h2>{heading}</h2>
        {#each paragraphs as paragraph}<p>{paragraph}</p>{/each}
      </section>
    {/each}
    {#if !contact}{@render support()}{/if}
    <nav aria-label="Related pages">
      {#each publicPages as link}
        {#if link.path !== page.path}<a href={link.path}>{link.title}</a>{/if}
      {/each}
    </nav>
  </article>
</div>

<style>
  :global(html:has(.paper)) { scroll-snap-type:none }
  .paper { background:#fcfcff;color:#0e1231;overflow-wrap:anywhere }
  article { max-width:760px;margin:auto;padding:clamp(32px,6vw,72px) 22px }
  h1 { font-size:clamp(30px,4.6vw,44px);line-height:1.16;letter-spacing:-1.2px;margin:22px 0 10px }
  h2 { font-size:clamp(19px,3vw,22px);letter-spacing:-.4px;margin:0 0 10px }
  section { margin-top:32px }
  p,dl { color:#414961;font-size:16px;line-height:1.78;margin:0 }
  p + p,dl { margin-top:12px }
  .date { font-size:14px;color:#606980 }
  a { color:#493ac4;font-weight:600;text-decoration:underline;text-underline-offset:3px }
  a:hover { color:#291f89 }
  .home,nav { font-size:14px }
  .support,nav { border-top:1px solid #dfe1ef;padding-top:26px }
  dl div { display:flex;flex-wrap:wrap;gap:0 14px;padding:3px 0 }
  dt { min-width:98px;font-weight:600 }
  dd { margin:0 }
  nav { display:flex;flex-wrap:wrap;gap:16px 24px;margin-top:32px }
</style>
