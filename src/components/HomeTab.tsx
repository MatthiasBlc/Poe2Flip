import { useMemo, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight } from 'lucide-react'
import { fetchFlips, fetchLoot, fetchUniques, type Values, type Venue } from '@/api/client'
import { TABS, type Tab } from '@/lib/tabs'
import { computeContents } from '@/lib/contents'
import { change, useDisplay } from '@/lib/display'
import { MIN_LISTINGS, forgeEvolutions, specialEvolutions } from '@/lib/evolutions'
import { formatPct, formatQty, shortHub } from '@/lib/format'
import { betterHubs } from '@/lib/hubs'
import { ItemIcon, ItemLink } from '@/lib/icons'
import { computeRecipes } from '@/lib/recipes'
import { advised, bestOf, shownGain, usualOf } from '@/lib/venues'
import { BetterHub, Price, Rate } from './Price'
import { Info, Missing, Pill, PriceKind } from './ui'

const TOP = 5
/** En dessous, une hausse sur 24 h repose sur trop peu de ventes. */
const MIN_DIV_DAY = 2000

// Mêmes colonnes dans tous les blocs : objet, repère, chiffre qui décide.
// Sur téléphone, le repère passe sous le nom.
const COLUMNS = 'grid grid-cols-[2.25rem_minmax(0,1fr)_6rem] items-center gap-x-3 px-3 sm:grid-cols-[2.25rem_minmax(0,1fr)_8.5rem_6.5rem]'

function Card({ tab, title, info, heads, go, empty, children }: {
  tab: Tab; title: string; info: string; heads: [string, string, string]; go: (tab: Tab) => void; empty: string; children: ReactNode[]
}) {
  const { icon: Icon, tone, top, tint } = TABS[tab]
  return (
    <section className={`flex min-w-0 flex-col overflow-hidden rounded-xl border border-t-2 border-border bg-card ${top}`}>
      <header className={`flex items-center gap-2.5 px-5 py-3 ${tint}`}>
        <Icon className={`h-5 w-5 shrink-0 ${tone}`} aria-hidden />
        <h2 className="font-bold sm:text-lg">{title}</h2>
        <Info>{info}</Info>
        <button type="button" onClick={() => go(tab)} className="ml-auto flex items-center gap-1 whitespace-nowrap text-sm text-muted-foreground hover:text-foreground">
          Tout voir <ArrowRight className="h-4 w-4" aria-hidden />
        </button>
      </header>
      {children.length > 0 ? (
        <div className="px-2 pb-2">
          <div className={`${COLUMNS} py-2 text-xs font-semibold text-muted-foreground`}>
            <span className="col-span-2">{heads[0]}</span><span className="hidden sm:block">{heads[1]}</span><span className="text-right">{heads[2]}</span>
          </div>
          <ol className="divide-y divide-border/50">{children}</ol>
        </div>
      ) : <p className="px-5 py-5 text-sm text-muted-foreground">{empty}</p>}
    </section>
  )
}

/** `url` remplace la fiche de l'objet `icon` comme cible du lien. */
const Line = ({ icon, name, url, detail, mark, value }: {
  icon: string; name: string; url?: string; detail: ReactNode; mark: ReactNode; value: ReactNode
}) => (
  <li className={`${COLUMNS} min-h-[3.75rem] py-1.5 hover:bg-secondary/50`}>
    <ItemIcon name={icon} size={36} />
    <div className="min-w-0">
      <p className="line-clamp-2 font-semibold leading-snug"><ItemLink name={url ? name : icon} url={url}>{name}</ItemLink></p>
      <p className="truncate text-xs text-muted-foreground">{detail}</p>
    </div>
    <div className="col-start-2 row-start-2 mt-1 min-w-0 text-sm sm:col-start-3 sm:row-start-1 sm:mt-0">{mark}</div>
    <div className="col-start-3 row-start-1 flex justify-end text-right text-sm tabular-nums sm:col-start-4">{value}</div>
  </li>
)

