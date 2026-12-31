// API et import automatique de chaque nouvelle heure ; en production, sert aussi l'interface.
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { watch } from './collect'
import { migrate } from './db'
import { BadRequest, leagues, refreshViews, track, uniques, view } from './views'
import { guard, loadAssets, send, type Asset } from './web'

const PORT = Number(process.env.PORT ?? 8787)
const HOST = process.env.HOST ?? '127.0.0.1'

async function route(req: IncomingMessage): Promise<unknown> {
  const url = new URL(req.url ?? '/', 'http://localhost')
  const league = () => {
    const name = url.searchParams.get('league')
    if (!name) throw new BadRequest('Paramètre league manquant')
    return name
  }
  switch (`${req.method} ${url.pathname}`) {
    case 'GET /api/leagues': return leagues()
    case 'GET /api/venues': return view('venues', league())
    case 'GET /api/flips': return view('flips', league())
    case 'GET /api/track': return track(league())
    case 'GET /api/values': return view('values', league())
    case 'GET /api/loot': return view('loot', league())
    case 'GET /api/uniques': return uniques(league())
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

// D'abord les prix déjà en base : après un redémarrage, l'app s'ouvre sans attendre l'import.
await refreshViews().catch((err) => console.error('Calcul des vues en échec :', err))
void watch(14, refreshViews)
