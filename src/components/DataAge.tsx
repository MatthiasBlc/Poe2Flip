/// <reference types="vite/client" />
interface Dated { checkedAt?: string; fetchedAt?: string; league?: string }

// Tout fichier de données ajouté plus tard s'affiche d'office.
const FILES = import.meta.glob<Dated>('../../server/data/*.json', { eager: true, import: 'default' })
const LABELS: Record<string, string> = {
  'gold-fees.json': 'Taxe en or',
  'uniques-catalog.json': 'Recettes et butin',
  'conditions.json': 'Conditions d’obtention',
  'farm-sessions.json': 'Gains Farm',
  'boss-runs.json': 'Gains des boss',
}
const DATA = Object.entries(FILES).flatMap(([path, { checkedAt, fetchedAt, league }]) => {
  const name = path.split('/').pop()!
  const at = checkedAt ?? fetchedAt
  return at ? [{ label: LABELS[name] ?? name, at, league }] : []
})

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
