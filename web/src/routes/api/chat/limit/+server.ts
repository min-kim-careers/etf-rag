import { getRemaining } from '$lib/server/limits'
import { getReportMonth } from '$lib/server/search'
import { json } from '@sveltejs/kit'

export const GET = async ({ platform, getClientAddress }) => {
	const { DB } = platform!.env
	const [remaining, reportMonth] = await Promise.all([
		getRemaining(DB, getClientAddress()),
		getReportMonth(DB)
	])
	return json({ remaining, reportMonth }, { headers: { 'Cache-Control': 'no-store' } })
}