export function HomeTab({ venues, values, league, go }: {
  venues: Venue[]; values?: Values; league: string; go: (tab: Tab) => void
}) {
  const uniques = useQuery({ queryKey: ['uniques', league], queryFn: () => fetchUniques(league) })
  const loot = useQuery({ queryKey: ['loot', league], queryFn: () => fetchLoot(league) })
  const flips = useQuery({ queryKey: ['flips', league], queryFn: () => fetchFlips(league) })
  const unit = useDisplay().shown[0]
  const sells = useMemo(() => advised(venues, 'sell').slice(0, TOP), [venues])
  const better = useMemo(() => betterHubs(venues, 'sell'), [venues])
  const buys = useMemo(() => advised(venues, 'buy').slice(0, TOP), [venues])
  const bench = useMemo(() => computeRecipes(venues).filter((r) => r.profit > 0).slice(0, 2), [venues])
  const evolutions = useMemo(() => [...specialEvolutions(uniques.data ?? []), ...forgeEvolutions(uniques.data ?? [], venues)]
    .filter((e) => e.profit! > 0 && e.listings >= MIN_LISTINGS)
    .sort((a, b) => b.profit! - a.profit!).slice(0, TOP - bench.length), [uniques.data, venues, bench])
  const contents = useMemo(() => (values && loot.data ? computeContents(venues, uniques.data ?? [], values, loot.data.items, league) : [])
    .filter((c) => c.index).slice(0, TOP), [venues, uniques.data, values, loot.data, league])
  const rising = useMemo(() => (values?.items ?? [])
    .map((i) => ({ ...i, up: change(i, unit, 'div1d') ?? 0 }))
    .filter((i) => i.up > 0.05 && i.div * i.unitsDay >= MIN_DIV_DAY)
    .sort((a, b) => b.up - a.up).slice(0, TOP), [values, unit])

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card
        tab="loot" title="Où farmer" heads={['Contenu', 'Gain par heure', 'Un objet vaut']} go={go} empty={loot.error ? 'Butin indisponible.' : 'Chargement des prix…'}
        info="Gain par heure : publié par des joueurs bien équipés, attends-toi à moins. « Un objet vaut » : valeur moyenne d’un objet de butin, sans la monnaie brute."
      >
        {contents.map((c) => (
          <Line key={c.name} icon={c.emblem ?? ''} name={c.name} url={c.url}
            detail={(c.rawShare ?? 0) >= 0.5 ? 'surtout de la monnaie brute' : `vise ${c.index!.items[0].name}`}
            mark={c.perHour ? <span className="text-base font-bold text-rose-300">{Math.round(c.perHour)} div / h</span> : <Missing>non mesuré</Missing>}
            value={<Price div={c.index!.value} single />} />
        ))}
      </Card>
      <Card
        tab="recipes" title="À fabriquer" heads={['Résultat', 'Prix de vente', 'Profit']} go={go} empty="Aucune recette rentable en ce moment."
        info="« Payé » : prix de ventes réelles. « Demandé » : prix affiché par des vendeurs d’uniques, à vérifier en jeu avant d’acheter."
      >
        {[
          ...bench.map((r) => (
            <Line key={r.input} icon={r.output} name={r.output} detail={`3 × ${r.input}`} mark={<PriceKind asked={false} />}
              value={<Price div={r.profit} />} />
          )),
          ...evolutions.map((e) => (
            <Line key={e.output} icon={e.item} name={e.output} mark={<PriceKind asked />}
              detail={e.place ? <span className="font-semibold text-sky-300">{e.place}</span> : e.forge ? 'Forge runique' : e.risk ?? 'Évolution'}
              value={<Price div={e.profit} />} />
          )),
        ]}
      </Card>
      <Card
        tab="flip" title="Achète et revends" heads={['Objet', 'Revends contre', 'Tu gagnes']} go={go}
        empty={flips.error ? 'Flips indisponibles.' : flips.data ? 'Aucun flip rentable cette heure-ci.' : 'Chargement des prix…'}
        info="Acheter avec une monnaie, revendre contre une autre. Le gain compte le retour à ta monnaie de départ, pas la taxe en or. En tête : ce qui rapporte le plus à l’heure."
      >
        {(flips.data?.items ?? []).filter((f) => !f.pure).slice(0, TOP).map((f) => (
          <Line key={f.itemId} icon={f.name} name={f.name} detail={`acheté en ${shortHub(f.buyHub)}`}
            mark={<Rate rate={f.sellRate} hub={f.sellHub} />} value={<Pill tone="up">{formatPct(f.gain)}</Pill>} />
        ))}
      </Card>
      <Card
        tab="sell" title="Vends plus cher" heads={['Si tu as', 'Vends contre', 'Tu gagnes']} go={go} empty="Aucun écart intéressant cette heure-ci."
        info="La devise qui paie mieux que celle où cet objet se vend d’habitude. En tête : ce qui rapporte le plus à l’heure, pas le plus gros pourcentage."
      >
        {sells.map((v) => (
          <Line key={v.itemId} icon={v.name} name={v.name} detail={`plutôt que ${shortHub(usualOf(v).hub)}`}
            mark={<Rate rate={bestOf(v).rate} hub={bestOf(v).hub} />} value={<Pill tone="up">{formatPct(shownGain(v))}</Pill>} />
        ))}
      </Card>
      <Card
        tab="buy" title="Achète moins cher" heads={['S’il te faut', 'Paie avec', 'Tu paies']} go={go} empty="Aucun écart intéressant cette heure-ci."
        info="La devise qui coûte moins que celle où cet objet s’achète d’habitude. En tête : ce qui fait économiser le plus à l’heure, pas le plus gros pourcentage."
      >
        {buys.map((v) => (
          <Line key={v.itemId} icon={v.name} name={v.name} detail={`plutôt que ${shortHub(usualOf(v).hub)}`}
            mark={<Rate rate={bestOf(v).rate} hub={bestOf(v).hub} />} value={<Pill tone="save">{formatPct(-shownGain(v))}</Pill>} />
        ))}
      </Card>
      <Card
        tab="values" title="Ce qui monte" heads={['Objet', 'Ventes / jour', 'En 24 h']} go={go} empty="Aucune hausse nette en ce moment."
        info={`Plus fortes hausses sur 24 h, mesurées en ${shortHub(unit.name)}, parmi les objets qui se vendent beaucoup.`}
      >
        {rising.map((i) => (
          <Line key={i.id} icon={i.name} name={i.name} detail={<>vaut <Price div={i.div} inline />{better.has(i.name) && <> · <BetterHub better={better.get(i.name)!} /></>}</>}
            mark={<span className="tabular-nums">{formatQty(i.unitsDay)}</span>} value={<Pill tone="up">{formatPct(i.up)}</Pill>} />
        ))}
      </Card>
    </div>
  )
}
