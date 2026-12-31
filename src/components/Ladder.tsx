import { useState } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'
import type { Values } from '@/api/client'
import { formatQty, shortHub } from '@/lib/format'
import { hubChange } from '@/lib/hubs'
import { ItemIcon, ItemLink } from '@/lib/icons'
import { BetterHub, Price } from './Price'
import { Info } from './ui'

// Monnaies courantes ; l'ordre affiché vient des échanges, jamais de cette liste.
const COMMON = new Set([
  'Mirror of Kalandra', 'Hinekora\'s Lock', 'Fracturing Orb', 'Divine Orb', 'Orb of Annulment', 'Chaos Orb',
  'Orb of Chance', 'Vaal Orb', 'Orb of Alchemy', 'Exalted Orb', 'Regal Orb', 'Orb of Transmutation',
  'Orb of Augmentation', 'Scroll of Wisdom',
])
const KEY = 'poeflip.echelle'

const short = (name: string) => shortHub(name).replace('Orb of ', '').replace('Scroll of ', '').replace(' of Kalandra', '')

/** « 1 A = n B » ; le nom de la devise s'efface sur téléphone, faute de place. */
const Equal = ({ from, qty, to }: { from: string; qty: number; to: string }) => (
  <span className="flex items-center gap-1 whitespace-nowrap tabular-nums sm:gap-1.5">
    1 <ItemIcon name={from} size={18} /> = <strong className="font-semibold">{formatQty(qty)}</strong>
    <ItemIcon name={to} size={18} /><span className="sr-only sm:not-sr-only">{short(to)}</span>
  </span>
)

/** Échelle des monnaies, en barre au bas de l'écran : toujours visible, sans cacher les données. */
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

  const best = hubChange(values)
  const advice = best?.rows[0]

  return (
    <aside aria-label="Échelle des monnaies" className="fixed inset-x-0 bottom-0 z-10 border-t border-border bg-card text-sm">
      <div className="relative mx-auto flex max-w-screen-xl justify-end px-4 sm:px-6">
        <button
          type="button" aria-expanded={open} className="flex w-full flex-wrap items-center justify-between gap-x-3 gap-y-1.5 py-2.5 text-left sm:w-auto sm:justify-end sm:gap-x-6"
          onClick={() => { localStorage.setItem(KEY, open ? 'fermee' : 'ouverte'); setOpen(!open) }}
        >
          {advice && (
            <span className="flex w-full items-center justify-center gap-3 text-xs lg:w-auto">
              <span className="flex items-center gap-1.5 whitespace-nowrap">Vends <ItemIcon name={advice.name} size={18} /> contre <BetterHub better={advice.sell} tight /></span>
              <span className="flex items-center gap-1.5 whitespace-nowrap">Achète <ItemIcon name={advice.name} size={18} /> avec <BetterHub better={advice.buy} tight /></span>
            </span>
          )}
          {hubs.slice(1).map((h, i) => <Equal key={h.name} from={hubs[i].name} qty={ratio(hubs[i], h)} to={h.name} />)}
          {low && <Equal from={top.name} qty={direct ?? chain} to={low.name} />}
          {hubs.length < 2 && 'Échelle des monnaies'}
          {open ? <ChevronDown className="h-4 w-4 shrink-0" /> : <ChevronUp className="h-4 w-4 shrink-0" />}
        </button>
        {open && (
          <div className="absolute bottom-full right-4 mb-2 max-h-[70vh] w-80 overflow-y-auto rounded-lg border border-border bg-card px-3 py-2 shadow-lg sm:right-6">
            {low && (
              <div className="mb-2 border-b border-border pb-2">
                <p className="mb-1 flex items-center gap-1.5 font-bold">
                  Changer tes monnaies
                  <Info>
                    1 {short(top.name)} = {direct ? `${formatQty(direct)} ${short(low.name)} en direct, ` : ''}{formatQty(chain)} via {short(mid.name)}.
                    Écart entre prix moyens payés sur 3 heures : en dessous du prix moyen, il disparaît vite. Passer par une autre monnaie demande deux ordres, donc deux taxes en or.
                  </Info>
                </p>
                {best ? (
                  <table className="w-full">
                    <thead><tr className="text-left text-xs text-muted-foreground">
                      <th className="font-normal"><span className="sr-only">Monnaie</span></th><th className="font-normal">Vends contre</th><th className="font-normal">Achète avec</th>
                    </tr></thead>
                    <tbody>{best.rows.map((r) => (
                      <tr key={r.name}>
                        <td className="py-1"><ItemIcon name={r.name} size={22} /><span className="sr-only">{short(r.name)}</span></td>
                        <td><BetterHub better={r.sell} /></td><td><BetterHub better={r.buy} /></td>
                      </tr>
                    ))}</tbody>
                  </table>
                ) : <p className="text-xs text-muted-foreground">Aucune monnaie nettement meilleure en ce moment.</p>}
              </div>
            )}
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
      </div>
    </aside>
  )
}
