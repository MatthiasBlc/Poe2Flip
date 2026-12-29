import { createContext, useContext, useMemo, type ReactNode } from 'react'
import type { UniquePrice, Values } from '@/api/client'

const ART = 'https://repoe-fork.github.io/poe2/'
const Context = createContext<Map<string, string>>(new Map())

/** Images du jeu par nom d'objet, connues grâce aux valeurs et aux annonces déjà chargées. */
export function IconProvider({ values, uniques, children }: { values?: Values; uniques?: UniquePrice[]; children: ReactNode }) {
  const icons = useMemo(() => {
    const map = new Map<string, string>()
    for (const u of uniques ?? []) if (u.icon) map.set(u.name, u.icon)
    for (const i of values?.items ?? []) if (i.icon) map.set(i.name, `${ART}${i.icon}.webp`)
    return map
  }, [values, uniques])
  return <Context.Provider value={icons}>{children}</Context.Provider>
}

export function ItemIcon({ name, size = 28 }: { name: string; size?: number }) {
  const src = useContext(Context).get(name)
  return (
    <span className="inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      {src && <img src={src} alt="" loading="lazy" className="max-h-full max-w-full object-contain" />}
    </span>
  )
}

export const ItemName = ({ name, children }: { name: string; children?: ReactNode }) => (
  <span className="flex items-center gap-2.5">
    <ItemIcon name={name} />
    <span className="font-medium">{children ?? name}</span>
  </span>
)
