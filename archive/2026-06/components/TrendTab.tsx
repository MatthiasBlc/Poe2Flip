import { useMemo, useState } from 'react'
import type { NormalizedItem } from '@/lib/flipEngine'
import { CATEGORY_LABELS, CATEGORY_COLORS } from '@/api/ninja'
import type { CurrencyExchangeType } from '@/api/ninja'
import { cn, formatEx, formatChaos } from '@/lib/utils'
import { TrendingUp, TrendingDown, Minus } from 'lucide-react'

type TrendFilter = 'all' | 'gainers' | 'losers'

function MiniSparkline({ data, change }: { data: (number | null)[]; change: number }) {
  const valid = data.filter((v): v is number => v !== null)
  if (valid.length < 2) {
    return <div className="w-20 h-6 flex items-center justify-center text-zinc-700 text-xs">—</div>
  }

  const W = 80
  const H = 24
  const min = Math.min(...valid)
  const max = Math.max(...valid)
  const range = max - min || 1

  // Build points only for non-null values, keeping their x position proportional to index
  const n = data.length
  const points = data
    .map((v, i) =>
      v === null
        ? null
        : { x: (i / Math.max(n - 1, 1)) * W, y: H - ((v - min) / range) * (H - 2) - 1 },
    )
    .filter((p): p is { x: number; y: number } => p !== null)

  const d = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ')

  const color = change > 0 ? '#22c55e' : change < 0 ? '#ef4444' : '#71717a'

  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="overflow-visible">
      <path d={d} fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" opacity="0.85" />
    </svg>
  )
}

function ChangeBadge({ change }: { change: number }) {
  const isHot = change >= 40
  const isWarm = change > 0
  const isCold = change <= -30
  const abs = Math.abs(change)

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums',
        isHot
          ? 'bg-green-900/70 text-green-300 ring-1 ring-green-500/50'
          : isWarm
          ? 'bg-green-900/40 text-green-400'
          : isCold
          ? 'bg-red-900/70 text-red-300 ring-1 ring-red-500/50'
          : change < 0
          ? 'bg-red-900/40 text-red-400'
          : 'bg-zinc-800 text-zinc-400',
      )}
    >
      {change > 0 ? '+' : ''}
      {abs.toFixed(1)}%
    </span>
  )
}

function CategoryBadge({ category }: { category: CurrencyExchangeType }) {
  const color = CATEGORY_COLORS[category]
  const colorMap: Record<string, string> = {
    blue:   'bg-blue-900/40 text-blue-400',
    purple: 'bg-purple-900/40 text-purple-400',
    amber:  'bg-amber-900/40 text-amber-400',
    teal:   'bg-teal-900/40 text-teal-400',
    rose:   'bg-rose-900/40 text-rose-400',
    pink:   'bg-pink-900/40 text-pink-400',
    green:  'bg-green-900/40 text-green-400',
    zinc:   'bg-zinc-800 text-zinc-400',
    indigo: 'bg-indigo-900/40 text-indigo-400',
    violet: 'bg-violet-900/40 text-violet-400',
    cyan:   'bg-cyan-900/40 text-cyan-400',
    orange: 'bg-orange-900/40 text-orange-400',
    lime:   'bg-lime-900/40 text-lime-400',
    sky:    'bg-sky-900/40 text-sky-400',
    slate:  'bg-slate-800 text-slate-400',
  }
  return (
    <span className={cn('inline-flex items-center rounded px-1.5 py-0.5 text-xs', colorMap[color] ?? colorMap.zinc)}>
      {CATEGORY_LABELS[category]}
    </span>
  )
}

interface Props {
  items: NormalizedItem[]
}

