import type { FarmSession } from '@/api/client'

export interface FarmResult {
  content: string
  count: number
  minutes: number
  /** Divines par heure, net de ce qui a été consommé. */
  perHour: number
}

/** Gain net d'une session, aux prix du moment de la saisie. */
export const netDiv = (s: FarmSession) =>
  s.extraDiv + s.items.reduce((sum, i) => sum + i.qty * i.unitDiv, 0)

/** Résultats par contenu, du meilleur au pire. Les heures pèsent, pas le nombre de sessions. */
export function summarize(sessions: FarmSession[]): FarmResult[] {
  const totals = new Map<string, { count: number; minutes: number; net: number }>()
  for (const s of sessions) {
    const t = totals.get(s.content) ?? { count: 0, minutes: 0, net: 0 }
    totals.set(s.content, { count: t.count + 1, minutes: t.minutes + s.minutes, net: t.net + netDiv(s) })
  }
  return [...totals]
    .map(([content, t]) => ({ content, count: t.count, minutes: t.minutes, perHour: t.net / (t.minutes / 60) }))
    .sort((a, b) => b.perHour - a.perHour)
}

export const formatMinutes = (m: number) =>
  m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${String(m % 60).padStart(2, '0')}` : ''}`
