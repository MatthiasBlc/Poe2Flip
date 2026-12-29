---
name: maj-poe2
description: Met à jour les données figées de PoeFlip (taxe en or, recettes, reforge, forge runique, butin, gains par heure de l'onglet Farm) après un patch ou une nouvelle ligue PoE2, ou lors du contrôle hebdomadaire. À utiliser quand l'utilisateur parle de maj, patch, nouvelle ligue, données périmées, nouvelles recettes ou nouveau butin.
---

# Mettre à jour les données PoE2

Les prix s'importent seuls chaque heure. Ce skill concerne les données livrées avec l'app, dans `server/data/`.

1. Lancer `npm run maj` (taxe en or, scan de poe2db, puis contrôle de fraîcheur, environ 1 min). Le rapport donne :
   - les changements depuis le dernier scan (`+` ajouté, `~` modifié, `-` retiré) ;
   - les notes à relire : recettes et conditions d'obtention nouvelles ou modifiées ;
   - les fichiers `PÉRIMÉ` (autre ligue ou plus de 45 jours) et les noms écrits à la main que le jeu ne connaît plus ;
   - une éventuelle nouvelle ligue : suivre alors aussi la partie « Nouvelle ligue » plus bas.
   `npm run fraicheur` refait le seul contrôle, sans rien modifier.
2. Pour chaque note à relire, recouper avec une deuxième source (WebSearch). poe2wiki.net et
   playerauctions.com bloquent la lecture automatique : ne pas insister, prendre une autre source.
   poe2db oublie aussi des recettes : chercher « secret unique recipe » avec le nom du patch.
3. Reporter dans `server/data/conditions.json`, écrit à la main :
   - `evolutions` : `inputs`, `output`, `condition` (carte, boss, PNJ, étapes). Le nom doit être celui
     de poe.ninja pour avoir un prix. `anyCategory` = n'importe quel unique de cette catégorie ;
   - `lootNotes` : condition courte de drop, par unique ;
   - `extraLoot` : butin propre à un contenu que sa page poe2db ne liste pas ;
   - `contents` : objet emblème, objet d'entrée (`entry`) et butin garanti (`guaranteed`) de chaque
     contenu. Un butin garanti exige deux sources ; `leagueEmblems` : objet emblème de la ligue.
   Retirer ou corriger ce que le patch a supprimé.
4. Relever les gains par heure des contenus (`server/data/farm-sessions.json`) et des boss
   (`server/data/boss-runs.json`) : voir les deux parties suivantes.
5. Recettes de reforge : le scan les relève. `src/lib/reforge.ts` n'affiche que les runes et les émotions
   liquides ; une nouvelle famille d'objets n'y entre qu'après avoir vérifié que son résultat n'est pas aléatoire.
6. `npm run poe2db -- --accept` marque les notes comme relues et date `conditions.json`. Ne le faire
   qu'après les étapes 2 et 3.
7. `npm run typecheck` et `npm run build`, puis vérifier les onglets Recettes et Farm si une base est disponible.

Le scan refuse d'écraser le catalogue si poe2db change de structure : corriger alors les expressions
régulières de `server/poe2db.ts`. Ne rien inventer : une condition non recoupée se signale comme telle.

## Gains par heure (farm-sessions.json)

Source : https://farmofexile.com/poe2/strategies, puis la page de chaque stratégie. Dans le conteneur cloud
`curl` est refusé pour ce site : lire avec WebFetch.

- Garder les stratégies de contenu dont le butin est compté et la ligue confirmée comme celle en cours. Écarter
  les gains « prédits » sans parties comptées et ceux des sites qui vendent de la monnaie.
- `content` reprend un nom du catalogue ; `divPerHour`, `runs` et `loot` recopient la page, sans recalcul.
- Le site recalcule ses gains selon les prix, donc ils bougent chaque jour. Ne modifier le fichier que si une stratégie
  apparaît ou disparaît, si un gain s'écarte de plus de 25 %, ou si le relevé est marqué `PÉRIMÉ`. Relever alors
  toutes les lignes et mettre `checkedAt` au jour même.
- Page illisible ou butin absent : garder l'ancienne ligne et le dire, ne jamais compléter de tête.

## Boss (boss-runs.json)

Sources : https://www.pathofkalandra.com/poe2/bosses et https://farmofexile.com/poe2/strategies/boss, puis la page de
chaque boss (`url` de la ligne), à lire avec WebFetch.

- `drops` et `uniques` : taux estimés par des joueurs, en fraction (0,05 = 5 %) ; `minutes` : une ou deux durées ;
  `entry` : objet d'entrée et quantité ; `bossLoot` : objets propres à chaque boss, par contenu.
- Mettre à jour une ligne si un taux, une durée ou l'entrée a changé sur la page. Ajouter un boss seulement si ses taux
  sont publiés. Relire toutes les lignes avant de changer `checkedAt`.

## Nouvelle ligue

1. Le scan ajoute la page de la ligue au catalogue. S'il affiche `PAGE DE LIGUE INTROUVABLE`, chercher son adresse sur
   poe2db et l'ajouter à `MECHANICS` dans `server/poe2db.ts`.
2. Lire les notes de patch officielles : contenus retirés, devenus permanents ou modifiés. Une ligue passée reste
   suivie d'office ; si son contenu a disparu du jeu, la retirer de `MECHANICS`, du catalogue (`mechanics`) et de
   `conditions.json` avant de relancer le scan.
3. Compléter `contents` et `leagueEmblems` pour la nouvelle ligue, et relire tout `conditions.json`.
4. Dans `boss-runs.json`, relire chaque boss et `bossLoot`, retirer ce qui a disparu, puis changer `league` et `checkedAt`.
   Dans `farm-sessions.json`, vider `sessions` et changer `league` et `checkedAt`. Les gains de l'ancienne ligue
   ne sont pas comparables. Remplir au fil des relevés suivants : il n'y en a presque aucun la première semaine.
5. Taxe en or et recettes de forge : le scan suffit, relire seulement les changements.

## Contrôle hebdomadaire (tâche planifiée)

1. Partir du dernier `master`. S'il y a déjà une PR de mise à jour ouverte, la compléter plutôt qu'en ouvrir une autre.
2. Suivre les étapes ci-dessus, puis `git diff -I'"(fetchedAt|checkedAt)"' --stat -- server src`. Si rien d'autre que des
   dates n'a changé, tout annuler et ne pas ouvrir de PR.
3. Sinon, ouvrir une PR qui résume les changements, les points recoupés et ceux qui ne le sont pas. Ne jamais
   fusionner soi-même, ni pousser sur `master`.
