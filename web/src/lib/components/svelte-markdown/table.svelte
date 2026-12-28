<script lang="ts">
	import { Button } from '$lib/shadcn/components/ui/button'
	import * as Dialog from '$lib/shadcn/components/ui/dialog'
	import * as Table from '$lib/shadcn/components/ui/table'
	import Maximize2 from '@lucide/svelte/icons/maximize-2'
	import type { Snippet } from 'svelte'

	let { children }: { children?: Snippet } = $props()

	let expanded = $state(false)
</script>

{#snippet table()}
	<Table.Root
		class="[&_tbody_tr]:border-b [&_tbody_tr:hover]:bg-muted/50 [&_tbody_tr:last-child]:border-0 [&_td:nth-child(2)]:min-w-44 [&_thead]:bg-muted/50 [&_thead_tr]:border-b"
	>
		{@render children?.()}
	</Table.Root>
{/snippet}

<div>
	<div class="overflow-hidden rounded-lg border">{@render table()}</div>
	<Button variant="ghost" size="sm" class="mt-1" onclick={() => (expanded = true)}>
		<Maximize2 /> Expand table
	</Button>
</div>

<Dialog.Root bind:open={expanded}>
	<Dialog.Content class="sm:max-w-[min(72rem,calc(100vw-2rem))]">
		<Dialog.Header>
			<Dialog.Title>Funds</Dialog.Title>
			<Dialog.Description>Figures come from the ASX monthly report.</Dialog.Description>
		</Dialog.Header>
		<div class="max-h-[70dvh] min-w-0 overflow-auto rounded-lg border">{@render table()}</div>
	</Dialog.Content>
</Dialog.Root>
