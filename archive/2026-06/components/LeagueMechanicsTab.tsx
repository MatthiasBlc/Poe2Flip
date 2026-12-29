import { useMemo, useState } from 'react'
import type { NormalizedItem } from '@/lib/flipEngine'
import type { CurrencyExchangeType } from '@/api/ninja'
import { cn, formatEx, formatChaos } from '@/lib/utils'
import { TrendingUp, TrendingDown, Minus } from 'lucide-react'

// ── Mechanic definitions ──────────────────────────────────────────────────────

interface MechanicDef {
  id: string
  label: string
  icon: string              // emoji placeholder — swappable for img later
  categories: CurrencyExchangeType[]
  color: string             // Tailwind colour token
}

const MECHANICS: MechanicDef[] = [
  {
    id: 'ritual',
    label: 'Ritual',
    icon: '🩸',
    categories: ['Ritual'],
    color: 'pink',
  },
  {
    id: 'delirium',
    label: 'Delirium',
    icon: '🌫️',
    categories: ['Delirium'],
    color: 'violet',
  },
  {
    id: 'expedition',
    label: 'Expedition',
    icon: '🧭',
    categories: ['Expedition', 'Verisium'],
    color: 'lime',
  },
  {
    id: 'breach',
    label: 'Breach',
    icon: '💥',
    categories: ['Breach'],
    color: 'green',
  },
  {
    id: 'abyss',
    label: 'Abyss',
    icon: '🕳️',
    categories: ['Abyss'],
    color: 'slate',
  },
]

// ── Derived stats per mechanic ────────────────────────────────────────────────

interface MechanicStats {
  def: MechanicDef
  items: NormalizedItem[]
  itemCount: number
  /** volume-weighted mean price in ex */
  avgPriceEx: number
  /**
   * Drop-proxy EV: Σ(count) / Σ(count/price)
   * count/price ≈ units sold ≈ units dropped → harmonic-weighted mean price.
   * Represents the expected value per item drop, weighted by estimated drop frequency.
   */
  evPerDropEx: number
  /** total ex traded over 7 days ≈ Σ(price × volume) */
  marketCapEx: number
  /** weekly volume in divine (sum of item.count) */
  totalVolume: number
  /** estimated total units traded this week = Σ(count / price) */
  totalUnitsTradedProxy: number
  /** volume-weighted mean sparkline change */
  trendPct: number
  /** p25 / p50 / p75 prices */
  p25: number
  p50: number
  p75: number
  /** top 5 items by estimated units dropped = count / price */
  topItemsByDrop: NormalizedItem[]
  /** top 5 items by price */
  topItems: NormalizedItem[]
  /** price concentration: what % of market cap comes from the top 3 items */
  concentrationPct: number
}

function computeStats(items: NormalizedItem[], def: MechanicDef): MechanicStats {
  const subset = items.filter((i) => def.categories.includes(i.category) && i.exValue > 0)
  const n = subset.length
  if (n === 0) {
    return {
      def, items: [], itemCount: 0, avgPriceEx: 0, evPerDropEx: 0,
      marketCapEx: 0, totalVolume: 0, totalUnitsTradedProxy: 0,
      trendPct: 0, p25: 0, p50: 0, p75: 0,
      topItemsByDrop: [], topItems: [], concentrationPct: 0,
    }
  }

  const totalVol = subset.reduce((s, i) => s + i.count, 0)
  const marketCap = subset.reduce((s, i) => s + i.exValue * i.count, 0)
  const avgPrice = totalVol > 0 ? marketCap / totalVol : 0

  // Drop-proxy EV: count/price ≈ units sold ≈ units dropped
  // EV per drop = total_volume / total_units = Σcount / Σ(count/price)
  const totalUnits = subset.reduce((s, i) => s + i.count / i.exValue, 0)
  const evPerDrop = totalUnits > 0 ? totalVol / totalUnits : 0

  // Volume-weighted sparkline trend
  const trendNum = subset.reduce((s, i) => s + i.sparklineChange * i.count, 0)
  const trendPct = totalVol > 0 ? trendNum / totalVol : 0

  // Percentiles (by price, unweighted)
  const sorted = [...subset].sort((a, b) => a.exValue - b.exValue)
  const p = (pct: number) => sorted[Math.floor((n - 1) * pct)].exValue

  const top5 = [...subset].sort((a, b) => b.exValue - a.exValue).slice(0, 5)
  const top3Cap = top5.slice(0, 3).reduce((s, i) => s + i.exValue * i.count, 0)
  const concentration = marketCap > 0 ? (top3Cap / marketCap) * 100 : 0

  // Most commonly dropped items (by estimated units)
  const top5ByDrop = [...subset]
    .sort((a, b) => b.count / b.exValue - a.count / a.exValue)
    .slice(0, 5)

  return {
    def,
    items: subset,
    itemCount: n,
    avgPriceEx: avgPrice,
    evPerDropEx: evPerDrop,
    marketCapEx: marketCap,
    totalVolume: totalVol,
    totalUnitsTradedProxy: totalUnits,
    trendPct,
    p25: p(0.25),
    p50: p(0.5),
    p75: p(0.75),
    topItemsByDrop: top5ByDrop,
    topItems: top5,
    concentrationPct: concentration,
  }
}

