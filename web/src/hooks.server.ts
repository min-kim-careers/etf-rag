import { dev } from '$app/environment'

// Cloudflare adds the visitor's country to each request. Unknown countries and Tor are refused too.
export const handle = async ({ event, resolve }) => {
	if (!dev && event.platform?.cf?.country !== 'AU') {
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
