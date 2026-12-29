import type { NormalizedItem } from './flipEngine'
import type { CurrencyExchangeType } from '@/api/ninja'
import { formatEx } from './utils'

// "The Taming"-style opportunities: buy N components, run a free in-game
// combine craft, sell the result for more than the components cost.
//
// Only DETERMINISTIC reforging recipes are listed, verified 2026-06-10 against
// maxroll.gg/poe2/resources/reforging-bench-guide and poe2 wikis:
//   - Runes: 3× Lesser → 1 Normal, 3× Normal → 1 Greater (same type).
//     No Greater → Perfect recipe exists — Perfect runes are not craftable.
//   - Liquid emotions: 3× same emotion → 1 of the next emotion in the ladder
//     (Reforging Bench). Only the wiki-confirmed ladder segments are included;
//     the Potent trio (Contempt/Ferocity/Melancholy) and Ancient variants have
//     no confirmed ordering and are excluded.
// Explicitly NOT included because the reforge result is RANDOM (bad EV math,
// not a recipe): essences, catalysts, soul cores. Uncut gem combining is
// undocumented. Waystones (3× tier N → tier N+1) are confirmed but poe.ninja
// has no waystone price data.

export interface RecipeInput {
  name: string
  qty: number
  unitEx: number
  iconUrl: string
  category: CurrencyExchangeType
}

export interface RecipeOpportunity {
  id: string
  inputs: RecipeInput[]
  outputName: string
  outputEx: number
  outputIcon: string
  outputCategory: CurrencyExchangeType
  costEx: number
  profitEx: number
  profitPct: number
  /** Min trade volume across inputs and output — bottleneck of the loop. */
  volume: number
  confidence: 'high' | 'medium' | 'low'
  /** Short label of the in-game mechanic, e.g. "Banc de reforge 3:1". */
  mechanic: string
  /** Where the recipe was verified. */
  source: string
  /** Step-by-step instructions, ready to display. */
  craftSteps: string[]
}

function getConfidence(volume: number): RecipeOpportunity['confidence'] {
  if (volume > 500) return 'high'
  if (volume >= 100) return 'medium'
  return 'low'
}

/**
 * Rune tiers: Lesser X → X → Greater X. Greater and Perfect runes are
 * terminal (no Perfect recipe exists at the bench).
 */
function runeNextTier(name: string): string | null {
  if (name.startsWith('Greater ') || name.startsWith('Perfect ')) return null
  if (name.startsWith('Lesser ')) return name.slice('Lesser '.length)
  return `Greater ${name}`
}

// Wiki-confirmed liquid emotion ladder (lowest → highest):
// Ire → Guilt → Greed → Paranoia → Envy → Disgust → Despair → Fear →
// Suffering → Isolation. The current league inserts a Potent trio between
// Despair and Fear with unconfirmed ordering, so the Despair→Fear boundary
// and the Potent/Ancient links are deliberately omitted.
const LIQUID_PAIRS: Array<[string, string]> = [
  ['Diluted Liquid Ire', 'Diluted Liquid Guilt'],
  ['Diluted Liquid Guilt', 'Diluted Liquid Greed'],
  ['Diluted Liquid Greed', 'Liquid Paranoia'],
  ['Liquid Paranoia', 'Liquid Envy'],
  ['Liquid Envy', 'Liquid Disgust'],
  ['Liquid Disgust', 'Liquid Despair'],
  ['Concentrated Liquid Fear', 'Concentrated Liquid Suffering'],
  ['Concentrated Liquid Suffering', 'Concentrated Liquid Isolation'],
]
const LIQUID_NEXT = new Map(LIQUID_PAIRS)

interface ChainRule {
  category: CurrencyExchangeType
  mechanic: string
  source: string
  craftHow: (inputName: string, outputName: string) => string
  nextTier: (name: string) => string | null
}

const REFORGE_HOW = (input: string, output: string) =>
  `Au banc de reforge (repaire ou ville) : place les 3× ${input} → tu obtiens 1× ${output}. Coût : gratuit.`

const CHAIN_RULES: ChainRule[] = [
  {
    category: 'Runes',
    mechanic: 'Banc de reforge 3:1',
    source: 'maxroll.gg — Reforging Bench Guide (3× Lesser → Normal, 3× Normal → Greater)',
    craftHow: REFORGE_HOW,
    nextTier: runeNextTier,
  },
  {
    category: 'Delirium',
    mechanic: 'Banc de reforge 3:1',
    source: 'maxroll.gg + wiki PoE2 — 3 émotions identiques → émotion suivante de l’échelle',
    craftHow: REFORGE_HOW,
    nextTier: (name) => LIQUID_NEXT.get(name) ?? null,
  },
]

export function computeRecipes(items: NormalizedItem[]): RecipeOpportunity[] {
  const byName = new Map(items.map((i) => [i.name, i]))
  const out: RecipeOpportunity[] = []
  const seen = new Set<string>()

  for (const item of items) {
    if (item.exValue <= 0) continue

    for (const rule of CHAIN_RULES) {
      if (item.category !== rule.category) continue
      const nextName = rule.nextTier(item.name)
      if (!nextName) continue
      const output = byName.get(nextName)
      if (!output || output.category !== item.category || output.exValue <= 0) continue

      const id = `recipe-${item.name}->${nextName}`
      if (seen.has(id)) continue
      seen.add(id)

      const qty = 3
      const costEx = item.exValue * qty
      const profitEx = output.exValue - costEx
      const profitPct = (profitEx / costEx) * 100
      const volume = Math.min(item.count, output.count)

      out.push({
        id,
        inputs: [{
          name: item.name,
          qty,
          unitEx: item.exValue,
          iconUrl: item.iconUrl,
          category: item.category,
        }],
        outputName: output.name,
        outputEx: output.exValue,
        outputIcon: output.iconUrl,
        outputCategory: output.category,
        costEx,
        profitEx,
        profitPct,
        volume,
        confidence: getConfidence(volume),
        mechanic: rule.mechanic,
        source: rule.source,
        craftSteps: [
          `Achète ${qty}× ${item.name} à ~${formatEx(item.exValue)}ex pièce (${formatEx(costEx)}ex au total).`,
          rule.craftHow(item.name, output.name),
          `Revends 1× ${output.name} à ~${formatEx(output.exValue)}ex.`,
          `Profit ≈ ${profitEx >= 0 ? '' : '−'}${formatEx(Math.abs(profitEx))}ex (${profitPct >= 0 ? '+' : ''}${profitPct.toFixed(1)}%).`,
        ],
      })
      break // first matching rule wins for this item
    }
  }

  return out.sort((a, b) => b.profitPct - a.profitPct)
}
