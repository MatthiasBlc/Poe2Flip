# Loot tables des mécaniques de ligue — PoE2 0.5 « Runes of Aldur »

**Rédigé le :** 2026-06-10
**Objectif :** base documentaire pour un futur onglet « Boss EV / Farming EV » — savoir quoi/où
farmer avec une espérance de rentabilité chiffrée, repricée en live par l'app.

---

## Limite fondamentale & couches de données

**Il n'existe AUCUNE loot table officielle avec probabilités** : les taux de drop sont côté
serveur chez GGG, absents des fichiers client. Trois couches de données se complètent :

| Couche | Source | Ce qu'elle donne | Fiabilité |
|---|---|---|---|
| **Le « quoi »** | poe2db.tw (datamining Content.ggpk), maxroll Boss Loot Cheat Sheet | Pools exhaustifs par mécanique/boss, drops garantis, tiers qualitatifs (Common→Extremely Rare) | Exacte (datamined) mais sans taux |
| **Le « combien »** | Mobalytics × discord **Prohibited Library** (compilation de runs) | Pourcentages mesurés par item et par difficulté (King in the Mists, Xesht, Simulacrum, Arbiter, Trialmaster…) | Estimations, échantillons modestes sur les items rares |
| **Le « combien ça vaut »** | Notre app : poe.ninja (exchange) + API trade2 (uniques, jewels) | Prix live de chaque sortie | Temps réel |

**Formule EV générique par rencontre :**

```
EV = Σ p(item) × prix_live(item) + drops_garantis × E[valeur]  −  coût_d'entrée_live
```

⚠️ Les guides mélangent parfois les patchs (0.2→0.5). Les points marqués (0.5) sont confirmés
pour la ligue actuelle ; vérifier en jeu avant d'investir gros.

---

## 1. Abysse

### Hors boss
- **Abyssal Bones** (catégorie ninja `Abyss` ✅ pricing live) : Gnawed (ilvl ≤ 64) / Preserved
  (endgame). Variantes par slot : Jawbone (armes/carquois), Rib (armures), Collarbone
  (bijoux/ceintures), Cranium (jewels). **Ancient Jawbone** via Abyssal Trove.
- **Omens** (catégorie `Ritual` ✅) : Abyssal Echoes, Omen of Light — surtout via le chemin
  de faction **Amanamu**.
- **Diamond Jewels « Heart of the Well »** : droppés quand des Rogue Exiles sont consumés par
  l'abysse ; très chers si double affixe. ❌ pas dans l'exchange → pricing via API trade2 search.
- Rendement rapporté (0.5) : jusqu'à **400+ div / 2 jours** ; Vessel of Kulemak : **4–5 div/h**
  en boucle de 3 min.

### Boss
- Pas de boss pinnacle abysse dédié confirmé en 0.5 dans nos sources ; les rencontres majeures
  sont le **Vessel of Kulemak** et les Abyssal Commanders.
- **Taux mesurés : non trouvés** — pas de page Prohibited Library/Mobalytics dédiée.

### EV
Hors boss presque entièrement chiffrable en live (bones + omens). Manquent : taux de drop des
jewels (estimable empiriquement par div/h des guides).

---

## 2. Rituel

### Hors boss
- (0.5) Les autels ne droppent plus **que des uniques et des omens** (filler currency retiré).
- **Omens exclusifs au Rituel** : Dextral/Sinistral Annulment, Dextral Erasure, Omen of
  Whittling — introuvables ailleurs en quantité. Catégorie ninja `Ritual` ✅ pricing live.
- Système de tribute + defer (re-roll différé des récompenses).

