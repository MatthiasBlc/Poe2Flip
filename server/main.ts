// API et import automatique de chaque nouvelle heure ; en production, sert aussi l'interface.
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { BOSS_ITEMS } from '../src/lib/bossRuns'
import { MECHANICS } from '../src/lib/mechanics'
import { watch } from './collect'
import { migrate, pool } from './db'
import { queryMarket } from './market'
import { uniquePrices } from './uniques'
import { itemValues } from './values'
import { guard, loadAssets, send, type Asset } from './web'

const PORT = Number(process.env.PORT ?? 8787)
const HOST = process.env.HOST ?? '127.0.0.1'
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

// Entre deux ligues, les relevés sont vides : on garde la dernière ligue connue.
async function leagues(): Promise<unknown> {
  const { rows } = await pool.query(
    `SELECT l.name FROM market_hours m JOIN leagues l ON l.id = m.league_id
     WHERE hour > (SELECT max(hour) FROM digests WHERE markets > 0) - interval '24 hours' AND vol_a > 0
     GROUP BY l.name ORDER BY count(*) DESC`,
  )
  return rows.map((r) => r.name)
}

async function route(req: IncomingMessage): Promise<unknown> {
  const url = new URL(req.url ?? '/', 'http://localhost')
  const league = () => {
    const name = url.searchParams.get('league')
    if (!name) throw new BadRequest('Paramètre league manquant')
    return name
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
    default: return undefined
  }
}

const allowed = guard(HOST, process.env.APP_PASSWORD)
const assets = process.env.NODE_ENV === 'production' ? await loadAssets() : new Map<string, Asset>()
const JSON_HEADERS = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }

async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const path = (req.url ?? '/').split('?')[0]
  // Sans mot de passe : dit seulement que le serveur répond, et dans quelle version.
  if (path === '/health') {
    return send(req, res, 200, JSON_HEADERS, JSON.stringify({ version: process.env.APP_VERSION ?? 'dev' }))
  }
  if (!allowed(req)) {
    return send(req, res, 401, {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
      'WWW-Authenticate': 'Basic realm="PoeFlip", charset="UTF-8"',
    }, 'Mot de passe requis')
  }
  const asset = assets.get(path)
  if (asset && (req.method === 'GET' || req.method === 'HEAD')) {
    return send(req, res, 200, { 'Content-Type': asset.type, 'Cache-Control': asset.cache }, asset.body)
  }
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
  return send(req, res, status, JSON_HEADERS, JSON.stringify(body))
}

await migrate()
createServer((req, res) => {
  handle(req, res).catch((err) => {
    console.error(err)
    res.destroy()
  })
}).listen(PORT, HOST, () => console.log(`PoeFlip sur http://${HOST}:${PORT}`))

void watch(14)
