import { useMemo, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight } from 'lucide-react'
import { fetchLoot, fetchUniques, type Values, type Venue } from '@/api/client'
import { TABS, type Tab } from '@/lib/tabs'
import { computeContents } from '@/lib/contents'
import { change, useDisplay } from '@/lib/display'
import { MIN_LISTINGS, forgeEvolutions, specialEvolutions } from '@/lib/evolutions'
import { formatPct, formatQty, formatRate, shortHub } from '@/lib/format'
import { ItemIcon, ItemLink } from '@/lib/icons'
import { computeRecipes } from '@/lib/recipes'
import { advised, bestOf, shownGain, usualOf } from '@/lib/venues'
import { Price } from './Price'

const TOP = 5
/** En dessous, une hausse sur 24 h repose sur trop peu d'échanges. */
const MIN_DIV_DAY = 2000

function Card({ tab, title, hint, go, empty, children }: {
  tab: Tab; title: string; hint: string; go: (tab: Tab) => void; empty: string; children: ReactNode[]
}) {
  const { icon: Icon, tone } = TABS[tab]
  return (
    <section className="flex min-w-0 flex-col rounded-xl border border-border bg-card">
      <header className="flex items-start gap-3 px-5 pb-3 pt-5">
        <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${tone}`} aria-hidden />
        <div className="flex-1">
          <h2 className="font-semibold">{title}</h2>
          <p className="text-sm text-muted-foreground">{hint}</p>
        </div>
        <button type="button" onClick={() => go(tab)} className="flex items-center gap-1 whitespace-nowrap text-sm text-muted-foreground hover:text-foreground">
          Tout voir <ArrowRight className="h-4 w-4" aria-hidden />
        </button>
      </header>
      {children.length > 0
        ? <ol className="flex flex-col px-2 pb-2">{children}</ol>
        : <p className="px-5 pb-5 text-sm text-muted-foreground">{empty}</p>}
    </section>
  )
}

/** `url` remplace la fiche de l'objet `icon` comme cible du lien. */
const Line = ({ icon, name, url, detail, value, unit }: {
  icon: string; name: string; url?: string; detail: ReactNode; value: ReactNode; unit: string
}) => (
  <li className="flex items-center gap-3 rounded-lg px-3 py-2 hover:bg-secondary/50">
    <ItemIcon name={icon} size={36} />
    <div className="min-w-0 flex-1">
      <p className="truncate font-medium"><ItemLink name={url ? name : icon} url={url}>{name}</ItemLink></p>
      <p className="text-sm text-muted-foreground">{detail}</p>
    </div>
    <div className="text-right text-sm tabular-nums">
      {value}
      <span className="block text-xs text-muted-foreground">{unit}</span>
    </div>
  </li>
)

export function HomeTab({ venues, values, league, go }: {
  venues: Venue[]; values?: Values; league: string; go: (tab: Tab) => void
}) {
  const uniques = useQuery({ queryKey: ['uniques', league], queryFn: () => fetchUniques(league) })
  const loot = useQuery({ queryKey: ['loot', league], queryFn: () => fetchLoot(league) })
  const unit = useDisplay().shown[0]
  const sells = useMemo(() => advised(venues, 'sell').slice(0, TOP), [venues])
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
      <Card tab="sell" title="Si tu as ça, vends-le ici" hint="La devise qui paie mieux que le marché habituel" go={go} empty="Aucun écart intéressant cette heure-ci.">
        {sells.map((v) => (
          <Line key={v.itemId} icon={v.name} name={v.name} unit="de plus"
            detail={<>Contre {formatRate(bestOf(v).rate, bestOf(v).hub)}, au lieu de {shortHub(usualOf(v).hub)}</>}
            value={<span className="font-semibold text-emerald-400">{formatPct(shownGain(v))}</span>} />
        ))}
      </Card>
      <Card tab="buy" title="S’il te faut ça, achète-le ainsi" hint="La devise qui coûte moins que le marché habituel" go={go} empty="Aucun écart intéressant cette heure-ci.">
        {buys.map((v) => (
          <Line key={v.itemId} icon={v.name} name={v.name} unit="moins cher"
            detail={<>Avec {formatRate(bestOf(v).rate, bestOf(v).hub)}, au lieu de {shortHub(usualOf(v).hub)}</>}
            value={<span className="font-semibold text-sky-400">{formatPct(-shownGain(v))}</span>} />
        ))}
      </Card>
      <Card tab="loot" title="Où farmer" hint="Gain mesuré par des joueurs, sinon valeur moyenne du butin" go={go} empty={loot.error ? 'Butin indisponible.' : 'Chargement des valeurs…'}>
        {contents.map((c) => (
          <Line key={c.name} icon={c.emblem ?? ''} name={c.name} url={c.url} unit={c.perHour ? 'mesuré par des joueurs' : 'par objet, en moyenne'}
            detail={<>{(c.rawShare ?? 0) >= 0.5 ? 'Surtout de la monnaie brute, puis ' : 'Vise '}{c.index!.items.slice(0, 2).map((t) => t.name).join(' et ')}</>}
            value={c.perHour ? <>{Math.round(c.perHour)} div / h</> : <>{formatQty(c.index!.value)} div</>} />
        ))}
      </Card>
      <Card tab="recipes" title="À fabriquer" hint="Banc de reforge, puis uniques (prix demandés, à vérifier)" go={go} empty="Aucune recette rentable en ce moment.">
        {[
          ...bench.map((r) => (
            <Line key={r.input} icon={r.output} name={r.output} unit="par craft" detail={`3 × ${r.input} au banc de reforge`} value={<Price div={r.profit} inline />} />
          )),
          ...evolutions.map((e) => (
            <Line key={e.output} icon={e.item} name={e.output} unit="d’écart demandé"
              detail={e.place ? <>Carte <span className="font-medium text-sky-300">{e.place}</span></> : e.forge ? 'Forge runique' : 'Voir la condition'}
              value={<Price div={e.profit} inline />} />
          )),
        ]}
      </Card>
      <Card tab="values" title="Ce qui monte" hint={`Plus fortes hausses sur 24 h, mesurées en ${shortHub(unit.name)}`} go={go} empty="Aucune hausse nette sur des objets bien échangés.">
        {rising.map((i) => (
          <Line key={i.id} icon={i.name} name={i.name} unit="en 24 h" detail={<>{formatQty(i.unitsDay)} échangés par jour</>}
            value={<span className="font-semibold text-emerald-400">{formatPct(i.up)}</span>} />
        ))}
      </Card>
    </div>
  )
}
