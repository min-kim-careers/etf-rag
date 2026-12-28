const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'

/** Checks a Turnstile token. Each token works once, and any failure counts as a bot. */
export async function isHuman(token: unknown, ip: string, hostname: string, env: Env) {
	if (typeof token !== 'string' || !token || token.length > 2048) return false

	try {
		const res = await fetch(VERIFY_URL, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ secret: env.TURNSTILE_SECRET_KEY, response: token, remoteip: ip }),
			signal: AbortSignal.timeout(10_000)
		})
		const result = (await res.json()) as {
			success: boolean
			hostname?: string
			'error-codes'?: string[]
		}
		if (!result.success) console.warn('Turnstile rejected a token:', result['error-codes'])
		return result.success === true && result.hostname === hostname
	} catch (err) {
		console.error('Turnstile check failed:', err)
		return false
	}
}
