import { MapPin } from 'lucide-react'
import type { Evolution } from '@/lib/evolutions'
import { ItemIcon, ItemLink } from '@/lib/icons'
import { BetterHub, Price } from './Price'
import { Missing, Table, Td, Th } from './ui'

/** `steps` : montre carte et marche à suivre, inutiles quand elles sont les mêmes partout. */
export const EvolutionTable = ({ rows, steps }: { rows: Evolution[]; steps?: boolean }) => (
  <Table
    head={<>
      <Th>Tu obtiens</Th>
      <Th right info="Prix de vente demandé, moins le coût.">Profit</Th>
      <Th right>Coût</Th>
      <Th right info="Prix le plus bas demandé par des vendeurs, pas une vente réelle.">Prix demandé</Th>
      <Th>Il te faut</Th>
      {steps && <><Th>Carte</Th><Th>Comment faire</Th></>}
      <Th right info="Nombre de vendeurs du même objet. Peu d’annonces : prix fragile.">Annonces</Th>
    </>}
  >
    {rows.map((r) => (
      <tr key={r.output} className="border-t border-border/50 align-top">
        <Td>
          <span className="flex items-center gap-2 font-semibold"><ItemIcon name={r.item} size={36} />
            <span>
              <ItemLink name={r.item}>{r.output}</ItemLink>
              {r.risk && <span className="block text-xs font-semibold text-amber-300">{r.risk}</span>}
            </span>
          </span>
        </Td>
        <Td right><span className={r.profit == null ? '' : r.profit > 0 ? 'text-emerald-300' : 'text-red-300'}><Price div={r.profit} /></span></Td>
        <Td right><Price div={r.cost} /></Td>
        <Td right><Price div={r.proceeds} single /></Td>
        <Td>{r.inputs.map((i) => (
          <div key={i.label} className="flex items-center gap-2 py-0.5">
            <ItemIcon name={i.item ?? ''} size={24} />
            <span>{i.item ? <ItemLink name={i.item}>{i.label}</ItemLink> : i.label}</span>
            {i.better && <BetterHub better={i.better} />}
          </div>
        ))}</Td>
        {steps && <>
          <Td>
            {r.place
              ? <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-sky-400/40 bg-sky-400/10 px-2 py-0.5 font-semibold text-sky-300">
                  <MapPin className="h-3.5 w-3.5" aria-hidden />{r.place}
                </span>
              : <Missing>aucune</Missing>}
          </Td>
          <Td>
            <details>
              <summary className="cursor-pointer whitespace-nowrap text-muted-foreground hover:text-foreground">Voir les étapes</summary>
              <p className="mt-1 w-56">{r.condition}</p>
            </details>
          </Td>
        </>}
        <Td right>{r.listings || <Missing>aucune</Missing>}</Td>
      </tr>
    ))}
  </Table>
)
