# Stratégies de profit PoE2 — Pistes à explorer

**Rédigé le :** 2026-06-03  
**Principe directeur :** Plus le risque est élevé, plus le profit attendu doit être proportionnellement élevé,
avec une probabilité de succès restant raisonnable (> 20% minimum).

---

## Framework risk-adjusted

```
Score = (EV_profit × prob_succès) / (risque_capital × time_to_execute)
```

On vise des stratégies où :
- **Risque faible** → profit modeste mais quasi-certain (≥ 95% de réussite)
- **Risque moyen** → profit significatif pour une réussite ≥ 50%  
- **Risque élevé** → jackpot, mais réussite ≥ 20% sinon EV négatif

---

## Matrice des stratégies

| Stratégie | Risque | Profit attendu | Prob. succès | EV ajusté | Faisabilité |
|---|---|---|---|---|---|
| Gem quality arb | ★☆☆ | +5–15% | 99% | ✅ Fort | Immédiate |
| Trend momentum | ★★☆ | +10–50% | 60–70% | ✅ Fort | Immédiate |
| Bulk → retail | ★☆☆ | +5–20% | 95% | ✅ Fort | API trade |
| Divination cards | ★☆☆ | +5–30% | 99% | ✅ Fort | Si données |
| Fragment → boss EV | ★★☆ | +20–100% | 70% | ✅ Fort | Tables loot |
| Reliquary Key EV | ★★☆ | +10–200% | 60% | ✅ Fort | Tables loot |
| Corruption — commun | ★★★ | +50–500% | 25–40% | ✅ Moyen | Tables outcomes |
| Corruption — mirror tier | ★★★ | +1000%+ | 2–5% | ❌ EV nul | Trop risqué |
| Sniper | ★☆☆ | +10–50% | 90% | ✅ Fort | API trade RT |
| Crafting ciblé | ★★☆ | +30–200% | 40–60% | ✅ Moyen | Très complexe |

---

## 1. Gem Quality / Level Arbitrage ★☆☆

**Risque : faible — Prob. succès : ~99%**

