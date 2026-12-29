// Dit quelles données figées sont périmées, sans rien modifier :  npm run fraicheur
// Code de sortie 0 même s'il y a des alertes : c'est un rapport, pas un test.
import { readdir, readFile } from 'node:fs/promises'

const HEADERS = { 'User-Agent': 'poe2-flip-finder/0.2' }
/** Au-delà, une donnée se relit même sans nouvelle ligue. */
const MAX_DAYS = 45
const PERMANENT = /^(HC )?(Standard|Hardcore|Early Access)$/

interface Dated { checkedAt?: string; fetchedAt?: string; league?: string }
const read = async <T>(name: string) =>
  JSON.parse(await readFile(new URL(`./data/${name}`, import.meta.url), 'utf8')) as T
async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(60_000) })
  if (!res.ok) throw new Error(`HTTP ${res.status} sur ${url}`)
  return (await res.json()) as T
}

/** Ligue temporaire où il s'échange le plus d'objets, d'après le relevé GGG d'il y a deux heures. */
async function currentLeague(): Promise<string | null> {
  const hour = (Math.floor(Date.now() / 3_600_000) - 2) * 3600
  const { markets } = await getJson<{ markets: { league: string }[] }>(
    `https://web.poecdn.com/api/currency-exchange/poe2/${hour}`)
  const count = new Map<string, number>()
  for (const { league } of markets) {
    if (/\(PL\d+\)$/.test(league) || league.startsWith('HC ') || PERMANENT.test(league)) continue
    count.set(league, (count.get(league) ?? 0) + 1)
  }
  return [...count].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
}

const LABELS: Record<string, string> = {
  'gold-fees.json': 'Taxe en or (npm run maj)',
  'uniques-catalog.json': 'Recettes, forge et butin (npm run maj)',
  'conditions.json': 'Conditions et butin ajoutés à la main',
  'boss-runs.json': 'Taux de drop et durées des boss, relevés à la main',
  'farm-sessions.json': 'Gains par heure des joueurs, relevés à la main',
}
const league = await currentLeague()
console.log(league ? `Ligue en cours d'après GGG : ${league}\n` : 'Aucune ligue temporaire en cours\n')
// Tout fichier de données ajouté plus tard est contrôlé d'office.
const files = (await readdir(new URL('./data/', import.meta.url))).filter((f) => f.endsWith('.json')).sort()
for (const name of files) {
  const label = LABELS[name] ?? name
  const data = await read<Dated>(name)
  const at = data.checkedAt ?? data.fetchedAt
  const days = at ? Math.floor((Date.now() - Date.parse(at)) / 86_400_000) : Infinity
  const why = [
    data.league && league && data.league !== league && `ligue ${data.league}`,
    days > MAX_DAYS && `plus de ${MAX_DAYS} jours`,
  ].filter(Boolean)
  console.log(`${why.length ? 'PÉRIMÉ' : 'OK    '}  ${at?.slice(0, 10) ?? 'sans date'}  ${label}${why.length ? ` : ${why.join(', ')}` : ''}`)
}

// Un nom écrit à la main que le jeu ne connaît pas (faute, objet renommé) disparaît sans bruit de l'app.
interface Hand {
  evolutions: { inputs: { name: string; item?: string; anyCategory?: string }[]; output: string }[]
  lootNotes: Record<string, string>
  extraLoot: Record<string, string[]>
  fragments: Record<string, number>
  contents: Record<string, { emblem?: string; entry?: string }>
  leagueEmblems: Record<string, string>
}
const hand = await read<Hand>('conditions.json')
const farm = await read<{ sessions: { content: string; loot: Record<string, number> }[] }>('farm-sessions.json')
const bosses: {
  bossLoot: Record<string, Record<string, string[]>>
  runs: { content: string; entry: { name: string }; drops: Record<string, number>; uniques: Record<string, number> }[]
} = files.includes('boss-runs.json') ? await read('boss-runs.json') : { bossLoot: {}, runs: [] }
const catalog = await read<{ uniques: string[]; mechanics: { name: string }[] }>('uniques-catalog.json')
const base = await getJson<Record<string, { name: string }>>('https://repoe-fork.github.io/poe2/base_items.min.json')
const known = new Set([...Object.values(base).map((i) => i.name), ...catalog.uniques])
const used = [
  ...hand.evolutions.flatMap((e) => [e.output, ...e.inputs.filter((i) => !i.anyCategory).map((i) => i.item ?? i.name)]),
  ...Object.keys(hand.lootNotes), ...Object.values(hand.extraLoot).flat(), ...Object.keys(hand.fragments),
  ...Object.values(hand.contents).flatMap((c) => [c.emblem, c.entry]), ...Object.values(hand.leagueEmblems),
  ...farm.sessions.flatMap((s) => Object.keys(s.loot)),
  ...Object.values(bosses.bossLoot).flatMap((b) => Object.values(b).flat()),
  ...bosses.runs.flatMap((r) => [r.entry.name, ...Object.keys(r.drops), ...Object.keys(r.uniques)]),
]
const unknown = [...new Set(used)].filter((n) => n && !known.has(n))
console.log(unknown.length ? `\nNOMS INCONNUS du jeu : ${unknown.join(', ')}` : '\nTous les noms écrits à la main existent dans le jeu')

const contents = new Set(catalog.mechanics.map((m) => m.name))
const lost = [...Object.keys(hand.extraLoot), ...Object.keys(hand.contents), ...farm.sessions.map((s) => s.content),
  ...Object.keys(bosses.bossLoot), ...bosses.runs.map((r) => r.content)]
  .filter((n) => !contents.has(n))
if (lost.length) console.log(`CONTENUS INCONNUS du catalogue : ${[...new Set(lost)].join(', ')}`)
const bare = [...contents].filter((n) => !hand.contents[n]?.emblem)
if (bare.length) console.log(`Contenus sans emblème : ${bare.join(', ')}`)
if (league && !hand.leagueEmblems[league]) console.log(`Ligue sans emblème : ${league}`)
