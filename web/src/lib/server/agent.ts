import type { Message } from '$lib/types/message'
import { runTool, TOOL_DECLARATIONS } from './tools'

const MODEL = 'gemini-3.5-flash-lite'
const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:streamGenerateContent?alt=sse`
const MAX_STEPS = 5

const SYSTEM_PROMPT = `You are an ETF research assistant for funds listed on the ASX.
- When asked to list, find or compare ETFs, call the tools immediately. Never ask clarifying questions first.
- Only state fund facts and numbers that the tools returned. If they returned nothing useful, say so.
- To find a fund similar to another one, look that fund up first, then search for its characteristics.
- mer_pa, returns, historical_distribution_yield and spread are percentages. fum_m is in A$ million.
- Show lists of funds as Markdown tables with readable column names.
- Give general information, not personal financial advice. Politely decline questions unrelated to ETFs.`

type Part = {
	text?: string
	thought?: boolean
	thoughtSignature?: string
	functionCall?: { id?: string; name: string; args?: Record<string, unknown> }
	functionResponse?: { id?: string; name: string; response: object }
}
type Content = { role: 'user' | 'model'; parts: Part[] }

async function* generate(contents: Content[], allowTools: boolean, env: Env, signal: AbortSignal) {
	const res = await fetch(API_URL, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
		body: JSON.stringify({
			systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
			contents,
			tools: [{ functionDeclarations: TOOL_DECLARATIONS }],
			toolConfig: { functionCallingConfig: { mode: allowTools ? 'AUTO' : 'NONE' } },
			generationConfig: { maxOutputTokens: 4096 }
		}),
		signal
	})
	if (!res.ok || !res.body)
		throw new Error(`Gemini returned ${res.status}: ${(await res.text()).slice(0, 500)}`)

	const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
	let buffer = ''
	let finishReason: string | undefined
	while (true) {
		const { value, done } = await reader.read()
		buffer += done ? '\n' : value
		const lines = buffer.split('\n')
		buffer = lines.pop() ?? ''
		for (const line of lines) {
			if (!line.startsWith('data:')) continue
			const { error, candidates } = JSON.parse(line.slice(5))
			if (error) throw new Error(`Gemini failed mid-answer: ${JSON.stringify(error).slice(0, 500)}`)
			finishReason = candidates?.[0]?.finishReason ?? finishReason
			const parts: Part[] = candidates?.[0]?.content?.parts ?? []
			yield* parts
		}
		if (done) break
	}
	// Without this check, a cut-off answer looks finished
	if (finishReason !== 'STOP')
		throw new Error(`Gemini stopped early: ${finishReason ?? 'no reason given'}`)
}

/** Streams the answer, running tools until the model stops asking for them. */
export async function* runAgent(messages: Message[], env: Env, signal: AbortSignal) {
	const contents: Content[] = messages.map(({ role, content }) => ({
		role: role === 'user' ? 'user' : 'model',
		parts: [{ text: content }]
	}))

	for (let step = 1; step <= MAX_STEPS; step++) {
		// Parts go back unchanged because they can carry thought signatures
		const parts: Part[] = []
		for await (const part of generate(contents, step < MAX_STEPS, env, signal)) {
			parts.push(part)
			if (part.text && !part.thought) yield part.text
		}

		const calls = parts.flatMap((p) => p.functionCall ?? [])
		if (!calls.length) return

		contents.push(
			{ role: 'model', parts },
			{
				role: 'user',
				parts: await Promise.all(
					calls.map(async ({ id, name, args }) => ({
						functionResponse: { id, name, response: await runTool(name, args ?? {}, env) }
					}))
				)
			}
		)
	}
}
