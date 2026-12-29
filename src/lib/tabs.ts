import { Coins, Hammer, Home, ShoppingCart, Swords, TrendingUp, type LucideIcon } from 'lucide-react'

export type Tab = 'home' | 'sell' | 'buy' | 'values' | 'recipes' | 'loot'

export const TABS: Record<Tab, { label: string; icon: LucideIcon; tone: string }> = {
  home: { label: 'Accueil', icon: Home, tone: 'text-primary' },
  sell: { label: 'Vendre', icon: Coins, tone: 'text-emerald-400' },
  buy: { label: 'Acheter', icon: ShoppingCart, tone: 'text-sky-400' },
  recipes: { label: 'Recettes', icon: Hammer, tone: 'text-violet-400' },
  loot: { label: 'Farm', icon: Swords, tone: 'text-rose-400' },
  values: { label: 'Valeurs', icon: TrendingUp, tone: 'text-amber-400' },
}
