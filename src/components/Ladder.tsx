import { useState } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'
import type { Values } from '@/api/client'
import { formatPct, formatQty, shortHub } from '@/lib/format'
import { ItemIcon, ItemLink } from '@/lib/icons'
import { Price } from './Price'

// Monnaies courantes ; l'ordre affiché vient des échanges, jamais de cette liste.
const COMMON = new Set([
  'Mirror of Kalandra', 'Hinekora\'s Lock', 'Fracturing Orb', 'Divine Orb', 'Orb of Annulment', 'Chaos Orb',
  'Orb of Chance', 'Vaal Orb', 'Orb of Alchemy', 'Exalted Orb', 'Regal Orb', 'Orb of Transmutation',
  'Orb of Augmentation', 'Scroll of Wisdom',
])
const KEY = 'poeflip.echelle'

const short = (name: string) => shortHub(name).replace('Orb of ', '').replace('Scroll of ', '').replace(' of Kalandra', '')

/** « 1 A = n B », colonnes fixes pour que les lignes s'alignent. */
const Equal = ({ from, qty, to }: { from: string; qty: number; to: string }) => (
  <span className="grid grid-cols-[3.25rem_3.25rem_auto] items-center gap-x-2 tabular-nums">
    <span className="flex items-center gap-1.5">1 <ItemIcon name={from} size={16} /> =</span>
    <strong className="text-right font-semibold">{formatQty(qty)}</strong>
    <span className="flex items-center gap-1.5"><ItemIcon name={to} size={16} />{short(to)}</span>
  </span>
)

/** Échelle des monnaies, toujours visible dans le coin de l'écran. */
export function Ladder({ values }: { values: Values }) {
  const [open, setOpen] = useState(() => {
    const saved = localStorage.getItem(KEY)
    // Sans choix enregistré : ouverte seulement s'il y a la place à côté du tableau.
    return saved ? saved === 'ouverte' : window.innerWidth >= 1800
  })
  const rows = values.items.filter((i) => COMMON.has(i.name)).sort((a, b) => b.div - a.div)
  // Taux de troc direct quand il existe, sinon rapport des valeurs.
  const ratio = (from: { name: string; div: number }, to: { name: string; div: number }) =>
    values.direct.find((d) => d.from === from.name && d.to === to.name)?.rate ?? from.div / to.div
  const hubs = rows.filter((r) => ['Divine Orb', 'Chaos Orb', 'Exalted Orb'].includes(r.name))

  // Du haut au bas de l'échelle : troc direct, et détour par la devise du milieu.
  const [top, mid, low] = hubs
  const chain = low && ratio(top, mid) * ratio(mid, low)
  const direct = low && values.direct.find((d) => d.from === top.name && d.to === low.name)?.rate

  return (
    <aside aria-label="Échelle des monnaies" className="fixed bottom-4 right-4 z-10 w-64 rounded-lg border border-border bg-card text-sm shadow-lg">
      <button
        type="button" aria-expanded={open} className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left"
        onClick={() => { localStorage.setItem(KEY, open ? 'fermee' : 'ouverte'); setOpen(!open) }}
      >
        <span>
          {hubs.slice(1).map((h, i) => <Equal key={h.name} from={hubs[i].name} qty={ratio(hubs[i], h)} to={h.name} />)}
          {low && <Equal from={top.name} qty={direct ?? chain} to={low.name} />}
          {low && (
            <span className={`text-xs text-muted-foreground ${open ? 'block' : 'hidden sm:block'}`}>
              {direct ? `en direct ; ${formatQty(chain)} via ${short(mid.name)} (${formatPct(chain / direct - 1)})` : `via ${short(mid.name)}, pas de troc direct`}
            </span>
          )}
          {hubs.length < 2 && 'Échelle des monnaies'}
        </span>
        {open ? <ChevronDown className="h-4 w-4 shrink-0" /> : <ChevronUp className="h-4 w-4 shrink-0" />}
      </button>
      {open && (
        <div className="max-h-[70vh] overflow-y-auto border-t border-border px-3 py-2">
          <ol>
            {rows.map((r, i) => (
              <li key={r.name} className="flex items-start justify-between gap-2 py-1">
                <ItemIcon name={r.name} size={24} />
                <span className="flex-1 font-medium">
                  <ItemLink name={r.name}>{short(r.name)}</ItemLink>
                  {rows[i + 1] && (
                    <span className="block text-xs font-normal tabular-nums text-amber-400">↓ × {formatQty(ratio(r, rows[i + 1]))}</span>
                  )}
                </span>
                <span className="text-right tabular-nums"><Price div={r.div} /></span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </aside>
  )
}
