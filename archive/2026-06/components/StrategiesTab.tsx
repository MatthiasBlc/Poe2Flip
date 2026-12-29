function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-sm font-semibold text-foreground border-b border-border pb-2">{title}</h3>
      {children}
    </div>
  )
}

function Code({ children }: { children: React.ReactNode }) {
  return (
    <code className="rounded bg-zinc-900 px-1.5 py-0.5 text-xs font-mono text-amber-300">
      {children}
    </code>
  )
}

function Block({ children }: { children: React.ReactNode }) {
  return (
    <pre className="rounded-lg bg-zinc-900 border border-border p-3 text-xs font-mono text-zinc-300 overflow-x-auto whitespace-pre-wrap leading-relaxed">
      {children}
    </pre>
  )
}

type RiskLevel = 1 | 2 | 3
type Feasibility = 'now' | 'loot-tables' | 'trade-api' | 'complex' | 'not-yet-poe2'

interface Strategy {
  title: string
  risk: RiskLevel
  successRate: string
  expectedProfit: string
  feasibility: Feasibility
  principle: string
  formula?: string
  dataNeeded: Array<{ label: string; available: boolean }>
  note?: string
  notInPoe2?: string   // description de ce qui manque dans le jeu actuellement
}

const STRATEGIES: Strategy[] = [
  {
    title: 'Gem Quality / Level Arbitrage',
    risk: 1,
    successRate: '~99%',
    expectedProfit: '+5–15%',
    feasibility: 'now',
    principle: 'Un Uncut Skill Gem Level 1 acheté bas peut être revendu Level 20 ou en quality 20 à un prix premium. poe.ninja track déjà ces données.',
    formula: 'profit_quality = prix(gem_q20) − prix(gem_q0) − 20 × prix(GCP)\nprofit_level   = prix(gem_lvl_max) − prix(gem_lvl1) − coût_leveling',
    dataNeeded: [
      { label: 'Prix gems par level/quality (UncutGems, LineageSupportGems)', available: true },
      { label: 'Prix des GCPs (Currency)', available: true },
    ],
  },
  {
    title: 'Trend / Momentum Flips',
    risk: 2,
    successRate: '60–70%',
    expectedProfit: '+10–50%',
    feasibility: 'now',
    principle: 'poe.ninja expose sparkline.totalChange (variation 7j) et le volume. Un item qui monte en flèche avec volume croissant peut encore monter. Acheter avant la prochaine vague.',
    formula: 'signal_achat  = sparkline.totalChange > +40% ET volume en hausse\nsignal_vente  = sparkline.totalChange < −30% OU volume en chute',
    dataNeeded: [
      { label: 'sparkline.totalChange (déjà fetchée)', available: true },
      { label: 'volumePrimaryValue par jour (dans sparkline.data)', available: true },
    ],
    note: 'Ne pas tenir plus de 24–48h. Le marché PoE2 peut crasher brutalement sur une annonce de patch.',
  },
  {
    title: 'Reliquary Keys — EV Espéré',
    risk: 2,
    successRate: '~60%',
    expectedProfit: '+10–200%',
    feasibility: 'loot-tables',
    principle: 'Cryptic Key et Hinekora\'s Lock ouvrent des zones avec loot table spécifique. Si EV(loot) > prix_clé, jouer la clé est rentable. Recommandé uniquement si EV/coût > 1.15.',
    formula: "EV = Σ(prob_item_i × prix_item_i)\nprofit = EV − prix_clé\n\nCritère minimum : EV / prix_clé > 1.15  (15% de marge de sécurité)",
    dataNeeded: [
      { label: 'Prix des clés (Currency)', available: true },
      { label: 'Prix des uniques droppables', available: true },
      { label: 'Loot tables (poedb.tw, wiki)', available: false },
      { label: 'Drop rates empiriques (reddit, testing)', available: false },
    ],
    note: 'Variance élevée : peut nécessiter 10–20 clés pour converger vers l\'EV théorique.',
  },
  {
    title: 'Fragment → Boss Invite EV',
    risk: 2,
    successRate: '~70%',
    expectedProfit: '+20–100%',
    feasibility: 'loot-tables',
    principle: 'Certains boss requièrent des fragments pour être invoqués. Si EV(drops boss) > coût(fragments), farmer les fragments et invoquer est plus rentable que vendre les fragments.',
    formula: 'coût_invoke = Σ(prix_fragment_i × quantité_i)\nEV_boss = Σ(prob_drop_j × prix_item_j)\nprofit = EV_boss − coût_invoke',
    dataNeeded: [
      { label: 'Prix des fragments (Fragments, ~19 items)', available: true },
      { label: 'Prix des drops boss (UniqueWeapon, UniqueArmour)', available: true },
      { label: 'Drop rates du boss', available: false },
      { label: 'Quantité de fragments par invocation (wiki)', available: false },
    ],
  },
  {
    title: 'Corruption — Implicites Précieux',
    risk: 3,
    successRate: '25–40%',
    expectedProfit: '+50–500%',
    feasibility: 'loot-tables',
    principle: 'Appliquer une Vaal Orb corrompt un unique avec des effets aléatoires. Si la version "bon implicite" vaut 10× le prix de base et que la prob est ≥ 5%, l\'EV est fortement positif — même avec 75% de chances de "rater".',
    formula: "EV = prob_bon_implicite × prix(bon_implicite)\n   + prob_raté × prix(item_corrompu_sans_valeur)\n   − prix(item_base) − prix(Vaal_Orb)\n\nCritère : prix(bon_implicite) ≥ 10× prix_base ET prob ≥ 5%\nAvertissement : vérifier que la version \"ratée\" vaut encore ≥ 50% du prix d'achat",
    dataNeeded: [
      { label: 'Prix item normal + corrompu (UniqWeapon/Armour)', available: true },
      { label: 'Prix des Vaal Orbs (Currency)', available: true },
      { label: 'Tables d\'outcomes corruption (poedb.tw)', available: false },
      { label: 'Probabilités par implicite', available: false },
    ],
    note: 'Ne jamais corrompre sans vérifier que la version corrompue ratée se revend encore. Sinon l\'EV peut devenir très négatif.',
  },
  {
    title: 'Bulk → Retail Arbitrage',
    risk: 1,
    successRate: '~95%',
    expectedProfit: '+5–20%',
    feasibility: 'trade-api',
    principle: 'Les vendeurs bulk offrent un prix par unité inférieur au marché. Acheter 100+ unités à prix réduit, revendre à l\'unité au prix normal. Stratégie régulière et stable mais nécessite capital.',
    formula: "profit_par_lot = (prix_marché − prix_bulk) × quantité\n\nExemple : buy 80 Exalted @ 1 divine/80ex (vs marché 74.96)\n→ revendre 80ex = 80/74.96 = 1.067 divine → +6.7% sur 1 divine",
    dataNeeded: [
      { label: 'Prix marché (poe.ninja)', available: true },
      { label: 'Listings bulk (pathofexile.com/api/trade2)', available: false },
    ],
  },
  {
    title: 'Sniper — Listings Sous-évalués',
    risk: 1,
    successRate: '~90%',
    expectedProfit: '+10–50%',
    feasibility: 'trade-api',
    principle: 'Surveiller en temps réel les nouvelles annonces. Quand un item apparaît à −20% ou plus sous le prix poe.ninja (vendeur pressé, faute de frappe), l\'acheter immédiatement et relister au prix normal.',
    formula: "alerte si : listing_price < poe_ninja_price × 0.80\nplus la divergence est grande, plus c'est urgent",
    dataNeeded: [
      { label: 'Prix marché poe.ninja (référence)', available: true },
      { label: 'Listings temps réel (pathofexile.com/api/trade2)', available: false },
    ],
    note: 'Rate limit API : ~12 req/min. Compétition intense avec d\'autres snipers et bots.',
  },
  {
    title: 'Cross-Item Arbitrage Triangulaire',
    risk: 1,
    successRate: '~99%',
    expectedProfit: '+5–15%',
    feasibility: 'trade-api',
    principle: 'En PoE2, tout item peut s\'échanger contre tout autre. Si Rune A → Essence B → Soul Core C → Rune A donne un produit > 1, c\'est un profit sans risque. Non détectable avec poe.ninja seul (prix consensus = toujours cohérents).',
    formula: "profit si : rate(A→B) × rate(B→C) × rate(C→A) > 1\n\nAvec poe.ninja : rate(A→B) = A.exValue / B.exValue\n→ produit toujours = 1.000 (cohérence mathématique)\n\nAvec API trade : rates réels depuis les annonces → divergences possibles",
    dataNeeded: [
      { label: 'Taux poe.ninja (consensus — insuffisant)', available: true },
      { label: 'Taux de paires directes cross-items (API trade)', available: false },
    ],
  },
  {
    title: 'Divination Cards EV',
    risk: 1,
    successRate: '~99%',
    expectedProfit: '+5–30%',
    feasibility: 'not-yet-poe2',
    notInPoe2: 'Les divination cards n\'existent pas encore dans PoE2 (patch 0.5.0). Cette stratégie sera directement applicable à leur introduction.',
    principle: 'N cartes = 1 item récompense fixe. Si prix_récompense > N × prix_carte, c\'est un arbitrage pur sans aucun risque.',
    formula: 'profit = prix_récompense − (N_cartes × prix_carte)\n\nExemple PoE1 : set "The Doctor" (8 cartes) = Headhunter\nSi chaque carte = 5ex et Headhunter vaut 60ex → profit = 60 − 40 = +20ex par set',
    dataNeeded: [
      { label: 'Prix des cartes (poe.ninja — pas encore de catégorie PoE2)', available: false },
      { label: 'Prix de la récompense (poe.ninja uniques)', available: true },
      { label: 'Quantité de cartes par set (wiki)', available: false },
    ],
  },
]

