<script lang="ts">
	import { APP_DATA } from '$lib/constants/app-data'
	import { Badge } from '$lib/shadcn/components/ui/badge'
	import { Button } from '$lib/shadcn/components/ui/button'
	import ChartLine from '@lucide/svelte/icons/chart-line'
	import CodeXml from '@lucide/svelte/icons/code-xml'
	import Moon from '@lucide/svelte/icons/moon'
	import SquarePen from '@lucide/svelte/icons/square-pen'
	import Sun from '@lucide/svelte/icons/sun'
	import { toggleMode } from 'mode-watcher'

	type Props = { reportMonth?: string; canClear: boolean; onclear: () => void }
	let { reportMonth, canClear, onclear }: Props = $props()
</script>

<header class="flex h-14 shrink-0 items-center justify-between gap-2 border-b px-4">
	<div class="flex items-center gap-2">
		<div class="flex size-7 items-center justify-center rounded-md bg-primary">
			<ChartLine class="size-4 text-primary-foreground" />
		</div>
		<h1 class="font-semibold">{APP_DATA.title}</h1>
		{#if reportMonth}
			<Badge variant="secondary">
				<span class="hidden sm:inline">ASX data:</span>
				{reportMonth}
			</Badge>
		{/if}
	</div>

	<div class="flex items-center gap-1">
		<Button variant="ghost" onclick={onclear} disabled={!canClear} aria-label="New chat">
			<SquarePen />
			<span class="hidden sm:inline">New chat</span>
		</Button>
		<Button
			variant="ghost"
			href={APP_DATA.repo}
			target="_blank"
			rel="noreferrer"
			aria-label="Source code"
		>
			<CodeXml />
			<span class="hidden sm:inline">Source code</span>
		</Button>
		<Button variant="ghost" size="icon" onclick={toggleMode} aria-label="Switch theme">
			<Sun class="dark:hidden" />
			<Moon class="hidden dark:block" />
		</Button>
	</div>
</header>
