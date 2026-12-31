// Vérifie si les écarts vus à l'heure h auraient rapporté aux heures suivantes.
//   npm run backtest -- [--league "Nom"] [--share 0.1]
import { parseArgs } from 'node:util'
import { pool } from './db'
import { queryMarket } from './market'
import catalog from './data/uniques-catalog.json'
import { nextTier } from '../src/lib/reforge'
import { BOSS_CONTENTS, bossLoot, dailyPrices, minutes, perKill, pickSide, RUNS } from '../src/lib/bossRuns'
import sessions from './data/farm-sessions.json'
import { lootIndex, type LootDay } from '../src/lib/lootIndex'
import { MECHANICS } from '../src/lib/mechanics'

const { values } = parseArgs({
  options: {
    only: { type: 'string' }, // venues | rank | spikes | recipes | loops | flips | hubs | loot : ne lance qu'un des calculs
    league: { type: 'string', default: catalog.league },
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
const [venues, rank, spikes, bands, detail, loops, flips, hubs, loot] = await Promise.all([
  run('venues', ['venues.sql', 'venues-backtest.sql']),
  run('rank', ['venues.sql', 'venues-rank-backtest.sql']),
  run('spikes', ['venues.sql', 'venues-spike-backtest.sql']),
  run('recipes', ['venues.sql', 'reforge.sql', 'reforge-bands.sql']),
  run('recipes', ['venues.sql', 'reforge.sql', 'reforge-detail.sql']),
  run('loops', ['loops.sql', 'backtest.sql']),
  run('flips', ['flips.sql', 'flips-backtest.sql']),
  run('hubs', ['hubs-backtest.sql']),
  run('loot', ['loot.sql']) as Promise<unknown> as Promise<LootDay[] | null>,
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
if (loot) {
  console.log('\n6. Butin des contenus : la valeur moyenne par objet sur 7 jours, contre le jour suivant')
  const contents = MECHANICS.filter((m) => m.items.length > 0)
  const last = Math.max(...loot.map((r) => r.day))
  const out: Row[] = []
  // Les jours comptent à rebours ; le plus ancien peut être incomplet.
  for (let day = 0; day + 7 < last; day++) {
    const pairs = contents.flatMap((m) => {
      const before = lootIndex(m.items, loot.filter((r) => r.day > day && r.day <= day + 7))
      const after = lootIndex(m.items, loot.filter((r) => r.day === day))
      return before && after ? [{ name: m.name, before, after }] : []
    })
    const order = (key: 'before' | 'after') => [...pairs].sort((a, b) => b[key].value - a[key].value).map((p) => p.name)
    const [then, next] = [order('before'), order('after')]
    const n = pairs.length
    const gaps = pairs.map((p) => Math.abs(p.after.value / p.before.value - 1)).sort((a, b) => a - b)
    out.push({
      'il y a (jours)': day, contenus: n,
      // Corrélation de rang de Spearman : 1 = même ordre, 0 = aucun rapport.
      'même ordre': 1 - (6 * then.reduce((s, name, i) => s + (i - next.indexOf(name)) ** 2, 0)) / (n * (n * n - 1)),
      'écart médian %': 100 * gaps[Math.floor(n / 2)],
      'dans la fourchette': `${pairs.filter((p) => p.after.value >= p.before.low && p.after.value <= p.before.high).length}/${n}`,
      '1er': then[0], '1er le lendemain': next[0],
    })
  }
  show(out)

  console.log('\n7. Contenu ou boss : le choix fait sur 7 jours de prix, contre le jour suivant')
  console.log('   Taux de drop, durées et gains des contenus restent fixes : seule la tenue des prix est testée')
  const mean = (rows: LootDay[]) => {
    const t = new Map<string, { units: number; total: number }>()
    for (const r of rows) {
      const x = t.get(r.name) ?? { units: 0, total: 0 }
      t.set(r.name, { units: x.units + r.units, total: x.total + r.units * r.div })
    }
    return (name: string) => { const x = t.get(name); return x && x.total / x.units }
  }
  show(BOSS_CONTENTS.map((content) => {
    const pairs: [number, number][] = []
    for (let day = 0; day + 7 < last; day++) {
      const before = bossLoot(content, loot.filter((r) => r.day > day && r.day <= day + 7))
      const after = bossLoot(content, loot.filter((r) => r.day === day))
      if (before && after) pairs.push([before.share, after.share])
    }
    const avg = (i: 0 | 1) => (100 * pairs.reduce((s, p) => s + p[i], 0)) / pairs.length
    return {
      contenu: content, 'part des boss prévue %': avg(0), 'part le lendemain %': avg(1),
      'même choix': `${pairs.filter(([a, b]) => pickSide(a, 1 - a) === pickSide(b, 1 - b)).length}/${pairs.length}`,
    }
  }))
  show(RUNS.map((run) => {
    const rates = sessions.sessions.filter((s) => s.content === run.content).map((s) => s.divPerHour)
    const content = rates.length > 0 ? rates.reduce((a, b) => a + b, 0) / rates.length : null
    const pairs: [number, number][] = []
    for (let day = 0; day + 7 < last; day++) {
      const price = mean(loot.filter((r) => r.day > day && r.day <= day + 7))
      const [next] = dailyPrices(loot.filter((r) => r.day === day), price)
      const [before, after] = [perKill(run, price), next ? perKill(run, next) : null]
      if (before !== null && after !== null) pairs.push([before, after].map((d) => (d * 60) / minutes(run)) as [number, number])
    }
    const same = (f: (x: number) => unknown) => `${pairs.filter(([a, b]) => f(a) === f(b)).length}/${pairs.length}`
    return {
      boss: run.boss, 'contenu div/h': content ?? '—',
      'boss prévu div/h': pairs.reduce((s, [a]) => s + a, 0) / pairs.length,
      'boss lendemain div/h': pairs.reduce((s, [, b]) => s + b, 0) / pairs.length,
      'même signe': same((x) => x > 0), 'même choix': content === null ? '—' : same((x) => pickSide(x, content)),
    }
  }))
}
if (flips) {
  console.log('\n8. Flips : acheter dans une devise, revendre dans une autre (retour à la devise de départ compris)')
  show(flips)
}
if (hubs) {
  console.log('\n9. Changer une devise : passer par la troisième plutôt que le troc direct')
  console.log('   sévère = les deux étapes au prix prudent contre le troc direct au prix moyen')
  show(hubs)
}
