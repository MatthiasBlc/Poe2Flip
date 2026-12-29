import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { fetchLeagues, fetchValues, fetchVenues } from './api/client'
import { CurrencyPicker } from './components/CurrencyPicker'
import { Ladder } from './components/Ladder'
import { LootTab } from './components/LootTab'
import { OrdersTab } from './components/OrdersTab'
import { RecipesTab } from './components/RecipesTab'
import { ValuesTab } from './components/ValuesTab'
import { VenuesTab } from './components/VenuesTab'
import { field } from './components/ui'
import { DisplayProvider } from './lib/display'
import catalog from '../server/data/uniques-catalog.json'

const TABS = [
  ['sell', 'Vendre'],
  ['buy', 'Acheter'],
  ['values', 'Valeurs'],
  ['recipes', 'Recettes'],
  ['loot', 'Butin'],
  ['orders', 'Mes ordres'],
] as const
const PERMANENT = ['Standard', 'Hardcore', 'Early Access', 'HC Early Access']
const isHardcore = (league: string) => league === 'Hardcore' || league.startsWith('HC ')
const LEAGUE_GROUPS = [
  ['Ligue en cours', (l: string) => !PERMANENT.includes(l)],
  ['Permanentes', (l: string) => PERMANENT.includes(l)],
] as const
const LEAGUE_KEY = 'poeflip.ligue'
type Tab = (typeof TABS)[number][0]

export default function App() {
  const [tab, setTab] = useState<Tab>('sell')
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
  const error = leagues.error ?? venues.error
  // Un digest couvre une heure entière : on affiche sa fin.
  const until = venues.data && new Date(new Date(venues.data.hour).getTime() + 3_600_000)

  return (
    <DisplayProvider values={values.data}>
    <div className="mx-auto flex min-h-screen max-w-screen-xl flex-col gap-6 px-6 pb-24 pt-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-xl font-bold">PoeFlip</h1>
        <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
          {until && (
            <span>
              Échanges réels jusqu’au {until.toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}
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
      <nav className="flex gap-1 border-b border-border">
        {TABS.map(([id, label]) => (
          <button
            key={id} onClick={() => setTab(id)} aria-current={tab === id ? 'page' : undefined}
            className={`-mb-px border-b-2 px-4 py-2 text-sm font-medium ${
              tab === id ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            {label}
          </button>
        ))}
      </nav>
      <main>
        {(tab === 'recipes' || tab === 'loot') && leagues.data?.[0] && leagues.data[0] !== catalog.league && (
          <p role="alert" className="mb-4 text-sm text-amber-400">
            Recettes et butin datent de la ligue {catalog.league}. Les mettre à jour : npm run maj
          </p>
        )}
        {error && <p role="alert" className="text-sm text-red-400">{error.message}</p>}
        {values.error && <p role="alert" className="mb-4 text-sm text-red-400">Valeurs indisponibles, prix affichés en divines. {values.error.message}</p>}
        {!error && !venues.data && <p className="text-sm text-muted-foreground">Chargement des échanges…</p>}
        {venues.data && league && (
          tab === 'orders' ? <OrdersTab league={league} />
          : tab === 'values' ? <ValuesTab key={league} values={values.data} league={league} />
          : tab === 'recipes' ? <RecipesTab venues={venues.data.items} league={league} />
          : tab === 'loot' ? <LootTab venues={venues.data.items} league={league} />
          : <VenuesTab key={`${tab}-${league}`} side={tab} venues={venues.data.items} league={league} />
        )}
      </main>
    </div>
    {values.data && <Ladder values={values.data} />}
    </DisplayProvider>
  )
}
