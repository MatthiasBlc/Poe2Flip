import { useEffect, useId, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Info as InfoIcon, TriangleAlert } from 'lucide-react'
import type { Confidence } from '@/lib/lootIndex'

const TIP_WIDTH = 288

/** Explication au survol, au clavier ou au toucher : le détail sans encombrer l'écran. */
export function Info({ children }: { children: ReactNode }) {
  const id = useId()
  const [at, setAt] = useState<{ left: number; top?: number; bottom?: number } | null>(null)
  const show = (el: HTMLElement) => {
    const r = el.getBoundingClientRect()
    const left = Math.max(8, Math.min(r.left + r.width / 2 - TIP_WIDTH / 2, window.innerWidth - TIP_WIDTH - 8))
    setAt(r.bottom > window.innerHeight * 0.65 ? { left, bottom: window.innerHeight - r.top + 6 } : { left, top: r.bottom + 6 })
  }
  const hide = () => setAt(null)
  useEffect(() => {
    if (!at) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && hide()
    window.addEventListener('scroll', hide, true)
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('scroll', hide, true); window.removeEventListener('keydown', onKey) }
  }, [at])
  return (
    <>
      <button
        type="button" aria-label="Explication" aria-describedby={at ? id : undefined}
        className="inline-flex align-middle text-muted-foreground hover:text-foreground"
        onMouseEnter={(e) => show(e.currentTarget)} onMouseLeave={hide}
        onFocus={(e) => show(e.currentTarget)} onBlur={hide} onClick={(e) => show(e.currentTarget)}
      >
        <InfoIcon className="h-3.5 w-3.5" aria-hidden />
      </button>
      {at && createPortal(
        <span
          id={id} role="tooltip" style={{ ...at, width: TIP_WIDTH }}
          className="pointer-events-none fixed z-50 whitespace-normal rounded-lg border border-border bg-secondary px-3 py-2 text-left text-sm font-normal text-foreground shadow-xl"
        >
          {children}
        </span>, document.body)}
    </>
  )
}

export const Th = ({ children, right, info }: { children?: ReactNode; right?: boolean; info?: ReactNode }) => (
  <th className={`px-3 py-2.5 text-xs font-semibold text-muted-foreground ${right ? 'text-right' : 'text-left'}`}>
    <span className="inline-flex items-center gap-1 whitespace-nowrap">{children}{info && <Info>{info}</Info>}</span>
  </th>
)

export const Td = ({ children, right }: { children?: ReactNode; right?: boolean }) => (
  <td className={`px-3 py-2.5 text-sm ${right ? 'whitespace-nowrap text-right tabular-nums' : ''}`}>{children}</td>
)

export const Table = ({ head, children }: { head: ReactNode; children: ReactNode }) => (
  <div className="relative overflow-x-auto rounded-xl border border-border bg-card">
    <table className="w-full">
      <thead className="border-b border-border bg-secondary/60"><tr>{head}</tr></thead>
      <tbody className="[&>tr:hover]:bg-secondary/40">{children}</tbody>
    </table>
  </div>
)

/** Une phrase courte à l'écran ; le reste au survol. */
export const Lead = ({ children, info }: { children: ReactNode; info?: ReactNode }) => (
  <p className="flex items-center gap-2 text-base">
    <span>{children}</span>{info && <Info>{info}</Info>}
  </p>
)

/** Avertissement qui change une décision : toujours visible, donc court. */
export const Warn = ({ children, info }: { children: ReactNode; info?: ReactNode }) => (
  <p className="flex w-fit items-center gap-2 rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-1.5 text-sm text-amber-200">
    <TriangleAlert className="h-4 w-4 shrink-0" aria-hidden /><span>{children}</span>{info && <Info>{info}</Info>}
  </p>
)

/** Donnée absente : signalée à sa place habituelle, jamais laissée vide. */
export const Missing = ({ children = 'inconnu' }: { children?: ReactNode }) => (
  <span className="inline-block whitespace-nowrap rounded border border-dashed border-muted-foreground/50 px-1.5 text-xs font-normal leading-5 text-muted-foreground">
    {children}
  </span>
)

const GAIN = {
  up: 'bg-emerald-400/15 text-emerald-300',
  save: 'bg-sky-400/15 text-sky-300',
  down: 'bg-red-400/15 text-red-300',
  flat: 'bg-secondary text-muted-foreground',
}
/** Le chiffre à lire en premier. */
export const Pill = ({ tone, children }: { tone: keyof typeof GAIN; children: ReactNode }) => (
  <span className={`inline-block min-w-[4rem] whitespace-nowrap rounded-md px-2 py-0.5 text-right text-base font-bold tabular-nums ${GAIN[tone]}`}>
    {children}
  </span>
)

/** D'où vient un prix : payé par des joueurs, ou seulement demandé par un vendeur. */
export const PriceKind = ({ asked }: { asked: boolean }) => (
  <span
    title={asked ? 'Prix demandé par des vendeurs : rien ne dit que quelqu’un l’a payé' : 'Prix réellement payé par des joueurs'}
    className={`inline-block whitespace-nowrap rounded-md border px-2 text-xs font-semibold leading-5 ${
      asked ? 'border-amber-400/40 bg-amber-400/10 text-amber-300' : 'border-emerald-400/40 bg-emerald-400/10 text-emerald-300'}`}
  >
    {asked ? 'Demandé' : 'Payé'}
  </span>
)

const LEVELS: Record<Confidence, [number, string, string]> = {
  bonne: [3, 'bg-emerald-400', 'text-emerald-300'],
  moyenne: [2, 'bg-amber-400', 'text-amber-300'],
  faible: [1, 'bg-red-400', 'text-red-300'],
}
export const Reliability = ({ level }: { level: Confidence }) => {
  const [n, dot, text] = LEVELS[level]
  return (
    <span className={`inline-flex items-center gap-1.5 font-semibold ${text}`}>
      <span className="flex gap-0.5" aria-hidden>
        {[1, 2, 3].map((i) => <span key={i} className={`h-2 w-2 rounded-full ${i <= n ? dot : 'bg-border'}`} />)}
      </span>
      {level}
    </span>
  )
}

/** Part d'un tout : barre et pourcentage, alignés d'une ligne à l'autre. */
export const ShareBar = ({ share, label }: { share: number; label: string }) => (
  <span className="inline-flex items-center gap-2">
    <span className="h-1.5 w-12 overflow-hidden rounded-full bg-border" aria-hidden>
      <span className="block h-full rounded-full bg-primary" style={{ width: `${Math.min(100, share * 100)}%` }} />
    </span>
    <span className="w-14 whitespace-nowrap text-right font-semibold tabular-nums">{label}</span>
  </span>
)

/** Interrupteur à deux positions, avec son explication. */
export const Switch = ({ on, set, label, info }: { on: boolean; set: (on: boolean) => void; label: string; info: ReactNode }) => (
  <span className="flex items-center gap-2 text-sm font-semibold">
    <button type="button" role="switch" aria-checked={on} onClick={() => set(!on)} className="flex items-center gap-2">
      <span className={`flex h-6 w-11 items-center rounded-full p-0.5 ${on ? 'bg-primary' : 'bg-border'}`} aria-hidden>
        <span className={`h-5 w-5 rounded-full bg-background transition-transform ${on ? 'translate-x-5' : ''}`} />
      </span>
      {label}
    </button>
    <Info>{info}</Info>
  </span>
)

export const field =
  'rounded-md border border-border bg-secondary px-3 py-1.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring'
