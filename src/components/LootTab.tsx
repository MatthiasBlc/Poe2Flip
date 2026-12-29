import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Swords } from 'lucide-react'
import { fetchLoot, fetchUniques, type Values, type Venue } from '@/api/client'
import { computeContents, type Content } from '@/lib/contents'
import { formatBig, formatQty, formatShare, oneIn } from '@/lib/format'
import { ItemIcon, ItemName } from '@/lib/icons'
import type { Confidence } from '@/lib/lootIndex'
import { Price } from './Price'
import { field, Note, Table, Td, Th } from './ui'

const TONES: Record<Confidence, string> = {
  bonne: 'border-emerald-400/40 bg-emerald-400/10 text-emerald-300',
  moyenne: 'border-amber-400/40 bg-amber-400/10 text-amber-300',
  faible: 'border-red-400/40 bg-red-400/10 text-red-300',
}

function ContentCard({ content: c, rank, picked, pick }: { content: Content; rank: number; picked: boolean; pick: () => void }) {
  return (
    <button
      type="button" aria-pressed={picked} onClick={pick}
      className={`flex flex-col gap-3 rounded-xl border bg-card p-4 text-left ${picked ? 'border-primary' : 'border-border hover:border-muted-foreground'}`}
    >
      <span className="flex w-full items-center gap-3">
        {c.emblem ? <ItemIcon name={c.emblem} size={40} /> : <Swords className="mx-2 h-6 w-6 text-muted-foreground" aria-hidden />}
        <span className="flex-1">
          <span className="block font-semibold">{c.name}</span>
          <span className="text-sm text-muted-foreground">{c.index ? `n° ${rank}` : 'uniques seulement, non classé'}</span>
        </span>
        {c.index && (
          <span className="text-right text-sm tabular-nums">
            <span className="font-semibold">{formatQty(c.index.value)} div</span>
            <span className="block text-xs text-muted-foreground">par objet, en moyenne</span>
          </span>
        )}
      </span>
      {c.index && (
        <span className="flex w-full flex-col gap-1 text-sm">
          <span className={`self-start rounded-md border px-2 py-0.5 text-xs font-medium ${TONES[c.index.confidence]}`}>
            Confiance {c.index.confidence}
          </span>
          <span className="text-muted-foreground">
            Entre {formatQty(c.index.low)} et {formatQty(c.index.high)} div ; objet qui pèse le plus : {c.index.pivot}
          </span>
          <span className="mt-1 flex justify-between text-xs text-muted-foreground"><span>Ce qui fait la valeur</span><span>rareté · part</span></span>
          {c.index.items.slice(0, 3).map((t) => (
            <span key={t.name} className="flex items-center gap-2">
              <ItemIcon name={t.name} size={22} />
              <span className="flex-1 truncate">{t.name}</span>
              <span className="tabular-nums text-muted-foreground">{oneIn(t.unitShare)} · {formatShare(t.valueShare)}</span>
            </span>
          ))}
        </span>
      )}
      <span className="mt-auto flex flex-col gap-1 text-sm text-muted-foreground">
        {c.index && <span>{formatShare(c.index.overOneDiv)} des objets valent 1 div ou plus ; {formatBig(c.index.divPerDay)} div échangées / jour</span>}
        {c.entry && <span>Entrée : {c.entry.name}, <span className="text-foreground"><Price div={c.entry.div} inline /></span></span>}
        {c.guaranteed && <span>Garanti : {c.guaranteed.label}, environ <span className="text-foreground"><Price div={c.guaranteed.div} inline /></span></span>}
        {c.jackpot && <span>Gros lot : {c.jackpot.name}, <span className="text-foreground"><Price div={c.jackpot.price} inline /></span> demandés</span>}
      </span>
    </button>
  )
}

export function LootTab({ venues, values, league }: { venues: Venue[]; values?: Values; league: string }) {
  const [picked, setPicked] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const uniques = useQuery({ queryKey: ['uniques', league], queryFn: () => fetchUniques(league) })
  const loot = useQuery({ queryKey: ['loot', league], queryFn: () => fetchLoot(league) })
  const contents = useMemo(() => (values && loot.data ? computeContents(venues, uniques.data ?? [], values, loot.data.items) : []),
    [venues, uniques.data, values, loot.data])
  if (loot.error) return <p role="alert" className="text-sm text-red-400">{loot.error.message}</p>
  if (contents.length === 0) return <p className="text-sm text-muted-foreground">Chargement des valeurs…</p>

  const needle = search.trim().toLowerCase()
  const current = contents.find((c) => c.name === picked) ?? contents[0]
  const rows = (needle ? contents : [current])
    .flatMap((g) => g.rows.map((r) => ({ ...r, group: g.name, sold: r.unique ? undefined : g.index?.items.find((i) => i.name === r.name) })))
    .filter((r) => r.name.toLowerCase().includes(needle))

  return (
    <div className="flex flex-col gap-5">
      <Note>
        Classés par valeur moyenne d’un objet de butin : plus un objet s’échange, plus on le suppose courant, et sa
        valeur compte d’autant. Le nombre de joueurs n’influence donc presque pas le classement. Mesuré sur 7 jours
        d’échanges réels.
      </Note>
      <Note>
        Ce n’est ni un taux de drop, ni ton gain à l’heure : on ne sait pas combien d’objets tombent par heure, et les
        objets sans valeur sont sans doute moins souvent revendus. Un contenu qui donne beaucoup de petits objets, comme
        Breach, est donc désavantagé. Les uniques ne comptent pas. La confiance baisse quand la valeur dépend d’un seul
        objet ou change d’un jour à l’autre ; elle ne garantit pas que la rareté estimée soit la vraie.
      </Note>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {contents.map((c, i) => (
          <ContentCard key={c.name} content={c} rank={i + 1} picked={!needle && c === current} pick={() => { setPicked(c.name); setSearch('') }} />
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="mr-auto text-lg font-semibold">{needle ? 'Résultats' : `Butin : ${current.name}`}</h2>
        {!needle && (
          <a href={current.url} target="_blank" rel="noreferrer" className="text-sm underline underline-offset-2">Source poe2db</a>
        )}
        <input
          type="search" aria-label="Chercher un objet" placeholder="Chercher un objet partout" className={`${field} w-72`}
          value={search} onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      {uniques.error && <p role="alert" className="text-sm text-red-400">Prix des uniques indisponibles. {uniques.error.message}</p>}
      <Table
        head={<>
          <Th>Objet</Th>{needle && <Th>Contenu</Th>}<Th>Boss</Th><Th>Condition</Th><Th right>Rareté estimée</Th><Th right>Part de la valeur</Th><Th right>Prix</Th><Th>Type de prix</Th>
        </>}
      >
        {rows.map((r) => (
          <tr key={`${r.group}-${r.name}`} className="border-t border-border/50">
            <Td><ItemName name={r.name} /></Td>
            {needle && <Td>{r.group}</Td>}
            <Td>{r.boss ?? '—'}</Td>
            <Td>{r.note ?? '—'}</Td>
            <Td right>{r.sold ? oneIn(r.sold.unitShare) : '—'}</Td>
            <Td right>{r.sold ? formatShare(r.sold.valueShare) : '—'}</Td>
            <Td right>{r.price == null ? '—' : <Price div={r.price} />}</Td>
            <Td>{r.price == null ? 'aucun' : r.unique ? 'demandé (annonces)' : 'échangé, prudent'}</Td>
          </tr>
        ))}
      </Table>
      {rows.length === 0 && <p className="text-sm text-muted-foreground">Aucun objet propre à un contenu ne porte ce nom.</p>}
    </div>
  )
}