// ── Sub-components ────────────────────────────────────────────────────────────

type SortKey = 'evPerDrop' | 'marketCap' | 'trend'

const COLOR_MAP: Record<string, { bg: string; ring: string; text: string; bar: string }> = {
  pink:   { bg: 'bg-pink-900/20',   ring: 'ring-pink-700/40',   text: 'text-pink-400',   bar: 'bg-pink-500' },
  violet: { bg: 'bg-violet-900/20', ring: 'ring-violet-700/40', text: 'text-violet-400', bar: 'bg-violet-500' },
  lime:   { bg: 'bg-lime-900/20',   ring: 'ring-lime-700/40',   text: 'text-lime-400',   bar: 'bg-lime-500' },
  green:  { bg: 'bg-green-900/20',  ring: 'ring-green-700/40',  text: 'text-green-400',  bar: 'bg-green-500' },
  slate:  { bg: 'bg-slate-800/40',  ring: 'ring-slate-600/40',  text: 'text-slate-400',  bar: 'bg-slate-500' },
}

function TrendIndicator({ pct }: { pct: number }) {
  if (pct > 5) return <span className="flex items-center gap-0.5 text-green-400 text-xs font-medium"><TrendingUp className="h-3 w-3" />+{pct.toFixed(0)}%</span>
  if (pct < -5) return <span className="flex items-center gap-0.5 text-red-400 text-xs font-medium"><TrendingDown className="h-3 w-3" />{pct.toFixed(0)}%</span>
  return <span className="flex items-center gap-0.5 text-zinc-500 text-xs"><Minus className="h-3 w-3" />~0%</span>
}

function PriceBar({ p25, p50, p75, max }: { p25: number; p50: number; p75: number; max: number }) {
  if (max <= 0) return null
  const scale = (v: number) => Math.min(100, (v / max) * 100)
  return (
    <div className="relative h-1.5 w-full rounded-full bg-zinc-800 overflow-hidden">
      {/* IQR */}
      <div
        className="absolute h-full bg-amber-500/40"
        style={{ left: `${scale(p25)}%`, width: `${scale(p75) - scale(p25)}%` }}
      />
      {/* Median */}
      <div
        className="absolute h-full w-0.5 bg-amber-400"
        style={{ left: `${scale(p50)}%` }}
      />
    </div>
  )
}

function ConcentrationPill({ pct }: { pct: number }) {
  const label = pct > 80 ? 'Concentré' : pct > 50 ? 'Mixte' : 'Dispersé'
  const cls =
    pct > 80
      ? 'bg-red-900/40 text-red-400'
      : pct > 50
      ? 'bg-yellow-900/40 text-yellow-400'
      : 'bg-green-900/40 text-green-400'
  return (
    <span className={cn('rounded px-1.5 py-0.5 text-xs font-medium', cls)}>
      {label} ({pct.toFixed(0)}%)
    </span>
  )
}

