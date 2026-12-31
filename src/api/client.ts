import type { LootDay } from '@/lib/lootIndex'
import type { HubRate } from '@/lib/budget'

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
  /** Prix prudent de la devise conseillée contre prix moyen de l'habituelle. */
  gain: number
  /** Divines gagnées par heure en captant 10 % des échanges, estimation sévère ; peut être négatif. */
  divPerHour: number
  options: VenueOption[]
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

/** Ce que les 20 premiers conseils de chaque heure ont donné ensuite, sur 7 jours. */
export interface Track {
  tab: 'flip' | Side
  cases: number
  /** Heures avec au moins un conseil vérifié. */
  hours: number
  /** Part de conseils gagnants ; un conseil resté sans vente compte comme perdu. */
  won: number
  won24h: number | null
  /** Gain ou économie, médianes : annoncé, puis constaté. */
  planned: number
  actual: number
}

export interface Values {
  hour: string
  items: ItemValue[]
  /** Troc direct entre divine, chaos et exalted : taux moyen, puis avec marge de sécurité. */
  direct: HubRate[]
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
/** null tant que le premier bilan n'est pas prêt. */
export const fetchTrack = (league: string) => request<{ hour: string; items: Track[] } | null>(`/track${q(league)}`)
export const fetchValues = (league: string) => request<Values>(`/values${q(league)}`)
export const fetchLoot = (league: string) => request<{ hour: string; items: LootDay[] }>(`/loot${q(league)}`)
export const fetchUniques = (league: string) => request<UniquePrice[]>(`/uniques${q(league)}`)
