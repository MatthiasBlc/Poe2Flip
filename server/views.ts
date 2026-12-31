// Vues de l'API, calculées dès l'arrivée de chaque relevé : à l'ouverture, l'app n'attend aucun calcul.
import { BOSS_ITEMS } from '../src/lib/bossRuns'
import { MECHANICS } from '../src/lib/mechanics'
import { pool } from './db'
import { queryMarket } from './market'
import { uniquePrices } from './uniques'
import { itemValues } from './values'

const HOUR_MS = 3_600_000

export class BadRequest extends Error {}

const LOOT = new Set([...MECHANICS.flatMap((m) => m.items), ...BOSS_ITEMS])
const since = (hour: Date, hours: number) => new Date(hour.getTime() - (hours - 1) * HOUR_MS)

// Dans l'ordre de calcul : d'abord ce que l'accueil attend pour s'afficher.
const VIEWS = {
  venues: async (league: string, hour: Date) => ({
    items: await queryMarket(['venues.sql', 'venues-live.sql'], { league, share: 0.1, since: since(hour, 12) }),
  }),
  values: itemValues,
  // 15 h : les 3 h du signal et les 12 h d'avant, qui écartent les pics de prix.
  flips: async (league: string, hour: Date) => ({
    items: await queryMarket(['flips.sql', 'flips-live.sql'], { league, share: 0.1, since: since(hour, 15) }),
  }),
  // Sept tranches de 24 h : assez pour lisser les prix et voir s'ils sont stables.
  loot: async (league: string, hour: Date) => ({
    items: (await queryMarket<{ name: string }>(['loot.sql'], { league, share: 0.1, since: since(hour, 168) }))
      .filter((r) => LOOT.has(r.name)),
  }),
}
export type View = keyof typeof VIEWS

/** Ce que les conseils affichés ont donné aux heures suivantes, par ligue. Environ 6 s par requête : hors de `VIEWS`. */
const tracks = new Map<string, { hour: Date; items: object[] }>()

async function computeTrack(league: string): Promise<void> {
  const hour = await lastHour(league)
  if (tracks.get(league)?.hour.getTime() === hour.getTime()) return
  const opts = { league, share: 0.1 }
  tracks.set(league, {
    hour,
    items: [
      // 7 jours de conseils, 3 h pour les vérifier et le recul dont chaque signal a besoin.
      ...await queryMarket<object>(['flips.sql', 'track-flips.sql', 'track.sql'], { ...opts, since: since(hour, 185) }),
      ...await queryMarket<object>(['venues.sql', 'track-venues.sql', 'track.sql'], { ...opts, since: since(hour, 171) }),
    ],
  })
}

/** Dernier bilan prêt, ou null : ne fait jamais attendre l'app. */
export const track = (league: string) => tracks.get(league) ?? null

/** Les vues d'une ligue pour une même heure ; une vue en échec manque et se recalcule à la demande. */
interface Snapshot { hour: Date; views: Map<View, Promise<object>> }
const snapshots = new Map<string, Snapshot>()
let current: string[] = []

async function lastHour(league: string): Promise<Date> {
  const { rows } = await pool.query<{ hour: Date | null }>(
    `SELECT max(hour) AS hour FROM market_hours
     WHERE league_id = (SELECT id FROM leagues WHERE name = $1)`,
    [league],
  )
  if (!rows[0].hour) throw new BadRequest(`Aucune donnée pour la ligue « ${league} »`)
  return rows[0].hour
}

// Entre deux ligues, les relevés sont vides : on garde la dernière ligue connue.
async function queryLeagues(): Promise<string[]> {
  const { rows } = await pool.query<{ name: string }>(
    `SELECT l.name FROM market_hours m JOIN leagues l ON l.id = m.league_id
     WHERE hour > (SELECT max(hour) FROM digests WHERE markets > 0) - interval '24 hours' AND vol_a > 0
     GROUP BY l.name ORDER BY count(*) DESC`,
  )
  return rows.map((r) => r.name)
}

function compute(snapshot: Snapshot, view: View, league: string): Promise<object> {
  const hit = snapshot.views.get(view)
  if (hit) return hit
  const { hour } = snapshot
  const body = VIEWS[view](league, hour).then((data) => ({ hour, ...data }))
  body.catch(() => snapshot.views.delete(view))
  snapshot.views.set(view, body)
  return body
}

export async function leagues(): Promise<string[]> {
  return current.length > 0 ? current : queryLeagues()
}

export async function view(name: View, league: string): Promise<object> {
  if (!snapshots.has(league)) {
    // Juste après un démarrage. Une autre demande a pu créer l'entrée pendant la lecture de l'heure.
    const hour = await lastHour(league)
    if (!snapshots.has(league)) snapshots.set(league, { hour, views: new Map() })
  }
  return compute(snapshots.get(league)!, name, league)
}

export async function uniques(league: string) {
  if (!snapshots.has(league)) await lastHour(league) // refuse une ligue inconnue avant d'appeler poe.ninja
  return uniquePrices(league)
}

/**
 * Calcule toutes les vues des ligues en cours, une par une pour ménager le serveur.
 * L'heure précédente reste servie jusqu'à ce que toutes les vues de la nouvelle soient prêtes.
 */
export async function refreshViews(): Promise<void> {
  const names = await queryLeagues()
  for (const league of names) {
    const hour = await lastHour(league)
    const old = snapshots.get(league)
    const next = old?.hour.getTime() === hour.getTime() ? old : { hour, views: new Map() }
    if (!old) snapshots.set(league, next) // rien à servir en attendant : les demandes partagent ce calcul
    const start = Date.now()
    for (const name of Object.keys(VIEWS) as View[]) {
      await compute(next, name, league).catch((err) => console.error(`Vue ${name}, ${league} :`, err))
    }
    snapshots.set(league, next)
    await uniquePrices(league).catch((err) => console.error(`Uniques, ${league} :`, err))
    console.log(`${league} : vues prêtes en ${((Date.now() - start) / 1000).toFixed(1)} s`)
  }
  for (const league of snapshots.keys()) if (!names.includes(league)) snapshots.delete(league)
  for (const league of tracks.keys()) if (!names.includes(league)) tracks.delete(league)
  current = names
  // En dernier, une fois les nouveaux prix servis : l'ancien bilan reste affiché en attendant.
  for (const league of names) await computeTrack(league).catch((err) => console.error(`Suivi des conseils, ${league} :`, err))
}
