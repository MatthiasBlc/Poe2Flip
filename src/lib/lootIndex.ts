// Valeur moyenne d'un objet de butin, d'après les quantités réellement échangées. Sert à l'affichage
// et au backtest, pour qu'ils mesurent la même chose.
//
// La part d'un objet dans les quantités remplace son taux de drop, que GGG ne publie pas. Diviser par
// la quantité totale neutralise la popularité : deux fois plus de joueurs donnent deux fois plus de
// chaque objet, donc les mêmes parts. Ce n'est ni un vrai taux de drop, ni un gain par heure.
import conditions from '../../server/data/conditions.json'

/** Échanges d'un objet sur une tranche de 24 h (0 = la plus récente). div = divines par unité. */
export interface LootDay { name: string; day: number; units: number; div: number }

export type Confidence = 'bonne' | 'moyenne' | 'faible'

export interface LootItem {
  name: string
  /** Unités échangées, les éclats étant ramenés à l'objet complet. */
  units: number
  total: number
  /** Part dans les quantités, puis dans la valeur du contenu. */
  unitShare: number
  valueShare: number
}

export interface LootIndex {
  /** Divines par objet échangé, en moyenne. */
  value: number
  /** Fourchette : en retirant n'importe quel objet, ou en ne gardant qu'un seul jour. */
  low: number
  high: number
  confidence: Confidence
  /** Objet dont le retrait change le plus la valeur. */
  pivot: string
  /** Part des objets échangés qui valent au moins 1 divine. */
  overOneDiv: number
  divPerDay: number
  /** Du plus gros au plus petit poids dans la valeur. */
  items: LootItem[]
}

const FRAGMENTS: Record<string, number> = conditions.fragments
const MIN_DAYS = 5
const MIN_ITEMS = 5

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)

export function lootIndex(names: string[], rows: LootDay[]): LootIndex | null {
  const wanted = new Set(names)
  const items = new Map<string, { units: number; total: number }>()
  const days = new Map<number, { units: number; total: number }>()
  for (const r of rows) {
    if (!wanted.has(r.name)) continue
    const units = r.units / (FRAGMENTS[r.name] ?? 1)
    const total = r.units * r.div
    for (const [map, key] of [[items, r.name], [days, r.day]] as [Map<unknown, { units: number; total: number }>, unknown][]) {
      const t = map.get(key) ?? { units: 0, total: 0 }
      map.set(key, { units: t.units + units, total: t.total + total })
    }
  }
  const all = [...items].map(([name, t]) => ({ name, ...t }))
  const units = sum(all.map((i) => i.units))
  const total = sum(all.map((i) => i.total))
  if (!(units > 0 && total > 0)) return null

  const value = total / units
  const without = all.length < 2 ? [] : all.map((i) => ({ name: i.name, value: (total - i.total) / (units - i.units) }))
  const cases = [value, ...without.map((w) => w.value), ...[...days.values()].map((d) => d.total / d.units)]
  const low = Math.min(...cases)
  const high = Math.max(...cases)
  const spread = low > 0 ? high / low : Infinity
  const gap = (v: number) => (v > 0 ? Math.abs(Math.log(v / value)) : Infinity)
  const pivot = without.reduce((a, b) => (gap(b.value) > gap(a.value) ? b : a), without[0] ?? { name: all[0].name, value })
  return {
    value, low, high, pivot: pivot.name,
    confidence: days.size < MIN_DAYS || all.length < MIN_ITEMS || spread > 4 ? 'faible' : spread > 2 ? 'moyenne' : 'bonne',
    overOneDiv: sum(all.filter((i) => i.total / i.units >= 1).map((i) => i.units)) / units,
    divPerDay: total / days.size,
    items: all.map((i) => ({ ...i, unitShare: i.units / units, valueShare: i.total / total })).sort((a, b) => b.total - a.total),
  }
}
