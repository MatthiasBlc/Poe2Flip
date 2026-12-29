import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { fetchTrade2StaticMap } from '@/api/trade2'
import { useSpreadStore, countScanRequests } from '@/store/useSpreadStore'
import type { ScanCandidate } from '@/store/useSpreadStore'
import { useAppStore } from '@/store/useAppStore'
import type { NormalizedItem } from '@/lib/flipEngine'
import type { MarketSpread, LiveTriangle, NodeMeta } from '@/lib/spreadEngine'
import { cn, formatEx, formatChaos } from '@/lib/utils'
import { Tooltip } from './Tooltip'
import {
  Radar, Square, Copy, Check, Zap, ChevronDown, ChevronRight, CircleDot,
  Triangle, ArrowRight,
} from 'lucide-react'

function StatusDot({ status }: { status: 'online' | 'afk' | 'offline' }) {
  return (
    <CircleDot
      className={cn(
        'h-3 w-3 flex-shrink-0',
        status === 'online' ? 'text-emerald-400' : status === 'afk' ? 'text-amber-400' : 'text-zinc-600',
      )}
    />
  )
}

function CopyWhisperButton({ whisper }: { whisper: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      onClick={() => {
        navigator.clipboard.writeText(whisper)
        setCopied(true)
        setTimeout(() => setCopied(false), 1500)
      }}
      className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs hover:bg-secondary transition-colors text-muted-foreground hover:text-foreground"
      title={whisper}
    >
      {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
      Whisper
    </button>
  )
}

function SpreadBadge({ pct }: { pct: number | null }) {
  if (pct == null) return <span className="text-xs text-zinc-600">—</span>
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold',
        pct > 15
          ? 'bg-green-900/60 text-green-300 ring-1 ring-green-700'
          : pct >= 5
          ? 'bg-yellow-900/60 text-yellow-300 ring-1 ring-yellow-700'
          : 'bg-zinc-800 text-zinc-400 ring-1 ring-zinc-700',
      )}
    >
      {pct >= 0 ? '+' : ''}{pct.toFixed(1)}%
    </span>
  )
}

// formatEx assumes positive values; spreads can be negative (instant arb).
function formatSignedEx(value: number): string {
  return value < 0 ? `−${formatEx(-value)}` : formatEx(value)
}

function OfferList({ spread }: { spread: MarketSpread }) {
  const top = (offers: MarketSpread['askOffers']) => offers.slice(0, 5)
  return (
    <div className="grid grid-cols-2 gap-4 px-6 py-4 bg-secondary/20">
      <div>
        <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Meilleures ventes (tu achètes) — ex / unité
        </p>
        <div className="flex flex-col gap-1.5">
          {top(spread.askOffers).map((o, i) => (
            <div key={i} className={cn('flex items-center gap-2 text-sm', i < spread.askOutliers && 'opacity-40')}>
              <StatusDot status={o.status} />
              <span className="text-foreground font-medium w-20 text-right">{formatEx(o.unitPrice)}ex</span>
              <span className="text-xs text-muted-foreground">stock {formatChaos(o.stock)}</span>
              <span className="text-xs text-zinc-500 truncate flex-1">{o.sellerName}</span>
              {i < spread.askOutliers && <span className="text-xs text-amber-500/80">appât ?</span>}
              <CopyWhisperButton whisper={o.whisper} />
            </div>
          ))}
          {spread.askOffers.length === 0 && (
            <p className="text-xs text-zinc-600">Aucune annonce</p>
          )}
        </div>
      </div>
      <div>
        <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Meilleurs achats (tu vends) — ex / unité
        </p>
        <div className="flex flex-col gap-1.5">
          {top(spread.bidOffers).map((o, i) => (
            <div key={i} className={cn('flex items-center gap-2 text-sm', i < spread.bidOutliers && 'opacity-40')}>
              <StatusDot status={o.status} />
              <span className="text-foreground font-medium w-20 text-right">{formatEx(1 / o.unitPrice)}ex</span>
              <span className="text-xs text-muted-foreground">stock {formatChaos(o.stock)}ex</span>
              <span className="text-xs text-zinc-500 truncate flex-1">{o.sellerName}</span>
              {i < spread.bidOutliers && <span className="text-xs text-amber-500/80">appât ?</span>}
              <CopyWhisperButton whisper={o.whisper} />
            </div>
          ))}
          {spread.bidOffers.length === 0 && (
            <p className="text-xs text-zinc-600">Aucune annonce</p>
          )}
        </div>
      </div>
    </div>
  )
}

