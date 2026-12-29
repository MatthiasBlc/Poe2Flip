import type { FlipOpportunity } from '@/lib/flipEngine'
import { CATEGORY_LABELS, CATEGORY_COLORS } from '@/api/ninja'
import type { CurrencyExchangeType } from '@/api/ninja'
import { cn, formatEx, formatChaos } from '@/lib/utils'
import { ArrowRight, ExternalLink } from 'lucide-react'
import { Tooltip } from './Tooltip'

interface Props {
  opp: FlipOpportunity
  rank: number
  league: string
}

function ProfitBadge({ pct }: { pct: number }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold',
        pct > 20
          ? 'bg-green-900/60 text-green-300 ring-1 ring-green-700'
          : pct >= 5
          ? 'bg-yellow-900/60 text-yellow-300 ring-1 ring-yellow-700'
          : 'bg-zinc-800 text-zinc-400 ring-1 ring-zinc-700',
      )}
    >
      +{pct.toFixed(1)}%
    </span>
  )
}

const CONFIDENCE_TOOLTIP = (
  <span>
    <strong className="text-foreground">Volume de trading (7j)</strong>
    <br />
    <span className="text-emerald-400">High</span> &gt; 500 divine/sem<br />
    <span className="text-blue-400">Medium</span> 100–500 divine/sem<br />
    <span className="text-zinc-400">Low</span> &lt; 100 divine/sem<br />
    <br />
    Faible volume = prix peu fiable,<br />écart bid/ask probablement plus large.
  </span>
)

function ConfidencePill({ level }: { level: FlipOpportunity['confidence'] }) {
  return (
    <Tooltip content={CONFIDENCE_TOOLTIP}>
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium cursor-help',
        level === 'high'
          ? 'bg-emerald-900/50 text-emerald-400'
          : level === 'medium'
          ? 'bg-blue-900/50 text-blue-400'
          : 'bg-zinc-800 text-zinc-500',
      )}
    >
      {level}
    </span>
    </Tooltip>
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

function VolumeBar({ volume }: { volume: number }) {
  const pct = Math.min(100, (volume / 1000) * 100)
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-16 rounded-full bg-zinc-800 overflow-hidden">
        <div
          className="h-full rounded-full bg-amber-500/70"
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="text-xs text-muted-foreground">{formatChaos(volume)}</span>
    </div>
  )
}

function ItemCell({
  name, icon, category, price, priceLabel,
}: {
  name: string
  icon: string
  category: CurrencyExchangeType
  price?: number
  priceLabel?: string
}) {
  return (
    <div className="flex items-center gap-2 min-w-0">
      {icon ? (
        <img
          src={icon}
          alt={name}
          className="h-7 w-7 flex-shrink-0 object-contain"
          onError={(e) => { (e.target as HTMLImageElement).style.display = 'none' }}
        />
      ) : (
        <div className="h-7 w-7 flex-shrink-0 rounded bg-zinc-800" />
      )}
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-foreground">{name}</p>
        <div className="flex items-center gap-1.5 flex-wrap">
          <CategoryBadge category={category} />
          {price !== undefined && (
            <span className="text-xs text-muted-foreground">
              {priceLabel && <span className="text-zinc-600">{priceLabel} </span>}
              {formatEx(price)}ex
            </span>
          )}
        </div>
      </div>
    </div>
  )
}

export function FlipRow({ opp, rank, league }: Props) {
  const tradeUrl = `https://www.pathofexile.com/trade2/search/${encodeURIComponent(league)}`

  return (
    <tr className="border-b border-border/50 hover:bg-secondary/40 transition-colors">
      <td className="px-4 py-3 text-center text-sm text-muted-foreground w-8">
        {rank}
      </td>
      <td className="px-4 py-3">
        <ItemCell
          name={opp.buyItem}
          icon={opp.buyItemIcon}
          category={opp.buyItemCategory}
          price={opp.buyCost}
          priceLabel="achat"
        />
      </td>
      <td className="px-3 py-3 text-center text-muted-foreground">
        <ArrowRight className="h-4 w-4 mx-auto" />
      </td>
      <td className="px-4 py-3">
        <ItemCell
          name={opp.sellItem}
          icon={opp.sellItemIcon}
          category={opp.sellItemCategory}
          price={opp.sellValue}
          priceLabel="vente"
        />
      </td>
      <td className="px-4 py-3 text-right">
        <span className="text-sm font-medium text-foreground">
          {formatEx(opp.profitEx)}ex
        </span>
      </td>
      <td className="px-4 py-3 text-right">
        <ProfitBadge pct={opp.profitPercent} />
      </td>
      <td className="px-4 py-3">
        <VolumeBar volume={opp.volume} />
      </td>
      <td className="px-4 py-3 text-center">
        <ConfidencePill level={opp.confidence} />
      </td>
      <td className="px-4 py-3 text-center">
        <a
          href={tradeUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1 text-xs hover:bg-secondary transition-colors text-muted-foreground hover:text-foreground"
        >
          Trade <ExternalLink className="h-3 w-3" />
        </a>
      </td>
    </tr>
  )
}
