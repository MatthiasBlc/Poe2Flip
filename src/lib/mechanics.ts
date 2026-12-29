import conditions from '../../server/data/conditions.json'
import catalog from '../../server/data/uniques-catalog.json'

const EXTRA: Record<string, string[]> = conditions.extraLoot

/** Contenus du catalogue, complétés par le butin que les pages poe2db ne listent pas. */
export const MECHANICS = catalog.mechanics.map((m) => ({
  ...m, items: [...new Set([...m.items, ...(EXTRA[m.name] ?? [])])],
}))
