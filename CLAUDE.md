# PoeFlip

Application web (interface en français), en local ou en ligne derrière un mot de passe, qui aide à échanger au mieux sur le Currency Exchange
de Path of Exile 2.

**But :** trouver des échanges réellement rentables, prouvés sur des trades exécutés et non sur les
prix de consensus de poe.ninja.

## Règles du domaine

- **L'or est une taxe, pas une devise.** Les devises sont les divine, chaos, exalted, etc., dans un
  système de troc.
- **La valeur vient des trades réellement exécutés.** Le stock listé et les prix demandés ne sont
  qu'un second regard : de fausses offres manipulent le marché. Les prix d'uniques de poe.ninja sont
  des prix demandés.
- Un même objet a des valeurs exécutées différentes selon la devise. Préciser laquelle.
- Ne rien inventer : une donnée de jeu non recoupée se signale comme telle.
- Un nouveau signal de rentabilité se vérifie au backtest avant d'être affiché.

## Commandes

```bash
npm ci
npm run db:up       # Postgres 17 dans Docker, 127.0.0.1:5433
npm run dev         # web sur 5173, API sur 8787, import horaire inclus
npm run typecheck   # client et serveur
npm run build
npm run backtest -- --only venues   # ou rank | spikes | recipes | loops | flips | hubs | loot
npm run maj         # données de jeu après un patch : suivre le skill maj-poe2
npm run fraicheur   # dit quelles données figées sont périmées, sans rien modifier
```

Il n'y a pas de tests automatisés : vérifier avec `typecheck`, le backtest pour le SQL, et l'interface.
`DATABASE_URL` et `PORT` remplacent les valeurs par défaut.

## Architecture

- `server/` : TypeScript lancé par tsx. `main.ts` (API HTTP et import), `collect.ts` (relevés GGG),
  `cleanup.ts` (efface les relevés d'une ligue terminée, 48 relevés après sa disparition et une fois la suivante lancée),
  `views.ts` (calcule toutes les vues dès l'arrivée d'un relevé), `market.ts` (exécute les fichiers SQL),
  `web.ts` (mot de passe et interface compilée), `backtest.ts`.
- `server/sql/` : le calcul. `base.sql`, puis `venues.sql`, puis `venues-live.sql` (affichage) ou
  `venues-*backtest.sql`. `venues.sql` est partagé : le modifier change l'affichage et le backtest.
- `server/data/` : `conditions.json`, `farm-sessions.json` et `boss-runs.json` s'écrivent à la main ; `uniques-catalog.json`
  et `gold-fees.json` sont générés.
- `src/` : React, Tailwind, React Query. Alias `@/` vers `src/`.
- `docker/` et `.github/workflows/deploy.yml` : mise en ligne à chaque fusion dans `master` (registre privé, Portainer,
  Traefik). Le dépôt est public : adresse, mots de passe et clés restent dans les secrets GitHub.
- `archive/2026-06/` : ancienne interface, pour mémoire. `memory/` et `docs/` datent aussi de juin
  2026 et décrivent en partie cette ancienne approche.

## Sources de données

- `web.poecdn.com/api/currency-exchange/poe2/{heure_unix}` : source principale. API publique de GGG,
  un relevé par heure terminée. Ce n'est pas un carnet d'ordres.
- `repoe-fork.github.io` : noms et icônes des objets.
- `poe.ninja` : prix demandés des uniques.
- `poe2db.tw` : taxe en or, recettes et butin.

L'API `trade2/exchange` répond 401 sans connexion : ne pas bâtir dessus.

## Décisions prises

- Postgres plutôt que SQLite.
- Matthias ne joue que dans les ligues temporaires : Standard, Hardcore et Early Access ne sont ni importées ni gardées.
- Le cœur est le choix de la bonne devise pour **un seul ordre** (vendre ou acheter). Les boucles
  d'arbitrage ont été écartées : trop coûteuses en or, ou fondées sur des pics qui disparaissent.
  Elles ne restent que dans le backtest.
- L'onglet Flip (demandé par Matthias) montre l'achat-revente d'un **objet** entre deux devises, seulement au-delà de 10 % de
  gain aux prix prudents, retour à la devise de départ compris, et hors pics de prix (`server/sql/flips.sql`). Entre
  devises seules, le backtest perd : l'onglet n'affiche que le résultat du meilleur tour, pour information.
- « Mon budget » (Flip, `src/lib/budget.ts`) en divine, chaos et exalted, réduit les quantités au lieu de masquer les grosses
  mises et reclasse par gain par heure. Il compte l'arrondi aux unités entières et le change à faire avant l'achat, et écarte
  un flip qui perdrait avec une seule unité reçue de moins. Vérifié par `--only flips` (tableau 8 bis). Réglage gardé dans le navigateur.
- Le classement se fait en divines gagnées par heure (10 % du volume), et non en pourcentage.
- Le gain en % oppose le prix retenu au prix **moyen** de la devise habituelle, jamais deux prix prudents. Les gros
  pourcentages viennent d'objets valant moins d'un chaos : vrais échanges, mais environ 0,1 div par heure. Toujours
  montrer à côté le gain en divines et la quantité à vendre.
- La devise « habituelle » est celle où s'échangent le plus d'objets, pas la plus grande valeur.
- Le classement Farm suit d'abord le gain par heure publié par des joueurs (`farm-sessions.json`, relevé à la
  main, une seule ligue), puis la valeur moyenne d'un objet de butin (`src/lib/lootIndex.ts`), où la part de
  chaque objet dans les quantités échangées remplace le taux de drop. Cette valeur ignore la monnaie brute et
  ne prédit pas le gain par heure.
