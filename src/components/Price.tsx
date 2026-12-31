import { useDisplay } from '@/lib/display'
import { formatPct, formatQty, shortHub } from '@/lib/format'
import type { Better } from '@/lib/hubs'
import { ItemIcon } from '@/lib/icons'
import { Missing } from './ui'

const SHORT: Record<string, string> = { 'Divine Orb': 'div', 'Chaos Orb': 'chaos', 'Exalted Orb': 'exa' }

const Amount = ({ div, c, size }: { div: number; c: { name: string; div: number }; size: number }) => (
  <span className="flex items-center gap-1 whitespace-nowrap">
    {div < 0 && '−'}{formatQty(Math.abs(div) / c.div)}
    <span className="sr-only">{SHORT[c.name]}</span>
    <span title={SHORT[c.name]} aria-hidden className="flex"><ItemIcon name={c.name} size={size} /></span>
  </span>
)

/** Montant en divines : la devise la plus forte en grand, les autres choisies en petit dessous. */
export function Price({ div, inline, single }: { div: number | null; inline?: boolean; single?: boolean }) {
  const { shown } = useDisplay()
  if (div == null) return <Missing />
  // Dans une phrase : la première devise où le montant se lit bien.
  if (inline) {
    const c = shown.find((s) => Math.abs(div) >= s.div) ?? shown[shown.length - 1]
    return <span className="inline-flex align-middle font-semibold tabular-nums"><Amount div={div} c={c} size={18} /></span>
  }
  const [main, ...others] = shown
  return (
    <span className="flex flex-col items-end">
      <span className="text-base font-semibold"><Amount div={div} c={main} size={18} /></span>
      {!single && others.length > 0 && (
        <span className="flex gap-2 text-xs text-muted-foreground">
          {others.map((c) => <Amount key={c.name} div={div} c={c} size={13} />)}
        </span>
      )}
    </span>
  )
}

/** Monnaie plus avantageuse que les autres : même repère partout, vert pour vendre, bleu pour acheter. */
export const BetterHub = ({ better: { hub, gain }, only, tight }: { better: Better; only?: 'gain'; tight?: boolean }) => (
  <span
    title={gain > 0 ? `Vends contre ${shortHub(hub)} : tu touches plus` : `Paie avec ${shortHub(hub)} : tu dépenses moins`}
    className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-1.5 py-0.5 text-xs font-bold tabular-nums ${
      gain > 0 ? 'border-emerald-400/40 bg-emerald-400/15 text-emerald-300' : 'border-sky-400/40 bg-sky-400/15 text-sky-300'}`}
  >
    {!only && <><ItemIcon name={hub} size={16} /><span className={tight ? 'sr-only sm:not-sr-only' : ''}>{shortHub(hub)}</span></>}
    <span>{formatPct(gain)}</span>
  </span>
)

/** Prix de troc, toujours dans le même ordre : ce qu'on reçoit ou paie, puis pour combien d'objets. */
export function Rate({ rate, hub, muted, better }: { rate: number; hub: string; muted?: boolean; better?: Better }) {
  const items = rate >= 1 ? 1 : 1 / rate
  return (
    <span className={`inline-flex flex-col whitespace-nowrap tabular-nums ${muted ? 'text-muted-foreground' : ''}`}>
      <span className={`flex items-center gap-1.5 ${muted ? '' : 'text-base font-semibold'}`}>
        <span className="min-w-[2.75rem] text-right">{formatQty(rate >= 1 ? rate : 1)}</span>
        <ItemIcon name={hub} size={18} />{shortHub(hub)}
      </span>
      <span className="pl-[3.125rem] text-xs text-muted-foreground">pour {formatQty(items)} objet{items >= 2 && 's'}</span>
      {better && <span className="mt-0.5 pl-[3.125rem]"><BetterHub better={better} only="gain" /></span>}
    </span>
  )
}
