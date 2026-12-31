// Valeur de tout ce qui passe par le Currency Exchange, rangée comme sur poe.ninja.
import { pool } from './db'
import { queryMarket } from './market'

const HOUR_MS = 3_600_000

// Premier motif qui correspond, testé sur l'identifiant GGG sans « Metadata/Items/ ».
const CATEGORIES: [string, RegExp][] = [
  ['Essences', /^Currency\/Currency\w*Essence/],
  ['Fragments et clés', /^(MapFragments\/(?!CurrencyBreach)|Pinnacle|Ultimatum|Currency\/(Conquerors|Abyss|Breach|Delirium|Ritual|Expedition)\/|Currency\/CurrencyAfflictionShard|Currency\/CurrencyRitualShard)/],
  ['Omens', /^Currency\/Omen/],
  ['Conquerors', /^Currency\/Conquerors/],
  ['Abyss', /^(Currency\/AbyssalBench|SoulCores\/\w+Gaze$)/],
  ['Breach et catalyseurs', /^(Currency\/Currency(Jewel(lery)?Quality|BreachShard)|MapFragments\/CurrencyBreach)/],
  ['Émotions liquides', /^Currency\/(Endgame)?DistilledEmotion/],
  ['Verisium', /^Currency\/Currency(Verisium|RerollRemnant)/],
  ['Expedition', /^(Expedition\/|Currency\/Currency(ArcaneFlux|SetKalguuran|UpgradeInherentTo20|ExpeditionShard|RefreshExpedition))/],
  ['Gemmes brutes', /^Gems?\/.*Uncut/],
  ['Gemmes de lignée', /^Gems?\//],
  ['Idoles', /^SoulCores\/(Idol|Talisman|Carved)/],
  ['Runes', /^SoulCores\/Rune/],
  ['Soul Cores', /^SoulCores\//],
  ['Monnaies', /^Currency\//],
]

interface Row {
  id: number
  metadataId: string
  name: string
  icon: string | null
  hub: string
  lastHour: Date
  div: number
  div1d: number | null
  div7d: number | null
  unitsDay: number
  topHub: string | null
  topRatio: number | null
}

export async function itemValues(league: string, hour: Date) {
  const since = new Date(hour.getTime() - 167 * HOUR_MS)
  const [rows, direct] = await Promise.all([
    queryMarket<Row>(['values.sql'], { league, share: 0.1, since }),
    // Troc direct entre les trois devises : le taux chaos/exalted n'est pas exactement
    // celui qu'on déduit en passant par la divine.
    pool.query<{ from: string; to: string; rate: number; safe: number }>(
      `SELECT a.name AS "from", b.name AS "to", sum(vol_to)::float8 / sum(vol_from)::float8 AS rate,
              -- Avec la marge de sécurité de flips.sql.
              avg(rate_avg * 0.75 + rate_worst * 0.25)::float8 AS safe
       FROM edges JOIN items a ON a.id = from_id JOIN items b ON b.id = to_id
       WHERE league_id = (SELECT id FROM leagues WHERE name = $1) AND hour > $2::timestamptz - interval '3 hours'
         AND a.name = ANY($3) AND b.name = ANY($3) GROUP BY 1, 2`,
      [league, hour, ['Divine Orb', 'Chaos Orb', 'Exalted Orb']],
    ),
  ])
  const items = rows.map(({ metadataId, ...row }) => {
    const id = metadataId.replace('Metadata/Items/', '')
    return { ...row, category: CATEGORIES.find(([, re]) => re.test(id))?.[0] ?? 'Autres' }
  })
  return { items, direct: direct.rows }
}
