import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { fetchFlips, type Flip, type Values } from '@/api/client'
import { withinBudget, type Change, type Wallet } from '@/lib/budget'
import { formatBig, formatPct, formatQty, shortHub } from '@/lib/format'
import { ItemIcon, ItemName } from '@/lib/icons'
import { Price, Rate } from './Price'
import { Track } from './Track'
import { field, Info, Lead, Missing, Pill, Table, Td, Th, Warn } from './ui'

const PAGE = 50
const BUDGET_KEY = 'poeflip.budget'

const COINS = [['Divine Orb', 'divines'], ['Chaos Orb', 'chaos'], ['Exalted Orb', 'exalted']] as const

/** Unités de chaque monnaie. Une première version gardait un seul nombre, en divines. */
function readWallet(): Wallet {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(BUDGET_KEY) ?? 'null')
    if (typeof saved === 'number') return { 'Divine Orb': Math.floor(saved) }
    if (saved && typeof saved === 'object') {
      return Object.fromEntries(Object.entries(saved).filter(([, n]) => Number.isSafeInteger(n) && n > 0))
    }
  } catch { /* réglage illisible : sans limite */ }
  return {}
}

const ChangeFirst = ({ changes }: { changes: Change[] }) => (
  <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 pl-[3.125rem] text-xs font-semibold text-amber-300">
    Change d’abord
    {changes.map((c) => (
      <span key={c.hub} className="flex items-center gap-1 whitespace-nowrap">
        {formatQty(c.qty)}<ItemIcon name={c.hub} size={14} /><span className="sr-only">{shortHub(c.hub)}</span>
      </span>
    ))}
  </span>
)

function CoinsOnly({ flip }: { flip: Flip }) {
  const path = [flip.buyHub, flip.name, flip.sellHub, flip.buyHub]
  return (
    <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
      <span>Entre monnaies seules, le meilleur tour :</span>
      {path.map((name, i) => (
        <span key={i} className="flex items-center gap-1.5">{i > 0 && '→'}<ItemIcon name={name} size={18} />{shortHub(name)}</span>
      ))}
      {/* Jamais en vert : même positif à une heure donnée, ce tour perd le plus souvent ensuite. */}
      <Pill tone={flip.gain > 0 ? 'flat' : 'down'}>{formatPct(flip.gain)}</Pill>
      <strong className="font-semibold text-foreground">à éviter</strong>
      <Info>Sur 14 jours, le meilleur tour de chaque heure a perdu 2 à 6 % en général, et l’or coûte bien plus cher qu’en passant par un objet.</Info>
    </p>
  )
}

