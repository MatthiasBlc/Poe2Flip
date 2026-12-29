import { useDisplay } from '@/lib/display'
import { formatQty } from '@/lib/format'

const SHORT: Record<string, string> = { 'Divine Orb': 'div', 'Chaos Orb': 'chaos', 'Exalted Orb': 'exa' }

/** Montant en divines, montré dans les devises choisies, la plus forte d'abord. */
export function Price({ div }: { div: number | null }) {
  const { shown } = useDisplay()
  if (div == null) return <>inconnu</>
  return (
    <>
      {shown.map((c, i) => (
        <span key={c.name} className={`block whitespace-nowrap ${i > 0 ? 'text-xs text-muted-foreground' : ''}`}>
          {div < 0 && '−'}{formatQty(Math.abs(div) / c.div)} {SHORT[c.name]}
        </span>
      ))}
    </>
  )
}
