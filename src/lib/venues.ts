import type { Side, Venue } from '@/api/client'

export const bestOf = (v: Venue) => v.options.find((o) => o.hubId === v.bestHubId)!
export const usualOf = (v: Venue) => v.options.find((o) => o.hubId === v.usualHubId)!

/** Part des ventes que l'on suppose prendre, comme bt.share côté serveur. */
const SHARE = 0.1
/** Objets à vendre ou acheter en une heure pour obtenir le gain annoncé. */
export const neededPerHour = (v: Venue) => Math.max(1, Math.round(bestOf(v).unitsPerHour * SHARE))

/** Ordres conseillés, déjà classés par gain à l'heure : mêmes filtres que ceux du backtest. */
export const advised = (venues: Venue[], side: Side, minPerHour = 10) => venues.filter((v) =>
  v.side === side && v.bestHubId !== v.usualHubId && v.gain > 0.05 && v.divPerHour > 0
  && bestOf(v).unitsPerHour >= minPerHour)

/** Part gagnée à la vente, ou économisée à l'achat. */
export const shownGain = (v: Venue) => (v.side === 'sell' ? v.gain : 1 - 1 / (1 + v.gain))
