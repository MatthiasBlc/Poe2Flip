import type { CurrencyExchangeType, NinjaExchangeResponse, NinjaDetailResponse } from '@/api/ninja'

export interface NormalizedItem {
  name: string
  exValue: number
  count: number
  category: CurrencyExchangeType
  detailsId: string
  itemsPerExalted: number
  iconUrl: string
  sparklineChange: number
  sparklineData: (number | null)[]
}

export interface FlipOpportunity {
  id: string
  type: 'direct' | 'cross'
  buyItem: string
  buyItemCategory: CurrencyExchangeType
  buyItemIcon: string
  sellItem: string
  sellItemCategory: CurrencyExchangeType
  sellItemIcon: string
  buyCost: number
  sellValue: number
  profitEx: number
  profitPercent: number
  volume: number
  confidence: 'high' | 'medium' | 'low'
}

export interface TriangleStep {
  from: string
  to: string
  rate: number      // `to` units received per 1 `from`
  fromIcon: string
  toIcon: string
}

export interface TriangleOpportunity {
  id: string
  steps: TriangleStep[]
  profitPercent: number
  profitEx: number   // profit in exalted per 1 exalted cycled
  volume: number
  confidence: 'high' | 'medium' | 'low'
}

function getConfidence(volume: number): FlipOpportunity['confidence'] {
  if (volume > 500) return 'high'
  if (volume >= 100) return 'medium'
  return 'low'
}

/**
 * Compute items per exalted from a line's maxVolumeRate.
 *
 * maxVolumeRate means: how many of THIS ITEM you get per 1 maxVolumeCurrency.
 * We normalise to exalted since that's the PoE2 base trading currency.
 *
 * exalted_rate = how many exalted per 1 divine (from core.rates.exalted)
 *
 *   maxVolumeCurrency = "exalted" → items_per_ex = maxVolumeRate
 *   maxVolumeCurrency = "divine"  → items_per_ex = maxVolumeRate / exalted_rate
 *   maxVolumeCurrency = "chaos"   → items_per_ex = maxVolumeRate * chaos_per_ex
 *     where chaos_per_ex = chaos_rate / exalted_rate
 */
function computeItemsPerExalted(
  maxVolumeRate: number,
  maxVolumeCurrency: string,
  exaltedRate: number,
  chaosRate: number,
): number {
  if (maxVolumeRate <= 0 || exaltedRate <= 0) return 0
  switch (maxVolumeCurrency) {
    case 'exalted':
      return maxVolumeRate
    case 'divine':
      return maxVolumeRate / exaltedRate
    case 'chaos': {
      const chaosPerEx = chaosRate / exaltedRate
      return maxVolumeRate * chaosPerEx
    }
    default:
      return 0
  }
}

export function normalizeItems(
  responses: Array<{ type: CurrencyExchangeType; data: NinjaExchangeResponse }>,
): NormalizedItem[] {
  const items: NormalizedItem[] = []

  for (const { type, data } of responses) {
    const exaltedRate = data.core.rates['exalted'] ?? 1
    const chaosRate = data.core.rates['chaos'] ?? 1

    // Build item lookup map
    const itemMap = new Map(data.items.map((i) => [i.id, i]))

    for (const line of data.lines) {
      if (!line.primaryValue || line.primaryValue <= 0) continue

      const itemDef = itemMap.get(line.id)
      if (!itemDef) continue

      const exValue = line.primaryValue * exaltedRate

      const itemsPerExalted = computeItemsPerExalted(
        line.maxVolumeRate,
        line.maxVolumeCurrency,
        exaltedRate,
        chaosRate,
      )

      items.push({
        name: itemDef.name,
        exValue,
        count: line.volumePrimaryValue,
        category: type,
        detailsId: itemDef.detailsId,
        itemsPerExalted,
        iconUrl: itemDef.image ? `https://poe.ninja${itemDef.image}` : '',
        sparklineChange: line.sparkline?.totalChange ?? 0,
        sparklineData: line.sparkline?.data ?? [],
      })
    }
  }

  return items
}

export function computeFlips(
  items: NormalizedItem[],
  minProfitPercent = 3,
): FlipOpportunity[] {
  const opportunities: FlipOpportunity[] = []
  const seen = new Set<string>()

  // Direct flips: detect when the market rate (itemsPerExalted) implies a different
  // exalted value than the primaryValue consensus. A divergence means the item
  // is trading at a discount/premium vs the global consensus price.
  //
  // buyAt  = 1 / itemsPerExalted  (exalted per item — what you actually pay)
  // fairAt = exValue              (exalted per item — consensus value)
  //
  // If fairAt > buyAt by threshold → buying at market is profitable vs fair value.
  for (const item of items) {
    if (item.itemsPerExalted <= 0 || item.exValue <= 0) continue

    const buyAt = 1 / item.itemsPerExalted
    const fairAt = item.exValue
    const profit = fairAt - buyAt
    const profitPct = (profit / buyAt) * 100

    if (profitPct < minProfitPercent) continue

    const id = `direct-${item.name}`
    if (seen.has(id)) continue
    seen.add(id)

    opportunities.push({
      id,
      type: 'direct',
      buyItem: item.name,
      buyItemCategory: item.category,
      buyItemIcon: item.iconUrl,
      sellItem: item.name,
      sellItemCategory: item.category,
      sellItemIcon: item.iconUrl,
      buyCost: buyAt,
      sellValue: fairAt,
      profitEx: profit,
      profitPercent: profitPct,
      volume: item.count,
      confidence: getConfidence(item.count),
    })
  }

  // Note: cross-currency (A→exalted→B) loops are omitted intentionally.
  // With poe.ninja consensus prices, unitsOfB * B.exValue always equals A.exValue,
  // so cross-currency profit collapses to the same direct-flip spread already
  // captured above. Real cross-pair arbitrage is handled by computeTriangles().

  return opportunities.sort((a, b) => b.profitPercent - a.profitPercent)
}

