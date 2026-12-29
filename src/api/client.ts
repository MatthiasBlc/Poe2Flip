import type { LootDay } from '@/lib/lootIndex'

export type Side = 'sell' | 'buy'

export interface VenueOption {
  hubId: number
  hub: string
  /** Divines par objet, moyenne des échanges réels sur 3 h. */
  price: number
  /** Idem, au quart du chemin vers le pire prix de l'heure. */
  prudent: number
  /** Unités de devise par objet, échanges réels sur 3 h. */
  rate: number
  unitsPerHour: number
  hours12: number
  liquid: boolean
  /** Offres concurrentes affichées ÷ échanges réels par heure : indicatif, manipulable. */
  queueHours: number
  /** Taxe en or par objet. */
  goldPerItem: number | null
}

export interface Venue {
  side: Side
  itemId: number
  name: string
  bestHubId: number
  usualHubId: number
  gain: number
  /** Divines gagnées par heure en captant 10 % des échanges, estimation sévère ; peut être négatif. */
  divPerHour: number
  options: VenueOption[]
}

export interface Order {
  id: number
  createdAt: string
  side: Side
  item: string
  hub: string
  itemQty: number
  hubQty: number
  gold: number | null
  refRate: number | null
}

export interface NewOrder {
  league: string
  side: Side
  itemId: number
  hubId: number
  itemQty: number
  hubQty: number
  gold: number | null
  refRate: number | null
}

export interface UniquePrice {
  name: string
  base: string
  category: string
  /** Divines DEMANDÉES dans les annonces, pas un prix échangé. */
  price: number
  listings: number
  corrupted: boolean
  icon: string | null
}

export interface ItemValue {
  id: number
  name: string
  /** Chemin d'image du jeu, sans extension. */
  icon: string | null
  category: string
  /** Devise où passent le plus d'objets : c'est elle qui donne la valeur. */
  hub: string
  lastHour: string
  /** Divines, échanges réels (3 h jusqu'au dernier échange connu). */
  div: number
  div1d: number | null
  div7d: number | null
  unitsDay: number
  /** Devise mieux payée sur 24 h, et combien de fois plus ; null si aucune. */
  topHub: string | null
  topRatio: number | null
}

/** Acheter un objet avec une monnaie, le revendre contre une autre. */
export interface Flip {
  itemId: number
  name: string
  /** Tour entre monnaies seules : montré pour comparaison, même perdant. */
  pure: boolean
  buyHub: string
  sellHub: string
  /** Unités de monnaie par objet, marge de sécurité comprise. */
  buyRate: number
  sellRate: number
  /** Retour à la monnaie de départ compris. */
  gain: number
  divPerHour: number
  /** Objets par heure, et leur valeur en divines, en captant 10 % des échanges. */
  qty: number
  stake: number
  unitsPerHour: number
  queueHours: number
  /** Or par divine gagnée : les deux ordres, puis le change de retour. */
  goldPerDiv: number | null
  goldBackPerDiv: number | null
}

export interface Values {
  hour: string
  items: ItemValue[]
  /** Taux de troc direct entre divine, chaos et exalted. */
  direct: { from: string; to: string; rate: number }[]
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, init)
  const body = await res.json().catch(() => null)
  if (!res.ok) throw new Error(body?.error ?? 'API locale injoignable (npm run dev)')
  return body as T
}

const q = (league: string) => `?league=${encodeURIComponent(league)}`

export const fetchLeagues = () => request<string[]>('/leagues')
export const fetchVenues = (league: string) =>
  request<{ hour: string; items: Venue[] }>(`/venues${q(league)}`)
export const fetchFlips = (league: string) => request<{ hour: string; items: Flip[] }>(`/flips${q(league)}`)
export const fetchValues = (league: string) => request<Values>(`/values${q(league)}`)
export const fetchLoot = (league: string) => request<{ hour: string; items: LootDay[] }>(`/loot${q(league)}`)
export const fetchUniques = (league: string) => request<UniquePrice[]>(`/uniques${q(league)}`)
export const fetchOrders = (league: string) => request<Order[]>(`/orders${q(league)}`)
export const deleteOrder = (id: number) => request(`/orders/${id}`, { method: 'DELETE' })
export const addOrder = (order: NewOrder) =>
  request('/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(order),
  })
