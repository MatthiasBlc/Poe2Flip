# PoeFlip

PoeFlip aide à échanger au mieux sur le Currency Exchange de Path of Exile 2. Pour chaque objet,
l'application indique dans quelle devise le vendre ou l'acheter, d'après les échanges
**réellement exécutés** et non d'après les prix affichés.

Elle tourne sur ta machine ou sur un serveur, et son interface est en français.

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

Flip, Vendre et Acheter indiquent la part de leurs conseils des 7 derniers jours qui auraient été gagnants, d'après les
ventes réelles des heures suivantes.

Dans Vendre et Acheter, déplie un objet pour comparer toutes les devises.

Le bouton « Activer les alertes » envoie une notification du navigateur quand un nouveau flip ou une nouvelle
vente rapporte au moins 5 divines par heure, ou quand les prix ne se mettent plus à jour. L'app doit rester
ouverte dans un onglet.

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

Quand une nouvelle ligue est lancée, les relevés de la précédente sont effacés de la base, environ deux
jours après sa disparition des données de GGG. Les ligues permanentes
(Standard, Hardcore, Early Access) ne sont pas importées.

Les fois suivantes, `npm run db:up` puis `npm run dev` suffisent. Les heures manquantes sont
rattrapées, dans la limite de 14 jours.

## Mise en ligne

Chaque fusion dans `master` construit l'image, l'envoie au registre privé et met à jour la stack
`poeflip` dans Portainer (`.github/workflows/deploy.yml`). Traefik s'occupe du HTTPS. Tout le site
demande un mot de passe ; le nom d'utilisateur est libre.

À faire une seule fois :

1. Faire pointer le sous-domaine vers le serveur, comme pour les autres applications.
2. Copier `docker/prod.env.example` en `.env.prod` et le remplir.
3. Envoyer ces réglages à GitHub : `gh secret set -f .env.prod -R MatthiasBlc/Poe2Flip`.
4. Lancer « Vérifie et met en ligne » depuis l'onglet Actions de GitHub, sur `master`.

La stack est créée au premier lancement (Portainer 2.19 au moins). L'import des 14 derniers jours
prend ensuite quelques minutes. Tant que les secrets manquent, rien n'est publié.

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
| `npm start` | Sert l'interface compilée et l'API ensemble, comme en ligne. |

Le backtest accepte aussi `rank`, `spikes`, `recipes`, `loops`, `flips` et `loot`, ainsi que `--league "Nom"` pour
choisir la ligue. Après `npm run maj`, les nouvelles recettes et conditions restent à relire : la
marche à suivre est dans [le skill maj-poe2](.claude/skills/maj-poe2/SKILL.md).

## Configuration

| Variable | Valeur par défaut |
| --- | --- |
| `DATABASE_URL` | `postgres://poeflip:poeflip@127.0.0.1:5433/poeflip` |
| `PORT` (API) | `8787` |
| `HOST` (API) | `127.0.0.1` |
| `APP_PASSWORD` | aucun ; obligatoire si `HOST` change, 16 caractères au moins |

Si tu changes `PORT`, change aussi l'adresse de l'API dans `vite.config.ts`.

## Organisation du code

- `src/` : l'interface, en React et Tailwind.
- `server/` : l'API, l'import des échanges et le backtest, en TypeScript.
- `server/sql/` : le calcul des prix et des gains.
- `server/data/` : les données de jeu. `conditions.json` et `farm-sessions.json` s'écrivent à la main.
- `docker/` : l'image, la stack de production et le script de mise en ligne.
- `archive/` : l'ancienne version de juin 2026, gardée pour mémoire.

Les règles du domaine et les décisions prises sont dans [CLAUDE.md](CLAUDE.md).

## Sources des données

- L'API publique de Grinding Gear Games : les échanges, heure par heure.
- [RePoE](https://repoe-fork.github.io) : les noms et les icônes des objets.
- [poe.ninja](https://poe.ninja) : les prix demandés des uniques.
- [poe2db](https://poe2db.tw) : la taxe en or, les recettes et le butin.

PoeFlip est un projet personnel, sans lien avec Grinding Gear Games.
