import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Skull } from 'lucide-react'
import { fetchLeagues, fetchUniques, fetchValues, fetchVenues } from './api/client'
import { CurrencyPicker } from './components/CurrencyPicker'
import { DataAge } from './components/DataAge'
import { FlipTab } from './components/FlipTab'
import { HomeTab } from './components/HomeTab'
import { Ladder } from './components/Ladder'
import { LootTab } from './components/LootTab'
import { RecipesTab } from './components/RecipesTab'
import { ValuesTab } from './components/ValuesTab'
import { VenuesTab } from './components/VenuesTab'
import { field } from './components/ui'
import { DisplayProvider } from './lib/display'
import { IconProvider, ItemIcon } from './lib/icons'
import { TABS, type Tab } from './lib/tabs'
import conditions from '../server/data/conditions.json'
import catalog from '../server/data/uniques-catalog.json'

const PERMANENT = ['Standard', 'Hardcore', 'Early Access', 'HC Early Access']
const isHardcore = (league: string) => league === 'Hardcore' || league.startsWith('HC ')
const LEAGUE_GROUPS = [
  ['Ligue en cours', (l: string) => !PERMANENT.includes(l)],
  ['Permanentes', (l: string) => PERMANENT.includes(l)],
] as const
const LEAGUE_KEY = 'poeflip.ligue'
const EMBLEMS: Record<string, string> = conditions.leagueEmblems

// L'onglet vit dans l'adresse : retour arrière et favoris fonctionnent.
const readTab = (): Tab => {
  const id = location.hash.slice(1)
  return id in TABS ? (id as Tab) : 'home'
}
function useTab(): [Tab, (tab: Tab) => void] {
  const [tab, setTab] = useState(readTab)
  useEffect(() => {
    const sync = () => { setTab(readTab()); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [])
  return [tab, (next) => { location.hash = next }]
}

export default function App() {
  const [tab, setTab] = useTab()
  const [picked, setPicked] = useState(() => localStorage.getItem(LEAGUE_KEY))
  const leagues = useQuery({ queryKey: ['leagues'], queryFn: fetchLeagues })
  // Une ligue mémorisée puis terminée n'est plus proposée : retour à la plus active.
  const league = leagues.data && (leagues.data.find((l) => l === picked) ?? leagues.data[0])
  const pickLeague = (name: string) => {
    localStorage.setItem(LEAGUE_KEY, name)
    setPicked(name)
  }
  const venues = useQuery({
    queryKey: ['venues', league],
    queryFn: () => fetchVenues(league!),
    enabled: !!league,
  })
  const values = useQuery({
    queryKey: ['values', league],
    queryFn: () => fetchValues(league!),
    enabled: !!league,
  })
  const uniques = useQuery({
    queryKey: ['uniques', league],
    queryFn: () => fetchUniques(league!),
    enabled: !!league,
  })
  const error = leagues.error ?? venues.error
  // Un digest couvre une heure entière : on affiche sa fin.
  const until = venues.data && new Date(new Date(venues.data.hour).getTime() + 3_600_000)

  const fresh = until && Date.now() - until.getTime() < 3 * 3_600_000

  return (
    <IconProvider values={values.data} uniques={uniques.data}>
    <DisplayProvider values={values.data}>
    <div className="mx-auto flex min-h-screen max-w-screen-xl flex-col gap-6 px-6 pb-24 pt-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <ItemIcon name={EMBLEMS[(league ?? '').replace(/^HC /, '')] ?? 'Divine Orb'} size={52} />
          <div>
            <h1 className="font-display text-2xl font-bold leading-tight text-primary">PoeFlip</h1>
            <p className="flex items-center gap-1.5 text-sm text-foreground">
              {league && isHardcore(league) && <Skull className="h-4 w-4 text-red-400" aria-label="Hardcore" />}
              {league?.replace(/^HC /, '')}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
          {until && (
            <span className="flex items-center gap-2" title="Heure de fin du dernier relevé de ventes réelles">
              <span className={`h-2 w-2 rounded-full ${fresh ? 'bg-emerald-400' : 'bg-amber-400'}`} aria-hidden />
              <span>Prix {fresh ? 'à jour,' : 'anciens,'}{' '}
                <strong className="font-semibold text-foreground">
                  {until.toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                </strong>
              </span>
            </span>
          )}
          <CurrencyPicker />
          <select aria-label="Ligue" className={field} value={league ?? ''} onChange={(e) => pickLeague(e.target.value)}>
            {LEAGUE_GROUPS.map(([label, match]) => (
              <optgroup key={label} label={label}>
                {leagues.data?.filter(match).map((name) => (
                  <option key={name} value={name}>{isHardcore(name) ? 'HC' : 'SC'} · {name.replace(/^HC /, '')}</option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
      </header>
      <nav className="sticky top-0 z-10 -mx-6 flex gap-1 overflow-x-auto border-b border-border bg-background/95 px-6 backdrop-blur">
        {(Object.keys(TABS) as Tab[]).map((id) => {
          const { label, icon: Icon, tone, edge, tint } = TABS[id]
          return (
            <button
              key={id} onClick={() => setTab(id)} aria-current={tab === id ? 'page' : undefined}
              className={`flex items-center gap-2 whitespace-nowrap rounded-t-lg border-b-2 px-4 py-3 text-sm font-semibold ${
                tab === id ? `${edge} ${tint} text-foreground` : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              <Icon className={`h-4 w-4 ${tone}`} aria-hidden />{label}
            </button>
          )
        })}
      </nav>
      <main>
        {(tab === 'recipes' || tab === 'loot') && leagues.data?.[0] && leagues.data[0] !== catalog.league && (
          <p role="alert" className="mb-4 text-sm text-amber-400">
            Recettes et butin datent de la ligue {catalog.league}. Les mettre à jour : npm run maj
          </p>
        )}
        {error && <p role="alert" className="text-sm text-red-400">{error.message}</p>}
        {values.error && <p role="alert" className="mb-4 text-sm text-red-400">Valeurs indisponibles, prix affichés en divines. {values.error.message}</p>}
        {!error && !venues.data && <p className="text-sm text-muted-foreground">Chargement des prix…</p>}
        {venues.data && league && (
          tab === 'home' ? <HomeTab venues={venues.data.items} values={values.data} league={league} go={setTab} />
          : tab === 'values' ? <ValuesTab key={league} values={values.data} league={league} />
          : tab === 'flip' ? <FlipTab key={league} values={values.data} league={league} />
          : tab === 'recipes' ? <RecipesTab venues={venues.data.items} league={league} />
          : tab === 'loot' ? <LootTab venues={venues.data.items} values={values.data} league={league} />
          : <VenuesTab key={`${tab}-${league}`} side={tab} venues={venues.data.items} league={league} />
        )}
      </main>
      <DataAge current={leagues.data?.[0]} />
    </div>
    {values.data && <Ladder values={values.data} />}
    </DisplayProvider>
    </IconProvider>
  )
}
