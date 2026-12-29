import { Fragment, useMemo, useState } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import type { Side, Venue } from '@/api/client'
import { neededPerHour } from '@/lib/venues'
import { formatPct, formatQty, shortHub } from '@/lib/format'
import { ItemIcon, ItemLink } from '@/lib/icons'
import { advised, bestOf, shownGain, usualOf } from '@/lib/venues'
import { OrderForm } from './OrderForm'
import { OrdersTab } from './OrdersTab'
import { Price, Rate } from './Price'
import { Lead, Missing, Pill, Table, Td, Th, field } from './ui'

const PAGE = 50

const QUEUE_INFO = 'Temps estimé avant que ton ordre passe, d’après les offres affichées. Certaines peuvent être fausses.'
const SAFE_INFO = 'Prix utilisé pour calculer le gain : un peu moins bon que la moyenne, par sécurité (un quart de l’écart vers le pire prix de l’heure).'

const Queue = ({ hours }: { hours: number }) => (
  <span className={hours < 3 ? 'text-emerald-300' : hours < 12 ? '' : 'text-amber-300'}>
    {hours < 1 ? '< 1 h' : `≈ ${formatQty(Math.round(hours))} h`}
  </span>
)
const Tax = ({ gold }: { gold: number | null }) => (gold == null ? <Missing>inconnue</Missing> : <>{formatQty(gold)} or</>)

function Details({ venue, league }: { venue: Venue; league: string }) {
  return (
    <div className="flex flex-col gap-4">
      <table className="w-full max-w-4xl">
        <thead>
          <tr>
            <Th>Devise</Th>
            <Th info="Moyenne des ventes réelles sur 3 heures.">Prix moyen payé</Th>
            <Th right info={SAFE_INFO}>Prix retenu</Th>
            <Th right>Ventes / h</Th>
            <Th right info="Nombre d’heures avec au moins une vente, sur les 12 dernières.">Heures actives</Th>
            <Th right info={QUEUE_INFO}>Attente</Th>
            <Th right info="Taxe en or par objet, non déduite du gain.">Taxe</Th>
          </tr>
        </thead>
        <tbody>
          {venue.options.map((o) => (
            <tr key={o.hubId} className={`border-t border-border/50 ${o.hubId === venue.bestHubId ? 'bg-primary/10' : ''}`}>
              <Td>
                <span className="flex items-center gap-2">
                  <ItemIcon name={o.hub} size={20} /><span className="font-semibold">{shortHub(o.hub)}</span>
                  {o.hubId === venue.bestHubId && <span className="text-xs font-semibold text-primary">conseillée</span>}
                  {o.hubId === venue.usualHubId && <span className="text-xs text-muted-foreground">habituelle</span>}
                  {!o.liquid && <span className="text-xs font-semibold text-amber-300">trop peu de ventes</span>}
                </span>
              </Td>
              <Td><Rate rate={o.rate} hub={o.hub} /></Td>
              <Td right><Price div={o.prudent} /></Td>
              <Td right>{formatQty(o.unitsPerHour)}</Td>
              <Td right>{o.hours12} / 12</Td>
              <Td right><Queue hours={o.queueHours} /></Td>
              <Td right><Tax gold={o.goldPerItem} /></Td>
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

function Gain({ venue }: { venue: Venue }) {
  if (venue.bestHubId === venue.usualHubId) return <Pill tone="flat">0 %</Pill>
  const gain = shownGain(venue)
  if (gain <= 0) return <Pill tone="down">{formatPct(venue.side === 'sell' ? gain : -gain)}</Pill>
  return venue.side === 'sell' ? <Pill tone="up">{formatPct(gain)}</Pill> : <Pill tone="save">{formatPct(-gain)}</Pill>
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
      <Lead info="Prix tirés de ventes réelles, pas des offres affichées. En tête : ce qui rapporte le plus par heure. Rien ne garantit que ton ordre passe à ce prix.">
        {sell
          ? <>La devise qui <strong className="text-emerald-300">paie le mieux</strong> chaque objet.</>
          : <>La devise avec laquelle chaque objet <strong className="text-sky-300">coûte le moins</strong>.</>}
      </Lead>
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
          ventes par heure
        </label>
      </div>
      <Table
        head={<>
          <Th>Objet</Th>
          <Th right info={sell ? 'Ce que tu touches en plus par rapport au prix moyen de la devise habituelle, marge de sécurité déduite.' : 'Ce que tu paies en moins par rapport au prix moyen de la devise habituelle, marge de sécurité déduite.'}>
            {sell ? 'Tu gagnes' : 'Tu paies'}
          </Th>
          <Th info={sell ? undefined : 'Si tu n’as pas cette devise, il faut l’obtenir au taux moyen pour garder tout le gain.'}>{sell ? 'Vends contre' : 'Paie avec'}</Th>
          <Th info="Devise où cet objet se vend le plus souvent.">Plutôt que</Th>
          <Th right info={`Si tu prends 10 % des ventes. Dessous : combien d’objets il faut ${sell ? 'vendre' : 'acheter'} en une heure.`}>{sell ? 'Gain / h' : 'Économie / h'}</Th>
          <Th right>Ventes / h</Th>
          <Th right info={QUEUE_INFO}>Attente</Th>
          <Th right info="Taxe en or par objet, non déduite du gain.">Taxe</Th>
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
                      className="flex items-center gap-2 text-left font-semibold" aria-expanded={expanded}
                      onClick={() => setOpen(expanded ? null : v.itemId)}
                    >
                      {expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                      <ItemIcon name={v.name} />
                      {v.name}
                    </button>
                    <ItemLink name={v.name} />
                  </span>
                </Td>
                <Td right><Gain venue={v} /></Td>
                <Td><Rate rate={best.rate} hub={best.hub} /></Td>
                <Td>
                  {best === usual
                    ? <span className="text-xs font-semibold text-primary">déjà la meilleure</span>
                    : <Rate rate={usual.rate} hub={usual.hub} muted />}
                </Td>
                <Td right>
                  {v.divPerHour > 0 ? (
                    <>
                      <Price div={v.divPerHour} single />
                      <span className="whitespace-nowrap text-xs text-muted-foreground">pour {formatQty(neededPerHour(v))} objet{neededPerHour(v) > 1 && 's'}</span>
                    </>
                  ) : <Missing>aucun gain</Missing>}
                </Td>
                <Td right>{formatQty(best.unitsPerHour)}</Td>
                <Td right><Queue hours={best.queueHours} /></Td>
                <Td right><Tax gold={best.goldPerItem} /></Td>
              </tr>
              {expanded && (
                <tr className="bg-secondary/20">
                  <td colSpan={8} className="px-6 py-4"><Details venue={v} league={league} /></td>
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
            ? `${PAGE} premiers objets sur ${rows.length}.`
            : `${rows.length} objet${rows.length > 1 ? 's' : ''}.`}
      </p>
    </div>
  )
}
