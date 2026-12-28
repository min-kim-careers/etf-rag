import { APP_DATA } from '$lib/constants/app-data'

const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
const FAILED = 'The bot check failed. Please refresh the page and try again.'

type Turnstile = {
	render: (el: HTMLElement, options: Record<string, unknown>) => string
	reset: (id: string) => void
}

const loadScript = () =>
	new Promise<Turnstile>((resolve, reject) => {
		const script = document.createElement('script')
		script.src = SCRIPT_URL
		script.onload = () => resolve((window as any).turnstile)
		script.onerror = () =>
			reject(new Error('The bot check was blocked. Please allow it and refresh.'))
		document.head.append(script)
	})

/** Checks the visitor when the page loads and after each message. The widget only shows if they must click it. */
export function createTurnstile(el: HTMLElement) {
	let token: string | undefined
	let failed = false
	let waiting: { resolve: (token: string) => void; reject: (err: Error) => void } | undefined

	const ready = loadScript().then((turnstile) => {
		const fail = () => {
			failed = true
			waiting?.reject(new Error(FAILED))
			waiting = undefined
		}
		const id = turnstile.render(el, {
			sitekey: APP_DATA.turnstileSiteKey,
			appearance: 'interaction-only',
			callback: (newToken: string) => {
				failed = false
				token = newToken
				if (waiting) {
					waiting.resolve(takeToken())
					waiting = undefined
				}
			},
			'expired-callback': () => (token = undefined),
			'error-callback': fail,
			'timeout-callback': fail,
			'unsupported-callback': fail
		})

		// A token only works once, so start getting the next one
		function takeToken() {
			const taken = token!
			token = undefined
			setTimeout(() => turnstile.reset(id))
			return taken
		}

		return { takeToken, retry: () => turnstile.reset(id) }
	})
	// Reported when a token is requested
	ready.catch(() => {})

	return async function getToken() {
		const { takeToken, retry } = await ready
		if (token) return takeToken()

		return new Promise<string>((resolve, reject) => {
			waiting = { resolve, reject }
			if (failed) retry()
		})
	}
}
