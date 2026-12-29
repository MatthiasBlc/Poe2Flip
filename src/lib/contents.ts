import type { UniquePrice, Values, Venue } from '@/api/client'
import conditions from '../../server/data/conditions.json'
import { lootGroups, type LootGroup, type LootRow } from './loot'

interface Info {
  emblem: string
  entry?: string
  guaranteed?: { match: string; qty: number; label: string }
}
const INFO = conditions.contents as Record<string, Info>

export interface Content extends LootGroup {
  emblem: string | null
  /** Divines de butin propre à ce contenu échangées en 24 h, par tous les joueurs. */
  perDay: number
  /** Objets qui pèsent le plus dans ces échanges, avec leur part. */
  top: { name: string; div: number; share: number }[]
  /** Unique le plus cher demandé en annonce. */
  jackpot: LootRow | null
  entry: { name: string; div: number } | null
  /** Butin garanti chiffré au prix moyen des échanges. */
  guaranteed: { label: string; div: number } | null
}

/** Contenus du jeu, du plus gros au plus petit marché de butin. */
export function computeContents(venues: Venue[], uniques: UniquePrice[], values: Values): Content[] {
  const market = new Map(values.items.map((i) => [i.name, i]))
  return lootGroups(venues, uniques).map((g) => {
    const info = INFO[g.name]
    const sold = g.rows.flatMap((r) => {
      const v = r.unique ? undefined : market.get(r.name)
      return v ? [{ name: v.name, div: v.div, units: v.unitsDay, total: v.div * v.unitsDay }] : []
    }).sort((a, b) => b.total - a.total)
    const perDay = sold.reduce((sum, i) => sum + i.total, 0)
    const entry = info?.entry && market.get(info.entry)
    const sure = info?.guaranteed && sold.filter((i) => i.name.startsWith(info.guaranteed!.match))
    const units = (sure || []).reduce((sum, i) => sum + i.units, 0)
    return {
      ...g, perDay, emblem: info?.emblem ?? null,
      top: sold.filter((i) => i.total > 0).slice(0, 3).map((i) => ({ name: i.name, div: i.div, share: i.total / perDay })),
      jackpot: g.rows.find((r) => r.unique && r.price != null) ?? null,
      entry: entry ? { name: entry.name, div: entry.div } : null,
      guaranteed: sure && units > 0
        ? { label: info.guaranteed!.label, div: info.guaranteed!.qty * sure.reduce((s, i) => s + i.total, 0) / units }
        : null,
    }
  }).sort((a, b) => b.perDay - a.perDay)
}
