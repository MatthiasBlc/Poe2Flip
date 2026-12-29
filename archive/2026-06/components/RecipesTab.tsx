import { useMemo, useState } from 'react'
import { computeRecipes } from '@/lib/recipes'
import type { RecipeOpportunity } from '@/lib/recipes'
import type { NormalizedItem } from '@/lib/flipEngine'
import { useAppStore } from '@/store/useAppStore'
import { CATEGORY_LABELS } from '@/api/ninja'
import { cn, formatEx, formatChaos } from '@/lib/utils'
import { Tooltip } from './Tooltip'
import { Hammer, ArrowRight, ChevronDown, ChevronRight, AlertTriangle } from 'lucide-react'

function ProfitBadge({ pct }: { pct: number }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold',
        pct > 20
          ? 'bg-green-900/60 text-green-300 ring-1 ring-green-700'
          : pct >= 5
          ? 'bg-yellow-900/60 text-yellow-300 ring-1 ring-yellow-700'
          : pct >= 0
          ? 'bg-zinc-800 text-zinc-400 ring-1 ring-zinc-700'
          : 'bg-red-900/50 text-red-400 ring-1 ring-red-800',
      )}
    >
      {pct >= 0 ? '+' : ''}{pct > 999 ? '>999' : pct.toFixed(1)}%
    </span>
  )
}

function ConfidencePill({ level }: { level: RecipeOpportunity['confidence'] }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium',
        level === 'high'
          ? 'bg-emerald-900/50 text-emerald-400'
          : level === 'medium'
          ? 'bg-blue-900/50 text-blue-400'
          : 'bg-zinc-800 text-zinc-500',
      )}
    >
      {level}
    </span>
  )
}

function ItemCell({ name, icon, qty, price, sub }: {
  name: string
  icon: string
  qty?: number
  price: number
  sub: string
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
        <p className="truncate text-sm font-medium text-foreground">
          {qty != null && <span className="text-amber-400">{qty}× </span>}
          {name}
        </p>
        <p className="text-xs text-muted-foreground">
          {sub} {formatEx(price)}ex
        </p>
      </div>
    </div>
  )
}

function RecipeRow({ recipe, rank }: { recipe: RecipeOpportunity; rank: number }) {
  const [expanded, setExpanded] = useState(false)
  const input = recipe.inputs[0]
  return (
    <>
      <tr
        className="border-b border-border/50 hover:bg-secondary/40 transition-colors cursor-pointer"
        onClick={() => setExpanded((e) => !e)}
      >
        <td className="px-4 py-3 text-center text-sm text-muted-foreground w-8">{rank}</td>
        <td className="px-4 py-3">
          <div className="flex items-center gap-2">
            {expanded ? (
              <ChevronDown className="h-4 w-4 text-muted-foreground flex-shrink-0" />
            ) : (
              <ChevronRight className="h-4 w-4 text-muted-foreground flex-shrink-0" />
            )}
            <ItemCell
              name={input.name}
              icon={input.iconUrl}
              qty={input.qty}
              price={input.unitEx}
              sub="pièce"
            />
          </div>
        </td>
        <td className="px-3 py-3 text-center text-muted-foreground">
          <Tooltip content={<span>{recipe.mechanic} — craft gratuit</span>}>
            <span className="inline-flex items-center gap-1 cursor-help">
              <Hammer className="h-3.5 w-3.5 text-amber-400" />
              <ArrowRight className="h-4 w-4" />
            </span>
          </Tooltip>
        </td>
        <td className="px-4 py-3">
          <ItemCell
            name={recipe.outputName}
            icon={recipe.outputIcon}
            price={recipe.outputEx}
            sub="vente"
          />
        </td>
        <td className="px-4 py-3 text-right text-sm text-foreground">{formatEx(recipe.costEx)}ex</td>
        <td className="px-4 py-3 text-right">
          <span className={cn('text-sm font-medium', recipe.profitEx >= 0 ? 'text-foreground' : 'text-red-400')}>
            {recipe.profitEx >= 0 ? '' : '−'}{formatEx(Math.abs(recipe.profitEx))}ex
          </span>
        </td>
        <td className="px-4 py-3 text-right">
          <ProfitBadge pct={recipe.profitPct} />
        </td>
        <td className="px-4 py-3 text-right text-xs text-muted-foreground">{formatChaos(recipe.volume)}</td>
        <td className="px-4 py-3 text-center">
          <ConfidencePill level={recipe.confidence} />
        </td>
      </tr>
      {expanded && (
        <tr className="border-b border-border/50">
          <td colSpan={9} className="px-6 py-4 bg-secondary/20">
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Comment faire — {recipe.mechanic} · {CATEGORY_LABELS[recipe.outputCategory]}
            </p>
            <ol className="flex flex-col gap-1.5">
              {recipe.craftSteps.map((step, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-foreground">
                  <span className="flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-amber-500/20 text-xs font-semibold text-amber-400">
                    {i + 1}
                  </span>
                  {step}
                </li>
              ))}
            </ol>
            <p className="mt-2 text-xs text-zinc-500">Recette vérifiée : {recipe.source}</p>
          </td>
        </tr>
      )}
    </>
  )
}

