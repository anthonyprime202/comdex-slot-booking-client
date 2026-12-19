<script lang="ts">
  import wordmark from '../../assets/logos/comdex-wordmark.png'

  let { alt = 'COMDEX', lightSurface = false }: { alt?: string; lightSurface?: boolean } = $props()
</script>

<span class:light-surface={lightSurface}>
  <img src={wordmark} {alt} width="432" height="90" />
</span>

<style>
  span { display: inline-flex; vertical-align: middle; }
  img { display: block; width: var(--comdex-logo-width, 128px); max-width: 100%; height: auto; }
  .light-surface { background: #10131f; border-radius: 7px; padding: 8px 10px; }
</style>
