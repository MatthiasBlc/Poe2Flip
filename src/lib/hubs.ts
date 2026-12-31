import type { Values, Venue } from '@/api/client'
import { advised, bestOf, shownGain } from './venues'

/** En dessous, l'écart entre monnaies ne se retrouve pas assez souvent ensuite (npm run backtest -- --only hubs). */
const MIN_GAP = 0.05

/** Monnaie à préférer, et ce qu'elle rapporte (vente, positif) ou économise (achat, négatif). */
export interface Better { hub: string; gain: number }

export interface HubChange {
  /** Monnaies de la plus forte à la plus faible. */
  rows: { name: string; sell: Better; buy: Better }[]
}

/**
 * Entre divine, chaos et exalted : contre quoi vendre et avec quoi acheter chacune.
 * Un tour des trois monnaies aux prix moyens rend plus que la mise dans un sens et moins dans l'autre :
 * chaque monnaie se vend donc mieux contre la suivante du bon sens, et s'achète mieux avec la précédente.
 */
export function hubChange(values: Values): HubChange | null {
  const rate = (from: string, to: string) => values.direct.find((d) => d.from === from && d.to === to)?.rate
  const names = values.items.filter((i) => ['Divine Orb', 'Chaos Orb', 'Exalted Orb'].includes(i.name))
    .sort((a, b) => b.div - a.div).map((i) => i.name)
  if (names.length < 3) return null
  const turn = (order: string[]) => order.reduce((p, name, i) => p * (rate(name, order[(i + 1) % 3]) ?? NaN), 1)
  const order = [names, [...names].reverse()].find((o) => turn(o) - 1 >= MIN_GAP)
  if (!order) return null
  const total = turn(order)
  return {
    rows: names.map((name) => {
      const i = order.indexOf(name)
      return {
        name,
        sell: { hub: order[(i + 1) % 3], gain: total - 1 },
        buy: { hub: order[(i + 2) % 3], gain: 1 / total - 1 },
      }
    }),
  }
}

/** Monnaie conseillée par objet, avec les mêmes filtres que les onglets Vendre et Acheter. */
export const betterHubs = (venues: Venue[], side: Venue['side']) => new Map<string, Better>(
  advised(venues, side).map((v) => [v.name, { hub: bestOf(v).hub, gain: side === 'sell' ? shownGain(v) : -shownGain(v) }]))
