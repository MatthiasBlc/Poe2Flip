import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { fetchUniques, type Venue } from '@/api/client'
import { lootGroups } from '@/lib/loot'
import { Price } from './Price'
import { field, Note, Table, Td, Th } from './ui'

export function LootTab({ venues, league }: { venues: Venue[]; league: string }) {
  const [picked, setPicked] = useState(0)
  const [search, setSearch] = useState('')
  const uniques = useQuery({ queryKey: ['uniques', league], queryFn: () => fetchUniques(league) })
  const groups = useMemo(() => lootGroups(venues, uniques.data ?? []), [venues, uniques.data])
  const needle = search.trim().toLowerCase()
  const rows = (needle ? groups : [groups[picked]])
    .flatMap((g) => g.rows.map((r) => ({ ...r, group: g.name })))
    .filter((r) => r.name.toLowerCase().includes(needle))

  return (
    <div className="flex flex-col gap-4">
      <Note>
        Objets propres à chaque mécanique, d’après poe2db. Les taux de drop ne sont pas publiés par GGG : la liste dit
        ce qui peut tomber, pas à quelle fréquence. Certains objets listés servent aussi d’entrée à la mécanique.
      </Note>
      <div className="flex flex-wrap items-center gap-3">
        <select
          aria-label="Mécanique" className={field} value={picked} disabled={!!needle}
          onChange={(e) => setPicked(Number(e.target.value))}
        >
          {groups.map((g, i) => <option key={g.name} value={i}>{g.name} ({g.rows.length})</option>)}
        </select>
        <input
          type="search" aria-label="Chercher un objet" placeholder="Chercher un objet partout" className={field}
          value={search} onChange={(e) => setSearch(e.target.value)}
        />
        {!needle && (
          <a href={groups[picked].url} target="_blank" rel="noreferrer" className="text-sm underline underline-offset-2">
            Source poe2db
          </a>
        )}
      </div>
      {uniques.error && <p role="alert" className="text-sm text-red-400">Prix des uniques indisponibles. {uniques.error.message}</p>}
      <Table
        head={<>
          <Th>Objet</Th>{needle && <Th>Mécanique</Th>}<Th>Boss</Th><Th>Condition</Th><Th right>Prix</Th><Th>Type de prix</Th>
        </>}
      >
        {rows.map((r) => (
          <tr key={`${r.group}-${r.name}`} className="border-t border-border/50">
            <Td>{r.name}</Td>
            {needle && <Td>{r.group}</Td>}
            <Td>{r.boss ?? '—'}</Td>
            <Td>{r.note ?? '—'}</Td>
            <Td right>{r.price == null ? '—' : <Price div={r.price} />}</Td>
            <Td>{r.price == null ? 'aucun' : r.unique ? 'demandé (annonces)' : 'échangé, prudent'}</Td>
          </tr>
        ))}
      </Table>
      {rows.length === 0 && <p className="text-sm text-muted-foreground">Aucun objet propre à une mécanique ne porte ce nom.</p>}
    </div>
  )
}
