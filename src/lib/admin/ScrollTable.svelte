<script lang="ts">
  import type { Snippet } from 'svelte'
  let { label, class: classes = '', children }: { label: string; class?: string; children: Snippet } = $props()
</script>
<!-- svelte-ignore a11y_no_noninteractive_tabindex (Keyboard users can scroll wide tables.) -->
<div class={'admin-table ' + classes} role="region" aria-label={label} tabindex="0"><table>{@render children()}</table></div>

