import axios from 'axios'

export const DEFAULT_LEAGUE = 'Runes of Aldur'

// Type values are case-sensitive and must match poe.ninja's API exactly.
// Verified 2026-06-03 by intercepting poe.ninja browser requests.
// See docs/poe-ninja-api.md for full reference and re-verification script.
export const CURRENCY_EXCHANGE_TYPES = [
  'Currency',
  'Fragments',
  'Essences',
  'Runes',
  'SoulCores',
  'Ritual',       // Omens
  'Breach',       // Breach Catalysts
  'Delirium',     // Distilled / Liquid Emotions
  'UncutGems',
  'Idols',
  'Expedition',
  'Verisium',
  'Abyss',        // Abyssal Bones
  'LineageSupportGems',
] as const

export type CurrencyExchangeType = (typeof CURRENCY_EXCHANGE_TYPES)[number]

export const CATEGORY_LABELS: Record<CurrencyExchangeType, string> = {
  Currency:           'Currency',
  Fragments:          'Fragment',
  Essences:           'Essence',
  Runes:              'Rune',
  SoulCores:          'Soul Core',
  Ritual:             'Omen',
  Breach:             'Breach',
  Delirium:           'Distilled Emotion',
  UncutGems:          'Uncut Gem',
  Idols:              'Idol',
  Expedition:         'Expedition',
  Verisium:           'Verisium',
  Abyss:              'Abyssal Bone',
  LineageSupportGems: 'Lineage Support Gem',
}

export const CATEGORY_COLORS: Record<CurrencyExchangeType, string> = {
  Currency:           'blue',
  Fragments:          'purple',
  Essences:           'amber',
  Runes:              'teal',
  SoulCores:          'rose',
  Ritual:             'pink',
  Breach:             'green',
  Delirium:           'violet',
  UncutGems:          'cyan',
  Idols:              'orange',
  Expedition:         'lime',
  Verisium:           'sky',
  Abyss:              'slate',
  LineageSupportGems: 'indigo',
}

// Response shape from poe.ninja PoE2 currency exchange API
export interface NinjaExchangeItem {
  id: string
  name: string
  image: string
  category: string
  detailsId: string
}

export interface NinjaExchangeLine {
  id: string
  primaryValue: number
  volumePrimaryValue: number
  maxVolumeCurrency: string
  maxVolumeRate: number
  sparkline?: { totalChange: number; data: (number | null)[] }
}

export interface NinjaExchangeResponse {
  core: {
    items: NinjaExchangeItem[]
    rates: Record<string, number>
    primary: string
    secondary: string
  }
  lines: NinjaExchangeLine[]
  items: NinjaExchangeItem[]
}

export interface NinjaLeague {
  name: string
  url: string
  displayName: string
  hardcore: boolean
  indexed: boolean
}

export interface NinjaPair {
  id: string
  rate: number            // value of the base item in terms of this pair currency
  volumePrimaryValue: number
}

export interface NinjaDetailResponse {
  item: NinjaExchangeItem
  pairs: NinjaPair[]
  core: NinjaExchangeResponse['core']
}

// Max number of items to fetch detail data for triangle detection.
// Higher = more triangles detected, but more API calls.
export const TRIANGLE_TOP_N = 20

const BASE = '/ninja-api'

export async function fetchCurrencyExchange(
  league: string,
  type: CurrencyExchangeType,
): Promise<{ type: CurrencyExchangeType; data: NinjaExchangeResponse }> {
  const { data } = await axios.get<NinjaExchangeResponse>(
    `${BASE}/poe2/api/economy/exchange/current/overview`,
    { params: { league, type } },
  )
  return { type, data }
}

export async function fetchAllCurrencyData(
  league: string,
): Promise<Array<{ type: CurrencyExchangeType; data: NinjaExchangeResponse }>> {
  const results = await Promise.allSettled(
    CURRENCY_EXCHANGE_TYPES.map((type) => fetchCurrencyExchange(league, type)),
  )
  return results
    .filter(
      (r): r is PromiseFulfilledResult<{ type: CurrencyExchangeType; data: NinjaExchangeResponse }> =>
        r.status === 'fulfilled',
    )
    .map((r) => r.value)
    .filter((r) => r.data.lines.length > 0)
}

export async function fetchCurrencyDetail(
  league: string,
  type: CurrencyExchangeType,
  detailsId: string,
): Promise<NinjaDetailResponse> {
  const { data } = await axios.get<NinjaDetailResponse>(
    `${BASE}/poe2/api/economy/exchange/current/details`,
    { params: { league, type, id: detailsId } },
  )
  return data
}

export async function fetchTriangleData(
  league: string,
): Promise<NinjaDetailResponse[]> {
  // 1. Fetch Currency overview to rank items by volume
  const { data: overview } = await axios.get<NinjaExchangeResponse>(
    `${BASE}/poe2/api/economy/exchange/current/overview`,
    { params: { league, type: 'Currency' } },
  )

  const itemMap = new Map(overview.items.map((i) => [i.id, i]))

  // Pick top N by volumePrimaryValue, keeping only items with a detailsId
  const topItems = [...overview.lines]
    .sort((a, b) => b.volumePrimaryValue - a.volumePrimaryValue)
    .slice(0, TRIANGLE_TOP_N)
    .map((line) => itemMap.get(line.id))
    .filter((item): item is NinjaExchangeItem => !!item?.detailsId)

  // 2. Fetch detail endpoints in parallel (allSettled so one 404 doesn't break everything)
  const results = await Promise.allSettled(
    topItems.map((item) => fetchCurrencyDetail(league, 'Currency', item.detailsId)),
  )

  return results
    .filter((r): r is PromiseFulfilledResult<NinjaDetailResponse> => r.status === 'fulfilled')
    .map((r) => r.value)
    .filter((d) => d.pairs.length >= 2)
}

export async function fetchLeagues(): Promise<NinjaLeague[]> {
  const { data } = await axios.get<{ economyLeagues: NinjaLeague[] }>(
    `${BASE}/poe2/api/data/index-state`,
  )
  return data.economyLeagues ?? []
}
