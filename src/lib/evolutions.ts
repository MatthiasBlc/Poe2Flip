import type { UniquePrice, Venue } from '@/api/client'
import { pendingNotes, type Catalog } from '../../server/catalog'
import { betterHubs, type Better } from './hubs'
import conditions from '../../server/data/conditions.json'
import catalog from '../../server/data/uniques-catalog.json'

/** En dessous, le prix demandé d'un unique repose sur trop peu d'annonces. */
export const MIN_LISTINGS = 20

/** La même pour toutes les forges : dite une fois, pas à chaque ligne. */
export const FORGE_CONDITION = 'Verisium Anvil, « Unique Runeforging » débloqué (Acte 3), objet non corrompu'

export interface Evolution {
  /** `item` : nom exact de l'objet, null s'il n'est pas connu. */
  inputs: { label: string; item: string | null; better?: Better }[]
  output: string
  /** Nom exact de l'unique obtenu, sans sa base. */
  item: string
  /** Obtenu à la forge runique, sinon par une évolution spéciale. */
  forge: boolean
  /** Carte ou zone où se rendre ; null = aucune en particulier. */
  place: string | null
  condition: string
  /** Ce qui rend le résultat incertain, en deux mots. */
  risk: string | null
  /** Divines ; null = au moins un prix introuvable. */
  cost: number | null
  proceeds: number | null
  profit: number | null
  /** Annonces concurrentes du résultat. */
  listings: number
}

interface Special {
  /** `item` : nom exact quand `name` est un libellé. */
  inputs: { name: string; item?: string; qty: number; anyCategory?: string }[]
  output: string
  place?: string
  condition: string
  risk?: string
}
const SPECIALS: Special[] = conditions.evolutions

/** Notes poe2db nouvelles ou modifiées depuis la dernière relecture. */
export const NOTES_TO_REVIEW = pendingNotes(catalog as unknown as Catalog, conditions)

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
      inputs: inputs.map((i) => ({
        label: `${i.qty} × ${i.name}${i.anyCategory && i.found ? ` (ex. ${i.found.name})` : ''}`,
        item: i.anyCategory ? i.found?.name ?? null : i.item ?? i.name,
      })),
      output: s.output, item: s.output, forge: false, place: s.place ?? null, condition: s.condition, risk: s.risk ?? null, cost, proceeds,
      profit: minus(proceeds, cost), listings: out?.listings ?? 0,
    }
  }).sort(byProfit)
}

export function forgeEvolutions(uniques: UniquePrice[], venues: Venue[]): Evolution[] {
  const index = priceIndex(uniques)
  // Verisium et Crests se vendent au Currency Exchange : prix payé, avec marge de sécurité.
  const buy = new Map(venues.filter((v) => v.side === 'buy').map((v) =>
    [v.name, v.options.find((o) => o.hubId === v.bestHubId)!.prudent]))
  const better = betterHubs(venues, 'buy')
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
      inputs: [
        { label: `1 × ${f.name} (${f.from})`, item: f.name },
        ...(f.ingredients as [string, number][]).map(([name, qty]) => ({ label: `${qty} × ${name}`, item: name, better: better.get(name) })),
      ],
      output: `${f.name} (${f.to})`,
      item: f.name,
      forge: true,
      place: null,
      condition: FORGE_CONDITION, risk: null,
      cost, proceeds: out.price, profit: out.price - cost, listings: out.listings,
    }]
  }).sort(byProfit)
}
