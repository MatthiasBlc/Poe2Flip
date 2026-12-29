import { create } from 'zustand'
import { DEFAULT_LEAGUE, CURRENCY_EXCHANGE_TYPES } from '@/api/ninja'
import type { CurrencyExchangeType } from '@/api/ninja'

export type SortKey = 'profitPercent' | 'profitEx' | 'volume'
export type ConfidenceFilter = 'all' | 'high-medium' | 'high'

interface AppStore {
  league: string
  setLeague: (league: string) => void

  minProfitPercent: number
  setMinProfitPercent: (v: number) => void

  minVolume: number
  setMinVolume: (v: number) => void

  categories: CurrencyExchangeType[]
  toggleCategory: (cat: CurrencyExchangeType) => void
  selectAllCategories: () => void
  clearAllCategories: () => void

  confidenceFilter: ConfidenceFilter
  setConfidenceFilter: (f: ConfidenceFilter) => void

  sortKey: SortKey
  setSortKey: (k: SortKey) => void
}

export const useAppStore = create<AppStore>((set) => ({
  league: DEFAULT_LEAGUE,
  setLeague: (league) => set({ league }),

  minProfitPercent: 0.3,
  setMinProfitPercent: (minProfitPercent) => set({ minProfitPercent }),

  minVolume: 0,
  setMinVolume: (minVolume) => set({ minVolume }),

  categories: [...CURRENCY_EXCHANGE_TYPES],
  toggleCategory: (cat) =>
    set((s) => ({
      categories: s.categories.includes(cat)
        ? s.categories.filter((c) => c !== cat)
        : [...s.categories, cat],
    })),
  selectAllCategories: () => set({ categories: [...CURRENCY_EXCHANGE_TYPES] }),
  clearAllCategories: () => set({ categories: [] }),

  confidenceFilter: 'all',
  setConfidenceFilter: (confidenceFilter) => set({ confidenceFilter }),

  sortKey: 'profitPercent',
  setSortKey: (sortKey) => set({ sortKey }),
}))
