// Mise en ligne : mot de passe, fichiers de l'interface compilée et compression.
import { createHash, timingSafeEqual } from 'node:crypto'
import { readdir, readFile } from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { extname } from 'node:path'
import { promisify } from 'node:util'
import { gzip } from 'node:zlib'

const DIST = new URL('../dist/', import.meta.url)
const MIN_PASSWORD = 16
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
}
const zip = promisify(gzip)
const hash = (text: string) => createHash('sha256').update(text).digest()

/** Rend le contrôle d'accès. Sans mot de passe, seule une écoute locale est permise. */
export function guard(host: string, password = ''): (req: IncomingMessage) => boolean {
  if (!password) {
    if (host === '127.0.0.1') return () => true
    throw new Error(`APP_PASSWORD est obligatoire pour écouter sur ${host}`)
  }
  if (password.length < MIN_PASSWORD) {
    throw new Error(`APP_PASSWORD : ${MIN_PASSWORD} caractères au moins`)
  }
  const expected = hash(password)
  // Le nom d'utilisateur est libre : tout le monde partage le même mot de passe.
  return (req) => {
    const [scheme, token = ''] = (req.headers.authorization ?? '').split(' ')
    if (scheme.toLowerCase() !== 'basic') return false
    const pair = Buffer.from(token, 'base64').toString('utf8')
    return timingSafeEqual(hash(pair.slice(pair.indexOf(':') + 1)), expected)
  }
}

export interface Asset { type: string; cache: string; body: Buffer }

/** Charge dist/ en mémoire : seuls ces fichiers peuvent être servis. */
export async function loadAssets(): Promise<Map<string, Asset>> {
  const files = (await readdir(DIST, { recursive: true, withFileTypes: true })).filter((f) => f.isFile())
  const assets = await Promise.all(files.map(async (f): Promise<[string, Asset]> => {
    const file = `${f.parentPath}/${f.name}`
    const path = file.slice(DIST.pathname.length - 1).replace(/^\/+/, '/')
    return [path, {
      type: TYPES[extname(f.name)] ?? 'application/octet-stream',
      // Vite met une empreinte dans le nom des fichiers de /assets/ : ils ne changent jamais.
      cache: path.startsWith('/assets/') ? 'private, max-age=31536000, immutable' : 'no-cache',
      body: await readFile(file),
    }]
  }))
  const map = new Map(assets)
  const index = map.get('/index.html')
  if (!index) throw new Error("dist/index.html manque : lancer « npm run build »")
  return map.set('/', index)
}

export async function send(
  req: IncomingMessage, res: ServerResponse, status: number,
  headers: Record<string, string>, body: string | Buffer,
): Promise<void> {
  const small = body.length < 1024 || /^(image|font)\/(?!svg)/.test(headers['Content-Type'] ?? '')
  const gz = !small && /\bgzip\b/.test(String(req.headers['accept-encoding'] ?? ''))
  const data = gz ? await zip(body) : body
  res.writeHead(status, {
    'X-Robots-Tag': 'noindex, nofollow',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    Vary: 'Accept-Encoding',
    ...headers,
    ...(gz && { 'Content-Encoding': 'gzip' }),
    'Content-Length': String(Buffer.byteLength(data)),
  })
  res.end(req.method === 'HEAD' ? undefined : data)
}
