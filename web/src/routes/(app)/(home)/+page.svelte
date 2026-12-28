<script lang="ts">
	import Header from '$lib/components/header.svelte'
	import MessageBubble from '$lib/components/message.svelte'
	import TypingIndicator from '$lib/components/typing-indicator.svelte'
	import { APP_DATA } from '$lib/constants/app-data'
	import { createTurnstile } from '$lib/helpers/turnstile'
	import * as Alert from '$lib/shadcn/components/ui/alert'
	import { Button } from '$lib/shadcn/components/ui/button'
	import { Textarea } from '$lib/shadcn/components/ui/textarea'
	import type { Message } from '$lib/types/message'
	import ArrowUp from '@lucide/svelte/icons/arrow-up'
	import CircleAlert from '@lucide/svelte/icons/circle-alert'
	import { onMount, tick } from 'svelte'

	const messagesKey = 'messages'
	// The server ignores anything older
	const MAX_HISTORY = 10

	const examples = [
		'Low-cost global ETFs under 0.2% MER',
		'Something like VAS but with a higher yield',
		'Which Asian ETFs have the most FUM?',
		'Compare NDQ and IVV'
	]

	let messages = $state<Message[]>([])
	let remaining = $state<number>()
	let reportMonth = $state<string>()

	let responding = $state(false)
	let thinking = $state(false)
	let error = $state('')

	let input = $state('')
	let inputEl = $state<HTMLTextAreaElement | null>(null)
	let messagePaneEl: HTMLElement
	let turnstileEl: HTMLDivElement
	let getToken: () => Promise<string>

	function goToBottom() {
		messagePaneEl.scrollTop = messagePaneEl.scrollHeight
	}

	onMount(async () => {
		getToken = createTurnstile(turnstileEl)

		try {
			const saved: Message[] = JSON.parse(localStorage.getItem(messagesKey) ?? '[]')
			// Skip histories that only hold the old greeting
			if (saved.some((m) => m.role === 'user')) messages = saved
		} catch {
			localStorage.removeItem(messagesKey)
		}
		await tick()
		goToBottom()

		const res = await fetch('/api/chat/limit')
		if (res.ok) ({ remaining, reportMonth } = await res.json())
	})

	async function send(question: string) {
		if (!question.trim() || responding) return

		// A failed question is replaced by the next one
		if (error) messages.pop()
		error = ''
		messages.push({ role: 'user', content: question })
		input = ''
		responding = true
		thinking = true
		await tick()
		goToBottom()

		try {
			const res = await fetch('/api/chat/stream', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ messages: messages.slice(-MAX_HISTORY), token: await getToken() })
			})
			if (!res.ok || !res.body) {
				const body = await res.json().catch(() => null)
				throw new Error(body?.error)
			}
			remaining = Number(res.headers.get('X-Remaining'))

			messages.push({ role: 'assistant', content: '' })
			thinking = false

			const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
			while (true) {
				const { value, done } = await reader.read()
				if (done) break
				const atBottom =
					messagePaneEl.scrollHeight - messagePaneEl.scrollTop - messagePaneEl.clientHeight < 80
				messages[messages.length - 1].content += value
				await tick()
				if (atBottom) goToBottom()
			}
		} catch (e: any) {
			if (messages[messages.length - 1].role === 'assistant') {
				messages.pop()
				error = 'The answer was cut off. Please try again.'
			} else error = e?.message || 'Something went wrong.'
		}

		if (!error) localStorage.setItem(messagesKey, JSON.stringify(messages))
		thinking = false
		responding = false
		await tick()
		if (error) goToBottom()
		inputEl?.focus()
	}

	function clear() {
		messages = []
		error = ''
		localStorage.removeItem(messagesKey)
	}
</script>

<div class="flex h-dvh flex-col">
	<Header {reportMonth} canClear={messages.length > 0 && !responding} onclear={clear} />

	<main bind:this={messagePaneEl} class="min-h-0 flex-1 overflow-y-auto">
		<div class="mx-auto flex min-h-full max-w-4xl flex-col gap-6 px-4 py-6">
			{#if !messages.length}
				<div class="m-auto flex w-full max-w-2xl flex-col items-center gap-8 text-center">
					<div class="space-y-2">
						<h2 class="text-2xl font-semibold tracking-tight sm:text-3xl">Research ASX ETFs</h2>
						<p class="text-muted-foreground">{APP_DATA.description}</p>
					</div>
					<div class="grid w-full gap-2 sm:grid-cols-2">
						{#each examples as example}
							<Button
								variant="outline"
								class="h-auto justify-start px-4 py-3 text-left whitespace-normal"
								onclick={() => send(example)}>{example}</Button
							>
						{/each}
					</div>
				</div>
			{/if}

			{#each messages as message}
				{#if message.content}
					<MessageBubble {message} />
				{/if}
			{/each}

			{#if thinking}
				<TypingIndicator />
			{/if}

			{#if error}
				<Alert.Root variant="destructive">
					<CircleAlert />
					<Alert.Title>No answer</Alert.Title>
					<Alert.Description>
						<p>{error}</p>
						<Button
							variant="outline"
							size="sm"
							class="mt-2"
							onclick={() => send(messages[messages.length - 1].content)}>Try again</Button
						>
					</Alert.Description>
				</Alert.Root>
			{/if}
		</div>
	</main>

	<footer class="mx-auto w-full max-w-4xl shrink-0 space-y-2 px-4 pb-3">
		<div bind:this={turnstileEl} class="flex justify-center"></div>

		<form
			class="relative"
			onsubmit={(e) => {
				e.preventDefault()
				send(input)
			}}
		>
			<Textarea
				bind:value={input}
				bind:ref={inputEl}
				rows={1}
				maxlength={1000}
				disabled={responding}
				aria-label="Your question"
				placeholder={responding ? 'Answering…' : 'Ask about ASX ETFs'}
				class="max-h-40 min-h-12 resize-none rounded-xl py-3 pr-14 pl-4"
				onkeydown={(e) => {
					if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
						e.preventDefault()
						send(input)
					}
				}}
			/>
			<Button
				type="submit"
				size="icon"
				class="absolute right-2 bottom-2"
				disabled={responding || !input.trim()}
				aria-label="Send"><ArrowUp /></Button
			>
		</form>

		<p class="text-center text-xs text-muted-foreground">
			General information, not financial advice.{#if remaining !== undefined}
				{' '}{remaining} {remaining === 1 ? 'message' : 'messages'} left today.{/if}
		</p>
	</footer>
</div>
