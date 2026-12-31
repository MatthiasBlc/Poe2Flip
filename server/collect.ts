// Importe les digests horaires officiels du Currency Exchange PoE2 dans Postgres.
//   npm run collect                 → rattrape les 14 derniers jours manquants
//   npm run collect -- --days 30    → idem sur 30 jours
// « npm run dev » lance aussi l'import automatique de chaque nouvelle heure.
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { cleanLeagues, PERMANENT } from './cleanup'
import { migrate, pool } from './db'
import { loadGoldFees } from './gold'

const CX_URL = 'https://web.poecdn.com/api/currency-exchange/poe2'
const NAMES_URL = 'https://repoe-fork.github.io/poe2/base_items.min.json'
const HEADERS = { 'User-Agent': 'poe2-flip-finder/0.2' }
const HOUR = 3600
const PARALLEL = 4

type Pair = Record<string, number>
interface Market {
  league: string
  market_pair: [string, string]
  volume_traded: Pair
  lowest_stock: Pair
  highest_stock: Pair
  lowest_ratio: Pair
  highest_ratio: Pair
}
interface Digest {
  next_change_id: number
  markets: Market[]
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function getJson<T>(url: string): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(60_000) })
      if (!res.ok) throw new Error(`HTTP ${res.status} sur ${url}`)
      return (await res.json()) as T
    } catch (err) {
      if (attempt >= 4) throw err
      await sleep(2_000 * 2 ** attempt)
    }
  }
}

/** Retourne null si l'heure n'est pas encore publiée. */
async function fetchHour(id: number): Promise<Digest | null> {
  const digest = await getJson<Digest>(`${CX_URL}/${id}`)
  // Un next_change_id identique à l'id demandé = fin du flux.
  return digest.next_change_id <= id ? null : digest
}

async function saveHour(id: number, digest: Digest): Promise<void> {
  // Seules comptent les ligues temporaires. Les privées portent un suffixe « (PL12345) ».
  const markets = digest.markets.filter((m) => !/\(PL\d+\)$/.test(m.league) && !PERMANENT.test(m.league))
  const col = (field: keyof Market, side: 0 | 1) =>
    markets.map((m) => (m[field] as Pair)[m.market_pair[side]] ?? 0)

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query(
      'INSERT INTO digests (hour, markets) VALUES (to_timestamp($1), $2) ON CONFLICT DO NOTHING',
      [id, markets.length],
    )
    await client.query(
      `INSERT INTO leagues (name) SELECT DISTINCT n FROM unnest($1::text[]) n
       WHERE NOT EXISTS (SELECT 1 FROM leagues WHERE name = n)`,
      [markets.map((m) => m.league)],
    )
    await client.query(
      `INSERT INTO items (metadata_id) SELECT DISTINCT n FROM unnest($1::text[]) n
       WHERE NOT EXISTS (SELECT 1 FROM items WHERE metadata_id = n)`,
      [markets.flatMap((m) => m.market_pair)],
    )
    await client.query(
      `INSERT INTO market_hours
       SELECT to_timestamp($1), l.id, a.id, b.id, va, vb, sna, snb, sxa, sxb, rla, rlb, rha, rhb
       FROM unnest($2::text[], $3::text[], $4::text[],
                   $5::bigint[], $6::bigint[], $7::bigint[], $8::bigint[], $9::bigint[],
                   $10::bigint[], $11::bigint[], $12::bigint[], $13::bigint[], $14::bigint[])
         AS t(league, a, b, va, vb, sna, snb, sxa, sxb, rla, rlb, rha, rhb)
       JOIN leagues l ON l.name = t.league
       JOIN items a ON a.metadata_id = t.a
       JOIN items b ON b.metadata_id = t.b
       ON CONFLICT DO NOTHING`,
      [
        id,
        markets.map((m) => m.league),
        markets.map((m) => m.market_pair[0]),
        markets.map((m) => m.market_pair[1]),
        col('volume_traded', 0), col('volume_traded', 1),
        col('lowest_stock', 0), col('lowest_stock', 1),
        col('highest_stock', 0), col('highest_stock', 1),
        col('lowest_ratio', 0), col('lowest_ratio', 1),
        col('highest_ratio', 0), col('highest_ratio', 1),
      ],
    )
    await client.query('COMMIT')
  } catch (err) {
    await client.query('ROLLBACK')
    throw err
  } finally {
    client.release()
  }
}

