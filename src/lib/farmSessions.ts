// Sessions de farm publiées par des joueurs. Seule source de gain par heure : les relevés de GGG
// disent ce qui s'échange, pas ce qu'un joueur ramasse, et ignorent d'où vient la monnaie brute.
import data from '../../server/data/farm-sessions.json'
import type { Values } from '@/api/client'

export interface Measured {
  content: string
  title: string
  author: string | null
  url: string
  runs: number
  /** Chiffre publié par la source à la date du relevé, jamais recalculé. */
  divPerHour: number
  /** Butin noté par partie, à nos prix échangés. */
  perRun: number
  /** Part de monnaie brute dans ce butin ; null si le joueur ne l'a pas notée. */
  rawShare: number | null
}

export const SESSIONS_DATE = data.checkedAt
export const SESSIONS_SOURCE = data.source
const RAW = new Set(data.raw)

/** Vide hors de la ligue mesurée : les prix et le butin n'y sont pas comparables. */
export function measuredSessions(league: string, values: Values): Measured[] {
  if (league !== data.league) return []
  const price = new Map(values.items.map((i) => [i.name, i.div]))
  return data.sessions.map(({ loot, rawNoted, ...s }) => {
    const lines = Object.entries(loot).map(([name, qty]) => ({ name, total: (qty ?? 0) * (price.get(name) ?? 0) }))
    const total = lines.reduce((sum, l) => sum + l.total, 0)
    const raw = lines.filter((l) => RAW.has(l.name)).reduce((sum, l) => sum + l.total, 0)
    return { ...s, perRun: total / s.runs, rawShare: rawNoted && total > 0 ? raw / total : null }
  })
}
