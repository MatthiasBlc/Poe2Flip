import { readFile } from 'node:fs/promises'
import pg from 'pg'

export const pool = new pg.Pool({
  connectionString:
    process.env.DATABASE_URL ?? 'postgres://poeflip:poeflip@127.0.0.1:5433/poeflip',
})

export const readSql = (name: string) =>
  readFile(new URL(`./sql/${name}`, import.meta.url), 'utf8')

export async function migrate(): Promise<void> {
  await pool.query(await readSql('schema.sql'))
}