const RISK_LABELS: Record<RiskLevel, { label: string; color: string }> = {
  1: { label: '★☆☆ Faible', color: 'text-emerald-400' },
  2: { label: '★★☆ Moyen', color: 'text-amber-400' },
  3: { label: '★★★ Élevé', color: 'text-red-400' },
}

const FEASIBILITY_LABELS: Record<Feasibility, { label: string; color: string }> = {
  'now':          { label: '✅ Immédiate', color: 'text-emerald-400' },
  'loot-tables':  { label: '🟡 Tables loot', color: 'text-amber-400' },
  'trade-api':    { label: '🔴 API trade', color: 'text-red-400' },
  'complex':      { label: '⚫ Trop complexe', color: 'text-zinc-500' },
  'not-yet-poe2': { label: '⏳ Pas encore en jeu', color: 'text-zinc-400' },
}

function DataBadge({ label, available }: { label: string; available: boolean }) {
  return (
    <div className={`flex items-center gap-1.5 text-xs ${available ? 'text-emerald-400' : 'text-zinc-500'}`}>
      <span>{available ? '✓' : '✗'}</span>
      <span>{label}</span>
    </div>
  )
}

function StrategyCard({ s }: { s: Strategy }) {
  const risk = RISK_LABELS[s.risk]
  const feasibility = FEASIBILITY_LABELS[s.feasibility]
  const isNotYet = s.feasibility === 'not-yet-poe2'

  return (
    <div className={`rounded-lg border bg-card p-4 flex flex-col gap-3 ${isNotYet ? 'border-zinc-700/50 opacity-70' : 'border-border'}`}>
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <h4 className="text-sm font-semibold text-foreground">{s.title}</h4>
        <div className="flex items-center gap-3 flex-shrink-0 text-xs">
          <span className={risk.color}>{risk.label}</span>
          <span className="text-muted-foreground">·</span>
          <span className={feasibility.color}>{feasibility.label}</span>
        </div>
      </div>

      {s.notInPoe2 && (
        <div className="rounded bg-zinc-800/60 border border-zinc-700/50 px-3 py-2 text-xs text-zinc-400">
          ⏳ {s.notInPoe2}
        </div>
      )}

      <div className="flex items-center gap-4 text-xs">
        <div>
          <span className="text-muted-foreground">Prob. succès </span>
          <span className="font-semibold text-foreground">{s.successRate}</span>
        </div>
        <div>
          <span className="text-muted-foreground">Profit attendu </span>
          <span className="font-semibold text-amber-400">{s.expectedProfit}</span>
        </div>
      </div>

      <p className="text-xs text-muted-foreground leading-relaxed">{s.principle}</p>

      {s.formula && <Block>{s.formula}</Block>}

      {s.note && (
        <div className="rounded bg-amber-950/30 border border-amber-800/30 px-3 py-2 text-xs text-amber-300">
          ⚠️ {s.note}
        </div>
      )}

      <div className="flex flex-col gap-1">
        <p className="text-xs font-medium text-muted-foreground">Données nécessaires :</p>
        {s.dataNeeded.map((d, i) => <DataBadge key={i} label={d.label} available={d.available} />)}
      </div>
    </div>
  )
}

