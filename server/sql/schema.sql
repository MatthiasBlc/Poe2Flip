-- Idempotent : rejoué à chaque lancement du collecteur.
CREATE TABLE IF NOT EXISTS leagues (
  id   int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS items (
  id          int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  metadata_id text NOT NULL UNIQUE,   -- ex. Metadata/Items/Currency/CurrencyModValues
  name        text                    -- NULL tant que RePoE ne connaît pas l'objet
);

-- Une ligne par digest horaire importé ; hour = début de l'heure couverte.
CREATE TABLE IF NOT EXISTS digests (
  hour       timestamptz PRIMARY KEY,
  markets    int NOT NULL,
  fetched_at timestamptz NOT NULL DEFAULT now()
);

-- Données brutes GGG : un ratio est le couple (quantité de a, quantité de b).
CREATE TABLE IF NOT EXISTS market_hours (
  hour         timestamptz NOT NULL REFERENCES digests ON DELETE CASCADE,
  league_id    int NOT NULL REFERENCES leagues,
  a_id         int NOT NULL REFERENCES items,
  b_id         int NOT NULL REFERENCES items,
  vol_a        bigint NOT NULL,
  vol_b        bigint NOT NULL,
  stock_min_a  bigint NOT NULL,
  stock_min_b  bigint NOT NULL,
  stock_max_a  bigint NOT NULL,
  stock_max_b  bigint NOT NULL,
  ratio_low_a  bigint NOT NULL,
  ratio_low_b  bigint NOT NULL,
  ratio_high_a bigint NOT NULL,
  ratio_high_b bigint NOT NULL,
  PRIMARY KEY (league_id, hour, a_id, b_id)
);

-- Chaque marché échangé, vu dans les deux sens : on donne from_id, on reçoit to_id.
-- rate_avg   = prix moyen exécuté ; rate_worst = pire prix exécuté de l'heure.
CREATE OR REPLACE VIEW edges AS
SELECT league_id, hour, a_id AS from_id, b_id AS to_id,
       vol_a AS vol_from, vol_b AS vol_to,
       vol_b::float8 / vol_a AS rate_avg,
       least(ratio_low_b::float8 / ratio_low_a, ratio_high_b::float8 / ratio_high_a) AS rate_worst,
       stock_max_a AS rival_stock   -- vendeurs de from_id déjà en file
FROM market_hours
WHERE vol_a > 0 AND vol_b > 0 AND ratio_low_a > 0 AND ratio_high_a > 0
  AND ratio_low_b > 0 AND ratio_high_b > 0
UNION ALL
SELECT league_id, hour, b_id, a_id, vol_b, vol_a,
       vol_a::float8 / vol_b,
       least(ratio_low_a::float8 / ratio_low_b, ratio_high_a::float8 / ratio_high_b),
       stock_max_b
FROM market_hours
WHERE vol_a > 0 AND vol_b > 0 AND ratio_low_a > 0 AND ratio_high_a > 0
  AND ratio_low_b > 0 AND ratio_high_b > 0;

-- Or prélevé par unité REÇUE au Currency Exchange (source : poe2db.tw). NULL = inconnu.
ALTER TABLE items ADD COLUMN IF NOT EXISTS gold_fee int;
-- Chemin de l'image du jeu, ex. Art/2DItems/Currency/CurrencyModValues
ALTER TABLE items ADD COLUMN IF NOT EXISTS icon text;

-- Ordres réellement passés en jeu, saisis à la main : seule mesure du prix obtenu.
CREATE TABLE IF NOT EXISTS orders (
  id         int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  league_id  int NOT NULL REFERENCES leagues,
  side       text NOT NULL CHECK (side IN ('sell', 'buy')),
  item_id    int NOT NULL REFERENCES items,
  hub_id     int NOT NULL REFERENCES items,
  item_qty   int NOT NULL CHECK (item_qty > 0),
  hub_qty    int NOT NULL CHECK (hub_qty > 0),
  gold       int CHECK (gold >= 0),        -- taxe payée, jamais convertie en prix
  ref_rate   float8                        -- devise par objet, moyenne exécutée à la saisie
);

-- Sessions de farm saisies à la main : seule mesure du gain par heure, faute de taux de drop publiés.
CREATE TABLE IF NOT EXISTS farm_sessions (
  id         int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  league_id  int NOT NULL REFERENCES leagues,
  content    text NOT NULL,
  minutes    int NOT NULL CHECK (minutes > 0),
  extra_div  float8 NOT NULL DEFAULT 0 CHECK (extra_div >= 0)   -- ventes hors Currency Exchange (uniques)
);

-- qty > 0 : butin ; qty < 0 : consommé (entrées, tablettes…).
-- unit_div est figé à la saisie : un prix qui bouge plus tard ne réécrit pas le gain passé.
CREATE TABLE IF NOT EXISTS farm_session_items (
  session_id int NOT NULL REFERENCES farm_sessions ON DELETE CASCADE,
  item_id    int NOT NULL REFERENCES items,
  qty        int NOT NULL CHECK (qty <> 0),
  unit_div   float8 NOT NULL
);
CREATE INDEX IF NOT EXISTS farm_session_items_session ON farm_session_items (session_id);
