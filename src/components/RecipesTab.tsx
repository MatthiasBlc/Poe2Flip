import { useMemo, useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { fetchUniques, type Venue } from '@/api/client'
import { forgeEvolutions, MIN_LISTINGS, NOTES_TO_REVIEW, specialEvolutions } from '@/lib/evolutions'
import { formatPct, formatQty, formatRate } from '@/lib/format'
import { computeRecipes } from '@/lib/recipes'
import { ItemName } from '@/lib/icons'
import { EvolutionTable } from './EvolutionTable'
import { Price } from './Price'
import { field, Note, Table, Td, Th } from './ui'

const TOP = 15

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="flex flex-col gap-4">
    <h2 className="text-lg font-semibold">{title}</h2>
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
      <Section title="Évolutions d’uniques">
        <Note>
          Les uniques ne passent pas par le Currency Exchange : leurs prix sont ceux demandés dans les annonces
          (poe.ninja), pas des ventes réelles. Vérifier le prix des annonces en jeu avant d’acheter.
        </Note>
        {uniques.error && <p role="alert" className="text-sm text-red-400">Prix des uniques indisponibles. {uniques.error.message}</p>}
        <EvolutionTable rows={special} />
        {NOTES_TO_REVIEW.length > 0 && (
          <details className="text-sm text-muted-foreground">
            <summary className="cursor-pointer">{NOTES_TO_REVIEW.length} note(s) poe2db à vérifier, nouvelles ou modifiées</summary>
            <ul className="mt-2 flex list-disc flex-col gap-1 pl-5">
              {NOTES_TO_REVIEW.map((n) => <li key={n.name}><b>{n.name}</b> : {n.text}</li>)}
            </ul>
          </details>
        )}
      </Section>
      <Section title="Forge runique d’uniques">
        <Note>
          L’unique garde ses mods et passe sur une base plus forte. Verisium et Crests sont comptés au prix prudent des
          échanges réels, l’unique au prix demandé.
        </Note>
        {uniques.isPending && <p className="text-sm text-muted-foreground">Chargement des prix…</p>}
        {uniques.data && <>
          <EvolutionTable rows={all ? shown : shown.slice(0, TOP)} />
          {shown.length > TOP && (
            <button type="button" className={`${field} self-start`} onClick={() => setAll(!all)}>
              {all ? `Garder les ${TOP} meilleures` : `Afficher les ${shown.length} forges`}
            </button>
          )}
          <p className="text-sm text-muted-foreground">
            {shown.length} forge(s) rentable(s) sur {forge.length} chiffrées. {thin} autre(s) masquée(s) : moins
            de {MIN_LISTINGS} annonces, prix trop fragile.
          </p>
        </>}
      </Section>
    </>
  )
}

function BenchRecipes({ venues }: { venues: Venue[] }) {
  const all = useMemo(() => computeRecipes(venues), [venues])
  const rows = all.filter((r) => r.profit > 0)
  return (
    <Section title="Banc de reforge">
      <Note>
        Condition : fusionner 3 objets identiques au banc de reforge. Chaque côté utilise la meilleure devise, au prix
        prudent des échanges réels. Classées par profit à l’heure, en supposant que tu captes 10 % des échanges.
        Sur l’historique de Conquerors of Wraeclast en SC (11 au 29 décembre), environ 3 recettes affichées sur 4 ont gagné, mais presque toutes très peu.
      </Note>
      <Table
        head={<>
          <Th>Acheter 3 ×</Th><Th>Prix d’achat</Th><Th>Revendre 1 ×</Th><Th>Prix de vente</Th>
          <Th right>Marge</Th><Th right>Profit / craft</Th><Th right>Profit / h</Th><Th right>Crafts / h échangés</Th><Th right>Taxe / craft</Th>
        </>}
      >
        {rows.map((r) => (
          <tr key={r.input} className="border-t border-border/50">
            <Td><ItemName name={r.input} /></Td><Td>{formatRate(r.buy.rate, r.buy.hub)}</Td>
            <Td><ItemName name={r.output} /></Td><Td>{formatRate(r.sell.rate, r.sell.hub)}</Td>
            <Td right>{formatPct(r.margin)}</Td>
            <Td right><Price div={r.profit} /></Td>
            <Td right><Price div={r.divPerHour} /></Td>
            <Td right>{formatQty(r.craftsPerHour)}</Td>
            <Td right>{r.gold == null ? 'inconnue' : `${formatQty(r.gold)} or`}</Td>
          </tr>
        ))}
      </Table>
      <p className="text-sm text-muted-foreground">
        {rows.length} recette(s) rentable(s) sur {all.length} dont les deux côtés s’échangent en ce moment.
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
