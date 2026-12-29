import { useQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { fetchAllCurrencyData } from '@/api/ninja'
import { normalizeItems, computeFlips } from '@/lib/flipEngine'
import type { FlipOpportunity } from '@/lib/flipEngine'
import { useAppStore } from '@/store/useAppStore'
import { FlipRow } from './FlipRow'
import { RefreshStatus } from './RefreshStatus'
import { FilterBar } from './FilterBar'
import { TriangleSection } from './TriangleSection'
import { DocsTab } from './DocsTab'
import { StrategiesTab } from './StrategiesTab'
import { TrendTab } from './TrendTab'
import { LeagueMechanicsTab } from './LeagueMechanicsTab'
import { SpreadTab } from './SpreadTab'
import { RecipesTab } from './RecipesTab'
import { ChevronUp, ChevronDown, TrendingUp, ArrowLeftRight, Triangle, BookOpen, Lightbulb, Layers, Radar, Hammer } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { SortKey } from '@/store/useAppStore'

type Tab = 'spread' | 'recipes' | 'direct' | 'triangle' | 'trends' | 'leagues' | 'strategies' | 'docs'

function SkeletonRow() {
  return (
    <tr className="border-b border-border/50">
      {Array.from({ length: 9 }).map((_, i) => (
        <td key={i} className="px-4 py-3">
          <div className="h-4 rounded bg-zinc-800 animate-pulse" />
        </td>
      ))}
    </tr>
  )
}

function SortHeader({
  label,
  sortKey,
  current,
  onSort,
}: {
  label: string
  sortKey: SortKey
  current: SortKey
  onSort: (k: SortKey) => void
}) {
  const active = current === sortKey
  return (
    <th
      className="px-4 py-3 text-right text-xs font-medium text-muted-foreground uppercase tracking-wide cursor-pointer select-none hover:text-foreground transition-colors"
      onClick={() => onSort(sortKey)}
    >
      <span className="inline-flex items-center gap-1 justify-end">
        {label}
        {active ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3 opacity-30" />}
      </span>
    </th>
  )
}

export function FlipTable() {
  const { league, minProfitPercent, minVolume, categories, confidenceFilter, sortKey, setSortKey } = useAppStore()
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)
  const [tab, setTab] = useState<Tab>('triangle')

  const { data, isFetching, isLoading, isError } = useQuery({
    queryKey: ['ninja', league],
    queryFn: async () => {
      const result = await fetchAllCurrencyData(league)
      setLastUpdated(new Date())
      return result
    },
    staleTime: 5 * 60 * 1000,
    refetchInterval: 5 * 60 * 1000,
  })

  const allNormalizedItems = useMemo(() => {
    if (!data || data.length === 0) return []
    return normalizeItems(data)
  }, [data])

  const opportunities = useMemo(() => {
    if (allNormalizedItems.length === 0) return []

    const filtered = allNormalizedItems.filter((item) => categories.includes(item.category))
    const opps = computeFlips(filtered, minProfitPercent)

    return opps
      .filter((o) => o.volume >= minVolume)
      .filter((o) => {
        if (confidenceFilter === 'high') return o.confidence === 'high'
        if (confidenceFilter === 'high-medium') return o.confidence !== 'low'
        return true
      })
      .sort((a, b) => {
        if (sortKey === 'profitEx') return b.profitEx - a.profitEx
        if (sortKey === 'volume') return b.volume - a.volume
        return b.profitPercent - a.profitPercent
      })
  }, [data, categories, minProfitPercent, minVolume, confidenceFilter, sortKey])

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <FilterBar />
        <RefreshStatus lastUpdated={lastUpdated} isFetching={isFetching} />
      </div>

      {isError && (
        <div className="rounded-lg border border-red-800/50 bg-red-950/30 px-4 py-3 text-sm text-red-400">
          Failed to fetch data from poe.ninja. Results may be incomplete or unavailable.
        </div>
      )}

      {/* Tab bar */}
      <div className="flex items-center gap-1 border-b border-border">
        <button
          onClick={() => setTab('spread')}
          className={cn(
            'flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors',
            tab === 'spread'
              ? 'border-amber-500 text-amber-400'
              : 'border-transparent text-muted-foreground hover:text-foreground',
          )}
        >
          <Radar className="h-4 w-4" />
          Spreads Live
        </button>
        <button
          onClick={() => setTab('recipes')}
          className={cn(
            'flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors',
            tab === 'recipes'
              ? 'border-amber-500 text-amber-400'
              : 'border-transparent text-muted-foreground hover:text-foreground',
          )}
        >
          <Hammer className="h-4 w-4" />
          Recettes Craft
        </button>
        <button
          onClick={() => setTab('triangle')}
          className={cn(
            'flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors',
            tab === 'triangle'
              ? 'border-amber-500 text-amber-400'
              : 'border-transparent text-muted-foreground hover:text-foreground',
          )}
        >
          <Triangle className="h-4 w-4" />
          Arbitrage Triangulaire
        </button>
        <button
          onClick={() => setTab('direct')}
          className={cn(
            'flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors',
            tab === 'direct'
              ? 'border-amber-500 text-amber-400'
              : 'border-transparent text-muted-foreground hover:text-foreground',
          )}
        >
          <ArrowLeftRight className="h-4 w-4" />
          Flips Directs
        </button>
        <button
          onClick={() => setTab('trends')}
          className={cn(
            'flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors',
            tab === 'trends'
              ? 'border-amber-500 text-amber-400'
              : 'border-transparent text-muted-foreground hover:text-foreground',
          )}
        >
          <TrendingUp className="h-4 w-4" />
          Tendances
        </button>
        <button
          onClick={() => setTab('leagues')}
          className={cn(
            'flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors',
            tab === 'leagues'
              ? 'border-amber-500 text-amber-400'
              : 'border-transparent text-muted-foreground hover:text-foreground',
          )}
        >
          <Layers className="h-4 w-4" />
          Mécaniques
        </button>
        <button
          onClick={() => setTab('strategies')}
          className={cn(
            'flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors ml-auto',
            tab === 'strategies'
              ? 'border-amber-500 text-amber-400'
              : 'border-transparent text-muted-foreground hover:text-foreground',
          )}
        >
          <Lightbulb className="h-4 w-4" />
          Stratégies
        </button>
        <button
          onClick={() => setTab('docs')}
          className={cn(
            'flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors',
            tab === 'docs'
              ? 'border-amber-500 text-amber-400'
              : 'border-transparent text-muted-foreground hover:text-foreground',
          )}
        >
          <BookOpen className="h-4 w-4" />
          API Docs
        </button>
      </div>

      {/* Live spread tab — real bid/ask from the official trade API */}
      {tab === 'spread' && <SpreadTab items={allNormalizedItems} />}

      {/* Combine-craft recipes — buy components, free craft, sell result */}
      {tab === 'recipes' && <RecipesTab items={allNormalizedItems} />}

      {/* Triangle tab */}
      {tab === 'triangle' && (
        <TriangleSection normalizedItems={allNormalizedItems} />
      )}

      {/* Direct flips tab */}
      {tab === 'direct' && (
        <>
          <div className="rounded-lg border border-border overflow-hidden">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border bg-secondary/50">
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wide w-8">#</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wide">Buy</th>
                  <th className="px-3 py-3 w-8" />
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wide">Sell</th>
                  <SortHeader label="Profit (ex)" sortKey="profitEx" current={sortKey} onSort={setSortKey} />
                  <SortHeader label="Profit %" sortKey="profitPercent" current={sortKey} onSort={setSortKey} />
                  <SortHeader label="Volume" sortKey="volume" current={sortKey} onSort={setSortKey} />
                  <th className="px-4 py-3 text-center text-xs font-medium text-muted-foreground uppercase tracking-wide">Confidence</th>
                  <th className="px-4 py-3 text-center text-xs font-medium text-muted-foreground uppercase tracking-wide">Action</th>
                </tr>
              </thead>
              <tbody>
                {isLoading &&
                  Array.from({ length: 8 }).map((_, i) => <SkeletonRow key={i} />)}

                {!isLoading && opportunities.length === 0 && (
                  <tr>
                    <td colSpan={9} className="px-4 py-16 text-center">
                      <div className="flex flex-col items-center gap-3 text-muted-foreground">
                        <TrendingUp className="h-10 w-10 opacity-20" />
                        <p className="text-sm font-medium">No flip opportunities found</p>
                        <p className="text-xs">Try lowering your minimum profit % or volume filters</p>
                      </div>
                    </td>
                  </tr>
                )}

                {!isLoading &&
                  opportunities.map((opp: FlipOpportunity, i: number) => (
                    <FlipRow key={opp.id} opp={opp} rank={i + 1} league={league} />
                  ))}
              </tbody>
            </table>
          </div>

          {!isLoading && opportunities.length > 0 && (
            <p className="text-xs text-muted-foreground text-right">
              {opportunities.length} opportunities · Data from poe.ninja
            </p>
          )}
        </>
      )}

      {/* Trends tab */}
      {tab === 'trends' && <TrendTab items={allNormalizedItems} />}

      {/* League mechanics tab */}
      {tab === 'leagues' && <LeagueMechanicsTab items={allNormalizedItems} />}

      {/* Strategies tab */}
      {tab === 'strategies' && <StrategiesTab />}

      {/* Docs tab */}
      {tab === 'docs' && <DocsTab />}
    </div>
  )
}