function MechanicCard({ stats, rank }: { stats: MechanicStats; rank: number }) {
  const c = COLOR_MAP[stats.def.color] ?? COLOR_MAP.slate
  const maxPrice = stats.topItems[0]?.exValue ?? 1

  return (
    <div className={cn('rounded-xl border p-5 flex flex-col gap-4', c.bg, `ring-1 ${c.ring}`)}>
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-3">
          <span className="text-2xl leading-none" role="img">{stats.def.icon}</span>
          <div>
            <div className="flex items-center gap-2">
              <span className={cn('text-xs font-bold uppercase tracking-widest', c.text)}>#{rank}</span>
              <h3 className="text-base font-bold text-foreground">{stats.def.label}</h3>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">{stats.itemCount} items sur le marché</p>
          </div>
        </div>
        <TrendIndicator pct={stats.trendPct} />
      </div>

      {/* Key metrics */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-lg bg-black/20 px-3 py-2">
          <p className="text-xs text-muted-foreground">EV par drop estimé</p>
          <p className="text-lg font-bold text-foreground tabular-nums">{formatEx(stats.evPerDropEx)}ex</p>
          <p className="text-[10px] text-zinc-600 mt-0.5">Σvol / Σ(vol/prix)</p>
        </div>
        <div className="rounded-lg bg-black/20 px-3 py-2">
          <p className="text-xs text-muted-foreground">Market cap 7j</p>
          <p className="text-lg font-bold text-foreground tabular-nums">{formatEx(stats.marketCapEx)}ex</p>
          <p className="text-[10px] text-zinc-600 mt-0.5">~{Math.round(stats.totalUnitsTradedProxy).toLocaleString()} unités</p>
        </div>
      </div>

      {/* Price distribution */}
      <div className="flex flex-col gap-1.5">
        <div className="flex justify-between text-xs text-muted-foreground">
          <span>Distribution des prix</span>
          <span>médiane {formatEx(stats.p50)}ex</span>
        </div>
        <PriceBar p25={stats.p25} p50={stats.p50} p75={stats.p75} max={maxPrice} />
        <div className="flex justify-between text-[10px] text-zinc-600">
          <span>p25: {formatEx(stats.p25)}ex</span>
          <span>p75: {formatEx(stats.p75)}ex</span>
          <span>max: {formatEx(maxPrice)}ex</span>
        </div>
      </div>

      {/* Concentration */}
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground">Valeur</span>
        <ConcentrationPill pct={stats.concentrationPct} />
      </div>

      {/* Top drops by value */}
      <div>
        <p className="text-xs font-medium text-muted-foreground mb-2">Plus précieux</p>
        <div className="flex flex-col gap-1">
          {stats.topItems.map((item) => (
            <div key={item.name} className="flex items-center gap-2 min-w-0">
              {item.iconUrl ? (
                <img src={item.iconUrl} alt={item.name} className="h-5 w-5 flex-shrink-0 object-contain"
                  onError={(e) => { (e.target as HTMLImageElement).style.display = 'none' }} />
              ) : (
                <div className="h-5 w-5 flex-shrink-0 rounded bg-zinc-800" />
              )}
              <span className="flex-1 truncate text-xs text-foreground">{item.name}</span>
              <span className="text-xs font-semibold tabular-nums text-amber-400 flex-shrink-0">
                {formatEx(item.exValue)}ex
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Most commonly dropped */}
      <div>
        <p className="text-xs font-medium text-muted-foreground mb-2">Plus fréquents</p>
        <div className="flex flex-col gap-1">
          {stats.topItemsByDrop.map((item) => {
            const unitsProxy = item.count / item.exValue
            const share = stats.totalUnitsTradedProxy > 0
              ? (unitsProxy / stats.totalUnitsTradedProxy) * 100
              : 0
            return (
              <div key={item.name} className="flex items-center gap-2 min-w-0">
                {item.iconUrl ? (
                  <img src={item.iconUrl} alt={item.name} className="h-5 w-5 flex-shrink-0 object-contain"
                    onError={(e) => { (e.target as HTMLImageElement).style.display = 'none' }} />
                ) : (
                  <div className="h-5 w-5 flex-shrink-0 rounded bg-zinc-800" />
                )}
                <span className="flex-1 truncate text-xs text-foreground">{item.name}</span>
                <span className="text-xs text-zinc-500 tabular-nums flex-shrink-0">~{share.toFixed(0)}%</span>
              </div>
            )
          })}
        </div>
      </div>

      {/* Volume footer */}
      <div className="flex items-center justify-between border-t border-white/5 pt-3">
        <span className="text-xs text-muted-foreground">Volume 7j</span>
        <span className="text-xs font-medium text-foreground">{formatChaos(stats.totalVolume)} div</span>
      </div>
    </div>
  )
}

// ── Main component ────────────────────────────────────────────────────────────

interface Props {
  items: NormalizedItem[]
}

export function LeagueMechanicsTab({ items }: Props) {
  const [sortKey, setSortKey] = useState<SortKey>('evPerDrop')

  const ranked = useMemo(() => {
    const stats = MECHANICS.map((def) => computeStats(items, def))
    return stats.sort((a, b) => {
      if (sortKey === 'marketCap') return b.marketCapEx - a.marketCapEx
      if (sortKey === 'trend') return b.trendPct - a.trendPct
      return b.evPerDropEx - a.evPerDropEx
    })
  }, [items, sortKey])

  const SORT_OPTIONS: Array<{ key: SortKey; label: string }> = [
    { key: 'evPerDrop', label: 'EV par drop' },
    { key: 'marketCap', label: 'Market cap' },
    { key: 'trend',     label: 'Tendance 7j' },
  ]

  return (
    <div className="flex flex-col gap-4">
      {/* Controls */}
      <div className="flex flex-wrap items-center gap-4 rounded-lg border border-border bg-card px-4 py-3">
        <span className="text-xs font-medium text-muted-foreground">Trier par</span>
        <div className="flex items-center gap-1">
          {SORT_OPTIONS.map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setSortKey(key)}
              className={cn(
                'rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                sortKey === key
                  ? 'bg-amber-500/20 text-amber-400 ring-1 ring-amber-500/50'
                  : 'text-muted-foreground hover:text-foreground hover:bg-secondary',
              )}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="ml-auto text-xs text-muted-foreground">
          EV par drop = Σ(vol) / Σ(vol/prix) · Données poe.ninja 7j
        </div>
      </div>

      {/* Disclaimer */}
      <div className="rounded-lg border border-amber-900/40 bg-amber-950/20 px-4 py-2.5 text-xs text-amber-300/80">
        <strong>Note :</strong> Les drop rates par run ne sont pas connus — ce classement reflète la valeur des items sur le marché, pas directement le revenu par run.
        Un prix moyen élevé + volume élevé = mécanique économiquement active.
      </div>

      {/* Cards grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        {ranked.map((stats, i) => (
          <MechanicCard key={stats.def.id} stats={stats} rank={i + 1} />
        ))}
      </div>
    </div>
  )
}
