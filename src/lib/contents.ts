import type { UniquePrice, Values, Venue } from '@/api/client'
import conditions from '../../server/data/conditions.json'
import { bossChoice, bossOf, type BossChoice } from './bossRuns'
import { measuredSessions, type Measured } from './farmSessions'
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
  /** Sessions mesurées par des joueurs, et leur gain par heure moyen ; null si aucune. */
  sessions: Measured[]
  perHour: number | null
  /** Part moyenne de monnaie brute, quand les joueurs l'ont notée. */
  rawShare: number | null
  /** Farmer le contenu ou ses boss. */
  bosses: BossChoice
  /** Unique le plus cher demandé en annonce. */
  jackpot: LootRow | null
  entry: { name: string; div: number } | null
  /** Butin garanti chiffré au prix moyen des échanges. */
  guaranteed: { label: string; div: number } | null
}

/** Contenus mesurés par des joueurs, du meilleur au moins bon gain par heure, puis les autres par valeur moyenne d'un objet. */
export function computeContents(venues: Venue[], uniques: UniquePrice[], values: Values, loot: LootDay[], league: string): Content[] {
  const measured = measuredSessions(league, values)
  const market = new Map(values.items.map((i) => [i.name, i]))
  const price = (name: string) => market.get(name)?.div
  const groups = lootGroups(venues, uniques)
  const asks = new Map(groups.flatMap((g) => g.rows).flatMap((r) => (r.unique && r.price !== null ? [[r.name, r.price] as const] : [])))
  return groups.map((g) => {
    const info = INFO[g.name]
    const sold = g.rows.flatMap((r) => {
      const v = r.unique ? undefined : market.get(r.name)
      return v ? [{ name: v.name, div: v.div, units: v.unitsDay, total: v.div * v.unitsDay }] : []
    })
    const entry = info?.entry && market.get(info.entry)
    const sure = info?.guaranteed && sold.filter((i) => i.name.startsWith(info.guaranteed!.match))
    const units = (sure || []).reduce((sum, i) => sum + i.units, 0)
    const sessions = measured.filter((s) => s.content === g.name)
    const raw = sessions.flatMap((s) => (s.rawShare === null ? [] : [s.rawShare]))
    return {
      ...g, sessions, rows: g.rows.map((r) => ({ ...r, boss: r.boss ?? bossOf(g.name, r.name) })),
      bosses: bossChoice(g.name, league, sessions.map((s) => s.divPerHour), price, loot, (name) => asks.get(name)),
      rawShare: raw.length > 0 ? raw.reduce((sum, r) => sum + r, 0) / raw.length : null,
      perHour: sessions.length > 0 ? sessions.reduce((sum, s) => sum + s.divPerHour, 0) / sessions.length : null,
      index: lootIndex(g.rows.filter((r) => !r.unique).map((r) => r.name), loot), emblem: info?.emblem ?? null,
      jackpot: g.rows.find((r) => r.unique && r.price != null) ?? null,
      entry: entry ? { name: entry.name, div: entry.div } : null,
      guaranteed: sure && units > 0
        ? { label: info.guaranteed!.label, div: info.guaranteed!.qty * sure.reduce((s, i) => s + i.total, 0) / units }
        : null,
    }
  }).sort((a, b) => (b.perHour ?? -1) - (a.perHour ?? -1) || (b.index?.value ?? -1) - (a.index?.value ?? -1))
}

/** L'estimation tirée des ventes tient assez bien pour classer le contenu. */
export const isReliable = (c: Content) => c.index !== null && c.index.confidence !== 'faible'

/** Sans les données non fiables : ni gains publiés par des joueurs, ni estimation faible. Ces contenus passent à la fin. */
export const rankBySales = (contents: Content[]) =>
  [...contents].sort((a, b) => Number(isReliable(b)) - Number(isReliable(a)) || (b.index?.value ?? -1) - (a.index?.value ?? -1))
