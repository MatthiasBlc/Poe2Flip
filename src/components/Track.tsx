import { useQuery } from '@tanstack/react-query'
import { fetchTrack, type Track as Result } from '@/api/client'
import { formatPct, formatShare } from '@/lib/format'
import { Info, Missing } from './ui'

/** En dessous, le taux de réussite repose sur trop peu de conseils ou sur une seule journée. */
const MIN_CASES = 100
const MIN_HOURS = 24

const HOW: Record<Result['tab'], string> = {
  flip: 'en achetant l’heure suivante et en revendant celle d’après, retour à la monnaie de départ compris',
  sell: 'en vendant l’heure suivante, contre le prix moyen de la devise habituelle',
  buy: 'en achetant l’heure suivante, contre le prix moyen de la devise habituelle',
}

// Espace insécable : le « % » ne passe pas seul à la ligne.
const pct = (x: number) => formatShare(Math.round(x * 100) / 100).replace(' ', '\u00a0')

/** Une ligne : ce que les conseils de l'onglet ont donné sur 7 jours. */
export function Track({ tab, league }: { tab: Result['tab']; league: string }) {
  const { data } = useQuery({ queryKey: ['track', league], queryFn: () => fetchTrack(league) })
  // Calculé après les prix : au démarrage du serveur, il manque quelques secondes.
  if (!data) return null
  const t = data.items.find((i) => i.tab === tab)
  const known = t && t.cases >= MIN_CASES && t.hours >= MIN_HOURS
  const tone = !known || t.won >= 0.8 ? 'text-emerald-300' : t.won >= 0.6 ? 'text-amber-300' : 'text-red-300'
  return (
    <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
      <span>Conseils gagnants sur 7 jours :</span>
      {known ? <>
        <strong className={`font-semibold tabular-nums ${tone}`}>{pct(t.won)}</strong>
        <Info>
          Les 20 premiers conseils de chaque heure, comparés aux ventes réelles qui ont suivi, {HOW[tab]}.
          {' '}{tab === 'buy' ? 'Prix' : 'Gain'} annoncé : {formatPct(tab === 'buy' ? -t.planned : t.planned)}, constaté :{' '}
          {formatPct(tab === 'buy' ? -t.actual : t.actual)} (en général).
          {t.won24h != null && ` Dernières 24 h : ${pct(t.won24h)} de gagnants.`} Ce ne sont pas tes propres ordres.
        </Info>
      </> : <Missing>pas assez de recul</Missing>}
    </p>
  )
}
