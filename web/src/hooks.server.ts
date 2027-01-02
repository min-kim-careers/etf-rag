import { dev } from '$app/environment'

// Cloudflare adds the visitor's country to each request. Unknown countries and Tor are refused too.
// A link with ?key= and the DEMO_PASS secret lets a browser in from anywhere, for a year.
export const handle = async ({ event, resolve }) => {
	const pass = event.platform?.env?.DEMO_PASS
	if (pass && event.url.searchParams.get('key') === pass) {
		return new Response(null, {
			status: 302,
			headers: {
				Location: '/',
				'Set-Cookie': `pass=${pass}; Path=/; Max-Age=31536000; HttpOnly; Secure; SameSite=Lax`,
				'Cache-Control': 'no-store'
			}
		})
	}
	const cookies = (event.request.headers.get('Cookie') ?? '').split('; ')
	const mine = pass && cookies.includes(`pass=${pass}`)
	if (!dev && event.platform?.cf?.country !== 'AU' && !mine) {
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
