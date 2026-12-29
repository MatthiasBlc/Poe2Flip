import type { Venue, VenueOption } from '@/api/client'
import { nextTier } from './reforge'

export interface Recipe {
  input: string
  output: string
  buy: VenueOption
  sell: VenueOption
  /** Divines par craft, aux prix prudents. */
  cost: number
  proceeds: number
  profit: number
  margin: number
  /** Taxe totale en or pour un craft, à part du profit. */
  gold: number | null
  /** Crafts par heure que le marché absorbe, en entier. */
  craftsPerHour: number
  /** Divines par heure en captant 10 % de ces crafts. */
  divPerHour: number
}

const best = (v: Venue) => v.options.find((o) => o.hubId === v.bestHubId)!

export function computeRecipes(venues: Venue[]): Recipe[] {
  const buys = new Map(venues.filter((v) => v.side === 'buy').map((v) => [v.name, best(v)]))
  const sells = new Map(venues.filter((v) => v.side === 'sell').map((v) => [v.name, best(v)]))
  const recipes: Recipe[] = []
  for (const [input, buy] of buys) {
    const output = nextTier(input)
    const sell = output && sells.get(output)
    if (!output || !sell) continue
    const cost = 3 * buy.prudent
    const proceeds = sell.prudent
    const craftsPerHour = Math.min(buy.unitsPerHour / 3, sell.unitsPerHour)
    recipes.push({
      input, output, buy, sell, cost, proceeds,
      profit: proceeds - cost,
      margin: proceeds / cost - 1,
      gold: buy.goldPerItem == null || sell.goldPerItem == null
        ? null : 3 * buy.goldPerItem + sell.goldPerItem,
      craftsPerHour,
      divPerHour: (proceeds - cost) * craftsPerHour * 0.1,
    })
  }
  return recipes.sort((a, b) => b.divPerHour - a.divPerHour)
}
