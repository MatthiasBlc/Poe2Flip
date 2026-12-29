import { useDisplay } from '@/lib/display'
import { formatQty } from '@/lib/format'
import { ItemIcon } from '@/lib/icons'

const SHORT: Record<string, string> = { 'Divine Orb': 'div', 'Chaos Orb': 'chaos', 'Exalted Orb': 'exa' }

/** Montant en divines, montré dans les devises choisies, la plus forte d'abord. */
export function Price({ div, inline }: { div: number | null; inline?: boolean }) {
  const { shown } = useDisplay()
  if (div == null) return <>inconnu</>
  // Dans une phrase : la première devise où le montant se lit bien.
  if (inline) {
    const c = shown.find((s) => Math.abs(div) >= s.div) ?? shown[shown.length - 1]
    return <span className="whitespace-nowrap">{formatQty(div / c.div)} {SHORT[c.name]}</span>
  }
  return (
    <>
      {shown.map((c, i) => (
        <span key={c.name} className={`flex items-center justify-end gap-1 whitespace-nowrap ${i > 0 ? 'text-xs text-muted-foreground' : ''}`}>
          {div < 0 && '−'}{formatQty(Math.abs(div) / c.div)}
          <span className="sr-only">{SHORT[c.name]}</span>
          <span title={SHORT[c.name]} aria-hidden><ItemIcon name={c.name} size={i > 0 ? 14 : 18} /></span>
        </span>
      ))}
    </>
  )
}
