import { useMemo, useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Swords } from 'lucide-react'
import { fetchLoot, fetchUniques, type Values, type Venue } from '@/api/client'
import { computeContents, isReliable, rankBySales, type Content } from '@/lib/contents'
import { SESSIONS_DATE, SESSIONS_SOURCE } from '@/lib/farmSessions'
import { formatBig, formatQty, formatShare, oneIn } from '@/lib/format'
import { betterHubs } from '@/lib/hubs'
import { ItemIcon, ItemName } from '@/lib/icons'
import { BossAnswer, BossTable } from './BossVerdict'
import { BetterHub, Price } from './Price'
import { field, Info, Lead, Missing, PriceKind, Reliability, ShareBar, Switch, Table, Td, Th, Warn } from './ui'

const TOP = 3
const UNSURE_KEY = 'poeflip.farm.nonFiable'

const perHourRange = (c: Content) => {
  const rates = c.sessions.map((s) => Math.round(s.divPerHour))
  const [low, high] = [Math.min(...rates), Math.max(...rates)]
  return low === high ? `${low}` : `${low} à ${high}`
}

/** Ligne d'une fiche : toujours affichée, au même endroit, même quand la donnée manque. */
const Fact = ({ label, children }: { label: string; children: ReactNode }) => (
  <span className="flex h-7 items-center justify-between gap-3">
    <span className="whitespace-nowrap text-muted-foreground">{label}</span>
    <span className="flex min-w-0 items-center justify-end gap-1.5 text-right font-semibold tabular-nums">{children}</span>
  </span>
)

function ContentCard({ content: c, rank, unsure, picked, pick }: { content: Content; rank: number; unsure: boolean; picked: boolean; pick: () => void }) {
  return (
    <button
      type="button" aria-pressed={picked} onClick={pick}
      className={`flex flex-col overflow-hidden rounded-xl border bg-card text-left text-sm ${picked ? 'border-rose-400 ring-1 ring-rose-400' : 'border-border hover:border-muted-foreground'}`}
    >
      <span className="flex h-[4.5rem] w-full items-center gap-3 bg-rose-400/10 px-4">
        {c.emblem ? <ItemIcon name={c.emblem} size={40} /> : <Swords className="mx-2 h-6 w-6 text-muted-foreground" aria-hidden />}
        <span className="min-w-0 flex-1 text-base font-bold leading-tight">
          {(unsure ? c.perHour : isReliable(c)) && <span className="text-rose-300">{rank}. </span>}{c.name}
        </span>
        <span className="flex shrink-0 flex-col items-end tabular-nums">
          {!unsure ? <>
            {isReliable(c) ? <span className="text-xl font-bold leading-tight text-rose-300"><Price div={c.index!.value} single /></span>
              : <Missing>{c.index ? 'peu fiable' : 'non estimé'}</Missing>}
            <span className="mt-0.5 text-xs text-muted-foreground">par objet</span>
          </> : c.perHour ? <>
            <span className="text-xl font-bold leading-tight text-rose-300">{perHourRange(c)}</span>
            <span className="text-xs text-muted-foreground">div / h · {c.sessions.reduce((n, s) => n + s.runs, 0)} parties</span>
          </> : <>
            <Missing>non mesuré</Missing>
            <span className="mt-0.5 text-xs text-muted-foreground">div / h</span>
          </>}
        </span>
      </span>
      <span className="flex w-full flex-col px-4 py-2">
        <Fact label="Contenu ou boss ?"><BossAnswer bosses={c.bosses} /></Fact>
        <Fact label="Un objet vaut">{c.index ? <Price div={c.index.value} single /> : <Missing>non estimé</Missing>}</Fact>
        <Fact label="Fiabilité de l’estimation">{c.index ? <Reliability level={c.index.confidence} /> : <Missing>non estimée</Missing>}</Fact>
        <Fact label="Monnaie brute">{c.rawShare === null ? <Missing>non notée</Missing> : <ShareBar share={c.rawShare} label={formatShare(c.rawShare)} />}</Fact>
        <Fact label="Entrée">{c.entry ? <><ItemIcon name={c.entry.name} size={20} /><Price div={c.entry.div} inline /></> : <Missing>non renseignée</Missing>}</Fact>
        <Fact label="Butin garanti">{c.guaranteed ? <span title={c.guaranteed.label}>≈ <Price div={c.guaranteed.div} inline /></span> : <Missing>aucun connu</Missing>}</Fact>
        <Fact label="Gros lot">
          {c.jackpot ? <><ItemIcon name={c.jackpot.name} size={20} /><span className="truncate font-normal" title={c.jackpot.name}>{c.jackpot.name}</span><Price div={c.jackpot.price} inline /></> : <Missing>sans prix</Missing>}
        </Fact>
      </span>
      <span className="mt-auto flex w-full flex-col border-t border-border px-4 py-2">
        <span className="flex h-6 items-center justify-between text-xs font-semibold text-muted-foreground"><span>À ramasser</span><span>Part de la valeur</span></span>
        {Array.from({ length: TOP }, (_, i) => c.index?.items[i]).map((t, i) => (
          <span key={i} className="flex h-7 items-center gap-2">
            {t ? <>
              <ItemIcon name={t.name} size={22} />
              <span className="flex-1 truncate font-medium" title={t.name}>{t.name}</span>
              <ShareBar share={t.valueShare} label={formatShare(t.valueShare)} />
            </> : i === (c.index?.items.length ?? 0) && <Missing>pas de vente connue</Missing>}
          </span>
        ))}
      </span>
    </button>
  )
}