### Boss — The King in the Mists
- **Accès** : *An Audience with the King* — **tradeable** ✅ (coût d'entrée chiffrable en live).
- **Garanti** : 1 omen de craft par kill (parmi 17 possibles).
- Difficulté I→IV élargit la table ; **Mageblood uniquement en difficulté IV**.
- **Taux mesurés** ✅ : page Mobalytics dédiée (données Prohibited Library), par item et
  par difficulté.

### EV
**La mécanique la plus chiffrable** : coût d'invitation live + omens live + uniques via trade2
search + taux mesurés. → Premier candidat pour l'onglet Boss EV.

---

## 3. Delirium

### Hors boss
- Brouillard : **liquid emotions** (catégorie `Delirium` ✅ — et nos recettes 3:1 vérifiées
  s'appliquent), **Simulacrum splinters**. Boss de ligue 0.5 : Tangmazu.

### Capstone — Simulacrum (15 vagues, Kosis)
- **Garanti** : vague 15 (Kosis) → 1 unique exclusif au Simulacrum.
- En moyenne **~2+ uniques par run** (chance croissante avec les vagues).
- **70+ liquid emotions par run complet**.
- Uniques mesurés : **Assailum** (le plus courant), **Perfidy** (2ᵉ), **Melting Maelstrom**
  (chase item).
- **Taux mesurés** ✅ : page Mobalytics dédiée.

### EV
Très chiffrable : coût du Simulacrum (tradeable) + 70 × valeur moyenne live des émotions
+ 2 × E[valeur unique]. Synergie directe avec l'onglet Recettes (upgrade 3:1 des émotions).

---

## 4. Trial of Chaos (The Trialmaster)

> Mécanique distincte du Temple d'Atziri (voir §7) et du Trial of Sekhemas (§8).

### Hors boss
- Accès par **Inscribed Ultimatum** (tradeable) — 4, 7 ou 10 salles + arène.
- Récompenses fixes aux rounds 4/7/10 : **Soul Cores** (catégorie `SoulCores` ✅ pricing live).
- Rendement mesuré : **~3 soul cores / ultimatum, ~12/h** (4–4,5 runs/h, 14-15 min/run) ;
  baseline **~1 div/h**, 1,5–3 div/h avec de bons soul cores.

### Boss — The Trialmaster
- Arène après les 10 salles.
- **The Adorned Diamond : < 2 %** (~1 kill sur 70-80) — le drop « des centaines de divines ».
- Fate Fragments : aléatoires (les 3 nécessaires ne tombent pas en 3 runs).

### EV
Chiffrable : coût Inscribed Ultimatum live + soul cores live + jackpot Adorned ≈ 2 % × prix
trade2. Taux partiels seulement (pas de table complète mesurée).

---

## 5. Expédition

### Hors boss
- **Logbooks** (drop des monstres runiques + coffres) — tradeables ✅ (catégorie `Expedition`).
- **Artefacts** : Black Scythe / Broken Circle / Order / Sun → crafting-gambling chez
  **Rog** (armures), **Gwennen** (armes), **Tujen** (bijoux) ; **Dannig** convertit les Sun ;
  **Exotic Coinage** reroll les offres. (= gambling EV non chiffrable automatiquement,
  mais historiquement rentable.)
- (0.5) **Sagas** (Aldur's, Medved's, Vorana's, Uhtred's, Olroth's) boostent les logbooks :
  **~2+ div par Grand Expedition map**, « la mécanique la plus rentable » (100 div / 1,5 jour
  rapportés, même en maps blanches).

### Boss — Olroth, Origin of the Fall
- **Spawn : ~12,5–20 % par logbook de niveau 79+** (échantillon communautaire modeste).
- **Garanti** : 1 unique + points d'atlas Expedition.
- Table : Heroic Tragedy (Timeless Jewel), Keeper of the Arc, Olroth's Resolve, Olrovasara.

### EV
Chiffrable : prix logbook live × p(Olroth) mesuré + valeur des uniques via trade2. Le gambling
artefacts (Tujen/Gwennen) reste non chiffrable sans données de poids — piste Prohibited Library.

---

## 6. Breach

### Hors boss
- **Splinters**, **Catalysts** (catégorie `Breach` ✅ pricing live), breach rings.
- (0.5) **300 splinters → Revelatory Wombgift** (remplace l'auto-combine en Breachstone).
- **Genesis Tree** : Hiveblood (**non-tradeable**, 700–1 400/breach en T14-15) + Wombgifts →
  crafts ; **catalysts = craft le plus rentable** ; 1 458 hiveblood/wombgift = ilvl 84 garanti ;
  nœuds « birth Divine » cumulables jusqu'à 200 %.

### Boss — Xesht, We That Are One
- **Accès (0.5)** : clé obtenue en battant **Tul + Esh** dans les Sky Fortresses.
  (Ancien système ≤ 0.4 : 50/100/150 splinters selon difficulté.)
- Table par difficulté ; 1ᵉʳ kill par tier → Otherworldly Book of Knowledge (2 points atlas).
- **Taux mesurés** ✅ : page Mobalytics dédiée.

### EV
Hors boss chiffrable (catalysts/splinters live) sauf Hiveblood (non-tradeable → valoriser en
coût d'opportunité div/h). Boss : entrée non achetable → EV par rencontre plutôt que par coût.

---

## 7. Temple — Atziri's Vaal Temple (Fate of the Vaal)

### Hors boss
- **Accès construit, pas acheté** : les Vaal Beacons dans les maps donnent des **Energised
  Crystals**, qui servent à poser des Room Cards sur une grille 9×9 dans les Vaal Ruins.
  (0.5 : plus de salles posables, salles upgradables jusqu'au niveau 4 via l'arbre.)
- **Salles rentables** : Treasure Vault (+25 % rarity), Alchemy Lab T3 (**Soul Core Infuser**
  + rarity + gold), Corruption Chamber T3 (**Corruption Instiller** — corruption ciblée du gear).
- Currency de craft **Tier 3** exclusive au temple.
- Boss intermédiaire : **The Architect**. Stratégie farm documentée : core Treasure Vault +
  Alchemy Lab + Corruption Chamber, tuer l'Architect, prendre le Currency/Uniques Vault, et
  **skipper Atziri** en run de farm (la tuer déstabilise plus de salles que l'Architect seul).
- ❌ Pas de catégorie poe.ninja (`Vaal` → 0 lignes) ; les items Vaal sont en revanche dans la
  catégorie **Vaal de l'API trade2** (47 entrées) → pricing via notre scanner de spreads.

### Boss — Atziri
- Son **Medallion** ouvre **Atziri's Vault** : currency de craft T3 + **Vaal Siphoner**
  (exclusif).
- ⚠️ Un exploit de loot du temple a été corrigé en 0.5 — les chiffres de rendement antérieurs
  au fix sont à jeter.
- **Taux mesurés : non trouvés** (pas de page Prohibited Library/Mobalytics dédiée).

### EV
Entrée non tradeable (crystals farmés) → EV par run en coût d'opportunité, comme Xesht.
Sorties priçables via trade2 uniquement. Le levier réel est le choix des salles, pas le boss.

---

## 8. Trial of Sekhemas (Zarokh, the Temporal)

### Hors boss
- Accès par **Djinn Barya** (tradeable via trade2) ; système d'honneur, 1 à 4 étages.
- Récompenses : **relics** (équipables dans le Barya pour buffer les runs suivants),
  boons/afflictions, salles de loot.
- ❌ Pas de catégorie poe.ninja — pricing des baryas/relics via trade2.

### Boss — Zarokh, the Temporal
- Accessible uniquement via **Djinn Barya niveau 75+ (4 étages)**.
- **Mécanique unique en son genre** : le drop dépend de la **Unique Relic équipée** pendant
  le run — The Last Flame → **Temporalis** (le chase absolu), Burden of Leadership →
  Sekhema's Resolve, Desperate Alliance → Against the Darkness, etc.
- **Le taux de drop de chaque Unique Relic est inversement proportionnel à la valeur de
  l'unique qu'elle débloque** (Last Flame = la plus rare). Stack « rarity » + relics
  « quantity of relics » pour augmenter les drops de relics.
- Taux mesurés : pas de table complète ; guide Mobalytics Zarokh disponible.

### EV
EV en deux étages : (1) farm de relics avec baryas ordinaires, (2) gamble Zarokh = coût du
barya 75+ + valeur de la Unique Relic consommée vs E[unique débloqué]. Chiffrable via trade2
si on cure les taux de relics communautaires.

---

## Récapitulatif — faisabilité d'un onglet Boss EV

| Mécanique | Sorties hors boss priçables live | Boss | Taux mesurés | Entrée tradeable | Statut EV |
|---|---|---|---|---|---|
| Rituel | ✅ omens (`Ritual`) | King in the Mists | ✅ Mobalytics | ✅ Audience | 🟢 prêt à chiffrer |
| Delirium | ✅ émotions (`Delirium`) | Simulacrum/Kosis | ✅ Mobalytics | ✅ Simulacrum | 🟢 prêt à chiffrer |
| Trial of Chaos | ✅ soul cores (`SoulCores`) | Trialmaster | 🟡 partiels (<2% Adorned) | ✅ Inscribed Ultimatum | 🟡 chiffrable avec trous |
| Expédition | ✅ logbooks (`Expedition`) | Olroth | 🟡 spawn ~12-20% | ✅ logbook | 🟡 chiffrable avec trous |
| Breach | ✅ catalysts (`Breach`) | Xesht | ✅ Mobalytics | ❌ clé Tul+Esh | 🟡 EV/rencontre |
| Trial of Sekhemas | 🟡 relics/baryas (trade2 seulement) | Zarokh | 🟡 logique relic↔valeur | ✅ Djinn Barya 75+ | 🟡 chiffrable avec curation |
| Abysse | ✅ bones (`Abyss`) + omens | (pas de pinnacle dédié) | ❌ | — | 🔴 hors boss seulement |
| Temple (Atziri) | 🟡 items Vaal (trade2 seulement) | Atziri (skippable) | ❌ | ❌ crystals farmés | 🔴 EV/run, données manquantes |

**Ordre d'implémentation recommandé :** Rituel → Delirium → Trial of Chaos → Expédition →
Breach → Sekhemas → Abysse → Temple. Les uniques et items hors exchange (Vaal, relics, jewels)
se pricent via l'API trade2 (validée, voir `src/api/trade2.ts`), le reste via les catégories
poe.ninja déjà intégrées.

---

## Sources

- [maxroll — Boss Loot Table Cheat Sheet](https://maxroll.gg/poe2/resources/boss-loot-table-cheat-sheet) (pools qualitatifs des 7 boss pinnacle)
- [mobalytics — Drop Rates: King in the Mists](https://mobalytics.gg/poe-2/guides/drop-rates-the-king-in-the-mists) · [Xesht](https://mobalytics.gg/poe-2/guides/xesht-drop-rates) · [Simulacrum](https://mobalytics.gg/poe-2/guides/simulacrum-drop-rates) · [Arbiter](https://mobalytics.gg/poe-2/guides/arbiter-drop-rates) (taux mesurés, données Prohibited Library)
- [poe2wiki — Analysis of unique item tiers](https://www.poe2wiki.net/wiki/Guide:Analysis_of_unique_item_tiers) (poids des tiers d'uniques)
- [boostmatch — Ritual 0.5](https://boostmatch.gg/blog/poe-2/articles/poe2-050-ritual-guide-tribute-king-mists) · [Delirium 0.5](https://boostmatch.gg/blog/poe-2/articles/poe2-delirium-guide-0-5-fog-simulacrum-tangmazu) · [Genesis Tree](https://boostmatch.gg/blog/poe-2/articles/poe2-genesis-tree-wombgifts-guide)
- [aoeah — Abyss 0.5](https://www.aoeah.com/news/4616--poe-2-05-abyss-farming-guide-best-faction-tablets--atlas-tree) · [Expedition 0.5](https://www.aoeah.com/news/4619--poe-2-05-standard--grand-expedition-farm-logbooks-tablets-atlas--farm-strats) · [Breachstones 0.5](https://www.aoeah.com/news/4621--how-to-get-and-use-breachstones-in-poe-2-05)
- [maxroll — Trial of Chaos](https://maxroll.gg/poe2/resources/trial-of-chaos) · [Expedition](https://maxroll.gg/poe2/resources/expedition) · [Abyss](https://maxroll.gg/poe2/resources/abyss) · [Breach](https://maxroll.gg/poe2/resources/breach)
- [mtmmo — Olroth loot/spawn](https://www.mtmmo.com/news/2125--poe-2-olroth-guide-location-spawn-rate-drops-loot-table-and-combat-strategy) · [poecurrency — Trialmaster](https://www.poecurrency.com/news/poe-2-patch-0-4-0-one-drop-worth-hundreds-of-divines-by-trialmaster-runs)
- [mmogah — Abyss 400 div/2j](https://www.mmogah.com/news/path-of-exile-2/poe-2-05-abyss-strategy-how-players-are-making-400-divines-in-two-days) · [mmojugg — Kulemak](https://www.mmojugg.com/news/path-of-exile-2-kulemak-farming-profit-drop-rates.html)
- [aoeah — Atziri's Vaal Temple 0.5](https://www.aoeah.com/news/4609--poe-2-05-best-atziris-vaal-temple-layout--farming-guide) · [iggm — exploit temple corrigé 0.5](https://www.iggm.com/news/poe-2-patch-0-5-0-atziris-temple-loot-exploit-fixed-before-ruining-economy) · [poe-vault — Fate of the Vaal](https://www.poe-vault.com/poe2/guides/fate-of-the-vaal-league-guide)
- [maxroll — Trial of the Sekhemas](https://maxroll.gg/poe2/resources/trial-of-the-sekhemas) · [mobalytics — Zarokh](https://mobalytics.gg/poe-2/guides/zarokh) · [gamerant — Unique Relics](https://gamerant.com/path-of-exile-2-all-unique-relics-effects-sekhemas-poe2/)