- L'interrupteur « Avec les données non fiables » de Farm retire du classement les gains publiés par des joueurs et les
  estimations de fiabilité faible : il ne reste que la valeur d'un objet, d'après les ventes réelles. Allumé par défaut.
- À l'écran, l'essentiel se lit d'un coup d'œil : peu de texte, détail dans `Info`, avertissement qui change une
  décision dans `Warn`, mêmes colonnes d'un bloc à l'autre, donnée absente marquée par `Missing` (`src/components/ui.tsx`).
  Dire « Payé » / « Demandé » et « ventes », jamais « prudent » ni « échangé ».
- « Contenu ou boss ? » (`src/lib/bossRuns.ts`) compare d'abord les gains par heure : sessions publiées contre taux de
  drop de boss estimés par des joueurs × prix échangés. À défaut, il compare l'espérance de butin (rareté × prix) des
  objets de boss et du butin général, toujours en confiance faible car elle ignore le temps passé.
- Alertes (`src/lib/alerts.ts`) : notifications du navigateur, app ouverte dans un onglet. Seuil de 5 div par heure,
  une affaire n'est annoncée qu'à son apparition (12 h sans elle). Discord reporté par Matthias.
- Suivi des conseils (`server/sql/track*.sql`, `src/components/Track.tsx`) : les 20 premiers conseils de chaque heure de Flip,
  Vendre et Acheter, recalculés avec le code actuel sur 7 jours et comparés aux ventes suivantes, avec les règles du backtest.
  Une seule ligne par onglet, rien sur l'accueil : Matthias n'en veut pas si ça pollue l'app. Calculé hors de `VIEWS`,
  après la mise en service des nouveaux prix, pour ne jamais les retarder.
- Partout où une monnaie est plus avantageuse qu'une autre, le montrer avec `BetterHub` (`src/components/Price.tsx`) : vert
  pour vendre, bleu pour acheter. Objets : mêmes filtres que Vendre et Acheter (`betterHubs`). Entre divine, chaos et
  exalted : à partir de 5 % d'écart entre prix moyens (`hubChange`, vérifié par `--only hubs`) ; au prix prudent, l'écart disparaît.
- L'app fournit des données, elle n'en demande pas : pas de saisie à la main des ordres ou du stock du joueur, tant
  qu'aucune API ne permet de les lire.
- Limite connue : rien ne prouve encore que les ordres du joueur soient exécutés au prix prévu.

## Pièges

- Tout fichier de `server/data/` porte sa date (`checkedAt` ou `fetchedAt`) et, s'il en dépend, sa `league` : l'app les
  affiche en bas de page (`src/components/DataAge.tsx`) et `npm run fraicheur` les contrôle.
- L'API sert des vues calculées d'avance (`server/views.ts`) : une nouvelle vue s'ajoute à `VIEWS`, sinon l'app attend
  son calcul à l'ouverture. L'heure précédente reste servie jusqu'à ce que tout soit prêt.
  `npm run dev` redémarre quand le SQL change ; sinon, relancer l'API à la main.
- GGG ne publie aucun taux de drop : ne pas présenter le classement Farm comme un gain par heure.
