import type { D1Database } from '@cloudflare/workers-types'
import { Buffer } from 'node:buffer'

// Must match the model used by api/app/product/export_d1.py
const WORKERS_AI_MODEL = '@cf/baai/bge-m3'
const OLLAMA_MODEL = 'bge-m3'

type Index = { month: string; ids: number[]; vectors: Int8Array[]; norms: number[] }

// Kept in memory between requests, and reloaded when a new report is loaded
let index: Index | undefined

async function embed(text: string, env: Env): Promise<number[]> {
	if (env.OLLAMA_URL) {
		const res = await fetch(`${env.OLLAMA_URL}/v1/embeddings`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ model: OLLAMA_MODEL, input: text })
		})
		if (!res.ok) throw new Error(`Ollama returned ${res.status}`)
		const { data } = (await res.json()) as { data: { embedding: number[] }[] }
		return data[0].embedding
	}

	const { data } = (await env.AI.run(WORKERS_AI_MODEL, { text: [text] })) as { data: number[][] }
	return data[0]
}

export const getReportMonth = (db: D1Database) =>
	db.prepare(`SELECT value FROM meta WHERE key = 'report_month'`).first<string>('value')

async function loadIndex(db: D1Database): Promise<Index> {
	const month = (await getReportMonth(db)) ?? ''
	if (index?.month === month) return index

	const { results } = await db
		.prepare('SELECT id, embedding FROM products')
		.all<{ id: number; embedding: string }>()
	const vectors = results.map((r) => new Int8Array(Buffer.from(r.embedding, 'base64')))

	index = {
		month,
		ids: results.map((r) => r.id),
		vectors,
		norms: vectors.map((v) => Math.sqrt(dot(v, v)))
	}
	return index
}

function dot(a: ArrayLike<number>, b: ArrayLike<number>) {
	let sum = 0
	for (let i = 0; i < a.length; i++) sum += a[i] * b[i]
	return sum
}

/** Ids of the funds closest to the text by cosine similarity, best first. */
export async function searchFunds(text: string, limit: number, env: Env): Promise<number[]> {
	const [query, { ids, vectors, norms }] = await Promise.all([embed(text, env), loadIndex(env.DB)])

	return ids
		.map((id, i) => ({ id, score: dot(vectors[i], query) / norms[i] }))
		.sort((a, b) => b.score - a.score)
		.slice(0, limit)
		.map(({ id }) => id)
}
