import type { UniquePrice, Venue } from '@/api/client'
import conditions from '../../server/data/conditions.json'
import catalog from '../../server/data/uniques-catalog.json'
import { MECHANICS } from './mechanics'

export interface LootRow {
  name: string
  /** Boss précis, ou null si toute la mécanique peut le donner. */
  boss: string | null
  /** Condition de drop connue, au-delà du boss. */
  note: string | null
  unique: boolean
  /** Divines ; null = pas de prix. */
  price: number | null
}

export interface LootGroup {
  name: string
  url: string
  rows: LootRow[]
}

const NOTES: Record<string, string> = conditions.lootNotes

const byPrice = (a: LootRow, b: LootRow) => (b.price ?? -1) - (a.price ?? -1)

export function lootGroups(venues: Venue[], uniques: UniquePrice[]): LootGroup[] {
  // Prix de revente prudent pour ce qui s'échange, annonce la moins chère pour les uniques.
  const sell = new Map(venues.filter((v) => v.side === 'sell').map((v) =>
    [v.name, v.options.find((o) => o.hubId === v.bestHubId)!.prudent]))
  const asked = new Map<string, number>()
  for (const u of uniques) {
    if (/^Rune(forged|mastered) /.test(u.base)) continue
    asked.set(u.name, Math.min(u.price, asked.get(u.name) ?? Infinity))
  }
  const row = (d: { name: string; source: string }, boss: string | null): LootRow =>
    ({ name: d.name, boss, note: NOTES[d.name] ?? null, unique: true, price: asked.get(d.name) ?? null })

  const placed = new Set<string>()
  const groups = MECHANICS.map((m) => {
    const sources = new Set<string>([m.name, ...m.bosses])
    const drops = catalog.drops.filter((d) => sources.has(d.source))
    drops.forEach((d) => placed.add(d.name))
    return {
      name: m.name,
      url: m.url,
      rows: [
        ...drops.map((d) => row(d, d.source === m.name ? null : d.source)),
        ...m.items.map((name) =>
          ({ name, boss: null, note: null, unique: false, price: sell.get(name) ?? null })),
      ].sort(byPrice),
    }
  })
  const others = catalog.drops.filter((d) => !placed.has(d.name))
  return [...groups, {
    name: 'Autres boss et rencontres',
    url: `${catalog.source}Unique_item`,
    rows: others.map((d) => row(d, d.source)).sort(byPrice),
  }]
}
