import { createContext, useContext, useMemo, type ReactNode } from 'react'
import { ExternalLink } from 'lucide-react'
import type { UniquePrice, Values } from '@/api/client'
import { poe2dbUrl } from './poe2db'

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

/** Lien vers la fiche poe2db de l'objet, dans un nouvel onglet. Sans contenu : l'icône seule. */
export function ItemLink({ name, url, children }: { name: string; url?: string; children?: ReactNode }) {
  // Le dernier mot et l'icône vont ensemble, pour que l'icône ne tombe jamais seule à la ligne.
  const cut = typeof children === 'string' ? children.lastIndexOf(' ') + 1 : 0
  const [start, end] = typeof children === 'string' ? [children.slice(0, cut), children.slice(cut)] : [children, null]
  return (
    <a
      href={url ?? poe2dbUrl(name)} target="_blank" rel="noreferrer" title={`Voir ${name} sur poe2db`}
      aria-label={children ? undefined : `Voir ${name} sur poe2db`}
      className="group/link hover:text-primary hover:underline underline-offset-2"
    >
      {start}
      <span className="whitespace-nowrap">
        {end}<ExternalLink className={`${children ? 'ml-1.5 ' : ''}inline h-3 w-3 align-baseline text-muted-foreground/50 group-hover/link:text-primary`} aria-hidden />
      </span>
    </a>
  )
}

export const ItemName = ({ name, children }: { name: string; children?: ReactNode }) => (
  <span className="flex items-center gap-2.5">
    <ItemIcon name={name} />
    <span className="font-medium"><ItemLink name={name}>{children ?? name}</ItemLink></span>
  </span>
)
