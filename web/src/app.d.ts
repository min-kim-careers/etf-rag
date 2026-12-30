import type { Ai, D1Database } from '@cloudflare/workers-types'

declare global {
	interface Env {
		DB: D1Database
		AI: Ai
		GEMINI_API_KEY: string
		TURNSTILE_SECRET_KEY: string
		// One address let in from outside Australia. Unset = nobody
		ALLOWED_IP?: string
		// Local development only: use Ollama instead of Workers AI
		OLLAMA_URL?: string
	}

	namespace App {
		interface Platform {
			env: Env
			cf?: { country?: string }
		}
	}
}

export {}