async function catchUp(days: number): Promise<void> {
  const current = Math.floor(Date.now() / 1000 / HOUR) * HOUR
  const { rows } = await pool.query<{ id: number }>(
    `SELECT g::int AS id FROM generate_series($1::int, $2::int, ${HOUR}) g
     WHERE NOT EXISTS (SELECT 1 FROM digests WHERE hour = to_timestamp(g)) ORDER BY g`,
    [current - days * 24 * HOUR, current - HOUR],
  )
  let done = 0
  // Par lots : une heure non publiée ne peut être que la dernière du dernier lot.
  for (let i = 0; i < rows.length; i += PARALLEL) {
    const digests = await Promise.all(
      rows.slice(i, i + PARALLEL).map(async ({ id }) => ({ id, digest: await fetchHour(id) })),
    )
    // Écriture en série : deux transactions créant le même objet se bloqueraient.
    for (const { id, digest } of digests) {
      if (!digest) continue
      await saveHour(id, digest)
      done++
    }
    if (done % 48 === 0) console.log(`${done}/${rows.length} heures importées`)
  }
  if (rows.length > 0) console.log(`${done}/${rows.length} heure(s) manquante(s) importée(s)`)
}

async function fillNames(): Promise<void> {
  const { rows } = await pool.query<{ metadata_id: string }>(
    'SELECT metadata_id FROM items WHERE name IS NULL OR icon IS NULL',
  )
  if (rows.length === 0) return
  const base = await getJson<Record<string, { name: string; visual_identity?: { dds_file?: string } }>>(NAMES_URL)
  const known = rows.filter((r) => base[r.metadata_id]?.name)
  await pool.query(
    `UPDATE items SET name = t.name, icon = t.icon FROM unnest($1::text[], $2::text[], $3::text[]) t(id, name, icon)
     WHERE metadata_id = t.id`,
    [known.map((r) => r.metadata_id), known.map((r) => base[r.metadata_id].name),
      known.map((r) => base[r.metadata_id].visual_identity?.dds_file?.replace(/\.dds$/, '') ?? null)],
  )
  console.log(`${known.length}/${rows.length} nom(s) d'objet résolu(s)`)
}

/** Importe les heures manquantes, complète noms et taxes, puis efface les ligues inutiles. */
export async function sync(days: number): Promise<void> {
  await catchUp(days)
  await fillNames()
  await loadGoldFees()
  await cleanLeagues()
}

/** Synchronise tout de suite, puis après chaque heure pile, et appelle `then` à chaque fois. Ne rend jamais la main. */
export async function watch(days: number, then: () => Promise<void>): Promise<never> {
  for (;;) {
    try {
      await sync(days)
    } catch (err) {
      console.error('Import en échec, nouvel essai à la prochaine heure :', err)
    }
    // Même après un échec : des heures ont pu être importées avant l'erreur.
    await then().catch((err) => console.error('Calcul des vues en échec :', err))
    // Deux minutes après l'heure pile, le temps que le CDN publie.
    await sleep(HOUR * 1000 - (Date.now() % (HOUR * 1000)) + 120_000)
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values } = parseArgs({ options: { days: { type: 'string', default: '14' } } })
  const days = Number(values.days)
  if (!Number.isInteger(days) || days < 1) throw new Error('--days attend un entier ≥ 1')
  await migrate()
  await sync(days)
  await pool.end()
}
