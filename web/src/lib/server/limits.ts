import type { D1Database } from '@cloudflare/workers-types'

const VISITOR_LIMIT = 10
// Caps total Gemini use, whatever the number of visitors
const SITE_LIMIT = 200
const SITE_KEY = 'site'

const today = () => new Date().toISOString().slice(0, 10)

// An IPv6 user usually controls a whole /64, so count by its prefix
function visitorKey(ip: string) {
	if (!ip.includes(':')) return ip
	const [head, tail] = ip.split('::').map((s) => s.split(':').filter(Boolean))
	const groups = tail ? [...head, ...Array(8 - head.length - tail.length).fill('0'), ...tail] : head
	return groups
		.slice(0, 4)
		.map((g) => parseInt(g, 16).toString(16))
		.join(':')
}

export async function getRemaining(db: D1Database, ip: string) {
	const count = await db
		.prepare('SELECT count FROM llm_usage WHERE key = ? AND date = ?')
		.bind(visitorKey(ip), today())
		.first<number>('count')
	return Math.max(0, VISITOR_LIMIT - (count ?? 0))
}

// Counts and checks in one statement, so parallel requests can't pass the limit
async function take(db: D1Database, key: string, limit: number) {
	return db
		.prepare(
			`INSERT INTO llm_usage (key, date, count) VALUES (?1, ?2, 1)
			ON CONFLICT (key, date) DO UPDATE SET count = llm_usage.count + 1
			WHERE llm_usage.count < ?3
			RETURNING count`
		)
		.bind(key, today(), limit)
		.first<number>('count')
}

export async function takeMessage(db: D1Database, ip: string) {
	const used = await take(db, visitorKey(ip), VISITOR_LIMIT)
	if (used === null) return { error: 'You have reached the daily message limit.' }

	if ((await take(db, SITE_KEY, SITE_LIMIT)) === null)
		return { error: 'This demo has reached its daily limit. Please try again tomorrow.' }

	await db.prepare('DELETE FROM llm_usage WHERE date < ?').bind(today()).run()

	return { remaining: VISITOR_LIMIT - used }
}
