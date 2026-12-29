// Met à jour server/data/gold-fees.json depuis poe2db.tw :  npm run gold
// Le collecteur lit seulement ce fichier : une panne de poe2db ne bloque rien.
import { readFile, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { pool } from './db'

const FILE = new URL('./data/gold-fees.json', import.meta.url)
const SOURCE = 'https://poe2db.tw/us/Currency_Exchange'

interface GoldFile {
  source: string
  fetchedAt: string
  fees: Record<string, number>
}

const decode = (s: string) =>
  s.replace(/&#0?39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').trim()

async function refresh(): Promise<void> {
  const res = await fetch(SOURCE, { headers: { 'User-Agent': 'poe2-flip-finder/0.2' } })
  if (!res.ok) throw new Error(`poe2db : HTTP ${res.status}`)
  const html = await res.text()
  const fees: Record<string, number> = {}
  for (const m of html.matchAll(/>([^<>]+)<\/a><span>(\d+)<\/span>/g)) fees[decode(m[1])] = Number(m[2])
  // Garde-fou : ne pas écraser un bon fichier si la page change de structure.
  if (Object.keys(fees).length < 300 || !fees['Divine Orb']) {
    throw new Error(`Table inattendue (${Object.keys(fees).length} objets), fichier conservé`)
  }
  const file: GoldFile = { source: SOURCE, fetchedAt: new Date().toISOString(), fees }
  await writeFile(FILE, JSON.stringify(file, null, 1) + '\n')
  console.log(`${Object.keys(fees).length} coûts en or enregistrés`)
}

export async function loadGoldFees(): Promise<void> {
  const { fees } = JSON.parse(await readFile(FILE, 'utf8')) as GoldFile
  await pool.query(
    `UPDATE items SET gold_fee = t.fee FROM unnest($1::text[], $2::int[]) t(name, fee)
     WHERE items.name = t.name AND items.gold_fee IS DISTINCT FROM t.fee`,
    [Object.keys(fees), Object.values(fees)],
  )
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await refresh()
  await pool.end()
}
