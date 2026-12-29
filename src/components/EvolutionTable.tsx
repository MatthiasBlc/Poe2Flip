import { MapPin } from 'lucide-react'
import type { Evolution } from '@/lib/evolutions'
import { ItemIcon } from '@/lib/icons'
import { Price } from './Price'
import { Table, Td, Th } from './ui'

export const EvolutionTable = ({ rows }: { rows: Evolution[] }) => {
  const places = rows.some((r) => r.place)
  return (
  <Table
    head={<>
      <Th>Il faut</Th><Th>On obtient</Th>{places && <Th>Carte</Th>}<Th>Condition</Th>
      <Th right>Coût</Th><Th right>Prix demandé</Th><Th right>Profit</Th><Th right>Annonces</Th>
    </>}
  >
    {rows.map((r) => (
      <tr key={r.output} className="border-t border-border/50 align-top">
        <Td>{r.inputs.map((i) => <div key={i} className="flex items-center gap-2 py-0.5"><ItemIcon name={i.replace(/^\d+ × /, '').replace(/ \(.*/, '')} size={24} />{i}</div>)}</Td>
        <Td>
          <span className="flex items-center gap-2 font-medium"><ItemIcon name={r.output.replace(/ \(.*/, '')} size={36} />
          <a href={r.sourceUrl} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-primary">
            {r.output}
          </a></span>
        </Td>
        {places && (
          <Td>
            {r.place
              ? <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-sky-400/40 bg-sky-400/10 px-2 py-0.5 font-medium text-sky-300">
                  <MapPin className="h-3.5 w-3.5" aria-hidden />{r.place}
                </span>
              : <span className="text-muted-foreground">—</span>}
          </Td>
        )}
        <Td><div className="min-w-56 max-w-md">{r.condition}</div></Td>
        <Td right><Price div={r.cost} /></Td>
        <Td right><Price div={r.proceeds} /></Td>
        <Td right><Price div={r.profit} /></Td>
        <Td right>{r.listings || '—'}</Td>
      </tr>
    ))}
  </Table>
  )
}