export function StrategiesTab() {
  const now     = STRATEGIES.filter(s => s.feasibility === 'now')
  const loot    = STRATEGIES.filter(s => s.feasibility === 'loot-tables')
  const trade   = STRATEGIES.filter(s => s.feasibility === 'trade-api')
  const notYet  = STRATEGIES.filter(s => s.feasibility === 'not-yet-poe2')

  return (
    <div className="flex flex-col gap-8 max-w-4xl">
      <div className="rounded-lg border border-border bg-secondary/20 px-4 py-3 text-xs text-muted-foreground">
        <strong className="text-foreground">Principe directeur :</strong> Plus le risque est élevé, plus le profit attendu doit être proportionnellement élevé,
        avec une probabilité de succès restant raisonnable (≥ 20%). EV négatif = ne pas jouer, même avec jackpot possible.
      </div>

      <Section title="Phase 1 — Données poe.ninja suffisantes (implémentable maintenant)">
        <div className="flex flex-col gap-3">
          {now.map(s => <StrategyCard key={s.title} s={s} />)}
        </div>
      </Section>

      <Section title="Phase 2 — Données externes nécessaires (loot tables, drop rates)">
        <p className="text-xs text-muted-foreground">
          Sources : <Code>poedb.tw/poe2</Code>, <Code>poe2wiki.net</Code>, posts empiriques reddit.
          Les loot tables peuvent être hardcodées en JSON et mises à jour par league.
        </p>
        <div className="flex flex-col gap-3">
          {loot.map(s => <StrategyCard key={s.title} s={s} />)}
        </div>
      </Section>

      <Section title="Phase 3 — API trade officielle (pathofexile.com/api/trade2)">
        <p className="text-xs text-muted-foreground">
          Nécessite une authentification OAuth GGG + gestion du rate limit (12 req/min).
          C'est la source de données la plus riche mais aussi la plus contrainte.
        </p>
        <div className="flex flex-col gap-3">
          {trade.map(s => <StrategyCard key={s.title} s={s} />)}
        </div>
      </Section>

      {notYet.length > 0 && (
        <Section title="Pas encore dans PoE2 — documenté pour quand ça arrivera">
          <p className="text-xs text-muted-foreground">
            Ces mécaniques n'existent pas encore dans Path of Exile 2 au patch 0.5.0.
            La stratégie est documentée maintenant pour pouvoir l'implémenter rapidement à leur introduction.
          </p>
          <div className="flex flex-col gap-3">
            {notYet.map(s => <StrategyCard key={s.title} s={s} />)}
          </div>
        </Section>
      )}
    </div>
  )
}