export function RecipesTab({ items }: { items: NormalizedItem[] }) {
  const { minVolume, confidenceFilter } = useAppStore()
  const [showLosses, setShowLosses] = useState(false)

  const allRecipes = useMemo(() => computeRecipes(items), [items])

  const recipes = useMemo(
    () =>
      allRecipes
        .filter((r) => showLosses || r.profitPct > 0)
        .filter((r) => r.volume >= minVolume)
        .filter((r) => {
          if (confidenceFilter === 'high') return r.confidence === 'high'
          if (confidenceFilter === 'high-medium') return r.confidence !== 'low'
          return true
        }),
    [allRecipes, showLosses, minVolume, confidenceFilter],
  )

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-lg border border-border bg-secondary/30 px-4 py-3 flex items-center justify-between flex-wrap gap-3">
        <div className="text-sm text-muted-foreground max-w-3xl">
          <p className="text-foreground font-medium mb-0.5">Crafts combinatoires (principe « The Taming »)</p>
          <p className="text-xs">
            Achète les composants, fusionne-les gratuitement au banc de reforge, revends le résultat
            plus cher. Seules les recettes <strong className="text-foreground">déterministes vérifiées</strong> (maxroll.gg,
            wikis PoE2) sont listées : runes Lesser→Normal→Greater et échelle des émotions liquides.
          </p>
          <p className="text-xs mt-1 flex items-start gap-1 text-amber-400/90">
            <AlertTriangle className="h-3.5 w-3.5 flex-shrink-0 mt-px" />
            <span>
              Exclus volontairement : essences, catalyseurs et soul cores (le reforge donne un résultat
              <em> aléatoire</em>), runes Perfect (pas craftables), trio Potent / variantes Ancient des
              émotions (ordre non documenté). Une marge énorme à volume quasi nul = prix non fiable.
            </span>
          </p>
        </div>
        <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
          <input
            type="checkbox"
            checked={showLosses}
            onChange={(e) => setShowLosses(e.target.checked)}
            className="accent-amber-500"
          />
          Afficher les recettes à perte
        </label>
      </div>

      <div className="rounded-lg border border-border overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-border bg-secondary/50">
              <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wide w-8">#</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wide">Achète</th>
              <th className="px-3 py-3 w-14 text-center text-xs font-medium text-muted-foreground uppercase tracking-wide">Craft</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wide">Revends</th>
              <th className="px-4 py-3 text-right text-xs font-medium text-muted-foreground uppercase tracking-wide">Coût</th>
              <th className="px-4 py-3 text-right text-xs font-medium text-muted-foreground uppercase tracking-wide">Profit (ex)</th>
              <th className="px-4 py-3 text-right text-xs font-medium text-muted-foreground uppercase tracking-wide">Profit %</th>
              <th className="px-4 py-3 text-right text-xs font-medium text-muted-foreground uppercase tracking-wide">Volume</th>
              <th className="px-4 py-3 text-center text-xs font-medium text-muted-foreground uppercase tracking-wide">Confiance</th>
            </tr>
          </thead>
          <tbody>
            {recipes.length === 0 && (
              <tr>
                <td colSpan={9} className="px-4 py-16 text-center">
                  <div className="flex flex-col items-center gap-3 text-muted-foreground">
                    <Hammer className="h-10 w-10 opacity-20" />
                    <p className="text-sm font-medium">Aucune recette rentable avec ces filtres</p>
                    <p className="text-xs">Baisse le volume minimum ou la confiance requise</p>
                  </div>
                </td>
              </tr>
            )}
            {recipes.map((recipe, i) => (
              <RecipeRow key={recipe.id} recipe={recipe} rank={i + 1} />
            ))}
          </tbody>
        </table>
      </div>

      {recipes.length > 0 && (
        <p className="text-xs text-muted-foreground text-right">
          {recipes.length} recettes ({allRecipes.length} chaînes détectées) · Prix poe.ninja · Craft gratuit en jeu
        </p>
      )}
    </div>
  )
}
