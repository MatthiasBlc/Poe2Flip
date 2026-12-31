// Efface les relevés des ligues permanentes, et ceux des ligues terminées une fois la suivante lancée.
// Effacement définitif.
import { pool } from './db'

/** Ligues sans fin : ni importées, ni gardées. */
export const PERMANENT = /^(HC )?(Standard|Hardcore|Early Access)$/
/** Nombre de relevés récents, non vides, où la ligue terminée doit être totalement absente. */
const WINDOW = 48
/** Nombre de ces relevés où la nouvelle ligue doit figurer. */
const SETTLED = 24

interface League { id: number; name: string; first: Date; recent: number }

/** « HC X » et « X » commencent et finissent ensemble : on les juge ensemble. */
const family = (name: string) => name.replace(/^HC /, '')

async function endedLeagues(): Promise<League[]> {
  const { rows: digests } = await pool.query<{ hour: Date }>(
    'SELECT hour FROM digests WHERE markets > 0 ORDER BY hour DESC LIMIT $1', [WINDOW])
  if (digests.length < WINDOW) return []
  const { rows } = await pool.query<League>(
    `SELECT l.id, l.name, f.first, r.recent
     FROM leagues l
     CROSS JOIN LATERAL (SELECT min(hour) AS first FROM market_hours WHERE league_id = l.id) f
     CROSS JOIN LATERAL (SELECT count(DISTINCT hour)::int AS recent FROM market_hours
                         WHERE league_id = l.id AND hour >= $1) r
     WHERE f.first IS NOT NULL`,
    [digests[WINDOW - 1].hour],
  )
  const temporary = rows.filter((l) => !PERMANENT.test(l.name))
  const alive = new Set(temporary.filter((l) => l.recent > 0).map((l) => family(l.name)))
  const newest = Math.max(...temporary.filter((l) => l.recent >= SETTLED).map((l) => l.first.getTime()))
  return temporary.filter((l) => !alive.has(family(l.name)) && l.first.getTime() < newest)
}

async function permanentLeagues(): Promise<Pick<League, 'id' | 'name'>[]> {
  const { rows } = await pool.query<{ id: number; name: string }>('SELECT id, name FROM leagues')
  return rows.filter((l) => PERMANENT.test(l.name))
}

export async function cleanLeagues(): Promise<void> {
  const useless = [...await permanentLeagues(), ...await endedLeagues()]
  if (useless.length === 0) return
  const ids = useless.map((l) => l.id)
  // Les heures restent dans « digests », sinon l'import irait les rechercher.
  const { rowCount } = await pool.query('DELETE FROM market_hours WHERE league_id = ANY($1)', [ids])
  await pool.query('DELETE FROM leagues WHERE id = ANY($1)', [ids])
  console.log(`Ligue(s) effacée(s) : ${useless.map((l) => l.name).join(', ')} (${rowCount} lignes)`)
  // Rend la place au disque. Bloque les lectures le temps de recopier les lignes gardées.
  await pool.query('VACUUM (FULL, ANALYZE) market_hours')
}
