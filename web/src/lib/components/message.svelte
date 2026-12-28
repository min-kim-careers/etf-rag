<script lang="ts">
	import Link from '$lib/components/svelte-markdown/link.svelte'
	import TableCell from '$lib/components/svelte-markdown/table-cell.svelte'
	import Table from '$lib/components/svelte-markdown/table.svelte'
	import type { Message } from '$lib/types/message'
	import SvelteMarkdown, { allowHtmlOnly } from '@humanspeak/svelte-markdown'

	let { message }: { message: Message } = $props()

	// The answer is untrusted, so images and HTML other than line breaks are not rendered
	const renderers = {
		table: Table,
		tablecell: TableCell,
		link: Link,
		image: null,
		html: allowHtmlOnly(['br'])
	}
</script>

{#if message.role === 'user'}
	<div
		class="ml-auto max-w-[85%] rounded-2xl rounded-br-sm bg-primary px-4 py-2 break-words whitespace-pre-wrap text-primary-foreground"
	>
		{message.content}
	</div>
{:else}
	<div
		class="min-w-0 leading-7 break-words [&_a]:underline [&_h1]:text-lg [&_h1]:font-semibold [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:font-semibold [&_li]:my-1 [&_ol]:list-decimal [&_ol]:pl-6 [&_ul]:list-disc [&_ul]:pl-6 [&>*+*]:mt-4"
	>
		<SvelteMarkdown source={message.content} {renderers} />
	</div>
{/if}
