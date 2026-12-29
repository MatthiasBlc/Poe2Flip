import type pg from 'pg'
import { pool, readSql } from './db'

interface MarketOptions {
  league: string
  share: number
  /** Début de la fenêtre lue ; toute la ligue par défaut. */
  since?: Date
  /** Recettes [entrée, sortie] pour reforge.sql. */
  recipes?: [number, number][]
}

/** Prépare les tables de base (base.sql), exécute `files` dans l'ordre, rend le dernier résultat. */
export async function queryMarket<T>(files: string[], opts: MarketOptions): Promise<T[]> {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query("SET LOCAL work_mem = '256MB'")
    await client.query(
      `SELECT set_config('bt.league', $1, true), set_config('bt.share', $2, true),
              set_config('bt.since', $3, true), set_config('bt.recipes', $4, true)`,
      [opts.league, String(opts.share), opts.since?.toISOString() ?? '-infinity',
        JSON.stringify(opts.recipes ?? [])],
    )
    let rows: T[] = []
    for (const file of ['base.sql', ...files]) {
      // Plusieurs instructions : pg renvoie un résultat par instruction, le dernier compte.
      const res = (await client.query(await readSql(file))) as pg.QueryResult | pg.QueryResult[]
      rows = (Array.isArray(res) ? res[res.length - 1] : res).rows as T[]
    }
    return rows
  } finally {
    // Rien à conserver : le rollback supprime aussi les tables temporaires.
    await client.query('ROLLBACK').catch(() => {})
    client.release()
  }
}
