// Recettes DÉTERMINISTES du banc de reforge (3 identiques → 1), relevées sur poe2db par `npm run maj`.
// Seules les runes et les émotions liquides sont gardées : essences, catalyseurs et soul cores donnent
// un résultat aléatoire (vérifié le 2026-06-10 sur maxroll.gg et les wikis PoE2), et les waystones
// ne s'échangent pas sur le Currency Exchange.
import catalog from '../../server/data/uniques-catalog.json'

const NEXT = new Map(catalog.reforges
  .filter((r) => / Rune$|Liquid /.test(r.from))
  .map((r) => [r.from, r.to]))

export const nextTier = (name: string): string | null => NEXT.get(name) ?? null
