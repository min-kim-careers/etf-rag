import { dev } from '$app/environment'

// Cloudflare adds the visitor's country and address to each request. Unknown countries and Tor are refused too.
// ALLOWED_IP is a secret: one address that gets in from anywhere (pnpm allow-ip, pnpm block-ip).
export const handle = async ({ event, resolve }) => {
	const { cf, env } = event.platform ?? {}
	const allowed =
		env?.ALLOWED_IP && event.request.headers.get('CF-Connecting-IP') === env.ALLOWED_IP
	if (!dev && cf?.country !== 'AU' && !allowed) {
		return new Response('This demo is only available in Australia.', {
			status: 403,
			headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }
		})
	}
	const response = await resolve(event)
	// _headers only covers static files
	response.headers.set('X-Frame-Options', 'DENY')
	response.headers.set('X-Content-Type-Options', 'nosniff')
	response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')
	return response
}
