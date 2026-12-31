/** Même seuil que flips.sql : en dessous, l'arrondi ou le change a mangé le gain. */
const MIN_GAIN = 0.1
/** Montants de revente essayés, du plus gros au plus petit. */
const TRIES = 300
const EPS = 1e-9

/** Champs de `Flip` utiles ici ; redits car le backtest lit aussi ce fichier. */
export interface FlipSize {
  buyHub: string
  buyRate: number
  sellRate: number
  gain: number
  divPerHour: number
  qty: number
  stake: number
  goldPerDiv: number | null
  goldBackPerDiv: number | null
}

/** Taux de troc entre monnaies : moyen, puis avec la même marge de sécurité que les flips. */
export interface HubRate { from: string; to: string; rate: number; safe: number }
/** Unités possédées, par monnaie. */
export type Wallet = Record<string, number>
/** Monnaies à changer d'abord contre celle de l'achat. */
export interface Change { hub: string; qty: number }

/** Réunit `need` unités de `hub` : d'abord celles du joueur, puis les changes les moins coûteux. */
function gather(need: number, hub: string, wallet: Wallet, rates: HubRate[]): { changes: Change[]; loss: number } | null {
  let missing = need - (wallet[hub] ?? 0)
  let loss = 0
  const changes: Change[] = []
  for (const r of rates) {
    if (missing <= EPS) break
    const qty = Math.min(wallet[r.from] ?? 0, Math.ceil(missing / r.safe - EPS))
    const got = Math.floor(qty * r.safe + EPS)
    if (got <= 0) continue
    changes.push({ hub: r.from, qty })
    loss += qty * r.rate - got
    missing -= got
  }
  return missing <= EPS ? { changes, loss } : null
}

function fit<T extends FlipSize>(flip: T, wallet: Wallet, rates: HubRate[]): (T & { changes: Change[] }) | null {
  const hubDiv = flip.stake / (flip.qty * flip.buyRate)
  const back = ((1 + flip.gain) * flip.buyRate) / flip.sellRate
  const maxPay = rates.reduce((sum, r) => sum + Math.floor((wallet[r.from] ?? 0) * r.safe + EPS), wallet[flip.buyHub] ?? 0)
  const maxQty = Math.min(Math.max(1, Math.round(flip.qty)), Math.floor(maxPay / flip.buyRate + EPS))
  const most = Math.floor(maxQty * flip.sellRate + EPS)
  let best: { qty: number; pay: number; profit: number; changes: Change[] } | null = null
  for (let got = most; got > Math.max(0, most - TRIES); got--) {
    // Le moins d'objets qui rapportent ce montant : en acheter plus ne ferait que coûter.
    const qty = Math.ceil(got / flip.sellRate - EPS)
    const pay = Math.ceil(qty * flip.buyRate - EPS)
    const funds = gather(pay, flip.buyHub, wallet, rates)
    if (!funds) continue
    const profit = got * back - pay - funds.loss
    // Doit rester gagnant avec une unité reçue de moins : sinon, la moindre baisse de prix annule tout.
    if (profit > back && profit / pay > MIN_GAIN && (!best || profit > best.profit)) best = { qty, pay, profit, changes: funds.changes }
  }
  if (!best) return null
  const divPerHour = best.profit * hubDiv
  const gold = ((best.qty / flip.qty) * flip.divPerHour) / divPerHour
  return {
    ...flip, qty: best.qty, stake: best.pay * hubDiv, gain: best.profit / best.pay, divPerHour, changes: best.changes,
    goldPerDiv: flip.goldPerDiv && flip.goldPerDiv * gold,
    goldBackPerDiv: flip.goldBackPerDiv && flip.goldBackPerDiv * gold,
  }
}

/**
 * Les flips à portée, en plus petite quantité si besoin, celui qui rapporte le plus par heure en tête.
 * Le jeu n'échange que des unités entières : sur une petite mise, l'arrondi peut annuler le gain, donc il est compté.
 * Payer avec une autre monnaie demande un change avant l'achat : son coût est déduit du gain.
 */
export function withinBudget<T extends FlipSize>(flips: T[], wallet: Wallet, rates: HubRate[]): (T & { changes: Change[] })[] {
  // Changes possibles vers chaque monnaie, le moins coûteux d'abord.
  const into = new Map<string, HubRate[]>()
  for (const r of rates) if (r.from !== r.to && r.safe > 0) into.set(r.to, [...(into.get(r.to) ?? []), r])
  for (const list of into.values()) list.sort((a, b) => b.safe / b.rate - a.safe / a.rate)
  return flips.flatMap((f) => {
    // Sans change aussi : un petit achat direct peut rapporter plus qu'un gros après un change coûteux.
    const options = [fit(f, wallet, into.get(f.buyHub) ?? []), fit(f, wallet, [])]
      .filter((x): x is T & { changes: Change[] } => x !== null)
    return options.sort((a, b) => b.divPerHour - a.divPerHour).slice(0, 1)
  }).sort((a, b) => b.divPerHour - a.divPerHour)
}
