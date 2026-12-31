// Prix DEMANDÉS des uniques (annonces, via poe.ninja). Les uniques ne passent pas par le
// Currency Exchange : il n'existe pas de volume réellement échangé pour eux.
const TYPES = ['UniqueWeapons', 'UniqueArmours', 'UniqueAccessories', 'UniqueJewels', 'UniqueTablets']
const API = 'https://poe.ninja/poe2/api/economy/stash/current/item/overview'
const TTL_MS = 30 * 60_000

export interface UniquePrice {
  name: string
  base: string
  category: string
  /** Divines demandées. */
  price: number
  listings: number
  corrupted: boolean
  icon: string | null
}

interface Overview {
  core: { primary: string }
  lines: {
    name: string; baseType: string; category: string
    primaryValue: number | null; listingCount: number; corrupted: boolean; icon?: string
  }[]
}

async function fetchType(league: string, type: string): Promise<UniquePrice[]> {
  const res = await fetch(`${API}?${new URLSearchParams({ league, type })}`, {
    headers: { 'User-Agent': 'poe2-flip-finder/0.2' },
    signal: AbortSignal.timeout(15_000),
  })
  if (!res.ok) throw new Error(`poe.ninja ${type} : HTTP ${res.status}`)
  const { core, lines } = (await res.json()) as Overview
  if (lines.length && core.primary !== 'divine') throw new Error(`poe.ninja : prix en ${core.primary}`)
  return lines.flatMap((l) => l.primaryValue && l.primaryValue > 0 ? [{
    name: l.name, base: l.baseType, category: l.category,
    price: l.primaryValue, listings: l.listingCount, corrupted: l.corrupted, icon: l.icon ?? null,
  }] : [])
}

const cache = new Map<string, { at: number; body: Promise<UniquePrice[]> }>()

/** Au-delà de 30 min, rend encore les anciens prix pendant que les nouveaux arrivent. */
export function uniquePrices(league: string): Promise<UniquePrice[]> {
  const hit = cache.get(league)
  if (hit && Date.now() - hit.at < TTL_MS) return hit.body
  const body = Promise.all(TYPES.map((t) => fetchType(league, t))).then((all) => all.flat())
  const at = Date.now()
  if (!hit) {
    body.catch(() => cache.delete(league))
    cache.set(league, { at, body })
    return body
  }
  hit.at = at // un seul appel à la fois
  // En échec, les anciens prix restent et la demande suivante réessaie.
  body.then(() => cache.set(league, { at, body }), () => { hit.at = 0 })
  return hit.body
}
