import type { UniquePrice, Values, Venue } from '@/api/client'
import conditions from '../../server/data/conditions.json'
import { lootIndex, type LootDay, type LootIndex } from './lootIndex'
import { lootGroups, type LootGroup, type LootRow } from './loot'

interface Info {
  emblem: string
  entry?: string
  guaranteed?: { match: string; qty: number; label: string }
}
const INFO = conditions.contents as Record<string, Info>

export interface Content extends LootGroup {
  emblem: string | null
  /** Valeur moyenne du butin échangé ; null si rien ne passe par le Currency Exchange. */
  index: LootIndex | null
  /** Unique le plus cher demandé en annonce. */
  jackpot: LootRow | null
  entry: { name: string; div: number } | null
  /** Butin garanti chiffré au prix moyen des échanges. */
  guaranteed: { label: string; div: number } | null
}

/** Contenus du jeu, de la plus haute à la plus basse valeur moyenne par objet de butin. */
export function computeContents(venues: Venue[], uniques: UniquePrice[], values: Values, loot: LootDay[]): Content[] {
  const market = new Map(values.items.map((i) => [i.name, i]))
  return lootGroups(venues, uniques).map((g) => {
    const info = INFO[g.name]
    const sold = g.rows.flatMap((r) => {
      const v = r.unique ? undefined : market.get(r.name)
      return v ? [{ name: v.name, div: v.div, units: v.unitsDay, total: v.div * v.unitsDay }] : []
    })
    const entry = info?.entry && market.get(info.entry)
    const sure = info?.guaranteed && sold.filter((i) => i.name.startsWith(info.guaranteed!.match))
    const units = (sure || []).reduce((sum, i) => sum + i.units, 0)
    return {
      ...g, index: lootIndex(g.rows.filter((r) => !r.unique).map((r) => r.name), loot), emblem: info?.emblem ?? null,
      jackpot: g.rows.find((r) => r.unique && r.price != null) ?? null,
      entry: entry ? { name: entry.name, div: entry.div } : null,
      guaranteed: sure && units > 0
        ? { label: info.guaranteed!.label, div: info.guaranteed!.qty * sure.reduce((s, i) => s + i.total, 0) / units }
        : null,
    }
  }).sort((a, b) => (b.index?.value ?? -1) - (a.index?.value ?? -1))
}