### Principe
poe.ninja track les gems par niveau ET qualité. Un Uncut Skill Gem Level 1 acheté bas peut être revendu Level 20 (après farm) ou en quality 20 (après Gemcutter's Prisms) à prix premium.

### Calcul
```
profit_quality = prix(gem_q20) - prix(gem_q0) - 20 × prix(GCP)
profit_level   = prix(gem_lvl_max) - prix(gem_lvl1) - temps_leveling × coût_opportunité
```

### Données disponibles maintenant
- poe.ninja `UncutGems` : 42 items avec niveaux dans le detailsId
- poe.ninja `LineageSupportGems` : 74 items
- `Currency` : prix des GCPs

### Implémentation
Onglet "Gem Flips" — comparer price(level_max) vs price(level_1) pour chaque gem.  
Trier par profit net. Afficher le nombre de GCPs nécessaires et leur coût total.

---

## 2. Trend / Momentum Flips ★★☆

**Risque : moyen — Prob. succès : 60–70%**

### Principe
`sparkline.totalChange` dans les données poe.ninja donne la variation sur 7 jours.  
Un item qui monte en flèche peut encore monter. Un item qui crashe peut rebondir.

### Signaux haussiers (acheter)
- `sparkline.totalChange > +40%` sur 7 jours
- Volume en hausse simultanée → signal fiable
- Début de league → méta discovery = forte volatilité exploitable

### Signaux baissiers (vendre vite)
- `sparkline.totalChange < -30%` → ne pas tenir
- Volume qui chute → liquidité en baisse, difficile de vendre

### Risque principal
Le marché PoE2 peut crasher brutalement sur une annonce de patch (nerf d'une méca).  
Ne jamais tenir plus de 24–48h sur un item volatile.

### Implémentation
Onglet "Tendances" — items triés par variation récente avec mini sparkline.  
Seuils configurables. Badge 🔥 hausse / 🧊 baisse.

---

## 3. Divination Cards EV ★☆☆

**Risque : nul — Prob. succès : 99%**

### Principe
N cartes = 1 item récompense. Si prix_récompense > N × prix_carte → arbitrage pur.

```
profit = prix_récompense - (N × prix_carte)
```

### Statut PoE2
Divination cards non encore trackées par poe.ninja PoE2.  
À surveiller lors des prochaines leagues — dès qu'elles apparaissent, l'implémentation est triviale.

---

## 4. Reliquary Keys / Boss Invites EV ★★☆

**Risque : moyen — Prob. succès : ~60%**

### Principe
**Cryptic Key** et **Hinekora's Lock** ouvrent des zones avec loot table spécifique.  
Si EV(loot) > prix_clé → jouer la clé est rentable.

### Calcul
```
EV = Σ(prob_item_i × prix_item_i)
profit = EV - prix_clé
```

L'incertitude vient des drop rates (non publics) → EV = estimation avec intervalles.

### Données disponibles
- Prix clés : poe.ninja `Currency` ✓
- Prix uniques droppables : poe.ninja `UniqueWeapon`, `UniqueArmour` ✓
- **Loot tables** : ❌ poedb.tw, wiki, communauté
- **Drop rates** : ❌ données empiriques reddit / poedb

### Implémentation
1. Stocker les loot tables en JSON hardcodé (mise à jour manuelle par league)
2. Fetch les prix des items concernés depuis poe.ninja
3. Calculer l'EV avec fourchette basse/haute
4. Afficher : "Hinekora's Lock — coût 8500ex — EV estimé : 9200–11500ex"

### Note sur le risque
La variance est élevée : on peut ouvrir 10 clés sans jackpot.  
Le risque diminue avec le nombre d'ouvertures (loi des grands nombres).  
**Recommandation : jouer les clés uniquement si EV/coût > 1.15** (15% de marge).

---

## 5. Fragment → Boss EV ★★☆

**Risque : moyen — Prob. succès : 70%**

### Principe
Certains boss nécessitent des fragments pour être invoqués (comme Uber Pinnacle en PoE1).  
Boss drop des items rares/uniques de valeur.

```
coût_invoke = Σ(prix_fragment_i × quantité_i)
EV_boss = Σ(prob_drop_j × prix_item_j)
profit = EV_boss - coût_invoke
```

### Données disponibles
- Prix fragments : poe.ninja `Fragments` (19 items) ✓
- Prix drops : poe.ninja uniques ✓
- **Drop rates** : ❌ données communautaires

### Exemple concret à vérifier
Si "Ritualistic Reliquary Key" coûte X ex et les drops incluent des uniques à Y ex avec prob Z% :  
EV = Z% × Y - X → si positif, farmer les fragments est plus rentable que les vendre.

---

## 6. Corruption EV ★★★

**Risque : élevé — Prob. succès : 25–40% (outcomes profitables)**

### Principe
Appliquer une **Vaal Orb** (ou équivalent PoE2) corrompt l'item avec des effets aléatoires :
1. **Rien** (~40%) : item inchangé mais corrompu (souvent moins cher)
2. **Implicite corrompu** (~20–30%) : ajout d'un mod fixe, peut être très précieux
3. **Qualité modifiée** (~15%) : quality change
4. **Sockets/liens** (~15%) : modification des sockets

### Pourquoi c'est rentable
Un unique "normal" vaut 100ex. Le même avec l'implicite "+1 niveau de tous les sorts" vaut 5000ex.  
Si prob = 5%, EV = 0.05 × 5000 + 0.95 × 70 (valeur corrompue sans bon implicite) = 250 + 66 - 100 - 3 = **+213ex**.

### Critère de sélection
Ne corrompre que des items où :
1. La version "bon implicite" vaut **≥ 10×** le prix de base
2. La probability de cet implicite est **≥ 5%**
3. La valeur de la version corrompue "raté" reste ≥ **50%** du prix d'achat

### Données nécessaires
- Prix item normal + prix item corrompu par implicite : poe.ninja ✓ (filtrable)
- Tables d'outcomes corruption : ❌ poedb.tw, testing communautaire

### Risque principal
Si l'item est corrompu "en rien" mais que le marché considère les corrompus sans bon implicite comme sans valeur, on peut perdre 50–90% du capital.  
**→ Ne jamais corrompre un item sans vérifier que la version "ratée" se vend encore.**

---

## 7. Bulk → Retail Arbitrage ★☆☆

**Risque : faible — Prob. succès : 95% — Nécessite API trade**

### Principe
Les vendeurs de gros offrent des prix par unité inférieurs au marché.  
Acheter en gros, revendre à l'unité.

### Exemple
- Exalted Orbs : marché = 1 divine / 74.96 ex
- Offre bulk trouvée : 1 divine / 80 ex (6.7% de discount)
- Acheter 400 ex pour 5 divine, revendre 400 ex = 5.33 divine
- **Profit : +0.33 divine (~25ex) pour 5 divine investis = +6.7%**

Avec un capital plus élevé et plusieurs rotations par jour, c'est une stratégie régulière et stable.

### Implémentation
Nécessite l'API trade pour détecter les offres bulk sous le marché.

---

## 8. Sniper — Listings sous-évalués ★☆☆

**Risque : faible — Prob. succès : 90% — Nécessite API trade temps réel**

### Principe
Surveiller les nouvelles annonces. Quand un item apparaît à -20% ou plus du prix poe.ninja, l'acheter immédiatement et relister au prix normal.

### Signaux
- `listing_price < poe_ninja_price × 0.80` → alerte immédiate
- Plus la divergence est grande, plus c'est urgent

### Limites
- Rate limit API : ~12 req/min
- Compétition avec bots
- Certains items sont "pas chers" pour une raison (linked, corrupted, mauvais rolls)

---

## 9. Idol / Rune Combinaisons Synergiques ★★☆

**Risque : moyen — Données partiellement disponibles**

### Principe
Certains Idols ou Runes ont une synergie avec des classes/builds spécifiques.  
Quand un nouveau build devient méta, les items qui le soutiennent explosent en prix.

### Stratégie
Identifier les items associés à un build en cours de méta discovery → acheter avant que les prix explosent.

### Signal
Croiser les données de prix poe.ninja (sparkline en hausse) avec les annonces de patch/build guides.  
Très difficile à automatiser sans analyse de contenu (Youtube, streamers).

---

## Priorisation pour l'implémentation

### Phase 1 — Maintenant (données poe.ninja disponibles)
1. **Gem quality/level arb** → ajouter un onglet dédié
2. **Trend momentum** → ajouter onglet Tendances avec sparkline
3. **Reliquary Keys EV partiel** → hardcoder loot tables connues + fetch prix

### Phase 2 — Données externes (JSON statiques mis à jour par league)
4. **Fragment → Boss EV** — loot tables depuis wiki/poedb
5. **Corruption EV** — tables d'outcomes depuis poedb/communauté

### Phase 3 — API trade officielle
6. **Bulk → retail**
7. **Sniper**
8. **Cross-item arbitrage triangulaire complet**

---

## Sources de données externes

| Source | Contenu | Notes |
|---|---|---|
| poedb.tw/poe2 | Loot tables, item DB, drop rates | Principale source pour loot |
| poe2wiki.net | Mécaniques, recettes, boss | Référence officielle |
| poe.ninja/poe2/api | Prix marché, sparkline, volume | Déjà intégré |
| pathofexile.com/api/trade2 | Listings temps réel | Auth requise |
| reddit r/pathofexile2 | Drop rates empiriques, découvertes | À surveiller manuellement |