export function FlipTab({ values, league }: { values?: Values; league: string }) {
  const [picked, setPicked] = useState('')
  const [wallet, setWallet] = useState(readWallet)
  const limited = Object.values(wallet).some((n) => n > 0)
  const flips = useQuery({ queryKey: ['flips', league], queryFn: () => fetchFlips(league) })
  const category = useMemo(() => new Map((values?.items ?? []).map((i) => [i.id, i.category])), [values])
  const every = useMemo(() => (flips.data?.items ?? []).filter((f) => !f.pure), [flips.data])
  const all = useMemo<(Flip & { changes?: Change[] })[]>(
    () => (limited ? withinBudget(every, wallet, values?.direct ?? []) : every), [every, wallet, limited, values])
  if (flips.error) return <p role="alert" className="text-sm text-red-400">Flips indisponibles. {flips.error.message}</p>
  if (!flips.data) return <p className="text-sm text-muted-foreground">Chargement des flips…</p>

  const own = (hub: string, text: string) => {
    const next = { ...wallet, [hub]: Number(text.replace(/\D/g, '').slice(0, 7)) }
    setWallet(next)
    localStorage.setItem(BUDGET_KEY, JSON.stringify(next))
  }
  const coins = flips.data.items.find((f) => f.pure)
  const kind = (f: Flip) => category.get(f.itemId) ?? 'Autres'
  const kinds = [...new Set(all.map(kind))].sort((a, b) => a.localeCompare(b))
  // Une catégorie choisie peut disparaître à l'heure suivante : retour à la liste complète.
  const shown = kinds.includes(picked) ? picked : ''
  const rows = shown ? all.filter((f) => kind(f) === shown) : all

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
        <Lead info="Prix tirés de ventes réelles, avec une marge de sécurité. Le gain compte le retour à ta monnaie de départ. En tête : ce qui rapporte le plus par heure.">
          Achète avec une monnaie, <strong className="text-orange-300">revends contre une autre</strong>.
        </Lead>
        <Track tab="flip" league={league} />
      </div>
      <Warn info="Vérifié sur 14 jours : à mi-chemin du pire prix de l’heure, il ne reste presque rien.">
        N’accepte pas moins bien que ces prix : le gain disparaît vite.
      </Warn>
      {coins && <CoinsOnly flip={coins} />}
      {every.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-muted-foreground">
          <span className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <strong className="font-semibold text-foreground">Mon budget</strong>
            {COINS.map(([hub, label]) => (
              <label key={hub} className="flex items-center gap-1.5">
                <input
                  className={`${field} w-16 text-right tabular-nums`} inputMode="numeric" aria-label={`Budget en ${label}`} placeholder="0"
                  value={wallet[hub] || ''} onChange={(e) => own(hub, e.target.value)}
                />
                <ItemIcon name={hub} size={18} />
              </label>
            ))}
            {!limited && <span>sans limite</span>}
            <Info>Ce que tu veux miser sur un flip. S’il faut changer une monnaie avant d’acheter, son coût est déduit du gain. Sur 14 jours : avec du chaos et des exalted, 9 flips sur 10 gagnants ; avec des divines seules, 3 sur 4, et souvent moitié moins de gain qu’annoncé.</Info>
          </span>
          {all.length > 0 && (
            <label className="flex items-center gap-2">
              Type d’objet
              <select className={field} value={shown} onChange={(e) => setPicked(e.target.value)}>
                <option value="">Tous ({all.length})</option>
                {kinds.map((k) => <option key={k} value={k}>{k} ({all.filter((f) => kind(f) === k).length})</option>)}
              </select>
            </label>
          )}
        </div>
      )}
      {all.length === 0 ? (
        <p className="rounded-xl border border-border bg-card px-5 py-6">
          {every.length > 0 ? 'Aucun flip rentable avec ce budget cette heure-ci.' : 'Aucun flip rentable cette heure-ci. Reviens après le prochain relevé.'}
        </p>
      ) : (
        <Table
          head={<>
            <Th>Objet</Th>
            <Th right info="Ce qu’il te reste en plus une fois revenu à ta monnaie de départ.">Tu gagnes</Th>
            <Th info="Le plus que tu devrais payer.">Achète avec</Th>
            <Th info="Le moins que tu devrais accepter.">Revends contre</Th>
            <Th right info="Si tu prends au plus 10 % des ventes.Dessous : combien d’objets il faut acheter et revendre en une heure.">Gain / h</Th>
            <Th right info="Valeur des objets à acheter pour obtenir ce gain.">Mise</Th>
            <Th right info="Du côté le moins actif, achat ou revente.">Ventes / h</Th>
            <Th right info="Temps estimé avant que tes deux ordres passent, d’après les offres affichées. Certaines peuvent être fausses.">Attente</Th>
            <Th right info="Taxe en or pour gagner 1 divine avec les deux ordres, non déduite du gain. Dessous : l’or en plus si tu rechanges ensuite vers la monnaie d’achat. L’or d’un change avant l’achat n’est pas compté.">Or par div</Th>
          </>}
        >
          {rows.slice(0, PAGE).map((f) => {
            const qty = Math.max(1, Math.round(f.qty))
            return (
              <tr key={f.itemId} className="border-t border-border/50">
                <Td><ItemName name={f.name} /><span className="block pl-[2.375rem] text-xs text-muted-foreground">{kind(f)}</span></Td>
                <Td right><Pill tone="up">{formatPct(f.gain)}</Pill></Td>
                <Td>
                  <Rate rate={f.buyRate} hub={f.buyHub} />
                  {f.changes && f.changes.length > 0 && <ChangeFirst changes={f.changes} />}
                </Td>
                <Td><Rate rate={f.sellRate} hub={f.sellHub} /></Td>
                <Td right>
                  <Price div={f.divPerHour} single />
                  <span className="text-xs text-muted-foreground">pour {formatQty(qty)} objet{qty > 1 && 's'}</span>
                </Td>
                <Td right><Price div={f.stake} single /></Td>
                <Td right>{formatQty(f.unitsPerHour)}</Td>
                <Td right>{f.queueHours < 1 ? '< 1 h' : `≈ ${formatQty(Math.round(f.queueHours))} h`}</Td>
                <Td right>
                  {f.goldPerDiv == null ? <Missing>inconnue</Missing> : <>
                    {formatBig(f.goldPerDiv)}
                    {f.goldBackPerDiv != null && <span className="block text-xs text-muted-foreground">+ {formatBig(f.goldBackPerDiv)} au retour</span>}
                  </>}
                </Td>
              </tr>
            )
          })}
        </Table>
      )}
      {rows.length > PAGE && <p className="text-sm text-muted-foreground">{PAGE} premiers flips sur {rows.length}.</p>}
    </div>
  )
}
