import { CATEGORY_LABELS } from '@/api/ninja'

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
    <pre className="rounded-lg bg-zinc-900 border border-border p-4 text-xs font-mono text-zinc-300 overflow-x-auto whitespace-pre-wrap leading-relaxed">
      {children}
    </pre>
  )
}

function Note({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-amber-500/20 bg-amber-950/20 px-4 py-3 text-xs text-amber-300 leading-relaxed">
      {children}
    </div>
  )
}

function Warn({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-red-800/30 bg-red-950/20 px-4 py-3 text-xs text-red-400 leading-relaxed">
      {children}
    </div>
  )
}

export function DocsTab() {
  return (
    <div className="flex flex-col gap-8 max-w-4xl text-sm text-muted-foreground leading-relaxed">

      {/* ── Source de données ── */}
      <Section title="Source de données — poe.ninja PoE2 API">
        <p>
          Toutes les données proviennent de <strong className="text-foreground">poe.ninja</strong>, qui agrège les annonces
          du trade board PoE2 en temps réel. L'app ne nécessite aucune authentification.
        </p>
        <p>
          Dernière vérification des endpoints : <Code>2026-06-03</Code> (league Runes of Aldur, patch 0.5.0).
        </p>
      </Section>

      {/* ── Endpoints currency exchange ── */}
      <Section title="Endpoints Currency Exchange">
        <p>Tous les types de devises utilisent le même pattern :</p>
        <Block>{`GET https://poe.ninja/poe2/api/economy/exchange/current/overview
  ?league={nom_league}
  &type={type}

// En dev, proxié via Vite : /ninja-api/poe2/api/economy/...`}</Block>

        <p>Types disponibles et leurs données actuelles :</p>
        <div className="rounded-lg border border-border overflow-hidden">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border bg-secondary/50">
                <th className="px-3 py-2 text-left font-medium text-muted-foreground">Paramètre <Code>type=</Code></th>
                <th className="px-3 py-2 text-left font-medium text-muted-foreground">Label affiché</th>
                <th className="px-3 py-2 text-left font-medium text-muted-foreground">Page poe.ninja</th>
                <th className="px-3 py-2 text-right font-medium text-muted-foreground">Lignes (~)</th>
              </tr>
            </thead>
            <tbody>
              {([
                ['Currency',           48,  'currency'],
                ['Fragments',          19,  'fragments'],
                ['Essences',           80,  'essences'],
                ['Runes',              136, 'runes'],
                ['SoulCores',          34,  'soul-cores'],
                ['Ritual',             38,  'omens'],
                ['Breach',             26,  'breach-catalyst'],
                ['Delirium',           26,  'liquid-emotions'],
                ['UncutGems',          42,  'uncut-gems'],
                ['Idols',              28,  'idols'],
                ['Expedition',         32,  'expedition'],
                ['Verisium',           22,  'verisium'],
                ['Abyss',              15,  'abyssal-bones'],
                ['LineageSupportGems', 74,  'lineage-support-gems'],
              ] as [string, number, string][]).map(([type, lines, slug]) => (
                <tr key={type} className="border-b border-border/50 hover:bg-secondary/30">
                  <td className="px-3 py-2"><Code>{type}</Code></td>
                  <td className="px-3 py-2 text-foreground">{CATEGORY_LABELS[type as keyof typeof CATEGORY_LABELS] ?? type}</td>
                  <td className="px-3 py-2 text-zinc-500">/poe2/economy/runesofaldur/{slug}</td>
                  <td className="px-3 py-2 text-right text-foreground">~{lines}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <Note>
          ⚠️ Les noms de types sont <strong>case-sensitive</strong> et <strong>pluriels</strong> (<Code>Essences</Code> et non <Code>Essence</Code>,
          <Code>Runes</Code> et non <Code>Rune</Code>). Les Omens sont sous <Code>Ritual</Code>,
          les Breach Catalysts sous <Code>Breach</Code>, les Distilled Emotions sous <Code>Delirium</Code>,
          les Abyssal Bones sous <Code>Abyss</Code>.
        </Note>
      </Section>

      {/* ── Structure de réponse ── */}
      <Section title="Structure de réponse">
        <Block>{`{
  core: {
    items: [{ id, name, image, category, detailsId }],  // devises de base seulement
    rates: { exalted: 74.96, chaos: 24.57 },            // par rapport au divine
    primary: "divine",   // toutes les primaryValue sont en divine orbs
    secondary: "exalted"
  },
  lines: [{
    id: string,                   // correspond à items[].id
    primaryValue: number,         // valeur en divine orbs
    volumePrimaryValue: number,   // volume tradé en divine orbs
    maxVolumeCurrency: string,    // "exalted" | "divine" | "chaos"
    maxVolumeRate: number,        // unités de CET item par 1 maxVolumeCurrency
    sparkline: { totalChange, data }
  }],
  items: [{                       // définitions pour TOUTES les lignes
    id, name, image,              // image = chemin relatif → préfixer https://poe.ninja
    category, detailsId
  }]
}`}</Block>

        <p>Valeurs dérivées utilisées par l'app :</p>
        <Block>{`// Valeur en exalted
exValue = line.primaryValue * core.rates.exalted

// Items par exalted (taux de marché réel)
if maxVolumeCurrency == "exalted" → itemsPerEx = maxVolumeRate
if maxVolumeCurrency == "divine"  → itemsPerEx = maxVolumeRate / core.rates.exalted
if maxVolumeCurrency == "chaos"   → itemsPerEx = maxVolumeRate * (core.rates.chaos / core.rates.exalted)`}</Block>
      </Section>

      {/* ── Endpoint detail ── */}
      <Section title="Endpoint Detail (paires directes)">
        <Block>{`GET https://poe.ninja/poe2/api/economy/exchange/current/details
  ?league={league}&type={type}&id={detailsId}

// Réponse :
{
  item: { id, name, image, ... },
  pairs: [{ id: "divine", rate: 0.01334, volumePrimaryValue: 82120 }, ...],
  // rate = valeur de CET item en termes de la devise pair
  // ex: pour Exalted Orb, pair "divine" → rate=0.01334 = 1 exalted vaut 0.01334 divine
}`}</Block>

        <p>
          Utilisé pour l'<strong className="text-foreground">arbitrage triangulaire</strong> — cet endpoint expose
          les taux de paires <em>directes</em> qui peuvent différer des taux impliqués via le divine.
        </p>
      </Section>

      {/* ── Leagues ── */}
      <Section title="Endpoint Leagues">
        <Block>{`GET https://poe.ninja/poe2/api/data/index-state
// Retourne { economyLeagues: [{ name, url, displayName, hardcore, indexed }] }
// Utiliser "name" comme paramètre league dans les autres endpoints`}</Block>
      </Section>

      {/* ── Pourquoi peu de flips ── */}
      <Section title="Pourquoi peu de flips directs ?">
        <p>
          poe.ninja expose uniquement le <strong className="text-foreground">prix consensus</strong> (médiane pondérée
          des annonces) — pas les prix bid/ask séparément. Sans spread bid/ask dans les données,
          la divergence maximale détectable est de <strong className="text-foreground">~0.4%</strong> (arrondi des
          taux entiers <Code>maxVolumeRate</Code>).
        </p>
        <p>
          L'ancienne API PoE1 de poe.ninja exposait <Code>pay.value</Code> / <Code>receive.value</Code> pour
          le spread bid/ask. Cette fonctionnalité n'existe plus dans l'API PoE2.
        </p>
      </Section>

      {/* ── Arbitrage triangulaire ── */}
      <Section title="Comment fonctionne l'arbitrage triangulaire ?">
        <p>
          Le seul triangle réel détectable via poe.ninja est <strong className="text-foreground">Divine → Exalted → Chaos → Divine</strong> à ~+10.5%.
          Il existe parce que les 3 devises de base ont chacune un marché direct indépendant,
          créant une incohérence entre leurs taux croisés.
        </p>
        <Block>{`// Taux des paires directes (endpoint /details) :
1 divine = 74.96 exalted     (paire divine/exalted, volume 82k)
1 exalted = 0.3623 chaos     (paire exalted/chaos, volume 3.6k)
1 chaos = 0.04069 divine     (paire chaos/divine, volume 6k)

// Produit du cycle :
74.96 × 0.3623 × 0.04069 = 1.1051  →  +10.51% de profit

// Route concrète avec 1 divine :
1 divine → acheter 74.96 exalted → vendre pour 27.16 chaos → vendre pour 1.105 divine`}</Block>

        <Note>
          Tous les autres items (Runes, Essences, Soul Cores…) fixent leurs prix en divine d'abord,
          puis en déduisent leurs taux exalted/chaos. Ces taux sont donc <strong>mathématiquement cohérents</strong> :
          le produit de n'importe quel triangle les impliquant vaut toujours 1.000 exactement.
        </Note>
      </Section>

      {/* ── n'importe quel item ── */}
      <Section title="N'importe quel item peut s'échanger avec n'importe quel autre">
        <p>
          En PoE2 le trade est un système de <strong className="text-foreground">barter pur</strong> : un joueur peut lister
          "je donne 5 Runes contre 1 Essence" directement, sans passer par une devise intermédiaire.
          poe.ninja ne track que les paires de chaque item contre les 3 devises de base — pas les
          paires cross-items.
        </p>
        <Warn>
          Pour détecter des triangles cross-items (ex: Rune → Essence → Soul Core → Rune), il faut
          les <strong>vrais taux de paires directes</strong> entre ces items, que seul le trade board
          expose. Avec les données poe.ninja, le taux Rune/Essence est toujours exactement
          prix_rune/prix_essence et le triangle vaut toujours 1.000.
        </Warn>
      </Section>

      {/* ── Prochaine étape : API trade officielle ── */}
      <Section title="Prochaine étape — API trade officielle PoE2">
        <p>
          L'API <Code>pathofexile.com/api/trade2</Code> expose les vraies annonces du trade board
          avec les ratios exacts demandés par chaque vendeur. C'est la seule source permettant de
          détecter des opportunités cross-items.
        </p>
        <Block>{`// Recherche d'items "qui veulent acheter X avec Y"
POST https://www.pathofexile.com/api/trade2/search/{league}
{
  "query": {
    "filters": {
      "trade_filters": {
        "filters": { "price": { "option": "chaos_equivalent" } }
      }
    },
    "have": ["divine"],   // ce que l'acheteur offre
    "want": ["exalted"]   // ce qu'il veut recevoir
  }
}
// Nécessite : cookie POESESSID (auth GGG) + rate limit strict (12 req/min)`}</Block>

        <Note>
          L'API trade n'est pas encore intégrée dans l'app. Elle nécessite une authentification OAuth
          avec le compte Path of Exile (GGG). Une fois intégrée, elle permettrait de détecter les
          annonces sous-évaluées et les opportunités cross-items en temps réel.
        </Note>
      </Section>

      {/* ── Re-vérification ── */}
      <Section title="Script de re-vérification des endpoints">
        <p>
          À relancer à chaque nouvelle league pour mettre à jour les noms de types et les volumes :
        </p>
        <Block>{`python3 << 'EOF'
import urllib.request, json, urllib.parse

LEAGUE = "Runes of Aldur"   # ← mettre à jour ici
TYPES = [
    "Currency", "Fragments", "Essences", "Runes", "SoulCores",
    "Ritual", "Breach", "Delirium", "UncutGems", "Idols",
    "Expedition", "Verisium", "Abyss", "LineageSupportGems",
]

for t in TYPES:
    url = f"https://poe.ninja/poe2/api/economy/exchange/current/overview" \\
          f"?league={urllib.parse.quote(LEAGUE)}&type={t}"
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=10) as r:
        d = json.load(r)
        n = len(d.get("lines", []))
        print(f"{'✓' if n else '·'} {t:25s} → {n:3d} lines")
EOF`}</Block>
      </Section>
    </div>
  )
}
