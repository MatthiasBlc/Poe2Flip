# PoeFlip

PoeFlip aide à échanger au mieux sur le Currency Exchange de Path of Exile 2. Pour chaque objet,
l'application indique dans quelle devise le vendre ou l'acheter, d'après les échanges
**réellement exécutés** et non d'après les prix affichés.

Elle tourne sur ta machine, et son interface est en français.

![Page d'accueil de PoeFlip](docs/accueil.png)

## Ce que montre l'application

| Onglet | Contenu |
| --- | --- |
| **Accueil** | Les meilleures lignes de chaque onglet pour la dernière heure connue. |
| **Farm** | Les contenus du jeu, classés par gain mesuré par des joueurs, sinon par valeur moyenne du butin. |
| **Recettes** | Les fabrications rentables : banc de reforge, évolutions d'uniques, forge runique. |
| **Flip** | Les objets à acheter avec une monnaie et à revendre contre une autre. |
| **Vendre** | La devise qui paie le mieux un objet, comparée à celle où il s'échange le plus. |
| **Acheter** | La devise avec laquelle un objet coûte le moins cher. |
| **Valeurs** | La valeur de chaque objet et son évolution sur 24 h et 7 jours. |

Dans Vendre et Acheter, déplie un objet pour comparer toutes les devises et noter les ordres que tu
as passés en jeu.

## Installation

Il faut [Node.js](https://nodejs.org) (testé avec la version 22) et
[Docker](https://docs.docker.com/get-docker/) avec Docker Compose.

```bash
git clone https://github.com/MatthiasBlc/Poe2Flip.git
cd Poe2Flip
npm ci
npm run db:up
npm run dev
```

Ouvre ensuite <http://localhost:5173>.

Au premier lancement, l'application importe les 14 derniers jours d'échanges, ce qui prend quelques
minutes. Recharge la page une fois l'import terminé. Tant que `npm run dev` tourne, chaque nouvelle
heure est importée automatiquement.

Les fois suivantes, `npm run db:up` puis `npm run dev` suffisent. Les heures manquantes sont
rattrapées, dans la limite de 14 jours.

## Lire les chiffres

- **Les prix viennent des échanges exécutés.** Les offres affichées peuvent être fausses : elles ne
  servent qu'à estimer la file d'attente.
- **« Payé » ou « Demandé » ?** Un prix payé vient de ventes réelles, avec une petite marge de sécurité.
  Un prix demandé vient d'annonces de vendeurs (poe.ninja), seule source pour les uniques : vérifie en
  jeu avant d'acheter.
- **Un cadre en pointillés signale une donnée manquante.** Les explications sont au survol des icônes ⓘ.
- **Le gain par heure suppose que tu captes 10 % des échanges.**
- **L'or est une taxe.** Il est indiqué à part et n'est jamais déduit des gains.
- **Les gains par heure de l'onglet Farm viennent de joueurs**, relevés à la main et non vérifiés. GGG ne
  publie pas les taux de drop : la rareté est estimée d'après les quantités échangées.
- **Rien ne garantit que ton ordre sera exécuté au prix prévu.** Les écarts sont vérifiés sur
  l'historique, pas encore sur de vrais ordres.

## Commandes

| Commande | Effet |
| --- | --- |
| `npm run db:up` | Démarre la base Postgres dans Docker. |
| `npm run dev` | Lance l'interface, l'API et l'import horaire. |
| `npm run collect -- --days 30` | Importe un historique plus long (14 jours par défaut). |
| `npm run backtest -- --only venues` | Vérifie sur l'historique si les écarts signalés auraient rapporté. |
| `npm run maj` | Met à jour la taxe en or, les recettes et le butin après un patch, puis signale ce qui est périmé. |
| `npm run typecheck` | Vérifie les types du client et du serveur. |
| `npm run build` | Compile l'interface dans `dist/`. |

Le backtest accepte aussi `rank`, `spikes`, `recipes`, `loops`, `flips` et `loot`, ainsi que `--league "Nom"` pour
choisir la ligue. Après `npm run maj`, les nouvelles recettes et conditions restent à relire : la
marche à suivre est dans [le skill maj-poe2](.claude/skills/maj-poe2/SKILL.md).

## Configuration

| Variable | Valeur par défaut |
| --- | --- |
| `DATABASE_URL` | `postgres://poeflip:poeflip@127.0.0.1:5433/poeflip` |
| `PORT` (API) | `8787` |

Si tu changes `PORT`, change aussi l'adresse de l'API dans `vite.config.ts`.

## Organisation du code

- `src/` : l'interface, en React et Tailwind.
- `server/` : l'API, l'import des échanges et le backtest, en TypeScript.
- `server/sql/` : le calcul des prix et des gains.
- `server/data/` : les données de jeu. `conditions.json` et `farm-sessions.json` s'écrivent à la main.
- `archive/` : l'ancienne version de juin 2026, gardée pour mémoire.

Les règles du domaine et les décisions prises sont dans [CLAUDE.md](CLAUDE.md).

## Sources des données

- L'API publique de Grinding Gear Games : les échanges, heure par heure.
- [RePoE](https://repoe-fork.github.io) : les noms et les icônes des objets.
- [poe.ninja](https://poe.ninja) : les prix demandés des uniques.
- [poe2db](https://poe2db.tw) : la taxe en or, les recettes et le butin.

PoeFlip est un projet personnel, sans lien avec Grinding Gear Games.