function SpreadRow({ spread, rank }: { spread: MarketSpread; rank: number }) {
  const [expanded, setExpanded] = useState(false)
  return (
    <>
      <tr
        className="border-b border-border/50 hover:bg-secondary/40 transition-colors cursor-pointer"
        onClick={() => setExpanded((e) => !e)}
      >
        <td className="px-4 py-3 text-center text-sm text-muted-foreground w-8">{rank}</td>
        <td className="px-4 py-3">
          <div className="flex items-center gap-2 min-w-0">
            {expanded ? (
              <ChevronDown className="h-4 w-4 text-muted-foreground flex-shrink-0" />
            ) : (
              <ChevronRight className="h-4 w-4 text-muted-foreground flex-shrink-0" />
            )}
            {spread.iconUrl ? (
              <img
                src={spread.iconUrl}
                alt={spread.name}
                className="h-7 w-7 flex-shrink-0 object-contain"
                onError={(e) => { (e.target as HTMLImageElement).style.display = 'none' }}
              />
            ) : (
              <div className="h-7 w-7 flex-shrink-0 rounded bg-zinc-800" />
            )}
            <p className="truncate text-sm font-medium text-foreground">{spread.name}</p>
            {spread.instantArbPct != null && (
              <Tooltip content={<span>Le meilleur acheteur paie plus cher que le meilleur vendeur :<br />achat + revente immédiats = profit sans risque.</span>}>
                <span className="inline-flex items-center gap-1 rounded-full bg-green-900/60 px-2 py-0.5 text-xs font-semibold text-green-300 ring-1 ring-green-700 cursor-help">
                  <Zap className="h-3 w-3" /> ARB +{spread.instantArbPct.toFixed(1)}%
                </span>
              </Tooltip>
            )}
          </div>
        </td>
        <td className="px-4 py-3 text-right text-sm text-foreground">
          {spread.bestBid != null ? `${formatEx(spread.bestBid)}ex` : '—'}
        </td>
        <td className="px-4 py-3 text-right text-sm text-foreground">
          {spread.bestAsk != null ? `${formatEx(spread.bestAsk)}ex` : '—'}
        </td>
        <td className="px-4 py-3 text-right text-sm text-foreground">
          {spread.spreadEx != null ? `${formatSignedEx(spread.spreadEx)}ex` : '—'}
        </td>
        <td className="px-4 py-3 text-right">
          <SpreadBadge pct={spread.spreadPct} />
        </td>
        <td className="px-4 py-3 text-right text-xs text-muted-foreground">
          {formatChaos(spread.askStock)} / {formatChaos(spread.bidStockEx)}ex
        </td>
        <td className="px-4 py-3 text-center text-xs text-muted-foreground">
          {spread.askOffers.length + spread.bidOffers.length}
        </td>
      </tr>
      {expanded && (
        <tr className="border-b border-border/50">
          <td colSpan={8} className="p-0">
            <OfferList spread={spread} />
          </td>
        </tr>
      )}
    </>
  )
}

function TriangleRow({ tri }: { tri: LiveTriangle }) {
  return (
    <div className="flex items-center gap-4 px-4 py-3 border-b border-border/50 last:border-b-0 flex-wrap">
      <div className="flex items-center gap-1.5 flex-1 min-w-0 flex-wrap">
        {tri.steps.map((s, i) => (
          <span key={i} className="inline-flex items-center gap-1.5">
            {i === 0 && (
              <>
                {s.fromIcon && <img src={s.fromIcon} alt="" className="h-5 w-5 object-contain" />}
                <span className="text-sm font-medium text-foreground">{s.fromName}</span>
              </>
            )}
            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
              <ArrowRight className="h-3 w-3" />
              <span className="text-zinc-500">×{formatEx(s.rate)}</span>
            </span>
            {s.toIcon && <img src={s.toIcon} alt="" className="h-5 w-5 object-contain" />}
            <span className="text-sm font-medium text-foreground">{s.toName}</span>
          </span>
        ))}
      </div>
      <div className="flex items-center gap-4">
        <SpreadBadge pct={tri.profitPct} />
        <Tooltip content={<span>Montant max cyclable avec les stocks listés,<br />et profit total extractible maintenant.</span>}>
          <span className="text-xs text-muted-foreground cursor-help whitespace-nowrap">
            cycle max {formatEx(tri.maxCycleEx)}ex · gain max{' '}
            <span className="text-foreground font-medium">{formatEx(tri.maxProfitEx)}ex</span>
          </span>
        </Tooltip>
      </div>
    </div>
  )
}

