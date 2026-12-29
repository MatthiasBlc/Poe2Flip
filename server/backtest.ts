// Vérifie si les écarts vus à l'heure h auraient rapporté aux heures suivantes.
//   npm run backtest -- [--league "Nom"] [--share 0.1]
import { parseArgs } from 'node:util'
import { pool } from './db'
import { queryMarket } from './market'
import { nextTier } from '../src/lib/reforge'

const { values } = parseArgs({
  options: {
    only: { type: 'string' }, // venues | rank | spikes | recipes | loops : ne lance qu'un des calculs
    league: { type: 'string', default: 'Conquerors of Wraeclast' },
    share: { type: 'string', default: '0.1' },
  },
})
const share = Number(values.share)
if (!(share > 0 && share <= 1)) throw new Error('--share attend un nombre entre 0 et 1')

// Calculs indépendants, chacun sur sa connexion, menés en parallèle.
const { rows: items } = await pool.query<{ id: number; name: string }>(
  'SELECT id, name FROM items WHERE name IS NOT NULL',
)
const ids = new Map(items.map((i) => [i.name, i.id]))
const recipes = items.flatMap((i): [number, number][] => {
  const output = ids.get(nextTier(i.name) ?? '')
  return output ? [[i.id, output]] : []
})
const opts = { league: values.league, share, recipes }
type Row = Record<string, unknown>
const run = (name: string, files: string[]) =>
  values.only && values.only !== name ? null : queryMarket<Row>(files, opts)
const [venues, rank, spikes, bands, detail, loops] = await Promise.all([
  run('venues', ['venues.sql', 'venues-backtest.sql']),
  run('rank', ['venues.sql', 'venues-rank-backtest.sql']),
  run('spikes', ['venues.sql', 'venues-spike-backtest.sql']),
  run('recipes', ['venues.sql', 'reforge.sql', 'reforge-bands.sql']),
  run('recipes', ['venues.sql', 'reforge.sql', 'reforge-detail.sql']),
  run('loops', ['loops.sql', 'backtest.sql']),
])
await pool.end()

const show = (rows: Row[]) =>
  console.table(
    rows.map((r) =>
      Object.fromEntries(
        Object.entries(r).map(([k, v]) => [k, typeof v === 'number' ? Number(v.toFixed(Math.abs(v) < 1 ? 3 : 1)) : v]),
      ),
    ),
  )

console.log(`${values.league} — ${share * 100} % du volume horaire capté`)
if (venues) {
  console.log('\n1. Choisir la bonne devise pour un seul ordre (gain en %, constaté à h+1)')
  console.log('   sévère = ce choix au prix prudent contre la devise habituelle au prix moyen')
  show(venues)
}
if (rank) {
  console.log('\n2. Les 20 premiers de chaque classement (gain sévère en divines par heure, constaté à h+1)')
  show(rank)
}
if (spikes) {
  console.log('\n3. Prix anormal : le même top 20, selon la distance du prix à sa médiane')
  show(spikes)
}
if (bands && detail) {
  console.log('\n4. Banc de reforge : achat à h+1, revente à h+2 (marge en %, or non compté)')
  show(bands)
  show(detail)
}
if (loops) {
  console.log("\n5. Boucles complètes (rendement en % ; gliss.N = N % du chemin entre prix moyen et pire prix)")
  show(loops)
}