export function TrendTab({ items }: Props) {
  const [filter, setFilter] = useState<TrendFilter>('gainers')
  const [minChange, setMinChange] = useState(10)
  const [minVolume, setMinVolume] = useState(0)

  const displayed = useMemo(() => {
    return items
      .filter((item) => {
        if (filter === 'gainers' && item.sparklineChange <= 0) return false
        if (filter === 'losers' && item.sparklineChange >= 0) return false
        if (Math.abs(item.sparklineChange) < minChange) return false
        if (item.count < minVolume) return false
        return true
      })
      .sort((a, b) => {
        if (filter === 'losers') return a.sparklineChange - b.sparklineChange
        return b.sparklineChange - a.sparklineChange
      })
      .slice(0, 100)
  }, [items, filter, minChange, minVolume])

  const gainCount = items.filter((i) => i.sparklineChange > 0).length
  const lossCount = items.filter((i) => i.sparklineChange < 0).length

  return (
    <div className="flex flex-col gap-4">
      {/* Filter bar */}
      <div className="flex flex-wrap items-center gap-4 rounded-lg border border-border bg-card px-4 py-3">
        {/* View toggle */}
        <div className="flex items-center gap-1">
          {(
            [
              { value: 'gainers', label: 'Hausse', icon: TrendingUp, count: gainCount },
              { value: 'losers',  label: 'Baisse', icon: TrendingDown, count: lossCount },
              { value: 'all',     label: 'Tous',   icon: Minus, count: items.length },
            ] as Array<{ value: TrendFilter; label: string; icon: React.ElementType; count: number }>
          ).map(({ value, label, icon: Icon, count }) => (
            <button
              key={value}
              onClick={() => setFilter(value)}
              className={cn(
                'flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                filter === value
                  ? value === 'gainers'
                    ? 'bg-green-900/40 text-green-400 ring-1 ring-green-700/50'
                    : value === 'losers'
                    ? 'bg-red-900/40 text-red-400 ring-1 ring-red-700/50'
                    : 'bg-amber-500/20 text-amber-400 ring-1 ring-amber-500/50'
                  : 'text-muted-foreground hover:text-foreground hover:bg-secondary',
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
              <span className="text-[10px] opacity-60">({count})</span>
            </button>
          ))}
        </div>

        <div className="h-4 w-px bg-border" />

        {/* Min change */}
        <div className="flex items-center gap-2">
          <label className="text-xs font-medium text-muted-foreground whitespace-nowrap">
            Min variation
          </label>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={minChange}
            onChange={(e) => setMinChange(Number(e.target.value))}
            className="w-24 accent-amber-500"
          />
          <span className="w-10 text-xs font-semibold text-amber-400">{minChange}%</span>
        </div>

        <div className="h-4 w-px bg-border" />

        {/* Min volume */}
        <div className="flex items-center gap-2">
          <label className="text-xs font-medium text-muted-foreground whitespace-nowrap">
            Min volume
          </label>
          <input
            type="number"
            min={0}
            step={10}
            value={minVolume}
            onChange={(e) => setMinVolume(Number(e.target.value))}
            className="w-20 rounded-md border border-border bg-secondary px-2 py-1 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
          />
        </div>
      </div>

      {/* Table */}
      <div className="rounded-lg border border-border overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-border bg-secondary/50">
              <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wide w-8">#</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wide">Item</th>
              <th className="px-4 py-3 text-right text-xs font-medium text-muted-foreground uppercase tracking-wide">Prix (ex)</th>
              <th className="px-4 py-3 text-right text-xs font-medium text-muted-foreground uppercase tracking-wide">Volume 7j</th>
              <th className="px-4 py-3 text-right text-xs font-medium text-muted-foreground uppercase tracking-wide">Variation 7j</th>
              <th className="px-4 py-3 text-right text-xs font-medium text-muted-foreground uppercase tracking-wide pr-6">Sparkline</th>
            </tr>
          </thead>
          <tbody>
            {displayed.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-16 text-center">
                  <div className="flex flex-col items-center gap-3 text-muted-foreground">
                    <TrendingUp className="h-10 w-10 opacity-20" />
                    <p className="text-sm font-medium">Aucun item trouvé</p>
                    <p className="text-xs">Essaie de baisser le seuil de variation minimum</p>
                  </div>
                </td>
              </tr>
            )}
            {displayed.map((item, i) => (
              <tr
                key={`${item.category}-${item.name}`}
                className="border-b border-border/50 hover:bg-secondary/40 transition-colors"
              >
                <td className="px-4 py-3 text-center text-sm text-muted-foreground">{i + 1}</td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2 min-w-0">
                    {item.iconUrl ? (
                      <img
                        src={item.iconUrl}
                        alt={item.name}
                        className="h-7 w-7 flex-shrink-0 object-contain"
                        onError={(e) => { (e.target as HTMLImageElement).style.display = 'none' }}
                      />
                    ) : (
                      <div className="h-7 w-7 flex-shrink-0 rounded bg-zinc-800" />
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">{item.name}</p>
                      <CategoryBadge category={item.category} />
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 text-right text-sm font-medium text-foreground tabular-nums">
                  {formatEx(item.exValue)}ex
                </td>
                <td className="px-4 py-3 text-right text-xs text-muted-foreground tabular-nums">
                  {formatChaos(item.count)}
                </td>
                <td className="px-4 py-3 text-right">
                  <ChangeBadge change={item.sparklineChange} />
                </td>
                <td className="px-4 py-3 flex justify-end pr-6">
                  <MiniSparkline data={item.sparklineData} change={item.sparklineChange} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {displayed.length > 0 && (
        <p className="text-xs text-muted-foreground text-right">
          {displayed.length} items · Données poe.ninja · Variation sur 7 jours
        </p>
      )}
    </div>
  )
}
