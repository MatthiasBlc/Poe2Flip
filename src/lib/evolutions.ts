import type { UniquePrice, Venue } from '@/api/client'
import { pendingNotes, type Catalog } from '../../server/catalog'
import conditions from '../../server/data/conditions.json'
import catalog from '../../server/data/uniques-catalog.json'

/** En dessous, le prix demandé d'un unique repose sur trop peu d'annonces. */
export const MIN_LISTINGS = 20

export interface Evolution {
  inputs: string[]
  output: string
  /** Carte ou zone où se rendre ; null = aucune en particulier. */
  place: string | null
  condition: string
  /** Divines ; null = au moins un prix introuvable. */
  cost: number | null
  proceeds: number | null
  profit: number | null
  /** Annonces concurrentes du résultat. */
  listings: number
  sourceUrl: string
}

interface Special {
  inputs: { name: string; qty: number; anyCategory?: string }[]
  output: string
  place?: string
  condition: string
}
const SPECIALS: Special[] = conditions.evolutions

/** Notes poe2db nouvelles ou modifiées depuis la dernière relecture. */
export const NOTES_TO_REVIEW = pendingNotes(catalog as unknown as Catalog, conditions)

const SOURCE = catalog.source

/** Objets non corrompus ; à nom et base égaux, l'annonce la moins chère. */
function priceIndex(uniques: UniquePrice[]) {
  const index = new Map<string, UniquePrice>()
  for (const u of uniques) {
    if (u.corrupted) continue
    for (const key of [`${u.name}|${u.base}`, ...(/^Rune(forged|mastered) /.test(u.base) ? [] : [u.name])]) {
      const known = index.get(key)
      if (!known || u.price < known.price) index.set(key, u)
    }
  }
  return index
}

const minus = (a: number | null, b: number | null) => (a == null || b == null ? null : a - b)
const byProfit = (a: Evolution, b: Evolution) => (b.profit ?? -Infinity) - (a.profit ?? -Infinity)

export function specialEvolutions(uniques: UniquePrice[]): Evolution[] {
  const index = priceIndex(uniques)
  const cheapest = (category: string) => uniques
    .filter((u) => !u.corrupted && u.category === category && u.listings >= MIN_LISTINGS)
    .reduce<UniquePrice | undefined>((min, u) => (!min || u.price < min.price ? u : min), undefined)
  return SPECIALS.map((s) => {
    const inputs = s.inputs.map((i) =>
      ({ ...i, found: i.anyCategory ? cheapest(i.anyCategory) : index.get(i.name) }))
    const cost = inputs.reduce<number | null>((sum, i) =>
      (sum == null || !i.found ? null : sum + i.found.price * i.qty), 0)
    const out = index.get(s.output)
    const proceeds = out?.price ?? null
    return {
      inputs: inputs.map((i) =>
        `${i.qty} × ${i.name}${i.anyCategory && i.found ? ` (ex. ${i.found.name})` : ''}`),
      output: s.output, place: s.place ?? null, condition: s.condition, cost, proceeds,
      profit: minus(proceeds, cost), listings: out?.listings ?? 0, sourceUrl: SOURCE + s.output.replace(/'/g, '').replace(/ /g, '_'),
    }
  }).sort(byProfit)
}

export function forgeEvolutions(uniques: UniquePrice[], venues: Venue[]): Evolution[] {
  const index = priceIndex(uniques)
  // Verisium et Crests s'échangent au Currency Exchange : prix prudent des échanges réels.
  const buy = new Map(venues.filter((v) => v.side === 'buy').map((v) =>
    [v.name, v.options.find((o) => o.hubId === v.bestHubId)!.prudent]))
  return catalog.forges.flatMap((f) => {
    const input = index.get(`${f.name}|${f.from}`)
    const out = index.get(`${f.name}|${f.to}`)
    if (!input || !out) return []
    let cost = input.price
    for (const [name, qty] of f.ingredients as [string, number][]) {
      const price = buy.get(name)
      if (price == null) return []
      cost += price * qty
    }
    return [{
      inputs: [`1 × ${f.name} (${f.from})`, ...f.ingredients.map(([name, qty]) => `${qty} × ${name}`)],
      output: `${f.name} (${f.to})`,
      place: null,
      condition: 'Verisium Anvil, « Unique Runeforging » débloqué (Acte 3). Objet non corrompu.',
      cost, proceeds: out.price, profit: out.price - cost, listings: out.listings,
      sourceUrl: `${SOURCE}Runeforging`,
    }]
  }).sort(byProfit)
}
