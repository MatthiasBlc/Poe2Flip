import { Fragment, useMemo, useState } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import type { Side, Venue } from '@/api/client'
import { formatPct, formatQty, formatRate, shortHub } from '@/lib/format'
import { ItemIcon, ItemLink } from '@/lib/icons'
import { advised, bestOf, shownGain, usualOf } from '@/lib/venues'
import { OrderForm } from './OrderForm'
import { OrdersTab } from './OrdersTab'
import { Price } from './Price'
import { Note, Table, Td, Th, field } from './ui'

const PAGE = 50

const formatQueue = (hours: number) => (hours < 1 ? '< 1 h' : `≈ ${formatQty(Math.round(hours))} h`)

function Details({ venue, league }: { venue: Venue; league: string }) {
  return (
    <div className="flex flex-col gap-4">
      <table className="w-full max-w-4xl">
        <thead>
          <tr>
            <Th>Devise</Th>
            <Th right>Prix réel (3 h)</Th>
            <Th right>Valeur prudente</Th>
            <Th right>Échangés / h</Th>
            <Th right>Présence sur 12 h</Th>
            <Th right>File d’attente</Th>
            <Th right>Taxe / objet</Th>
          </tr>
        </thead>
        <tbody>
          {venue.options.map((o) => (
            <tr key={o.hubId} className={o.hubId === venue.bestHubId ? 'text-amber-400' : ''}>
              <Td>
                {shortHub(o.hub)}
                {o.hubId === venue.usualHubId && <span className="text-muted-foreground"> (habituelle)</span>}
                {!o.liquid && <span className="text-muted-foreground"> (trop peu d’échanges)</span>}
              </Td>
              <Td right>{formatRate(o.rate, o.hub)}</Td>
              <Td right><Price div={o.prudent} /></Td>
              <Td right>{formatQty(o.unitsPerHour)}</Td>
              <Td right>{o.hours12} h</Td>
              <Td right>{formatQueue(o.queueHours)}</Td>
              <Td right>{o.goldPerItem == null ? 'inconnue' : `${formatQty(o.goldPerItem)} or`}</Td>
            </tr>
          ))}
        </tbody>
      </table>
      <OrderForm venue={venue} league={league} />
      <details className="text-sm">
        <summary className="cursor-pointer text-muted-foreground">Mes ordres notés</summary>
        <div className="mt-3"><OrdersTab league={league} /></div>
      </details>
    </div>
  )
}

export function VenuesTab({ side, venues, league }: { side: Side; venues: Venue[]; league: string }) {
  const [search, setSearch] = useState('')
  const [minPerHour, setMinPerHour] = useState(10)
  const [open, setOpen] = useState<number | null>(null)
  const sell = side === 'sell'

  const rows = useMemo(() => {
    const needle = search.trim().toLowerCase()
    // Une recherche montre toujours l'objet, même sans gain ni volume.
    return needle
      ? venues.filter((v) => v.side === side && v.name.toLowerCase().includes(needle))
      : advised(venues, side, minPerHour)
  }, [venues, side, search, minPerHour])

  return (
    <div className="flex flex-col gap-4">
      <Note>
        {sell
          ? 'Dans quelle devise vendre ce que tu as, pour en tirer plus que sur le marché le plus fréquenté.'
          : 'Avec quelle devise acheter ce qu’il te faut, pour payer moins que sur le marché le plus fréquenté.'}{' '}
        Les prix viennent des échanges réellement faits, pas des offres affichées.
        Les objets sont classés par gain à l’heure, en supposant que tu captes 10 % des échanges.
        La file d’attente, elle, dépend de ces offres : certaines peuvent être fausses.
      </Note>
      <div className="flex flex-wrap items-center gap-4">
        <input
          className={`${field} w-72`} placeholder="Chercher un objet" aria-label="Chercher un objet"
          value={search} onChange={(e) => setSearch(e.target.value)}
        />
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          Au moins
          <input
            type="number" min={0} className={`${field} w-20`} value={minPerHour}
            onChange={(e) => setMinPerHour(Math.max(0, Number(e.target.value)))}
          />
          objets échangés par heure
        </label>
      </div>
      <Table
        head={<>
          <Th>Objet</Th>
          <Th>{sell ? 'Vendre contre' : 'Acheter avec'}</Th>
          <Th>Au lieu de</Th>
          <Th right>Valeur</Th>
          <Th right>{sell ? 'Gain' : 'Économie'}</Th>
          <Th right>{sell ? 'Gain / h' : 'Économie / h'}</Th>
          <Th right>Échangés / h</Th>
          <Th right>File d’attente</Th>
          <Th right>Taxe / objet</Th>
        </>}
      >
        {rows.slice(0, PAGE).map((v) => {
          const best = bestOf(v)
          const usual = usualOf(v)
          const expanded = open === v.itemId
          return (
            <Fragment key={v.itemId}>
              <tr className="border-t border-border/50 hover:bg-secondary/40">
                <Td>
                  <span className="flex items-center gap-2">
                    <button
                      className="flex items-center gap-2 text-left font-medium" aria-expanded={expanded}
                      onClick={() => setOpen(expanded ? null : v.itemId)}
                    >
                      {expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                      <ItemIcon name={v.name} />
                      {v.name}
                    </button>
                    <ItemLink name={v.name} />
                  </span>
                </Td>
                <Td><span className="text-amber-400">{formatRate(best.rate, best.hub)}</span></Td>
                <Td>
                  <span className="text-muted-foreground">
                    {best === usual ? 'déjà le meilleur choix' : formatRate(usual.rate, usual.hub)}
                  </span>
                </Td>
                <Td right><Price div={best.price} /></Td>
                <Td right><span className={sell ? 'font-semibold text-emerald-400' : 'font-semibold text-sky-400'}>{formatPct(shownGain(v))}</span></Td>
                <Td right>{v.divPerHour > 0 ? <Price div={v.divPerHour} /> : '–'}</Td>
                <Td right>{formatQty(best.unitsPerHour)}</Td>
                <Td right>{formatQueue(best.queueHours)}</Td>
                <Td right>{best.goldPerItem == null ? 'inconnue' : `${formatQty(best.goldPerItem)} or`}</Td>
              </tr>
              {expanded && (
                <tr className="bg-secondary/20">
                  <td colSpan={9} className="px-6 py-4"><Details venue={v} league={league} /></td>
                </tr>
              )}
            </Fragment>
          )
        })}
      </Table>
      <p className="text-sm text-muted-foreground">
        {rows.length === 0
          ? 'Aucun objet ne correspond. Baisse le volume minimum ou change la recherche.'
          : rows.length > PAGE
            ? `${PAGE} premiers objets sur ${rows.length}. Affine avec la recherche.`
            : `${rows.length} objet(s).`}
      </p>
    </div>
  )
}
