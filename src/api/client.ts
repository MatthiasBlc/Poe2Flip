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

export interface Values {
  hour: string
  items: ItemValue[]
  /** Taux de troc direct entre divine, chaos et exalted. */
  direct: { from: string; to: string; rate: number }[]
}

export interface FarmSession {
  id: number
  createdAt: string
  content: string
  minutes: number
  /** Divines tirées de ventes hors Currency Exchange, saisies à la main. */
  extraDiv: number
  /** Quantité négative = consommé. unitDiv est figé à la saisie. */
  items: { name: string; qty: number; unitDiv: number }[]
}

export interface NewFarmSession {
  league: string
  content: string
  minutes: number
  extraDiv: number
  items: { itemId: number; qty: number }[]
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
export const fetchValues = (league: string) => request<Values>(`/values${q(league)}`)
export const fetchUniques = (league: string) => request<UniquePrice[]>(`/uniques${q(league)}`)
export const fetchOrders = (league: string) => request<Order[]>(`/orders${q(league)}`)
export const deleteOrder = (id: number) => request(`/orders/${id}`, { method: 'DELETE' })
export const addOrder = (order: NewOrder) =>
  request('/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(order),
  })
export const fetchSessions = (league: string) => request<FarmSession[]>(`/sessions${q(league)}`)
export const deleteSession = (id: number) => request(`/sessions/${id}`, { method: 'DELETE' })
export const addSession = (session: NewFarmSession) =>
  request('/sessions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(session),
  })
