import { create } from 'zustand'
import { fetchExchangeOffers } from '@/api/trade2'
import type { ExchangeOffer } from '@/api/trade2'
import { buildMarketSpread, computeLiveTriangles, robustBestIndex } from '@/lib/spreadEngine'
import type { MarketSpread, LiveEdgeGraph, LiveTriangle, NodeMeta } from '@/lib/spreadEngine'
import type { CurrencyExchangeType } from '@/api/ninja'

export interface ScanCandidate {
  name: string
  tradeId: string
  category: CurrencyExchangeType
  iconUrl: string
}

// Secondary hubs scanned against each other and against top items, so the
// edge graph contains 3-cycles (exalted is the implicit primary hub).
const HUB_IDS = ['divine', 'chaos']
// Items also scanned against divine (2 extra requests each) for triangle legs.
const CROSS_PAIR_COUNT = 5

/** Total trade2 requests a scan of these candidates will issue. */
export function countScanRequests(candidates: ScanCandidate[]): number {
  const hubs = candidates.filter((c) => HUB_IDS.includes(c.tradeId)).length
  const items = candidates.length - hubs
  const hubToHub = hubs === 2 ? 2 : 0
  return candidates.length * 2 + hubToHub + Math.min(items, CROSS_PAIR_COUNT) * 2
}

interface SpreadStore {
  results: MarketSpread[]
  triangles: LiveTriangle[]
  scanning: boolean
  progressDone: number
  progressTotal: number
  scannedAt: Date | null
  scanLeague: string | null
  error: string | null

  scanTopN: number
  setScanTopN: (n: number) => void

  startScan: (league: string, candidates: ScanCandidate[], names: Record<string, NodeMeta>) => void
  cancelScan: () => void
}

// Incremented on every start/cancel so an in-flight scan loop can detect
// it has been superseded and stop writing to the store.
let scanGeneration = 0

// Instant arbitrage (bid > ask) is the strongest signal — rank it above any
// spread, even though its spreadPct is negative.
const score = (s: MarketSpread) =>
  s.instantArbPct != null ? 1_000 + s.instantArbPct : (s.spreadPct ?? -Infinity)

export const useSpreadStore = create<SpreadStore>((set, get) => ({
  results: [],
  triangles: [],
  scanning: false,
  progressDone: 0,
  progressTotal: 0,
  scannedAt: null,
  scanLeague: null,
  error: null,

  scanTopN: 15,
  setScanTopN: (scanTopN) => set({ scanTopN }),

  cancelScan: () => {
    scanGeneration++
    set({ scanning: false })
  },

  startScan: (league, candidates, names) => {
    if (get().scanning) return
    const generation = ++scanGeneration
    const cancelled = () => generation !== scanGeneration

    const hubCandidates = candidates.filter((c) => HUB_IDS.includes(c.tradeId))
    const itemCandidates = candidates.filter((c) => !HUB_IDS.includes(c.tradeId))
    const crossItems = itemCandidates.slice(0, CROSS_PAIR_COUNT)

    set({
      scanning: true,
      results: [],
      triangles: [],
      progressDone: 0,
      progressTotal: countScanRequests(candidates),
      scanLeague: league,
      error: null,
    })

    void (async () => {
      const edges: LiveEdgeGraph = {}
      let failures = 0

      // One throttled request; records the directed edge and updates progress
      // + live triangles as soon as the data lands.
      const fetchEdge = async (from: string, to: string): Promise<ExchangeOffer[]> => {
        let offers: ExchangeOffer[] = []
        try {
          offers = await fetchExchangeOffers(league, from, to)
        } catch {
          failures++
        }
        const bestIdx = robustBestIndex(offers)
        if (bestIdx != null) {
          const fromEdges = edges[from] ?? (edges[from] = {})
          fromEdges[to] = {
            rate: 1 / offers[bestIdx].unitPrice,
            stock: offers.reduce((sum, o) => sum + o.stock, 0),
            offerCount: offers.length,
          }
        }
        if (!cancelled()) {
          set((s) => ({
            progressDone: s.progressDone + 1,
            triangles: computeLiveTriangles(edges, names),
          }))
        }
        return offers
      }

      const scanSpreadPair = async (candidate: ScanCandidate) => {
        const askOffers = await fetchEdge('exalted', candidate.tradeId)
        if (cancelled()) return
        const bidOffers = await fetchEdge(candidate.tradeId, 'exalted')
        if (cancelled()) return
        const spread = buildMarketSpread(candidate, askOffers, bidOffers)
        set((s) => ({
          results: [...s.results, spread].sort((a, b) => score(b) - score(a)),
        }))
      }

      // Phase A — hubs first: 6 requests give divine/chaos spreads plus the
      // exalted→divine→chaos→exalted triangle within the first rate windows.
      for (const hub of hubCandidates) {
        if (cancelled()) return
        await scanSpreadPair(hub)
      }
      if (hubCandidates.length === 2) {
        if (cancelled()) return
        await fetchEdge('divine', 'chaos')
        if (cancelled()) return
        await fetchEdge('chaos', 'divine')
      }

      // Phase B — bid/ask spreads for the remaining liquid items.
      for (const candidate of itemCandidates) {
        if (cancelled()) return
        await scanSpreadPair(candidate)
      }

      // Phase C — cross pairs item↔divine to open up more triangle legs.
      if (hubCandidates.some((h) => h.tradeId === 'divine')) {
        for (const candidate of crossItems) {
          if (cancelled()) return
          await fetchEdge(candidate.tradeId, 'divine')
          if (cancelled()) return
          await fetchEdge('divine', candidate.tradeId)
        }
      }

      if (cancelled()) return
      set({
        scanning: false,
        scannedAt: new Date(),
        error:
          failures > 0
            ? `${failures} requête(s) en échec (rate limit ou paire non listée)`
            : null,
      })
    })()
  },
}))