/**
 * Detect triangular arbitrage from poe.ninja detail data.
 *
 * Each NinjaDetailResponse provides the direct trading pairs for one item.
 * pair.rate = how many of `pair.id` you get per 1 unit of the base item.
 *
 * Triangle A→B→C→A is profitable when:
 *   rateAB * rateBC * rateCA > 1
 *
 * We try every ordered triple of items and all 6 rotation directions.
 * Duplicates (same cycle, different start) are collapsed via canonical ID.
 */
export function computeTriangles(
  details: NinjaDetailResponse[],
  normalizedItems: NormalizedItem[],
  minProfitPercent = 0.3,
): TriangleOpportunity[] {
  const opportunities: TriangleOpportunity[] = []
  const seen = new Set<string>()

  // Build exchange graph: id → { pairId → rate }
  // rate(A, B) = how many B you get per 1 A (direct pair)
  const graph = new Map<string, Map<string, number>>()
  const nameById = new Map<string, string>()
  const iconById = new Map<string, string>()

  for (const detail of details) {
    const baseId = detail.item.id
    nameById.set(baseId, detail.item.name)
    iconById.set(baseId, detail.item.image ? `https://poe.ninja${detail.item.image}` : '')

    const edges = new Map<string, number>()
    for (const pair of detail.pairs) {
      // pair.rate = value of base in pair.id currency = pair.id per base
      edges.set(pair.id, pair.rate)
    }
    graph.set(baseId, edges)
  }

  // Also register pair currency nodes that appear as targets
  for (const detail of details) {
    for (const pair of detail.pairs) {
      if (!nameById.has(pair.id)) {
        // find name in normalized items by detailsId
        const found = normalizedItems.find((i) => i.detailsId === pair.id)
        if (found) {
          nameById.set(pair.id, found.name)
          iconById.set(pair.id, found.iconUrl)
        }
      }
    }
  }

  const nodes = Array.from(graph.keys())

  for (const a of nodes) {
    const edgesA = graph.get(a)!
    for (const b of Array.from(edgesA.keys())) {
      const rateAB = edgesA.get(b)!
      const edgesB = graph.get(b)
      if (!edgesB) continue

      for (const c of Array.from(edgesB.keys())) {
        if (c === a) continue
        const rateBC = edgesB.get(c)!
        const edgesC = graph.get(c)
        if (!edgesC) continue
        const rateCA = edgesC.get(a)
        if (rateCA == null) continue

        const product = rateAB * rateBC * rateCA
        const profitPct = (product - 1) * 100

        if (profitPct < minProfitPercent) continue

        // Canonical ID: sort the 3 node IDs so rotations collapse to one entry
        const canonicalId = `tri-${[a, b, c].sort().join('-')}`
        if (seen.has(canonicalId)) continue
        seen.add(canonicalId)

        // profitEx = how many exalted you gain per 1 unit of starting currency cycled.
        // e.g. start=divine, product=1.1051, exRate=74.96 ex/div
        // → profit = 0.1051 divine = 0.1051 * 74.96 = 7.88 exalted
        const exNode = nodes.find((n) => nameById.get(n) === 'Exalted Orb')
        const startEdges = graph.get(a)
        const exRateFromA = exNode && startEdges ? (startEdges.get(exNode) ?? null) : null
        const profitEx = exRateFromA ? (product - 1) * exRateFromA : profitPct / 100

        // Volume: use the minimum volumePrimaryValue across the 3 pairs
        const vol = Math.min(
          details.find((d) => d.item.id === a)?.pairs.find((p) => p.id === b)?.volumePrimaryValue ?? 0,
          details.find((d) => d.item.id === b)?.pairs.find((p) => p.id === c)?.volumePrimaryValue ?? 0,
          details.find((d) => d.item.id === c)?.pairs.find((p) => p.id === a)?.volumePrimaryValue ?? 0,
        )

        opportunities.push({
          id: canonicalId,
          steps: [
            { from: nameById.get(a) ?? a, to: nameById.get(b) ?? b, rate: rateAB, fromIcon: iconById.get(a) ?? '', toIcon: iconById.get(b) ?? '' },
            { from: nameById.get(b) ?? b, to: nameById.get(c) ?? c, rate: rateBC, fromIcon: iconById.get(b) ?? '', toIcon: iconById.get(c) ?? '' },
            { from: nameById.get(c) ?? c, to: nameById.get(a) ?? a, rate: rateCA, fromIcon: iconById.get(c) ?? '', toIcon: iconById.get(a) ?? '' },
          ],
          profitPercent: profitPct,
          profitEx,
          volume: vol,
          confidence: getConfidence(vol),
        })
      }
    }
  }

  return opportunities.sort((a, b) => b.profitPercent - a.profitPercent)
}
