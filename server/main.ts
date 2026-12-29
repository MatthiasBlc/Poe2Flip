// API locale + import automatique de chaque nouvelle heure.
import { createServer, type IncomingMessage } from 'node:http'
import { BOSS_ITEMS } from '../src/lib/bossRuns'
import { MECHANICS } from '../src/lib/mechanics'
import { watch } from './collect'
import { migrate, pool } from './db'
import { queryMarket } from './market'
import { uniquePrices } from './uniques'
import { itemValues } from './values'

const PORT = Number(process.env.PORT ?? 8787)
const HOUR_MS = 3_600_000

class BadRequest extends Error {}

async function lastHour(league: string): Promise<Date> {
  const { rows } = await pool.query<{ hour: Date | null }>(
    `SELECT max(hour) AS hour FROM market_hours
     WHERE league_id = (SELECT id FROM leagues WHERE name = $1)`,
    [league],
  )
  if (!rows[0].hour) throw new BadRequest(`Aucune donnée pour la ligue « ${league} »`)
  return rows[0].hour
}

// Les données ne changent qu'une fois par heure : une entrée par vue et par ligue suffit.
const cache = new Map<string, { hour: number; body: Promise<unknown> }>()

async function hourly(
  view: string, league: string, load: (hour: Date) => Promise<object>,
): Promise<unknown> {
  const hour = await lastHour(league)
  const key = `${view}|${league}`
  const hit = cache.get(key)
  if (hit?.hour === hour.getTime()) return hit.body
  const body = load(hour).then((data) => ({ hour, ...data }))
  body.catch(() => cache.delete(key))
  cache.set(key, { hour: hour.getTime(), body })
  return body
}

const venues = (league: string) => hourly('venues', league, async (hour) => ({
  items: await queryMarket(['venues.sql', 'venues-live.sql'], {
    league, share: 0.1, since: new Date(hour.getTime() - 11 * HOUR_MS),
  }),
}))

// 15 h : les 3 h du signal et les 12 h d'avant, qui écartent les pics de prix.
const flips = (league: string) => hourly('flips', league, async (hour) => ({
  items: await queryMarket(['flips.sql', 'flips-live.sql'], {
    league, share: 0.1, since: new Date(hour.getTime() - 14 * HOUR_MS),
  }),
}))

const values = (league: string) => hourly('values', league, (hour) => itemValues(league, hour))

// Sept tranches de 24 h : assez pour lisser les prix et voir s'ils sont stables.
const LOOT = new Set([...MECHANICS.flatMap((m) => m.items), ...BOSS_ITEMS])
const loot = (league: string) => hourly('loot', league, async (hour) => ({
  items: (await queryMarket<{ name: string }>(['loot.sql'], {
    league, share: 0.1, since: new Date(hour.getTime() - 167 * HOUR_MS),
  })).filter((r) => LOOT.has(r.name)),
}))

async function leagues(): Promise<unknown> {
  const { rows } = await pool.query(
    `SELECT l.name FROM market_hours m JOIN leagues l ON l.id = m.league_id
     WHERE hour > (SELECT max(hour) FROM digests) - interval '24 hours' AND vol_a > 0
     GROUP BY l.name ORDER BY count(*) DESC`,
  )
  return rows.map((r) => r.name)
}

const ORDERS = `
  SELECT o.id, o.created_at AS "createdAt", o.side, i.name AS item, h.name AS hub,
         o.item_qty AS "itemQty", o.hub_qty AS "hubQty", o.gold, o.ref_rate AS "refRate"
  FROM orders o JOIN items i ON i.id = o.item_id JOIN items h ON h.id = o.hub_id
  JOIN leagues l ON l.id = o.league_id`

async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  // Exiger du JSON empêche un autre site web de poster ici depuis le navigateur.
  if (!req.headers['content-type']?.startsWith('application/json')) throw new BadRequest('JSON attendu')
  let text = ''
  for await (const chunk of req) {
    text += chunk
    if (text.length > 10_000) throw new BadRequest('Requête trop longue')
  }
  try {
    const body: unknown = JSON.parse(text)
    if (body && typeof body === 'object') return body as Record<string, unknown>
  } catch { /* même erreur que ci-dessous */ }
  throw new BadRequest('JSON invalide')
}

async function addOrder(b: Record<string, unknown>): Promise<unknown> {
  const int = (key: string, min: number) => {
    const v = b[key]
    if (typeof v !== 'number' || !Number.isInteger(v) || v < min || v > 2_000_000_000) {
      throw new BadRequest(`${key} : entier ≥ ${min} attendu`)
    }
    return v
  }
  if (b.side !== 'sell' && b.side !== 'buy') throw new BadRequest('side : sell ou buy')
  const { rowCount } = await pool.query(
    `INSERT INTO orders (league_id, side, item_id, hub_id, item_qty, hub_qty, gold, ref_rate)
     SELECT l.id, $2, i.id, h.id, $5, $6, $7, $8 FROM leagues l, items i, items h
     WHERE l.name = $1 AND i.id = $3 AND h.id = $4`,
    [
      b.league, b.side, int('itemId', 1), int('hubId', 1), int('itemQty', 1), int('hubQty', 1),
      b.gold == null ? null : int('gold', 0),
      typeof b.refRate === 'number' && b.refRate > 0 ? b.refRate : null,
    ],
  )
  if (rowCount !== 1) throw new BadRequest('Ligue ou objet inconnu')
  return { ok: true }
}

async function route(req: IncomingMessage): Promise<unknown> {
  const url = new URL(req.url ?? '/', 'http://localhost')
  const league = () => {
    const name = url.searchParams.get('league')
    if (!name) throw new BadRequest('Paramètre league manquant')
    return name
  }
  const orderId = /^\/api\/orders\/(\d{1,9})$/.exec(url.pathname)?.[1]
  if (req.method === 'DELETE' && orderId) {
    await pool.query('DELETE FROM orders WHERE id = $1', [Number(orderId)])
    return { ok: true }
  }
  switch (`${req.method} ${url.pathname}`) {
    case 'GET /api/leagues': return leagues()
    case 'GET /api/venues': return venues(league())
    case 'GET /api/flips': return flips(league())
    case 'GET /api/values': return values(league())
    case 'GET /api/loot': return loot(league())
    case 'GET /api/uniques': {
      const name = league()
      await lastHour(name) // refuse une ligue inconnue avant d'appeler poe.ninja
      return uniquePrices(name)
    }
    case 'GET /api/orders':
      return (await pool.query(`${ORDERS} WHERE l.name = $1 ORDER BY o.id DESC`, [league()])).rows
    case 'POST /api/orders': return addOrder(await readJson(req))
    default: return undefined
  }
}

await migrate()
createServer(async (req, res) => {
  let status = 200
  let body: unknown
  try {
    body = await route(req)
    if (body === undefined) [status, body] = [404, { error: 'Introuvable' }]
  } catch (err) {
    const bad = err instanceof BadRequest
    if (!bad) console.error(err)
    ;[status, body] = [bad ? 400 : 500, { error: bad ? err.message : 'Erreur interne' }]
  }
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(body))
}).listen(PORT, '127.0.0.1', () => console.log(`API sur http://127.0.0.1:${PORT}`))

void watch(14)
