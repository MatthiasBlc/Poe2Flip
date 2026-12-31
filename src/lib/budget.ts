/** Même seuil que flips.sql : en dessous, l'arrondi a mangé le gain. */
const MIN_GAIN = 0.1
/** Montants de revente essayés, du plus gros au plus petit. */
const TRIES = 300
const EPS = 1e-9

/** Champs de `Flip` qui dépendent de la mise ; redits ici car le backtest lit aussi ce fichier. */
export interface FlipSize {
  buyRate: number
  sellRate: number
  gain: number
  divPerHour: number
  qty: number
  stake: number
  goldPerDiv: number | null
  goldBackPerDiv: number | null
}

/**
 * Le même flip en plus petite quantité, pour une mise d'au plus `budget` divines ; null si hors de portée.
 * Le jeu n'échange que des unités entières : sur une petite mise, l'arrondi peut annuler le gain, donc il est compté.
 */
export function fitBudget<T extends FlipSize>(flip: T, budget: number): T | null {
  const hubDiv = flip.stake / (flip.qty * flip.buyRate)
  const back = ((1 + flip.gain) * flip.buyRate) / flip.sellRate
  const maxPay = Math.floor(budget / hubDiv + EPS)
  const maxQty = Math.min(Math.max(1, Math.round(flip.qty)), Math.floor(maxPay / flip.buyRate + EPS))
  const most = Math.floor(maxQty * flip.sellRate + EPS)
  let best: { qty: number; pay: number; profit: number } | null = null
  for (let got = most; got > Math.max(0, most - TRIES); got--) {
    // Le moins d'objets qui rapportent ce montant : en acheter plus ne ferait que coûter.
    const qty = Math.ceil(got / flip.sellRate - EPS)
    const pay = Math.ceil(qty * flip.buyRate - EPS)
    const profit = got * back - pay
    if (pay <= maxPay && profit / pay > MIN_GAIN && (!best || profit > best.profit)) best = { qty, pay, profit }
  }
  if (!best) return null
  const divPerHour = best.profit * hubDiv
  const gold = ((best.qty / flip.qty) * flip.divPerHour) / divPerHour
  return {
    ...flip, qty: best.qty, stake: best.pay * hubDiv, gain: best.profit / best.pay, divPerHour,
    goldPerDiv: flip.goldPerDiv && flip.goldPerDiv * gold,
    goldBackPerDiv: flip.goldBackPerDiv && flip.goldBackPerDiv * gold,
  }
}

/** Les flips à portée, celui qui rapporte le plus par heure en tête. */
export const withinBudget = <T extends FlipSize>(flips: T[], budget: number): T[] =>
  flips.flatMap((f) => fitBudget(f, budget) ?? []).sort((a, b) => b.divPerHour - a.divPerHour)
