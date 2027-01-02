import type { Ai, D1Database } from '@cloudflare/workers-types'

declare global {
	interface Env {
		DB: D1Database
		AI: Ai
		GEMINI_API_KEY: string
		TURNSTILE_SECRET_KEY: string
		// Optional: opens the site from outside Australia, see hooks.server.ts
		DEMO_PASS?: string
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
