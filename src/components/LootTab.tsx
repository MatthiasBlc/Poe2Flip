import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Swords } from 'lucide-react'
import { fetchSessions, fetchUniques, type Values, type Venue } from '@/api/client'
import { computeContents, type Content } from '@/lib/contents'
import { formatBig, formatPct } from '@/lib/format'
import { ItemIcon, ItemName } from '@/lib/icons'
import { summarize, type FarmResult } from '@/lib/sessions'
import { Price } from './Price'
import { SessionsPanel } from './SessionsPanel'
import { field, Note, Table, Td, Th } from './ui'

function ContentCard({ content: c, mine, rank, picked, pick }: { content: Content; mine?: FarmResult; rank: number; picked: boolean; pick: () => void }) {
  return (
    <button
      type="button" aria-pressed={picked} onClick={pick}
      className={`flex flex-col gap-3 rounded-xl border bg-card p-4 text-left ${picked ? 'border-primary' : 'border-border hover:border-muted-foreground'}`}
    >
      <span className="flex w-full items-center gap-3">
        {c.emblem ? <ItemIcon name={c.emblem} size={40} /> : <Swords className="mx-2 h-6 w-6 text-muted-foreground" aria-hidden />}
        <span className="flex-1">
          <span className="block font-semibold">{c.name}</span>
          <span className="text-sm text-muted-foreground">{c.perDay > 0 ? `n° ${rank}` : 'uniques seulement'}</span>
        </span>
        {c.perDay > 0 && (
          <span className="text-right text-sm tabular-nums">
            {formatBig(c.perDay)} div
            <span className="block text-xs text-muted-foreground">échangés / jour</span>
          </span>
        )}
      </span>
      {c.top.length > 0 && (
        <span className="flex w-full flex-col gap-1 text-sm">
          {c.top.map((t) => (
            <span key={t.name} className="flex items-center gap-2">
              <ItemIcon name={t.name} size={22} />
              <span className="flex-1 truncate">{t.name}</span>
              <span className="tabular-nums text-muted-foreground">{formatPct(t.share).slice(1)}</span>
            </span>
          ))}
        </span>
      )}
      <span className="mt-auto flex flex-col gap-1 text-sm text-muted-foreground">
        {mine && <span>Ton gain réel : <span className="font-semibold text-foreground"><Price div={mine.perHour} inline /> / h</span> sur {mine.count} session{mine.count > 1 && 's'}</span>}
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
  const contents = useMemo(() => (values ? computeContents(venues, uniques.data ?? [], values) : []), [venues, uniques.data, values])
  const sessions = useQuery({ queryKey: ['sessions', league], queryFn: () => fetchSessions(league) })
  const mine = useMemo(() => new Map(summarize(sessions.data ?? []).map((r) => [r.content, r])), [sessions.data])
  if (contents.length === 0) return <p className="text-sm text-muted-foreground">Chargement des valeurs…</p>

  const needle = search.trim().toLowerCase()
  const current = contents.find((c) => c.name === picked) ?? contents[0]
  const rows = (needle ? contents : [current])
    .flatMap((g) => g.rows.map((r) => ({ ...r, group: g.name })))
    .filter((r) => r.name.toLowerCase().includes(needle))

  return (
    <div className="flex flex-col gap-5">
      <Note>
        Classés par valeur du butin propre à chaque contenu, réellement échangé en 24 h par tous les joueurs. Un contenu
        très joué monte donc dans le classement. Ce n’est pas ton gain à l’heure : GGG ne publie pas les taux de drop.
      </Note>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {contents.map((c, i) => (
          <ContentCard key={c.name} content={c} mine={mine.get(c.name)} rank={i + 1} picked={!needle && c === current} pick={() => { setPicked(c.name); setSearch('') }} />
        ))}
      </div>
      <SessionsPanel
        league={league} contents={contents.map((c) => c.name)} items={values!.items}
        sessions={sessions.data ?? []} error={sessions.error}
      />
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
          <Th>Objet</Th>{needle && <Th>Contenu</Th>}<Th>Boss</Th><Th>Condition</Th><Th right>Prix</Th><Th>Type de prix</Th>
        </>}
      >
        {rows.map((r) => (
          <tr key={`${r.group}-${r.name}`} className="border-t border-border/50">
            <Td><ItemName name={r.name} /></Td>
            {needle && <Td>{r.group}</Td>}
            <Td>{r.boss ?? '—'}</Td>
            <Td>{r.note ?? '—'}</Td>
            <Td right>{r.price == null ? '—' : <Price div={r.price} />}</Td>
            <Td>{r.price == null ? 'aucun' : r.unique ? 'demandé (annonces)' : 'échangé, prudent'}</Td>
          </tr>
        ))}
      </Table>
      {rows.length === 0 && <p className="text-sm text-muted-foreground">Aucun objet propre à un contenu ne porte ce nom.</p>}
    </div>
  )
}
