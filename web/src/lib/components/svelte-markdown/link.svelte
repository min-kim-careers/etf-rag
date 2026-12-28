<script lang="ts">
	import type { Snippet } from 'svelte'

	let { href, children }: { href?: string; children?: Snippet } = $props()
</script>

<!-- Blocks links such as javascript: -->
{#if href && /^https?:\/\//i.test(href)}
	<a {href} target="_blank" rel="noreferrer nofollow">{@render children?.()}</a>
{:else}
	{@render children?.()}
{/if}
