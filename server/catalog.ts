// Format du catalogue poe2db et comparaison entre deux versions (partagé avec le web).
export interface Catalog {
  source: string
  fetchedAt: string
  league: string
  uniques: string[]
  mechanics: { name: string; url: string; bosses: string[]; items: string[] }[]
  drops: { name: string; source: string }[]
  forges: { name: string; from: string; to: string; ingredients: [string, number][] }[]
  /** Banc de reforge : 3 « from » identiques donnent 1 « to ». */
  reforges: { from: string; to: string }[]
  /** Note d'obtention brute de poe2db, par unique. */
  notes: Record<string, string>
}

export interface Conditions {
  /** Jour et ligue de la dernière relecture. */
  checkedAt: string
  league: string
  evolutions: unknown[]
  lootNotes: Record<string, string>
  /** Emblème, objet d'entrée et butin garanti par contenu ; emblème par ligue. */
  contents: unknown
  leagueEmblems: Record<string, string>
  /** Notes poe2db telles qu'elles étaient à la dernière relecture. */
  reviewed: Record<string, string>
}

export const pendingNotes = (catalog: Pick<Catalog, 'notes'>, { reviewed }: Pick<Conditions, 'reviewed'>) =>
  Object.entries(catalog.notes)
    .filter(([name, text]) => reviewed[name] !== text)
    .map(([name, text]) => ({ name, text }))

function diffMap(label: string, before: Map<string, string>, after: Map<string, string>): string[] {
  const out: string[] = []
  for (const [key, value] of after) {
    const old = before.get(key)
    if (old === undefined) out.push(`+ ${label} ${key}${value && ` : ${value}`}`)
    else if (old !== value) out.push(`~ ${label} ${key} : ${old} → ${value}`)
  }
  for (const key of before.keys()) if (!after.has(key)) out.push(`- ${label} ${key}`)
  return out
}

export function diffCatalog(before: Catalog, after: Catalog): string[] {
  const views: [string, (c: Catalog) => [string, string][]][] = [
    ['unique', (c) => (c.uniques ?? []).map((u) => [u, ''])],
    ['provenance', (c) => c.drops.map((d) => [d.name, d.source])],
    ['forge', (c) => c.forges.map((f) =>
      [`${f.name} (${f.to})`, `${f.from}, ${f.ingredients.map(([n, q]) => `${q} ${n}`).join(', ')}`])],
    ['reforge', (c) => (c.reforges ?? []).map((r) => [`3 ${r.from}`, r.to])],
    ['objet', (c) => c.mechanics.flatMap((m) => m.items.map((i): [string, string] => [`${m.name} / ${i}`, '']))],
    ['note', (c) => Object.entries(c.notes ?? {})],
  ]
  return views.flatMap(([label, view]) => diffMap(label, new Map(view(before)), new Map(view(after))))
}
