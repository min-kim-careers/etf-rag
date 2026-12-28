import { PRODUCT_CATEGORIES } from '$lib/constants/product-categories'
import { PRODUCT_REGIONS } from '$lib/constants/product-regions'
import { searchFunds } from './search'

const COLUMNS = [
	'asx_code',
	'fund_name',
	'issuer',
	'category',
	'region',
	'mer_pa',
	'fum_m',
	'1_year_total_return',
	'3_year_total_return_ann',
	'5_year_total_return_ann',
	'historical_distribution_yield',
	'spread'
]
const SELECT = COLUMNS.map((c) => `"${c}"`).join(', ')

const SORTABLE = [
	'mer_pa',
	'fum_m',
	'1_year_total_return',
	'3_year_total_return_ann',
	'5_year_total_return_ann',
	'historical_distribution_yield'
]
const REGIONS = Object.keys(PRODUCT_REGIONS)
const CATEGORIES = Object.keys(PRODUCT_CATEGORIES)
const DEFAULT_LIMIT = 10
const MAX_LIMIT = 50

type Args = Record<string, unknown>
type Row = Record<string, string | number | null>

const LIMIT_SCHEMA = { type: 'integer', description: `1 to ${MAX_LIMIT}, default ${DEFAULT_LIMIT}` }

export const TOOL_DECLARATIONS = [
	{
		name: 'get_products_by_filter',
		description:
			'Filter and sort ETFs by exact criteria. Use for queries like "US ETFs", "ETFs under 0.2% MER" or "largest Asian ETFs", and to look up one fund by its ASX code.',
		parameters: {
			type: 'object',
			properties: {
				asx_code: { type: 'string' },
				region: { type: 'string', enum: REGIONS },
				category: { type: 'string', enum: CATEGORIES },
				mer_pa_max: { type: 'number', description: 'Maximum MER, in % a year' },
				fum_m_min: { type: 'number', description: 'Minimum funds under management, in A$ million' },
				order_by: { type: 'string', enum: SORTABLE },
				order_dir: { type: 'string', enum: ['asc', 'desc'] },
				limit: LIMIT_SCHEMA
			}
		}
	},
	{
		name: 'get_products_by_semantics',
		description:
			'Find ETFs by meaning. Use when the query is descriptive and exact filters cannot answer it, such as a theme or "something like VAS".',
		parameters: {
			type: 'object',
			properties: {
				text: { type: 'string', description: 'What the fund should be like' },
				limit: LIMIT_SCHEMA
			},
			required: ['text']
		}
	}
]

const getLimit = ({ limit }: Args) =>
	Math.min(MAX_LIMIT, Math.max(1, Math.trunc(Number(limit)) || DEFAULT_LIMIT))

const round = (row: Row) =>
	Object.fromEntries(
		Object.entries(row).map(([k, v]) => [k, typeof v === 'number' ? Number(v.toFixed(3)) : v])
	)

async function getProductsByFilter(args: Args, env: Env) {
	const where: string[] = []
	const values: (string | number)[] = []
	const add = (condition: string, value: string | number) => {
		where.push(condition)
		values.push(value)
	}

	if (args.asx_code) add('asx_code = ?', String(args.asx_code).toUpperCase())
	if (REGIONS.includes(args.region as string)) add('region = ?', args.region as string)
	if (CATEGORIES.includes(args.category as string)) add('category = ?', args.category as string)
	const merMax = parseFloat(String(args.mer_pa_max))
	if (Number.isFinite(merMax)) add('mer_pa <= ?', merMax)
	const fumMin = parseFloat(String(args.fum_m_min))
	if (Number.isFinite(fumMin)) add('fum_m >= ?', fumMin)

	const orderBy = SORTABLE.includes(args.order_by as string) ? args.order_by : 'fum_m'
	const direction = args.order_dir === 'asc' ? 'ASC' : 'DESC'

	const { results } = await env.DB.prepare(
		`SELECT ${SELECT} FROM products
		${where.length ? `WHERE ${where.join(' AND ')}` : ''}
		ORDER BY "${orderBy}" ${direction} NULLS LAST
		LIMIT ?`
	)
		.bind(...values, getLimit(args))
		.all<Row>()
	return results
}

async function getProductsBySemantics(args: Args, env: Env) {
	const ids = await searchFunds(String(args.text ?? '').slice(0, 500), getLimit(args), env)
	const { results } = await env.DB.prepare(
		`SELECT id, ${SELECT} FROM products WHERE id IN (${ids.map(() => '?').join(', ')})`
	)
		.bind(...ids)
		.all<Row>()
	return results
		.sort((a, b) => ids.indexOf(a.id as number) - ids.indexOf(b.id as number))
		.map(({ id, ...row }) => row)
}

export async function runTool(name: string, args: Args, env: Env) {
	switch (name) {
		case 'get_products_by_filter':
			return { funds: (await getProductsByFilter(args, env)).map(round) }
		case 'get_products_by_semantics':
			return { funds: (await getProductsBySemantics(args, env)).map(round) }
		default:
			return { error: `Unknown tool: ${name}` }
	}
}
