// Recettes DÉTERMINISTES du banc de reforge (3 identiques → 1), vérifiées le
// 2026-06-10 sur maxroll.gg et les wikis PoE2. Exclues car le résultat est
// aléatoire : essences, catalyseurs, soul cores. Pas de recette Greater → Perfect.
// Sans import : ce fichier sert à l'écran et au backtest.
const LIQUIDS = new Map([
  ['Diluted Liquid Ire', 'Diluted Liquid Guilt'],
  ['Diluted Liquid Guilt', 'Diluted Liquid Greed'],
  ['Diluted Liquid Greed', 'Liquid Paranoia'],
  ['Liquid Paranoia', 'Liquid Envy'],
  ['Liquid Envy', 'Liquid Disgust'],
  ['Liquid Disgust', 'Liquid Despair'],
  ['Concentrated Liquid Fear', 'Concentrated Liquid Suffering'],
  ['Concentrated Liquid Suffering', 'Concentrated Liquid Isolation'],
])

export function nextTier(name: string): string | null {
  const liquid = LIQUIDS.get(name)
  if (liquid) return liquid
  if (!/ Rune$/.test(name) || /^(Greater|Perfect) /.test(name)) return null
  return name.startsWith('Lesser ') ? name.slice('Lesser '.length) : `Greater ${name}`
}
