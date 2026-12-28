import { runAgent } from '$lib/server/agent'
import { takeMessage } from '$lib/server/limits'
import { isHuman } from '$lib/server/turnstile'
import type { Message } from '$lib/types/message'
import { json } from '@sveltejs/kit'

const MAX_HISTORY = 10
const MAX_QUESTION_LENGTH = 1000
const MAX_MESSAGE_LENGTH = 6000
const MAX_BODY_BYTES = 256 * 1024
const TIMEOUT = 60_000

/** Reads JSON, but stops early if the body is too large. */
async function readBody(request: Request): Promise<any> {
	if (!request.body) return null

	const decoder = new TextDecoder()
	const reader = request.body.getReader()
	let text = ''
	let size = 0
	while (true) {
		const { value, done } = await reader.read()
		if (done) break
		size += value.length
		if (size > MAX_BODY_BYTES) {
			await reader.cancel()
			return null
		}
		text += decoder.decode(value, { stream: true })
	}
	return JSON.parse(text + decoder.decode())
}

function parseMessages(body: any): Message[] | null {
	const messages = body?.messages
	if (!Array.isArray(messages)) return null

	const recent: Message[] = messages
		.filter(
			(m) =>
				['user', 'assistant'].includes(m?.role) && typeof m.content === 'string' && m.content.trim()
		)
		.slice(-MAX_HISTORY)
		.map(({ role, content }) => ({ role, content: content.slice(0, MAX_MESSAGE_LENGTH) }))

	// Gemini expects the conversation to start with the user
	const start = recent.findIndex((m) => m.role === 'user')
	const last = recent.at(-1)
	if (start < 0 || last?.role !== 'user') return null
	return last.content.length > MAX_QUESTION_LENGTH ? null : recent.slice(start)
}

export const POST = async ({ request, url, platform, getClientAddress }) => {
	const { env } = platform!

	const ip = getClientAddress()

	const body = await readBody(request).catch(() => null)
	const messages = parseMessages(body)
	if (!messages) return json({ error: 'Please send a shorter question.' }, { status: 400 })

	if (!(await isHuman(body.token, ip, url.hostname, env)))
		return json({ error: 'The bot check failed. Please try again.' }, { status: 403 })

	const { error, remaining } = await takeMessage(env.DB, ip)
	if (error) return json({ error }, { status: 429 })

	const abort = new AbortController()
	const signal = AbortSignal.any([abort.signal, AbortSignal.timeout(TIMEOUT)])
	const answer = runAgent(messages, env, signal)

	// Wait for the first text, so that early failures return an error status
	let next: IteratorResult<string, void>
	try {
		next = await answer.next()
		if (next.done) throw new Error('Empty answer')
	} catch (err) {
		console.error(err)
		return json({ error: 'The AI model is busy. Please try again shortly.' }, { status: 502 })
	}

	const encoder = new TextEncoder()
	const stream = new ReadableStream<Uint8Array>({
		async pull(controller) {
			try {
				if (next.done) return controller.close()
				controller.enqueue(encoder.encode(next.value))
				next = await answer.next()
			} catch (err) {
				console.error(err)
				controller.error(err)
			}
		},
		cancel() {
			abort.abort()
		}
	})

	return new Response(stream, {
		headers: {
			'Content-Type': 'text/plain; charset=utf-8',
			// Stops compression from holding back the stream
			'Content-Encoding': 'identity',
			'Cache-Control': 'no-store',
			'X-Remaining': String(remaining)
		}
	})
}
