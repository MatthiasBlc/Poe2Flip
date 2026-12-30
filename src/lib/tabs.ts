import { ArrowLeftRight, Coins, Hammer, Home, ShoppingCart, Swords, TrendingUp, type LucideIcon } from 'lucide-react'

export type Tab = 'home' | 'loot' | 'recipes' | 'flip' | 'sell' | 'buy' | 'values'

/** Dans l'ordre d'affichage. `tone` : couleur de l'onglet ; `edge`, `top` et `tint` : la même en bordure, en bordure haute et en fond. */
export const TABS: Record<Tab, { label: string; icon: LucideIcon; tone: string; edge: string; top: string; tint: string }> = {
  home: { label: 'Accueil', icon: Home, tone: 'text-primary', edge: 'border-primary', top: 'border-t-primary', tint: 'bg-primary/10' },
  loot: { label: 'Farm', icon: Swords, tone: 'text-rose-400', edge: 'border-rose-400', top: 'border-t-rose-400', tint: 'bg-rose-400/10' },
  recipes: { label: 'Recettes', icon: Hammer, tone: 'text-violet-400', edge: 'border-violet-400', top: 'border-t-violet-400', tint: 'bg-violet-400/10' },
  flip: { label: 'Flip', icon: ArrowLeftRight, tone: 'text-orange-400', edge: 'border-orange-400', top: 'border-t-orange-400', tint: 'bg-orange-400/10' },
  sell: { label: 'Vendre', icon: Coins, tone: 'text-emerald-400', edge: 'border-emerald-400', top: 'border-t-emerald-400', tint: 'bg-emerald-400/10' },
  buy: { label: 'Acheter', icon: ShoppingCart, tone: 'text-sky-400', edge: 'border-sky-400', top: 'border-t-sky-400', tint: 'bg-sky-400/10' },
  values: { label: 'Valeurs', icon: TrendingUp, tone: 'text-amber-400', edge: 'border-amber-400', top: 'border-t-amber-400', tint: 'bg-amber-400/10' },
}
