---
name: maj-poe2
description: Met à jour les recettes d'évolution d'uniques, la forge runique et les tables de butin de PoeFlip après un patch ou une nouvelle ligue PoE2. À utiliser quand l'utilisateur parle de maj, patch, nouvelle ligue, nouvelles recettes ou nouveau butin.
---

# Mettre à jour les données PoE2

1. Lancer `npm run maj` (taxe en or, puis scan de poe2db, environ 1 min). Le rapport donne :
   - les changements depuis le dernier scan (`+` ajouté, `~` modifié, `-` retiré) ;
   - les notes à relire : recettes et conditions d'obtention nouvelles ou modifiées ;
   - une éventuelle nouvelle ligue. L'ajouter alors à `MECHANICS` dans `server/poe2db.ts`.
2. Pour chaque note à relire, recouper avec une deuxième source (WebSearch). poe2wiki.net et
   playerauctions.com bloquent la lecture automatique : ne pas insister, prendre une autre source.
   poe2db oublie aussi des recettes : chercher « secret unique recipe » avec le nom du patch.
3. Reporter dans `server/data/conditions.json`, seul fichier écrit à la main :
   - `evolutions` : `inputs`, `output`, `condition` (carte, boss, PNJ, étapes). Le nom doit être celui
     de poe.ninja pour avoir un prix. `anyCategory` = n'importe quel unique de cette catégorie ;
   - `lootNotes` : condition courte de drop, par unique.
   - `contents` : objet emblème, objet d'entrée (`entry`) et butin garanti (`guaranteed`) de chaque
     contenu. Un butin garanti exige deux sources ; `leagueEmblems` : objet emblème de la ligue.
   Retirer ou corriger ce que le patch a supprimé.
4. Les recettes du banc de reforge sont dans `src/lib/recipes.ts`. Le scan ne les couvre pas : relire
   les notes de patch.
5. `npm run poe2db -- --accept` marque les notes comme relues. Ne le faire qu'après les étapes 2 et 3.
6. `npm run typecheck`, puis vérifier les onglets Recettes et Farm.

Le scan refuse d'écraser le catalogue si poe2db change de structure : corriger alors les expressions
régulières de `server/poe2db.ts`. Ne rien inventer : une condition non recoupée se signale comme telle.
