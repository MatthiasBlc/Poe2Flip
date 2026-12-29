// Journal des sessions de farm : le gain par heure réellement obtenu par le joueur.
import { pool } from './db'

export interface NewSession {
  league: string
  content: string
  minutes: number
  extraDiv: number
  /** Quantité négative = objet consommé. */
  items: { itemId: number; qty: number; unitDiv: number }[]
}

export async function listSessions(league: string): Promise<unknown[]> {
  const { rows } = await pool.query(
    `SELECT s.id, s.created_at AS "createdAt", s.content, s.minutes, s.extra_div AS "extraDiv",
            coalesce(json_agg(json_build_object('name', i.name, 'qty', si.qty, 'unitDiv', si.unit_div)
                              ORDER BY si.qty * si.unit_div DESC) FILTER (WHERE i.id IS NOT NULL), '[]') AS items
     FROM farm_sessions s JOIN leagues l ON l.id = s.league_id
     LEFT JOIN farm_session_items si ON si.session_id = s.id LEFT JOIN items i ON i.id = si.item_id
     WHERE l.name = $1 GROUP BY s.id ORDER BY s.id DESC`,
    [league],
  )
  return rows
}

export async function saveSession(s: NewSession): Promise<void> {
  // Une seule requête : la session et ses objets sont enregistrés ensemble ou pas du tout.
  await pool.query(
    `WITH s AS (
       INSERT INTO farm_sessions (league_id, content, minutes, extra_div)
       SELECT id, $2, $3, $4 FROM leagues WHERE name = $1 RETURNING id
     )
     INSERT INTO farm_session_items SELECT s.id, t.item, t.qty, t.div
     FROM s, unnest($5::int[], $6::int[], $7::float8[]) t(item, qty, div)`,
    [s.league, s.content, s.minutes, s.extraDiv,
      s.items.map((i) => i.itemId), s.items.map((i) => i.qty), s.items.map((i) => i.unitDiv)],
  )
}

export const deleteSession = (id: number) => pool.query('DELETE FROM farm_sessions WHERE id = $1', [id])
