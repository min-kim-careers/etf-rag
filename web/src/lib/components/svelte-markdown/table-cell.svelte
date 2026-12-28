<script lang="ts">
	import * as Table from '$lib/shadcn/components/ui/table'
	import type { Snippet } from 'svelte'

	type Props = { header: boolean; align?: string | null; children?: Snippet }
	let { header, align, children }: Props = $props()

	const style = $derived(align ? `text-align: ${align}` : undefined)
</script>

{#if header}
	<Table.Head class="px-3" {style}>{@render children?.()}</Table.Head>
{:else}
	<Table.Cell class="px-3 whitespace-normal tabular-nums" {style}>{@render children?.()}</Table.Cell
	>
{/if}
