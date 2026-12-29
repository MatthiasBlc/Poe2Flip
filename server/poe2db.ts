// Met à jour server/data/uniques-catalog.json depuis poe2db.tw :
//   npm run poe2db               scanne (~40 s) et dit ce qui a changé
//   npm run poe2db -- --accept   marque les notes en attente comme relues, sans scanner
// Provenance des uniques, objets propres à chaque mécanique, forge runique, notes d'obtention.
// L'application lit seulement les fichiers JSON : une panne de poe2db ne bloque rien.
import { readFile, writeFile } from 'node:fs/promises'
import { diffCatalog, pendingNotes, type Catalog, type Conditions } from './catalog'

const FILE = new URL('./data/uniques-catalog.json', import.meta.url)
const CONDITIONS = new URL('./data/conditions.json', import.meta.url)
const BASE = 'https://poe2db.tw/us/'
const PARALLEL = 5

const MECHANICS: [name: string, page: string][] = [
  ['Breach', 'Breach'],
  ['Delirium', 'Delirium'],
  ['Ritual', 'Ritual'],
  ['Expedition', 'Expedition'],
  ['Abyss', 'Abyss'],
  ['Fate of the Vaal', 'Fate_of_the_Vaal_league'],
  ['Trial of the Sekhemas', 'Trial_of_the_Sekhemas'],
  ['The Trial of Chaos', 'The_Trial_of_Chaos'],
  ['Conquerors of Wraeclast', 'Conquerors_of_Wraeclast_league'],
]

const readJson = async <T>(file: URL) => JSON.parse(await readFile(file, 'utf8')) as T

if (process.argv.includes('--accept')) {
  const catalog = await readJson<Catalog>(FILE)
  const conditions = await readJson<Conditions>(CONDITIONS)
  const pending = pendingNotes(catalog, conditions)
  conditions.reviewed = catalog.notes
  await writeFile(CONDITIONS, JSON.stringify(conditions, null, 1) + '\n')
  console.log(`${pending.length} note(s) marquée(s) comme relue(s) : ${pending.map((n) => n.name).join(', ') || 'aucune'}`)
  process.exit(0)
}

const decode = (s: string) =>
  s.replace(/<[^>]+>/g, '').replace(/&#0?39;|&apos;/g, "'").replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&').trim()

async function page(path: string): Promise<string> {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(BASE + path, {
        headers: { 'User-Agent': 'poe2-flip-finder/0.2' },
        signal: AbortSignal.timeout(20_000),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return await res.text()
    } catch (err) {
      if (attempt === 3) throw new Error(`poe2db ${path} : ${(err as Error).message}`)
    }
  }
}

/** Menu latéral d'une page de mécanique : { Unique: [...], Item: [...], Currency: [...], Boss: [...] }. */
function menu(html: string): Record<string, string[]> {
  const out: Record<string, string[]> = {}
  for (const [, block] of html.matchAll(/<div class="py-1 itemList"><ul>(.*?)<\/ul>/gs)) {
    const title = /class="disabled">([^<]+)/.exec(block)?.[1]
    if (!title) continue
    const names = [...block.matchAll(/<a [^>]*>(.*?)<\/a>/gs)].map((m) => decode(m[1])).filter(Boolean)
    out[title] = [...new Set([...(out[title] ?? []), ...names])]
  }
  return out
}

/** Texte utile pour repérer une recette ou une condition d'obtention, sinon null. */
function obtainNote(html: string): string | null {
  const parts: string[] = []
  const table = /Unique Item Recipe.*?<tbody[^>]*>(.*?)<\/tbody>/s.exec(html)?.[1]
  if (table) parts.push('Recette : ' + decode(table.replace(/<\/td>/g, ' | ').replace(/<br>/g, ' ')).replace(/\s+/g, ' '))
  const wiki = /<div id="markContent">(.*?)<\/div>/s.exec(html)?.[1]
  for (const line of (wiki ?? '').split(/<\/(?:p|li|h\d)>|<br\s*\/?>/)) {
    const text = decode(line).replace(/\s+/g, ' ')
    if (/\b(carry|put|bring|place|exchange|obtain|sacrifice|drops?|defeat|altar|statue|use \w+ orb|transform|upgrade)\b/i.test(text)) {
      parts.push(text.slice(0, 400))
    }
  }
  return parts.join(' ') || null
}

function unique(html: string) {
  const name = decode(/<span class="lc">(.*?)<\/span>/s.exec(html)?.[1] ?? '')
  const source = /「(.*?)」\s*Dropped by/s.exec(html)?.[1]
  const forges = new Map<string, { result: string; ingredients: [string, number][] }>()
  for (const [, result, cost] of html.matchAll(
    /<a class="whiteitem [^>]*>([^<]*)<\/a>(?:(?!<a class="whiteitem ).)*?Runeforging: (.*?)<\/div>/gs,
  )) {
    const ingredients = [...cost.matchAll(/<a [^>]*>(.*?)<\/a>\s*<span class="itemQuantity">(\d+)</gs)]
      .map((m): [string, number] => [decode(m[1]), Number(m[2])])
    forges.set(result + cost.replace(/<[^>]+>/g, ''), { result: decode(result), ingredients })
  }
  if (!name) throw new Error('Page d’unique sans nom : la structure de poe2db a changé')
  return { name, source: source ? decode(source) : null, forges: [...forges.values()], note: obtainNote(html) }
}

