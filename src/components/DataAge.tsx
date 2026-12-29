import conditions from '../../server/data/conditions.json'
import sessions from '../../server/data/farm-sessions.json'
import gold from '../../server/data/gold-fees.json'
import catalog from '../../server/data/uniques-catalog.json'

const DATA: { label: string; at: string; league?: string }[] = [
  { label: 'Taxe en or', at: gold.fetchedAt },
  { label: 'Recettes et butin', at: catalog.fetchedAt, league: catalog.league },
  { label: 'Conditions d’obtention', at: conditions.checkedAt, league: conditions.league },
  { label: 'Gains Farm', at: sessions.checkedAt, league: sessions.league },
]

/** Date des données livrées avec l'app : contrairement aux prix, elles ne changent qu'à une mise à jour. */
export function DataAge({ current }: { current?: string }) {
  const league = current?.replace(/^HC /, '')
  return (
    <footer className="mt-auto flex flex-wrap gap-x-5 gap-y-1 border-t border-border pt-4 text-xs text-muted-foreground">
      <span>Données du jeu relevées le :</span>
      {DATA.map((d) => {
        const old = !!d.league && !!league && d.league !== league
        return (
          <span key={d.label} className={old ? 'text-amber-400' : undefined}>
            {d.label} <span className="tabular-nums">{new Date(d.at).toLocaleDateString('fr-FR')}</span>
            {old && ` (ligue ${d.league}, périmé)`}
          </span>
        )
      })}
    </footer>
  )
}
