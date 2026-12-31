import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { fetchUniques, type ItemValue, type Values } from '@/api/client'
import { change, useDisplay } from '@/lib/display'
import { formatPct, formatQty, shortHub } from '@/lib/format'
import { hubChange, type Better } from '@/lib/hubs'
import { ItemIcon, ItemName } from '@/lib/icons'
import { BetterHub, Price } from './Price'
import { field, Info, Lead, Missing, Pill, PriceKind, Table, Td, Th } from './ui'

const PAGE = 200
const COINS = 'Monnaies'
// poe.ninja écrit certaines catégories « [Sword|Two Hand Sword] ».
const uniqueLabel = (c: string) => c.replace(/^\[(?:[^|\]]*\|)?([^\]]*)\]$/, '$1')
const SORTS = [['value', 'Valeur'], ['day', 'En 24 h'], ['week', 'En 7 jours'], ['volume', 'Ventes / jour']] as const
type Sort = (typeof SORTS)[number][0]

const Change = ({ x }: { x: number | null }) =>
  x == null ? <Missing>pas d’historique</Missing>
    : <Pill tone={x > 0.005 ? 'up' : x < -0.005 ? 'down' : 'flat'}>{formatPct(x)}</Pill>

const Hub = ({ name }: { name: string }) => (
  <span className="inline-flex items-center gap-1.5 whitespace-nowrap"><ItemIcon name={name} size={18} />{shortHub(name)}</span>
)

function ExchangeTable({ items, hour, steps, coins }: { items: ItemValue[]; hour: string; steps: boolean; coins: Map<string, Better> }) {
  const [sort, setSort] = useState<Sort>('value')
  const unit = useDisplay().shown[0]
  const rows = useMemo(() => items
    .map((v) => ({ ...v, value: v.div, day: change(v, unit, 'div1d'), week: change(v, unit, 'div7d'), volume: v.unitsDay }))
    .sort((a, b) => (b[sort] ?? -Infinity) - (a[sort] ?? -Infinity)), [items, unit, sort])
  // Paliers : chaque monnaie rapportée à celle juste en dessous.
  const showSteps = steps && sort === 'value'

  return (
    <>
      <Table
        head={<>
          <Th>Objet</Th>
          {SORTS.map(([id, label]) => (
            <th key={id} aria-sort={sort === id ? 'descending' : undefined} className="whitespace-nowrap px-3 py-2.5 text-right text-xs font-semibold text-muted-foreground">
              <button type="button" className={sort === id ? 'text-primary' : 'hover:text-foreground'} onClick={() => setSort(id)}>
                {label}{sort === id && ' ↓'}
              </button>
            </th>
          ))}
          {showSteps && <Th info="Rapport avec l’objet juste en dessous dans la liste.">En vaut</Th>}
          <Th info="Devise où cet objet se vend le plus : c’est elle qui donne la valeur.">Vendu en</Th>
          <Th info="Devise qui paie au moins 10 % de plus, sur 24 h. Pour divine, chaos et exalted : au moins 5 %, sur 3 h.">Mieux payé en</Th>
        </>}
      >
        {rows.slice(0, PAGE).map((v, i) => {
          const age = Math.round((new Date(hour).getTime() - new Date(v.lastHour).getTime()) / 3_600_000)
          const next = rows[i + 1]
          const better = coins.get(v.name) ?? (v.topHub && v.topRatio! >= 1.1 ? { hub: v.topHub, gain: v.topRatio! - 1 } : null)
          return (
            <tr key={v.id} className="border-t border-border/50">
              <Td>
                <ItemName name={v.name} />
                {age >= 3 && <span className="block text-xs text-amber-400">dernière vente il y a {age} h</span>}
              </Td>
              <Td right><Price div={v.div} /></Td>
              <Td right><Change x={v.day} /></Td>
              <Td right><Change x={v.week} /></Td>
              <Td right>{formatQty(v.volume)}</Td>
              {showSteps && <Td>{next && <span className="flex items-center gap-1.5 whitespace-nowrap"><strong className="font-semibold tabular-nums">{formatQty(v.div / next.div)} ×</strong><ItemIcon name={next.name} size={20} />{next.name}</span>}</Td>}
              <Td><Hub name={v.hub} /></Td>
              <Td>
                {better
                  ? <BetterHub better={better} />
                  : <span className="text-xs text-muted-foreground">pas mieux ailleurs</span>}
              </Td>
            </tr>
          )
        })}
      </Table>
      {rows.length > PAGE && <p className="text-sm text-muted-foreground">{PAGE} premiers objets sur {rows.length}.</p>}
    </>
  )
}