const index = await page('Unique_item')
const previous = await readJson<Catalog>(FILE).catch(() => null)

// La ligue courante apparaît dans les liens de commerce ; sa page est ajoutée d'office aux mécaniques.
const league = decodeURIComponent(/pathofexile2?\.com\/trade2?\/search\/poe2\/([^/"]+)/.exec(await page('Hiltless'))?.[1] ?? '')
if (!league) throw new Error('Ligue courante introuvable sur poe2db')
const isNewLeague = !MECHANICS.some(([name]) => name === league)
if (isNewLeague) MECHANICS.push([league, `${league.replace(/['’]/g, '').replace(/ /g, '_')}_league`])

const paths = [...new Set(
  [...index.matchAll(/<a[^>]*class="[^"]*UniqueItem[^"]*"[^>]*href="([^"]+)"/g)]
    .map((m) => m[1].replace(/^\/us\//, '')),
)]

const uniques: ReturnType<typeof unique>[] = []
let next = 0
await Promise.all(Array.from({ length: PARALLEL }, async () => {
  while (next < paths.length) {
    const path = paths[next++]
    uniques.push(unique(await page(path)))
  }
}))

// Un palier « Runemastered » part du palier « Runeforged » du même objet quand il existe
// (vérifié sur les pages des bases), sinon de l'objet de base.
const forges = uniques.flatMap((u) => {
  const results = u.forges.map((f) => f.result)
  return u.forges.flatMap(({ result, ingredients }) => {
    const base = result.replace(/^Rune(forged|mastered) /, '')
    // Deux recettes de même nom (Quill Rain) : impossible de savoir laquelle est vendue.
    if (base === result || results.filter((r) => r === result).length > 1) return []
    const step1 = `Runeforged ${base}`
    const from = result.startsWith('Runemastered ') && results.includes(step1) ? step1 : base
    return [{ name: u.name, from, to: result, ingredients }]
  })
})

const mechanics = await Promise.all(MECHANICS.map(async ([name, path]) => {
  const m = menu(await page(path))
  return {
    name,
    url: BASE + path,
    bosses: m.Boss ?? m.Bosses ?? [],
    items: [...new Set([...(m.Currency ?? []), ...(m.Item ?? [])])],
  }
}))
// Zarokh n'est pas dans le menu de sa page (elle n'en a pas).
mechanics.find((m) => m.name === 'Trial of the Sekhemas')!.bosses = ['Zarokh, the Temporal']

const drops = uniques.flatMap((u) => (u.source ? [{ name: u.name, source: u.source }] : []))

// Garde-fou : ne pas écraser un bon fichier si les pages changent de structure.
if (drops.length < 80 || forges.length < 250 || mechanics.filter((m) => m.items.length).length < 7) {
  throw new Error(`Catalogue inattendu (${drops.length} provenances, ${forges.length} forges), fichier conservé`)
}
const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, 'en')
const catalog: Catalog = {
  source: BASE,
  fetchedAt: new Date().toISOString(),
  league,
  uniques: uniques.map((u) => u.name).sort((a, b) => a.localeCompare(b, 'en')),
  mechanics,
  drops: drops.sort(byName),
  forges: forges.sort(byName),
  notes: Object.fromEntries(uniques.flatMap((u) => (u.note ? [[u.name, u.note]] : []))
    .sort(([a], [b]) => a.localeCompare(b, 'en'))),
}
await writeFile(FILE, JSON.stringify(catalog, null, 1) + '\n')

console.log(`${league} : ${uniques.length} uniques, ${drops.length} provenances, ${forges.length} recettes de forge\n`)
if (isNewLeague) console.log(`NOUVELLE LIGUE : ajouter « ${league} » à MECHANICS dans server/poe2db.ts pour la garder ensuite\n`)
const changes = previous ? diffCatalog(previous, catalog) : []
console.log(changes.length ? `Changements depuis le ${previous!.fetchedAt} :\n${changes.join('\n')}\n` : 'Aucun changement\n')
const pending = pendingNotes(catalog, await readJson<Conditions>(CONDITIONS))
console.log(pending.length
  ? `${pending.length} note(s) à relire (conditions.json, puis --accept) :\n${pending.map((n) => `- ${n.name} : ${n.text}`).join('\n')}`
  : 'Aucune note à relire')
