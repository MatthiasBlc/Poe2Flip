import type { ExchangeOffer } from '@/api/trade2'
import type { CurrencyExchangeType } from '@/api/ninja'

export interface MarketSpread {
  /** Display name, e.g. "Divine Orb". */
  name: string
  tradeId: string
  category: CurrencyExchangeType
  iconUrl: string
  /** Best price to BUY 1 unit instantly (exalted paid), null if no asks. */
  bestAsk: number | null
  /** Best price to SELL 1 unit instantly (exalted received), null if no bids. */
  bestBid: number | null
  /** Ask − bid, in exalted per unit. */
  spreadEx: number | null
  /** Market-maker margin: buy at bid, resell at ask → (ask − bid) / bid. */
  spreadPct: number | null
  /** > 0 when bid > ask: instant riskless arbitrage (rare). */
  instantArbPct: number | null
  /** Offers paying exalted for the item (we buy from these). Best first. */
  askOffers: ExchangeOffer[]
  /** Offers paying the item for exalted (we sell into these). Best first. */
  bidOffers: ExchangeOffer[]
  /** Total stock across ask offers, in item units. */
  askStock: number
  /** Total stock across bid offers, in exalted. */
  bidStockEx: number
  /** Leading offers ignored as probable bait (isolated outlier prices). */
  askOutliers: number
  bidOutliers: number
}

/**
 * Best offer whose price is corroborated by the next one (within 25%).
 * Isolated top prices are classic bait/price-fixing listings from sellers
 * who never answer — trusting them produces fake instant-arb signals.
 * A single lonely offer is accepted as-is (nothing to corroborate against).
 */
export function robustBestIndex(offers: ExchangeOffer[]): number | null {
  if (offers.length === 0) return null
  for (let i = 0; i < offers.length - 1; i++) {
    if (offers[i + 1].unitPrice <= offers[i].unitPrice * 1.25) return i
  }
  return offers.length - 1
}

/** One direction of a live market pair: best executable rate + depth. */
export interface LiveEdge {
  /** Units of `to` received per 1 `from`, at the best listed offer. */
  rate: number
  /** Total stock across offers, in `to` units. */
  stock: number
  offerCount: number
}

/** edges[fromId][toId] — directed graph of live executable rates. */
export type LiveEdgeGraph = Record<string, Record<string, LiveEdge>>

export interface NodeMeta {
  name: string
  iconUrl: string
}

export interface LiveTriangleStep {
  fromId: string
  toId: string
  fromName: string
  toName: string
  fromIcon: string
  toIcon: string
  rate: number
}

export interface LiveTriangle {
  id: string
  steps: LiveTriangleStep[]
  /** Gain per cycle: (rate product − 1) × 100. */
  profitPct: number
  /** Largest starting amount (in exalted) the listed stocks can absorb. */
  maxCycleEx: number
  /** profitPct applied to maxCycleEx — total exalted extractable right now. */
  maxProfitEx: number
}

/**
 * Find profitable exalted → B → C → exalted cycles in the live edge graph.
 * Unlike poe.ninja consensus rates (internally consistent, see memory),
 * these are real listings so cycles with product > 1 are executable.
 */
export function computeLiveTriangles(
  edges: LiveEdgeGraph,
  names: Record<string, NodeMeta>,
  minProfitPct = 0.2,
): LiveTriangle[] {
  const out: LiveTriangle[] = []
  const exEdges = edges['exalted']
  if (!exEdges) return out

  const meta = (id: string): NodeMeta => names[id] ?? { name: id, iconUrl: '' }
  const step = (fromId: string, toId: string, rate: number): LiveTriangleStep => ({
    fromId,
    toId,
    fromName: meta(fromId).name,
    toName: meta(toId).name,
    fromIcon: meta(fromId).iconUrl,
    toIcon: meta(toId).iconUrl,
    rate,
  })

  for (const b of Object.keys(exEdges)) {
    const edgesB = edges[b]
    if (!edgesB) continue
    for (const c of Object.keys(edgesB)) {
      if (c === 'exalted' || c === b) continue
      const edgeCA = edges[c]?.['exalted']
      if (!edgeCA) continue

      const eAB = exEdges[b]
      const eBC = edgesB[c]
      const product = eAB.rate * eBC.rate * edgeCA.rate
      const profitPct = (product - 1) * 100
      if (profitPct < minProfitPct) continue

      // Each leg's stock caps the cycle; convert each cap back to starting exalted.
      const maxCycleEx = Math.min(
        eAB.stock / eAB.rate,
        eBC.stock / (eAB.rate * eBC.rate),
        edgeCA.stock / product,
      )

      out.push({
        id: `live-tri-${b}-${c}`,
        steps: [step('exalted', b, eAB.rate), step(b, c, eBC.rate), step(c, 'exalted', edgeCA.rate)],
        profitPct,
        maxCycleEx,
        maxProfitEx: maxCycleEx * (product - 1),
      })
    }
  }

  return out.sort((a, b) => b.profitPct - a.profitPct)
}

/**
 * Combine the two directions of a currency pair into a bid/ask view.
 *
 * @param askOffers offers from have=exalted, want=item — unitPrice is already
 *                  exalted per item; the cheapest is the best ask.
 * @param bidOffers offers from have=item, want=exalted — unitPrice is item per
 *                  exalted, so exalted received per item is 1/unitPrice; the
 *                  cheapest unitPrice gives the best bid.
 */
export function buildMarketSpread(
  meta: { name: string; tradeId: string; category: CurrencyExchangeType; iconUrl: string },
  askOffers: ExchangeOffer[],
  bidOffers: ExchangeOffer[],
): MarketSpread {
  const askIdx = robustBestIndex(askOffers)
  const bidIdx = robustBestIndex(bidOffers)
  const bestAsk = askIdx != null ? askOffers[askIdx].unitPrice : null
  const bestBid = bidIdx != null ? 1 / bidOffers[bidIdx].unitPrice : null

  let spreadEx: number | null = null
  let spreadPct: number | null = null
  let instantArbPct: number | null = null

  if (bestAsk != null && bestBid != null) {
    spreadEx = bestAsk - bestBid
    spreadPct = bestBid > 0 ? ((bestAsk - bestBid) / bestBid) * 100 : null
    if (bestBid > bestAsk) {
      instantArbPct = ((bestBid - bestAsk) / bestAsk) * 100
    }
  }

  return {
    ...meta,
    bestAsk,
    bestBid,
    spreadEx,
    spreadPct,
    instantArbPct,
    askOffers,
    bidOffers,
    askStock: askOffers.reduce((sum, o) => sum + o.stock, 0),
    bidStockEx: bidOffers.reduce((sum, o) => sum + o.stock, 0),
    askOutliers: askIdx ?? 0,
    bidOutliers: bidIdx ?? 0,
  }
}
