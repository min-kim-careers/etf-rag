<script lang="ts">
	import favicon from '$lib/assets/favicon.svg'
	import { APP_DATA } from '$lib/constants/app-data'
	import { Toaster } from '$lib/shadcn/components/ui/sonner'
	import { ModeWatcher } from 'mode-watcher'
	import '$src/app.css'

	let { children } = $props()
</script>

<svelte:head>
	<title>{APP_DATA.title}</title>
	<meta name="description" content={APP_DATA.description} />
	<link rel="icon" href={favicon} />
</svelte:head>

<ModeWatcher />

{@render children?.()}

<Toaster position="top-center" />
