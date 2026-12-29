import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { fetchTriangleData } from '@/api/ninja'
import { computeTriangles } from '@/lib/flipEngine'
import type { TriangleOpportunity } from '@/lib/flipEngine'
import type { NormalizedItem } from '@/lib/flipEngine'
import { cn, formatEx, formatChaos } from '@/lib/utils'
import { ArrowRight } from 'lucide-react'
import { useAppStore } from '@/store/useAppStore'
import { Tooltip } from './Tooltip'

interface Props {
  normalizedItems: NormalizedItem[]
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
          : 'bg-amber-900/50 text-amber-400 ring-1 ring-amber-700/50',
      )}
    >
      +{pct.toFixed(2)}%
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
    Basé sur le min des 3 paires du triangle.
  </span>
)

function ConfidencePill({ level }: { level: TriangleOpportunity['confidence'] }) {
  return (
    <Tooltip content={CONFIDENCE_TOOLTIP}>
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium cursor-help',
        level === 'high' ? 'bg-emerald-900/50 text-emerald-400'
        : level === 'medium' ? 'bg-blue-900/50 text-blue-400'
        : 'bg-zinc-800 text-zinc-500',
      )}
    >
      {level}
    </span>
    </Tooltip>
  )
}

function ItemIcon({ icon, name }: { icon: string; name: string }) {
  return icon ? (
    <img src={icon} alt={name} className="h-6 w-6 object-contain flex-shrink-0"
      onError={(e) => { (e.target as HTMLImageElement).style.display = 'none' }} />
  ) : (
    <div className="h-6 w-6 rounded bg-zinc-800 flex-shrink-0" />
  )
}

function TriangleRow({ opp, rank }: { opp: TriangleOpportunity; rank: number }) {
  return (
    <tr className="border-b border-border/50 hover:bg-secondary/40 transition-colors">
      <td className="px-4 py-3 text-center text-sm text-muted-foreground w-8">{rank}</td>
      <td className="px-4 py-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          {opp.steps.map((step, i) => (
            <div key={i} className="flex items-center gap-1.5">
              <ItemIcon icon={step.fromIcon} name={step.from} />
              <span className="text-xs font-medium text-foreground whitespace-nowrap">{step.from}</span>
              <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
            </div>
          ))}
          <ItemIcon icon={opp.steps[0].fromIcon} name={opp.steps[0].from} />
          <span className="text-xs font-medium text-foreground whitespace-nowrap">{opp.steps[0].from}</span>
        </div>
        <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
          {opp.steps.map((step, i) => (
            <span key={i}>×{step.rate.toFixed(step.rate >= 10 ? 2 : 4)}</span>
          ))}
          <span className="text-zinc-600">= ×{opp.steps.reduce((acc, s) => acc * s.rate, 1).toFixed(4)}</span>
        </div>
      </td>
      <td className="px-4 py-3 text-right">
        <span className="text-sm font-medium text-foreground">{formatEx(opp.profitEx)}ex</span>
      </td>
      <td className="px-4 py-3 text-right">
        <ProfitBadge pct={opp.profitPercent} />
      </td>
      <td className="px-4 py-3 text-center text-xs text-muted-foreground">
        {formatChaos(opp.volume)}
      </td>
      <td className="px-4 py-3 text-center">
        <ConfidencePill level={opp.confidence} />
      </td>
    </tr>
  )
}

export function TriangleSection({ normalizedItems }: Props) {
  const { league, minProfitPercent } = useAppStore()

  const { data: triangleData, isLoading } = useQuery({
    queryKey: ['ninja-triangles', league],
    queryFn: () => fetchTriangleData(league),
    staleTime: 5 * 60 * 1000,
    refetchInterval: 5 * 60 * 1000,
  })

  const triangles = useMemo(() => {
    if (!triangleData || triangleData.length === 0) return []
    return computeTriangles(triangleData, normalizedItems, minProfitPercent)
  }, [triangleData, normalizedItems, minProfitPercent])

  if (isLoading) return null
  if (triangles.length === 0) return null

  return (
    <div>
      <p className="text-xs text-muted-foreground mb-3">
        Cycles A→B→C→A dont le produit des taux de paires directes est &gt; 1 — profit réel détectable via poe.ninja /details.
      </p>

      <div className="rounded-lg border border-amber-500/20 overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-border bg-amber-950/20">
              <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wide w-8">#</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wide">Chemin</th>
              <th className="px-4 py-3 text-right text-xs font-medium text-muted-foreground uppercase tracking-wide">Profit (ex)</th>
              <th className="px-4 py-3 text-right text-xs font-medium text-muted-foreground uppercase tracking-wide">Profit %</th>
              <th className="px-4 py-3 text-center text-xs font-medium text-muted-foreground uppercase tracking-wide">Volume</th>
              <th className="px-4 py-3 text-center text-xs font-medium text-muted-foreground uppercase tracking-wide">Confiance</th>
            </tr>
          </thead>
          <tbody>
            {triangles.map((opp, i) => (
              <TriangleRow key={opp.id} opp={opp} rank={i + 1} />
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted-foreground text-right mt-1">
        {triangles.length} triangle{triangles.length > 1 ? 's' : ''} · taux de paires directes via poe.ninja
      </p>
    </div>
  )
}
