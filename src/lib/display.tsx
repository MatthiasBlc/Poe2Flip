import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { ItemValue, Values } from '@/api/client'

const HUBS = ['Divine Orb', 'Chaos Orb', 'Exalted Orb']
const KEY = 'poeflip.devises'

export interface Currency {
  name: string
  /** Valeur d'une unité en divines : maintenant, il y a 24 h, il y a 7 jours. */
  div: number
  div1d: number | null
  div7d: number | null
}

interface Display {
  /** Devises cotées, de la plus forte à la plus faible en ce moment. */
  all: Currency[]
  shown: Currency[]
  toggle: (name: string) => void
}

const DIVINE: Currency = { name: 'Divine Orb', div: 1, div1d: 1, div7d: 1 }
const Context = createContext<Display>({ all: [DIVINE], shown: [DIVINE], toggle: () => {} })
export const useDisplay = () => useContext(Context)

function readPicked(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (Array.isArray(saved)) {
      const known = HUBS.filter((h) => saved.includes(h))
      if (known.length > 0) return known
    }
  } catch { /* réglage illisible : valeur par défaut */ }
  return HUBS
}

export function DisplayProvider({ values, children }: { values?: Values; children: ReactNode }) {
  const [picked, setPicked] = useState(readPicked)
  useEffect(() => localStorage.setItem(KEY, JSON.stringify(picked)), [picked])
  const display = useMemo<Display>(() => {
    const quoted = (values?.items ?? []).filter((i) => HUBS.includes(i.name)).sort((a, b) => b.div - a.div)
    const all: Currency[] = quoted.length > 0 ? quoted : [DIVINE]
    const shown = all.filter((c) => picked.includes(c.name))
    return {
      all,
      shown: shown.length > 0 ? shown : [DIVINE],
      toggle: (name) => {
        const next = picked.includes(name) ? picked.filter((p) => p !== name) : [...picked, name]
        // Il reste toujours au moins une devise affichée.
        if (all.some((c) => next.includes(c.name))) setPicked(next)
      },
    }
  }, [values, picked])
  return <Context.Provider value={display}>{children}</Context.Provider>
}

/** Évolution d'une valeur mesurée dans la devise `c`, qui bouge elle aussi. */
export function change(item: ItemValue, c: Currency, since: 'div1d' | 'div7d'): number | null {
  const before = item[since]
  const rate = c[since]
  return before && rate ? item.div / c.div / (before / rate) - 1 : null
}