const SCAN_SIZES = [10, 15, 20, 25]

export function SpreadTab({ items }: { items: NormalizedItem[] }) {
  const league = useAppStore((s) => s.league)
  const {
    results, triangles, scanning, progressDone, progressTotal, scannedAt, scanLeague, error,
    scanTopN, setScanTopN, startScan, cancelScan,
  } = useSpreadStore()

  const { data: staticMap } = useQuery({
    queryKey: ['trade2-static'],
    queryFn: fetchTrade2StaticMap,
    staleTime: Infinity,
  })

  // Top items by trade volume that exist in the official trade2 static list.
  const candidates = useMemo<ScanCandidate[]>(() => {
    if (!staticMap || items.length === 0) return []
    return [...items]
      .sort((a, b) => b.count - a.count)
      .filter((i) => i.name !== 'Exalted Orb')
      .map((i) => {
        const entry = staticMap.get(i.name.toLowerCase())
        return entry
          ? { name: i.name, tradeId: entry.id, category: i.category, iconUrl: i.iconUrl }
          : null
      })
      .filter((c): c is ScanCandidate => c !== null)
      .slice(0, scanTopN)
  }, [staticMap, items, scanTopN])

  // Display meta for every node id in the edge graph (exalted included).
  const nodeNames = useMemo<Record<string, NodeMeta>>(() => {
    const names: Record<string, NodeMeta> = {}
    for (const c of candidates) names[c.tradeId] = { name: c.name, iconUrl: c.iconUrl }
    const exalted = items.find((i) => i.name === 'Exalted Orb')
    names['exalted'] = { name: 'Exalted Orb', iconUrl: exalted?.iconUrl ?? '' }
    return names
  }, [candidates, items])

  const scanMinutes = Math.max(1, Math.ceil((countScanRequests(candidates) / 28) * 5))
  const staleResults = scanLeague !== null && scanLeague !== league

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-lg border border-border bg-secondary/30 px-4 py-3 flex items-center justify-between flex-wrap gap-3">
        <div className="text-sm text-muted-foreground max-w-2xl">
          <p className="text-foreground font-medium mb-0.5">Marché officiel en temps réel</p>
          <p className="text-xs">
            Vraies annonces du trade officiel (vendeur, stock, prix exact) — contrairement aux prix
            consensus poe.ninja. Le rate limit officiel (30 req / 5 min) impose un scan progressif :
            ~{scanMinutes} min pour {candidates.length || scanTopN} monnaies (hubs divine/chaos
            scannés en premier, triangles détectés en ~30 s). Spread = marge si tu achètes au prix
            acheteur et revends au prix vendeur.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {!scanning && (
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              Monnaies
              <select
                value={scanTopN}
                onChange={(e) => setScanTopN(Number(e.target.value))}
                className="rounded-md border border-border bg-background px-2 py-1.5 text-sm text-foreground"
              >
                {SCAN_SIZES.map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </label>
          )}
          {scanning ? (
            <>
              <div className="flex items-center gap-2">
                <div className="h-1.5 w-32 rounded-full bg-zinc-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-amber-500/70 transition-all"
                    style={{ width: `${progressTotal ? (progressDone / progressTotal) * 100 : 0}%` }}
                  />
                </div>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {progressDone}/{progressTotal}
                </span>
              </div>
              <button
                onClick={cancelScan}
                className="inline-flex items-center gap-2 rounded-md border border-border px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
              >
                <Square className="h-3.5 w-3.5" /> Arrêter
              </button>
            </>
          ) : (
            <button
              onClick={() => startScan(league, candidates, nodeNames)}
              disabled={candidates.length === 0}
              className="inline-flex items-center gap-2 rounded-md bg-amber-500/20 ring-1 ring-amber-500/50 px-3 py-1.5 text-sm font-medium text-amber-400 hover:bg-amber-500/30 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Radar className="h-4 w-4" />
              {results.length > 0 ? 'Relancer le scan' : 'Scanner le marché'}
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-amber-800/50 bg-amber-950/30 px-4 py-2 text-xs text-amber-400">
          {error}
        </div>
      )}

      {staleResults && results.length > 0 && (
        <div className="rounded-lg border border-amber-800/50 bg-amber-950/30 px-4 py-2 text-xs text-amber-400">
          Résultats scannés sur « {scanLeague} » — relance le scan pour « {league} ».
        </div>
      )}

      {(scanning || scannedAt || triangles.length > 0) && (
        <div className="rounded-lg border border-border overflow-hidden">
          <div className="flex items-center gap-2 px-4 py-3 bg-secondary/50 border-b border-border">
            <Triangle className="h-4 w-4 text-amber-400" />
            <p className="text-sm font-medium text-foreground">Triangles exécutables</p>
            <p className="text-xs text-muted-foreground">
              cycles profitables sur annonces réelles (pas des prix consensus)
            </p>
          </div>
          {triangles.length === 0 ? (
            <p className="px-4 py-4 text-xs text-muted-foreground">
              {scanning
                ? 'Aucun cycle profitable détecté pour l’instant — le graphe se remplit au fil du scan…'
                : 'Aucun cycle profitable détecté sur les paires scannées.'}
            </p>
          ) : (
            triangles.map((tri) => <TriangleRow key={tri.id} tri={tri} />)
          )}
        </div>
      )}

      <div className="rounded-lg border border-border overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-border bg-secondary/50">
              <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wide w-8">#</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wide">Item</th>
              <th className="px-4 py-3 text-right text-xs font-medium text-muted-foreground uppercase tracking-wide">
                <Tooltip content={<span>Prix de vente instantanée :<br />ce que paie le meilleur acheteur.</span>}>
                  <span className="cursor-help">Bid (vente)</span>
                </Tooltip>
              </th>
              <th className="px-4 py-3 text-right text-xs font-medium text-muted-foreground uppercase tracking-wide">
                <Tooltip content={<span>Prix d'achat instantané :<br />ce que demande le meilleur vendeur.</span>}>
                  <span className="cursor-help">Ask (achat)</span>
                </Tooltip>
              </th>
              <th className="px-4 py-3 text-right text-xs font-medium text-muted-foreground uppercase tracking-wide">Spread (ex)</th>
              <th className="px-4 py-3 text-right text-xs font-medium text-muted-foreground uppercase tracking-wide">
                <Tooltip content={<span>Marge market-maker : achète au bid,<br />revends à l'ask. Demande 2 trades<br />et un peu de patience.</span>}>
                  <span className="cursor-help">Marge %</span>
                </Tooltip>
              </th>
              <th className="px-4 py-3 text-right text-xs font-medium text-muted-foreground uppercase tracking-wide">Stock A/B</th>
              <th className="px-4 py-3 text-center text-xs font-medium text-muted-foreground uppercase tracking-wide">Annonces</th>
            </tr>
          </thead>
          <tbody>
            {results.length === 0 && !scanning && (
              <tr>
                <td colSpan={8} className="px-4 py-16 text-center">
                  <div className="flex flex-col items-center gap-3 text-muted-foreground">
                    <Radar className="h-10 w-10 opacity-20" />
                    <p className="text-sm font-medium">Aucun scan effectué</p>
                    <p className="text-xs">Lance un scan pour récupérer les vraies annonces du marché officiel</p>
                  </div>
                </td>
              </tr>
            )}
            {results.map((spread, i) => (
              <SpreadRow key={spread.tradeId} spread={spread} rank={i + 1} />
            ))}
          </tbody>
        </table>
      </div>

      {(results.length > 0 || scannedAt) && (
        <p className="text-xs text-muted-foreground text-right">
          {results.length} paires scannées
          {scannedAt && ` · Terminé à ${scannedAt.toLocaleTimeString()}`}
          {' · '}Données live pathofexile.com/trade2
        </p>
      )}
    </div>
  )
}