const Stat = ({ label, info, children }: { label: string; info: string; children: ReactNode }) => (
  <div className="rounded-lg border border-border bg-card px-4 py-2.5">
    <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">{label}<Info>{info}</Info></dt>
    <dd className="mt-0.5 truncate text-base font-bold tabular-nums">{children}</dd>
  </div>
)

export function LootTab({ venues, values, league }: { venues: Venue[]; values?: Values; league: string }) {
  const [picked, setPicked] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [unsure, setUnsure] = useState(() => localStorage.getItem(UNSURE_KEY) !== 'non')
  const pickUnsure = (on: boolean) => {
    localStorage.setItem(UNSURE_KEY, on ? 'oui' : 'non')
    setUnsure(on)
  }
  const uniques = useQuery({ queryKey: ['uniques', league], queryFn: () => fetchUniques(league) })
  const loot = useQuery({ queryKey: ['loot', league], queryFn: () => fetchLoot(league) })
  const all = useMemo(() => (values && loot.data ? computeContents(venues, uniques.data ?? [], values, loot.data.items, league) : []),
    [venues, uniques.data, values, loot.data, league])
  const contents = useMemo(() => (unsure ? all : rankBySales(all)), [all, unsure])
  const better = useMemo(() => betterHubs(venues, 'sell'), [venues])
  if (loot.error) return <p role="alert" className="text-sm text-red-400">{loot.error.message}</p>
  if (contents.length === 0) return <p className="text-sm text-muted-foreground">Chargement des prix…</p>

  const sessions = contents.flatMap((c) => c.sessions).sort((a, b) => b.divPerHour - a.divPerHour)
  const needle = search.trim().toLowerCase()
  const current = contents.find((c) => c.name === picked) ?? contents[0]
  const index = current.index
  const rows = (needle ? contents : [current])
    .flatMap((g) => g.rows.map((r) => ({ ...r, group: g.name, sold: r.unique ? undefined : g.index?.items.find((i) => i.name === r.name) })))
    .filter((r) => r.name.toLowerCase().includes(needle))
  const noted = rows.some((r) => r.note)

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Lead info="« Un objet vaut » : valeur moyenne d’un objet de butin, d’après 7 jours de ventes réelles. Ce n’est ni un taux de drop, ni un gain par heure. Uniques et monnaie brute (divine, chaos, exalted…) n’y sont pas comptés. L’estimation est peu fiable quand elle dépend d’un seul objet ou change d’un jour à l’autre.">
          {unsure && sessions.length > 0
            ? <>Classés par <strong className="text-rose-300">gain par heure</strong>, puis par valeur d’un objet de butin.</>
            : <>Classés par <strong className="text-rose-300">valeur d’un objet</strong> de butin.</>}
        </Lead>
        {!unsure
          ? <Warn info="Les ventes réelles disent ce que vaut le butin, pas combien il en tombe par heure. Un contenu bien classé ici peut donc rapporter moins qu’un autre.">Ce classement ignore le temps passé.</Warn>
          : sessions.length > 0
          ? <Warn info="Ces gains viennent de joueurs rapides et bien équipés, sur peu de parties, et ne sont pas vérifiés ici.">Attends-toi à moins que ces gains.</Warn>
          : <Warn>Aucun gain par heure relevé dans cette ligue.</Warn>}
        <Switch
          on={unsure} set={pickUnsure} label="Avec les données non fiables"
          info="Non fiables : les gains par heure publiés par des joueurs, sur peu de parties, et les estimations de fiabilité faible. Sans elles, le classement ne suit que les ventes réelles."
        />
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {contents.map((c, i) => (
          <ContentCard key={c.name} content={c} rank={i + 1} unsure={unsure} picked={!needle && c === current} pick={() => { setPicked(c.name); setSearch('') }} />
        ))}
      </div>
      <BossTable contents={contents} />
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <h2 className="mr-auto text-xl font-bold">{needle ? 'Résultats' : `Butin : ${current.name}`}</h2>
        {!needle && (
          <a href={current.url} target="_blank" rel="noreferrer" className="text-sm underline underline-offset-2">Source poe2db</a>
        )}
        <input
          type="search" aria-label="Chercher un objet" placeholder="Chercher un objet partout" className={`${field} w-72`}
          value={search} onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      {!needle && (
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Un objet vaut entre" info="Fourchette obtenue en retirant un objet, ou en ne gardant qu’un seul jour.">
            {index ? `${formatQty(index.low)} et ${formatQty(index.high)} div` : <Missing>non estimé</Missing>}
          </Stat>
          <Stat label="Dépend surtout de" info="L’objet dont le prix change le plus l’estimation.">{index ? index.pivot : <Missing />}</Stat>
          <Stat label="Objets à 1 div ou plus" info="Part des objets vendus qui valent au moins 1 divine.">{index ? formatShare(index.overOneDiv) : <Missing />}</Stat>
          <Stat label="Ventes par jour" info="Valeur totale vendue par jour, tous joueurs confondus.">{index ? `${formatBig(index.divPerDay)} div` : <Missing />}</Stat>
        </dl>
      )}
      {uniques.error && <p role="alert" className="text-sm text-red-400">Prix des uniques indisponibles. {uniques.error.message}</p>}
      <Table
        head={<>
          <Th>Objet</Th>{needle && <Th>Contenu</Th>}<Th right>Prix</Th>
          <Th info="« Payé » : ventes réelles, avec une marge de sécurité. « Demandé » : prix affiché par des vendeurs, à vérifier en jeu.">Type de prix</Th>
          <Th info="Monnaie qui paie nettement plus que celle où l’objet se vend d’habitude, comme dans l’onglet Vendre.">Mieux payé en</Th>
          <Th right info="Estimée d’après les quantités vendues : GGG ne publie pas les taux de drop. Les uniques ne sont pas estimés.">Rareté estimée</Th>
          <Th right>Part de la valeur</Th><Th>Boss</Th>{noted && <Th>Condition</Th>}
        </>}
      >
        {rows.map((r) => (
          <tr key={`${r.group}-${r.name}`} className="border-t border-border/50">
            <Td><ItemName name={r.name} /></Td>
            {needle && <Td>{r.group}</Td>}
            <Td right>{r.price == null ? <Missing>pas de prix</Missing> : <Price div={r.price} />}</Td>
            <Td>{r.price == null ? <Missing>aucun</Missing> : <PriceKind asked={r.unique} />}</Td>
            <Td>{!r.unique && better.has(r.name) ? <BetterHub better={better.get(r.name)!} /> : <span className="text-xs text-muted-foreground">{r.unique || r.price == null ? '—' : 'pas mieux ailleurs'}</span>}</Td>
            <Td right>{r.sold ? oneIn(r.sold.unitShare) : <Missing>non estimée</Missing>}</Td>
            <Td right>{r.sold ? <ShareBar share={r.sold.valueShare} label={formatShare(r.sold.valueShare)} /> : <Missing>non comptée</Missing>}</Td>
            <Td>{r.boss ?? <span className="text-muted-foreground">tous</span>}</Td>
            {noted && <Td>{r.note ?? <Missing>aucune connue</Missing>}</Td>}
          </tr>
        ))}
      </Table>
      {rows.length === 0 && <p className="text-sm text-muted-foreground">Aucun objet propre à un contenu ne porte ce nom.</p>}
      {sessions.length > 0 && (
        <section className="mt-4 flex flex-col gap-3">
          <h2 className="flex items-center gap-2 text-xl font-bold">
            Parties mesurées par des joueurs
            <Info>Relevé du {new Date(SESSIONS_DATE).toLocaleDateString('fr-FR')}, non vérifié ici. Butin compté aux prix du moment ; il est partiel, chaque joueur ne note que l’essentiel.</Info>
            <a href={SESSIONS_SOURCE} target="_blank" rel="noreferrer" className="ml-auto text-sm font-normal underline underline-offset-2">Source Farm of Exile</a>
          </h2>
          <Table head={<><Th>Contenu</Th><Th right>Gain publié</Th><Th right>Parties</Th><Th right>Butin noté / partie</Th><Th right>Monnaie brute</Th><Th>Stratégie</Th></>}>
            {sessions.map((s) => (
              <tr key={s.url} className="border-t border-border/50">
                <Td><span className="font-semibold">{s.content}</span></Td>
                <Td right><span className="text-base font-bold text-rose-300">{Math.round(s.divPerHour)} div / h</span></Td>
                <Td right>{s.runs}</Td>
                <Td right>{formatQty(s.perRun)} div</Td>
                <Td right>{s.rawShare === null ? <Missing>non notée</Missing> : <ShareBar share={s.rawShare} label={formatShare(s.rawShare)} />}</Td>
                <Td>
                  <a href={s.url} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-primary">{s.title}</a>
                  {s.author && <span className="text-muted-foreground"> par {s.author}</span>}
                </Td>
              </tr>
            ))}
          </Table>
        </section>
      )}
    </div>
  )
}
