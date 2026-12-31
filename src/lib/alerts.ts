import { useCallback, useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { fetchFlips, fetchVenues, type Flip, type Venue } from '@/api/client'
import { formatPct, formatRate } from './format'
import type { Tab } from './tabs'
import { advised, bestOf, shownGain } from './venues'

const HOUR_MS = 3_600_000
/** Au-delà, les prix sont dits « anciens ». */
export const STALE_MS = 3 * HOUR_MS
/**
 * Divines par heure à partir desquelles une affaire mérite une alerte. Sur 14 jours : 16 nouveaux flips
 * et 25 nouvelles ventes par jour environ, dont 87 % et 91 % encore gagnants aux heures suivantes.
 */
export const ALERT_DIV_H = 5
/** Une affaire déjà vue n'est annoncée de nouveau qu'après ce délai sans elle. */
const FORGET_MS = 12 * HOUR_MS
const TICK_MS = 5 * 60_000
/** Échecs de suite avant de croire au blocage : au réveil du PC, le réseau tarde. */
const MAX_FAILS = 3
const LINES = 3
const ON_KEY = 'poeflip.notifications'
const SEEN_KEY = 'poeflip.alertes'

interface Deal { key: string; tab: Tab; divPerHour: number; name: string; text: string }

/** Heure de début du dernier relevé où chaque affaire était bonne, par ligue. */
type Seen = Record<string, Record<string, number>>

function goodDeals(venues: Venue[], flips: Flip[]): Deal[] {
  return [
    ...flips.filter((f) => !f.pure).map((f): Deal => ({
      key: `flip:${f.itemId}`, tab: 'flip', divPerHour: f.divPerHour, name: `Flip : ${f.name}`,
      text: `${formatPct(f.gain)}, achète à ${formatRate(f.buyRate, f.buyHub)}, revends à ${formatRate(f.sellRate, f.sellHub)}`,
    })),
    ...advised(venues, 'sell').map((v): Deal => ({
      key: `sell:${v.itemId}`, tab: 'sell', divPerHour: v.divPerHour, name: `Vente : ${v.name}`,
      text: `${formatPct(shownGain(v))}, vends à ${formatRate(bestOf(v).rate, bestOf(v).hub)}`,
    })),
  ].filter((d) => d.divPerHour >= ALERT_DIV_H).sort((a, b) => b.divPerHour - a.divPerHour)
}

function readSeen(): Seen {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(SEEN_KEY) ?? '{}')
    if (saved && typeof saved === 'object') return saved as Seen
  } catch { /* mémoire illisible : on repart de zéro */ }
  return {}
}

/** Note les affaires de l'heure et rend celles qui sont nouvelles. */
function takeNew(league: string, hour: number, deals: Deal[]): Deal[] {
  // Relu à chaque fois : un autre onglet a pu annoncer les mêmes.
  const seen = Object.entries(readSeen()[league] ?? {}).filter(([, at]) => hour - at <= FORGET_MS)
  const known = new Map(seen)
  const fresh = deals.filter((d) => !known.has(d.key))
  for (const d of deals) known.set(d.key, hour)
  // Une seule ligue gardée : la mémoire ne grossit pas.
  localStorage.setItem(SEEN_KEY, JSON.stringify({ [league]: Object.fromEntries(known) }))
  return fresh
}

function show(title: string, body: string, tag: string, tab?: Tab): void {
  // Même étiquette d'un onglet à l'autre : le navigateur n'en garde qu'une.
  const n = new Notification(title, { body, tag: `poeflip.${tag}`, lang: 'fr' })
  n.onclick = () => {
    window.focus()
    if (tab) location.hash = tab
    n.close()
  }
}

function announce(deals: Deal[], hour: number): void {
  if (deals.length === 0) return
  const more = deals.length - LINES
  const [title, body] = deals.length === 1
    ? [deals[0].name, deals[0].text]
    : [`${deals.length} nouvelles bonnes affaires`, [
        ...deals.slice(0, LINES).map((d) => `${d.name} ${d.text.split(',')[0]}`),
        ...(more > 0 ? [`et ${more} autre${more > 1 ? 's' : ''}`] : []),
      ].join('\n')]
  show(title, body, `affaires.${hour}`, deals[0].tab)
}

export type AlertState = 'on' | 'off' | 'blocked' | 'unsupported'

function readState(): AlertState {
  if (!('Notification' in window)) return 'unsupported'
  if (Notification.permission === 'denied') return 'blocked'
  return Notification.permission === 'granted' && localStorage.getItem(ON_KEY) === '1' ? 'on' : 'off'
}

/** Surveille les prix tant que l'app est ouverte, même dans un onglet caché. */
export function useAlerts(league?: string): { state: AlertState; toggle: () => Promise<void> } {
  const [state, setState] = useState(readState)
  const client = useQueryClient()

  useEffect(() => {
    if (state !== 'on' || !league) return
    let stopped = false
    let busy = false
    let fails = 0
    // Heure du dernier relevé lu ; le premier est déjà à l'écran, il ne s'annonce pas.
    let last: number | null = null
    let staleTold = false

    const tick = async () => {
      if (busy) return
      busy = true
      try {
        // Sans React Query : il suspend ses nouveaux essais quand l'onglet est caché.
        const [venues, flips] = await Promise.all([fetchVenues(league), fetchFlips(league)])
        if (stopped) return
        fails = 0
        client.setQueryData(['venues', league], venues)
        client.setQueryData(['flips', league], flips)
        const hour = new Date(venues.hour).getTime()
        // Un relevé arrivé entre les deux réponses : on attend le prochain passage.
        if (venues.hour === flips.hour && hour !== last) {
          const fresh = takeNew(league, hour, goodDeals(venues.items, flips.items))
          if (last === null) staleTold = Date.now() - hour - HOUR_MS >= STALE_MS
          else {
            staleTold = false
            announce(fresh, hour)
          }
          last = hour
        }
      } catch {
        fails++
      } finally {
        busy = false
      }
      if (stopped || last === null || staleTold || (fails > 0 && fails < MAX_FAILS)) return
      const end = last + HOUR_MS
      if (Date.now() - end >= STALE_MS) {
        staleTold = true
        const at = new Date(end).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
        show('Les prix ne se mettent plus à jour', `Derniers prix : ${at}. Ne t’y fie plus pour échanger.`, `anciens.${last}`)
      }
    }
    void tick()
    const timer = setInterval(() => void tick(), TICK_MS)
    return () => { stopped = true; clearInterval(timer) }
  }, [state, league, client])

  const toggle = useCallback(async () => {
    if (state === 'on') {
      localStorage.removeItem(ON_KEY)
      setState('off')
      return
    }
    if (!('Notification' in window)) return
    if (await Notification.requestPermission() === 'granted') {
      try {
        // Montre tout de suite si le système laisse passer les notifications.
        show('Notifications activées', 'Garde PoeFlip ouvert dans un onglet pour les recevoir.', 'activation')
      } catch {
        // Chrome sur Android accepte la demande, puis refuse d'afficher depuis une page.
        setState('unsupported')
        return
      }
      localStorage.setItem(ON_KEY, '1')
    }
    setState(readState())
  }, [state])

  return { state, toggle }
}