export function ValuesTab({ values, league }: { values?: Values; league: string }) {
  const [picked, setPicked] = useState(COINS)
  const [search, setSearch] = useState('')
  const uniques = useQuery({ queryKey: ['uniques', league], queryFn: () => fetchUniques(league) })
  const unit = useDisplay().shown[0]
  const count = useMemo(() => {
    const by = new Map<string, number>([[COINS, 0]])
    for (const v of values?.items ?? []) by.set(v.category, (by.get(v.category) ?? 0) + 1)
    return by
  }, [values])
  const uniqueCategories = useMemo(() => [...new Set((uniques.data ?? []).map((u) => u.category))].sort((a, b) => uniqueLabel(a).localeCompare(uniqueLabel(b))), [uniques.data])
  const coins = useMemo(() => new Map(values && hubChange(values)?.rows.map((r) => [r.name, r.sell])), [values])
  if (!values) return <p className="text-sm text-muted-foreground">Chargement des prix…</p>

  const needle = search.trim().toLowerCase()
  const items = values.items.filter((v) => (needle ? v.name.toLowerCase().includes(needle) : v.category === picked))
  const asked = (uniques.data ?? [])
    .filter((u) => (needle ? `${u.name} ${u.base}`.toLowerCase().includes(needle) : `u:${u.category}` === picked))
    .sort((a, b) => b.price - a.price)
  const tab = (id: string, label: string) => (
    <button
      key={id} type="button" aria-pressed={!needle && picked === id}
      onClick={() => { setPicked(id); setSearch('') }}
      className={`rounded-md border px-3 py-1.5 text-sm ${
        !needle && picked === id ? 'border-primary bg-primary/10 font-semibold text-primary' : 'border-border text-muted-foreground hover:text-foreground'}`}
    >
      {label}
    </button>
  )

  return (
    <div className="flex flex-col gap-4">
      <Lead info={`Prix de la devise où l’objet se vend le plus. Il peut se payer plus cher dans une autre : voir la dernière colonne. Évolutions mesurées en ${shortHub(unit.name)}.`}>
        Ce que vaut chaque objet, d’après les <strong>ventes réelles</strong>.
      </Lead>
      <input
        type="search" aria-label="Chercher un objet" placeholder="Chercher dans toutes les catégories"
        className={`${field} w-80`} value={search} onChange={(e) => setSearch(e.target.value)}
      />
      <div className="flex flex-wrap gap-2">
        {[...count].sort(([a], [b]) => Number(b === COINS) - Number(a === COINS) || a.localeCompare(b)).map(([name, n]) => tab(name, `${name} (${n})`))}
        {uniqueCategories.length > 0 && (
          <select
            aria-label="Uniques par type" value={!needle && picked.startsWith('u:') ? picked : ''}
            onChange={(e) => { setPicked(e.target.value); setSearch('') }}
            className={`${field} ${!needle && picked.startsWith('u:') ? 'border-primary text-primary' : ''}`}
          >
            <option value="" disabled>Uniques…</option>
            {uniqueCategories.map((c) => <option key={c} value={`u:${c}`}>{uniqueLabel(c)}</option>)}
          </select>
        )}
      </div>
      {uniques.error && <p role="alert" className="text-sm text-red-400">Prix des uniques indisponibles. {uniques.error.message}</p>}
      {items.length > 0 && <ExchangeTable items={items} hour={values.hour} steps={!needle && picked === COINS} coins={coins} />}
      {asked.length > 0 && (
        <>
          <h2 className="flex items-center gap-2.5 text-xl font-bold">Uniques <PriceKind asked /><Info>Prix demandés dans les annonces (poe.ninja), pas des ventes réelles.</Info></h2>
          <Table head={<><Th>Unique</Th><Th>Base</Th><Th right>Prix demandé</Th><Th right>Annonces</Th></>}>
            {asked.slice(0, PAGE).map((u, i) => (
              <tr key={i} className="border-t border-border/50">
                <Td><ItemName name={u.name}>{u.name}{u.corrupted && <span className="text-red-400"> (corrompu)</span>}</ItemName></Td>
                <Td>{u.base}</Td>
                <Td right><Price div={u.price} /></Td>
                <Td right>{formatQty(u.listings)}</Td>
              </tr>
            ))}
          </Table>
          {asked.length > PAGE && <p className="text-sm text-muted-foreground">{PAGE} premiers uniques sur {asked.length}.</p>}
        </>
      )}
      {items.length + asked.length === 0 && !uniques.isPending && (
        <p className="text-sm text-muted-foreground">Aucun objet ne correspond.</p>
      )}
    </div>
  )
}
