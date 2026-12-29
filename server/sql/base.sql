-- Commun au backtest et aux opportunités en direct, pour qu'un signal affiché soit
-- exactement celui qui a été testé. À exécuter dans une transaction.
-- Paramètres : bt.league, bt.share (part du volume horaire captée), bt.since (début).
-- Tables temporaires + ANALYZE plutôt que des CTE : sans statistiques, le
-- planificateur choisit des jointures imbriquées et la requête ne finit pas.

CREATE TEMP TABLE hubs ON COMMIT DROP AS
  SELECT id FROM items WHERE name IN ('Exalted Orb', 'Chaos Orb', 'Divine Orb');
CREATE TEMP TABLE dv ON COMMIT DROP AS SELECT id FROM items WHERE name = 'Divine Orb';

CREATE TEMP TABLE e ON COMMIT DROP AS
  SELECT * FROM edges
  WHERE league_id = (SELECT id FROM leagues WHERE name = current_setting('bt.league'))
    AND hour >= current_setting('bt.since')::timestamptz
    AND (from_id IN (SELECT id FROM hubs) OR to_id IN (SELECT id FROM hubs));
CREATE INDEX ON e (hour, from_id, to_id);
ANALYZE hubs; ANALYZE e;

-- Valeur en divines d'une unité de chaque devise, heure par heure.
CREATE TEMP TABLE val ON COMMIT DROP AS
  SELECT hour, from_id AS id, rate_avg AS dv FROM e
  WHERE to_id = (SELECT id FROM dv) AND from_id IN (SELECT id FROM hubs)
  UNION ALL
  SELECT DISTINCT hour, (SELECT id FROM dv), 1::float8 FROM e;
ANALYZE val;
