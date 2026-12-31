import { useMemo, useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { fetchUniques, type Venue } from '@/api/client'
import { FORGE_CONDITION, forgeEvolutions, MIN_LISTINGS, NOTES_TO_REVIEW, specialEvolutions } from '@/lib/evolutions'
import { formatPct, formatQty } from '@/lib/format'
import { betterHubs } from '@/lib/hubs'
import { computeRecipes } from '@/lib/recipes'
import { ItemName } from '@/lib/icons'
import { EvolutionTable } from './EvolutionTable'
import { Price, Rate } from './Price'
import { field, Info, Lead, Missing, Pill, PriceKind, Table, Td, Th, Warn } from './ui'

const TOP = 15

const Section = ({ title, asked, info, children }: { title: string; asked: boolean; info: ReactNode; children: ReactNode }) => (
  <section className="flex flex-col gap-3">
    <h2 className="flex items-center gap-2.5 text-xl font-bold">
      {title}<span className="text-sm font-normal text-muted-foreground">Prix de vente :</span><PriceKind asked={asked} /><Info>{info}</Info>
    </h2>
    {children}
  </section>
)

function UniqueEvolutions({ venues, league }: { venues: Venue[]; league: string }) {
  const [all, setAll] = useState(false)
  const uniques = useQuery({ queryKey: ['uniques', league], queryFn: () => fetchUniques(league) })
  const special = useMemo(() => specialEvolutions(uniques.data ?? []), [uniques.data])
  const forge = useMemo(() => forgeEvolutions(uniques.data ?? [], venues), [uniques.data, venues])
  const shown = forge.filter((r) => r.profit! > 0 && r.listings >= MIN_LISTINGS)
  const thin = forge.filter((r) => r.profit! > 0 && r.listings < MIN_LISTINGS).length

  return (
    <>
      <Section
        title="Évolutions d’uniques" asked
        info="Les uniques ne passent pas par le Currency Exchange : on ne connaît que les prix demandés dans les annonces (poe.ninja)."
      >
        <Warn>Vérifie les annonces en jeu avant d’acheter.</Warn>
        {uniques.error && <p role="alert" className="text-sm text-red-400">Prix des uniques indisponibles. {uniques.error.message}</p>}
        <EvolutionTable rows={special} steps />
        {NOTES_TO_REVIEW.length > 0 && (
          <details className="text-sm text-muted-foreground">
            <summary className="cursor-pointer">{NOTES_TO_REVIEW.length} note(s) poe2db à vérifier, nouvelles ou modifiées</summary>
            <ul className="mt-2 flex list-disc flex-col gap-1 pl-5">
              {NOTES_TO_REVIEW.map((n) => <li key={n.name}><b>{n.name}</b> : {n.text}</li>)}
            </ul>
          </details>
        )}
      </Section>
      <Section
        title="Forge runique" asked
        info="Verisium et Crests sont comptés au prix réellement payé, avec une marge de sécurité. L’unique est compté au prix demandé."
      >
        <Lead info={`Il faut : ${FORGE_CONDITION}.`}>L’unique garde ses mods et passe sur une <strong>base plus forte</strong>.</Lead>
        {uniques.isPending && <p className="text-sm text-muted-foreground">Chargement des prix…</p>}
        {uniques.data && <>
          <EvolutionTable rows={all ? shown : shown.slice(0, TOP)} />
          {shown.length > TOP && (
            <button type="button" className={`${field} self-start`} onClick={() => setAll(!all)}>
              {all ? `Garder les ${TOP} meilleures` : `Afficher les ${shown.length} forges`}
            </button>
          )}
          <p className="text-sm text-muted-foreground">
            <strong className="text-foreground">{shown.length} rentables</strong> sur {forge.length}. {thin} masquées : moins de {MIN_LISTINGS} annonces, prix trop fragile.
          </p>
        </>}
      </Section>
    </>
  )
}

function BenchRecipes({ venues }: { venues: Venue[] }) {
  const all = useMemo(() => computeRecipes(venues), [venues])
  const rows = all.filter((r) => r.profit > 0)
  const [buys, sells] = useMemo(() => [betterHubs(venues, 'buy'), betterHubs(venues, 'sell')], [venues])
  return (
    <Section
      title="Banc de reforge" asked={false}
      info="Chaque côté utilise la meilleure devise, au prix réellement payé avec une marge de sécurité. En tête : le plus gros profit par heure, si tu prends 10 % des ventes."
    >
      <Lead>Fusionne <strong>3 objets identiques</strong> et revends le résultat.</Lead>
      <Warn info="Vérifié sur l’historique de Conquerors of Wraeclast en SC, du 11 au 29 décembre.">Environ 3 recettes sur 4 ont gagné, mais presque toutes très peu.</Warn>
      <Table
        head={<>
          <Th>Achète 3 ×</Th><Th info="En bleu : ce que tu paies en moins qu’avec la monnaie habituelle.">Paie avec</Th><Th>Revends 1 ×</Th><Th info="En vert : ce que tu touches en plus qu’avec la monnaie habituelle.">Vends contre</Th>
          <Th right>Marge</Th><Th right>Profit / craft</Th>
          <Th right info="Si tu prends 10 % des ventes.">Profit / h</Th>
          <Th right info="Nombre de crafts que le marché peut absorber en une heure.">Crafts / h</Th>
          <Th right info="Taxe en or, non déduite du profit.">Taxe</Th>
        </>}
      >
        {rows.map((r) => (
          <tr key={r.input} className="border-t border-border/50">
            <Td><ItemName name={r.input} /></Td><Td><Rate rate={r.buy.rate} hub={r.buy.hub} better={buys.get(r.input)} /></Td>
            <Td><ItemName name={r.output} /></Td><Td><Rate rate={r.sell.rate} hub={r.sell.hub} better={sells.get(r.output)} /></Td>
            <Td right><Pill tone="up">{formatPct(r.margin)}</Pill></Td>
            <Td right><Price div={r.profit} /></Td>
            <Td right><Price div={r.divPerHour} single /></Td>
            <Td right>{formatQty(r.craftsPerHour)}</Td>
            <Td right>{r.gold == null ? <Missing>inconnue</Missing> : `${formatQty(r.gold)} or`}</Td>
          </tr>
        ))}
      </Table>
      <p className="text-sm text-muted-foreground">
        <strong className="text-foreground">{rows.length} rentables</strong> sur {all.length} recettes qui se vendent en ce moment.
      </p>
    </Section>
  )
}

export const RecipesTab = ({ venues, league }: { venues: Venue[]; league: string }) => (
  <div className="flex flex-col gap-10">
    <UniqueEvolutions venues={venues} league={league} />
    <BenchRecipes venues={venues} />
  </div>
)
