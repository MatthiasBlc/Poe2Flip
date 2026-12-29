// Vaut-il mieux farmer un contenu ou ses boss ? Gain par heure d'un boss dont on achète l'entrée :
// (taux de drop × prix échangé − entrée) / durée. Les taux sont des estimations de joueurs, la plupart
// relevées avant la 1.0 : la confiance ne dépasse donc jamais « moyenne ». Sert aussi au backtest.
import data from '../../server/data/boss-runs.json'
import { lootIndex, type Confidence, type LootDay } from './lootIndex'
import { MECHANICS } from './mechanics'

type Prices = (name: string) => number | undefined
type Run = (typeof data.runs)[number]

export interface BossRun {
  boss: string
  url: string
  /** Prix de l'entrée achetée au Currency Exchange. */
  entry: { name: string; qty: number; div: number }
  /** Aux prix échangés, sans compter les uniques, qui n'ont que des prix demandés. */
  perRun: number
  perHour: number
  /** Extrêmes en changeant une seule hypothèse à la fois. */
  low: number
  high: number
  /** Drop de moins de 10 % qui pèse le plus, et gain par heure tant qu'il ne tombe pas. */
  rare: { name: string; chance: number; perHour: number } | null
}

export type Side = 'contenu' | 'boss' | 'serré'

/** Espérance de butin des objets propres aux boss contre celle du butin général du contenu. */
export interface BossLoot {
  /** Part des boss dans la valeur échangée : (rareté × prix) des objets de boss, sur celle de tout le contenu. */
  share: number
  /** Divines par objet, en moyenne, de chaque côté. */
  boss: number
  general: number
}

export interface BossChoice {
  /** null : ni gains par heure des deux côtés, ni objet de boss échangé. */
  side: Side | null
  /** Ce qui fonde le choix : les gains par heure, ou à défaut l'espérance de butin, qui ignore le temps passé. */
  basis: 'heure' | 'butin' | null
  loot: BossLoot | null
  confidence: Confidence | null
  /** Boss chiffrés, du meilleur au moins bon. */
  runs: BossRun[]
  /** Boss qui termine le contenu : les deux se font ensemble, il n'y a rien à choisir. */
  included: string | null
}

export const BOSS_DATE = data.checkedAt
export const BOSS_SOURCES = Object.values(data.sources)
export const BOSS_ITEMS = data.runs.flatMap((r) => [r.entry.name, ...Object.keys(r.drops)])
export const BOSS_CONTENTS = Object.keys(data.bossLoot)

const RARE = 0.1
/** Écart en dessous duquel on ne tranche pas. */
const CLOSE = 1.25
/** Marge de prudence, choisie ici : trajet, achats et joueurs plus lents que les durées publiées. */
const SLOWER = 1.5

const chances = (table: object) => Object.entries(table) as [string, number][]
const value = (drops: [string, number][], price: Prices) => drops.reduce((sum, [name, p]) => sum + p * (price(name) ?? 0), 0)

/** Divines par combat, entrée payée ; null si l'entrée n'a pas de prix. */
export function perKill(run: Run, price: Prices): number | null {
  const entry = price(run.entry.name)
  return entry === undefined ? null : value(chances(run.drops), price) - run.entry.qty * entry
}

export const RUNS = data.runs
export const minutes = (run: Run) => run.minutes.reduce((a, b) => a + b, 0) / run.minutes.length

function bossRun(run: Run, price: Prices, days: Prices[], asked: Prices): BossRun | null {
  const perRun = perKill(run, price)
  if (perRun === null) return null
  const rate = (div: number, min = minutes(run)) => (div * 60) / min
  const [top] = chances(run.drops).filter(([, p]) => p < RARE)
    .map(([name, chance]) => ({ name, chance, div: chance * (price(name) ?? 0) })).sort((a, b) => b.div - a.div)
  const cases = [
    rate(perRun),
    ...(top ? [rate(perRun - top.div)] : []),
    rate(perRun + value(chances(run.uniques), asked)),
    ...run.minutes.map((m) => rate(perRun, m)),
    rate(perRun, SLOWER * Math.max(...run.minutes)),
    ...days.flatMap((d) => { const div = perKill(run, d); return div === null ? [] : [rate(div)] }),
  ]
  return {
    boss: run.boss, url: run.url, perRun, perHour: rate(perRun),
    entry: { ...run.entry, div: run.entry.qty * price(run.entry.name)! },
    low: Math.min(...cases), high: Math.max(...cases),
    rare: top ? { name: top.name, chance: top.chance, perHour: rate(perRun - top.div) } : null,
  }
}

export function pickSide(boss: number, content: number): Side {
  return boss > content * CLOSE ? 'boss' : boss * CLOSE < content ? 'contenu' : 'serré'
}

/** Un jour sans échange d'un objet reprend son prix moyen : il ne vaut pas zéro ce jour-là. */
export function dailyPrices(rows: LootDay[], fallback: Prices): Prices[] {
  const days = new Map<number, Map<string, number>>()
  for (const r of rows) days.set(r.day, (days.get(r.day) ?? new Map()).set(r.name, r.div))
  return [...days.values()].map((d) => (name) => d.get(name) ?? fallback(name))
}

const TAGS: Record<string, Record<string, string[]>> = data.bossLoot

/** Boss dont un objet est le butin propre ; null si tout le contenu peut le donner. */
export const bossOf = (content: string, item: string) =>
  Object.entries(TAGS[content] ?? {}).find(([, items]) => items.includes(item))?.[0] ?? null

export function bossLoot(content: string, rows: LootDay[]): BossLoot | null {
  const names = Object.values(TAGS[content] ?? {}).flat()
  const items = MECHANICS.find((m) => m.name === content)?.items ?? []
  const boss = lootIndex(names, rows)
  const general = lootIndex(items.filter((i) => !names.includes(i)), rows)
  if (!boss || !general) return null
  const total = (l: typeof boss) => l.items.reduce((sum, i) => sum + i.total, 0)
  return { share: total(boss) / (total(boss) + total(general)), boss: boss.value, general: general.value }
}

/** rates : gains par heure mesurés du contenu. */
export function bossChoice(content: string, league: string, rates: number[], price: Prices, loot: LootDay[], asked: Prices): BossChoice {
  const included = (data.bossIsContent as Record<string, string>)[content] ?? null
  // Les taux et les prix d'une autre ligue ne sont pas comparables.
  const known = league === data.league ? data.runs.filter((r) => r.content === content) : []
  const days = dailyPrices(loot, price)
  const runs = known.flatMap((r) => bossRun(r, price, days, asked) ?? []).sort((a, b) => b.perHour - a.perHour)
  const shares = bossLoot(content, loot)
  if (runs.length === 0 || rates.length === 0) {
    // Le butin dit d'où vient la valeur, pas en combien de temps : confiance toujours faible.
    return shares && !included
      ? { side: pickSide(shares.share, 1 - shares.share), basis: 'butin', confidence: 'faible', loot: shares, runs, included }
      : { side: null, basis: null, confidence: null, loot: shares, runs, included }
  }
  const side = pickSide(runs[0].perHour, rates.reduce((a, b) => a + b, 0) / rates.length)
  const holds = side === 'boss' ? runs[0].low > Math.max(...rates)
    : side === 'contenu' && runs.every((r) => r.high < Math.min(...rates))
  return { side, basis: 'heure', loot: shares, confidence: holds ? 'moyenne' : 'faible', runs, included }
}
