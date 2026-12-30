-- S'exécute après base.sql. Flip = acheter un objet avec une devise, le revendre contre une autre.
-- Partagé par l'affichage et le backtest. Les colonnes b, i, c : devise payée, objet, devise reçue.

-- Moyennes sur 3 h, uniquement si la paire s'est échangée à chacune des 3 heures.
-- prudent = au quart du chemin entre prix moyen et pire prix de l'heure.
CREATE TEMP TABLE legs ON COMMIT DROP AS
SELECT * FROM (
  SELECT hour, from_id, to_id, rate_avg, rate_avg * 0.75 + rate_worst * 0.25 AS prudent, rate_worst,
         vol_from, vol_to, rival_stock,
         count(*) OVER w AS n3, avg(rate_avg) OVER w AS avg3,
         avg(rate_avg * 0.75 + rate_worst * 0.25) OVER w AS prudent3,
         sum(vol_from) OVER w / 3.0::float8 AS from_h, sum(vol_to) OVER w / 3.0::float8 AS to_h
  FROM e WINDOW w AS (PARTITION BY from_id, to_id ORDER BY hour RANGE '2 hours' PRECEDING)
) x;
CREATE INDEX ON legs (from_id, to_id, hour);
CREATE INDEX ON legs (hour, from_id, to_id);
ANALYZE legs;

-- Le gain compte le retour à la devise de départ, les trois étapes au prix prudent :
-- sinon un simple écart entre taux de change passerait pour un bénéfice.
CREATE TEMP TABLE paths ON COMMIT DROP AS
SELECT x.*,
       units_h * current_setting('bt.share')::float8 AS qty,
       units_h * current_setting('bt.share')::float8 / buy * dv AS stake,
       units_h * current_setting('bt.share')::float8 / buy * dv * gain AS div_h
FROM (
  SELECT e1.hour, e1.from_id AS b, e1.to_id AS i, e2.to_id AS c, v.dv,
         e1.to_id IN (SELECT id FROM hubs) AS pure,
         e1.prudent3 AS buy, e2.prudent3 AS sell, e3.prudent3 AS back,
         e1.avg3 AS buy_avg, e2.avg3 AS sell_avg,
         e1.prudent3 * e2.prudent3 * e3.prudent3 - 1 AS gain,
         least(e1.to_h, e2.from_h) AS units_h,
         e1.rival_stock / e1.from_h AS buy_queue, e2.rival_stock / e2.from_h AS sell_queue
  FROM legs e1
  JOIN legs e2 ON e2.hour = e1.hour AND e2.from_id = e1.to_id AND e2.to_id <> e1.from_id
  JOIN legs e3 ON e3.hour = e1.hour AND e3.from_id = e2.to_id AND e3.to_id = e1.from_id
  JOIN val v ON v.hour = e1.hour AND v.id = e1.from_id
  WHERE e1.from_id IN (SELECT id FROM hubs) AND e2.to_id IN (SELECT id FROM hubs)
    AND e1.n3 = 3 AND e2.n3 = 3 AND e3.n3 = 3
    -- Au moins 10 objets et 10 unités de chaque devise par heure.
    AND e1.to_h >= 10 AND e2.from_h >= 10 AND e1.from_h >= 10 AND e2.to_h >= 10
) x;
ANALYZE paths;

-- Un flip par objet et par heure : celui qui rapporte le plus à l'heure.
-- Écarté si un des deux prix est 1,5 fois plus alléchant que sa médiane des 12 h d'avant, ou sans
-- ce recul : ces pics annonçaient jusqu'à 100 % de gain pour 15 à 25 % constatés.
CREATE TEMP TABLE flips ON COMMIT DROP AS
SELECT DISTINCT ON (p.hour, p.i) p.*
FROM paths p
CROSS JOIN LATERAL (
  SELECT count(*) AS n, percentile_cont(0.5) WITHIN GROUP (ORDER BY rate_avg) AS med FROM legs l
  WHERE l.from_id = p.b AND l.to_id = p.i AND l.hour BETWEEN p.hour - interval '14 hours' AND p.hour - interval '3 hours'
) mb
CROSS JOIN LATERAL (
  SELECT count(*) AS n, percentile_cont(0.5) WITHIN GROUP (ORDER BY rate_avg) AS med FROM legs l
  WHERE l.from_id = p.i AND l.to_id = p.c AND l.hour BETWEEN p.hour - interval '14 hours' AND p.hour - interval '3 hours'
) ms
WHERE NOT p.pure AND p.gain > 0.10
  AND mb.n >= 6 AND ms.n >= 6 AND p.buy_avg < 1.5 * mb.med AND p.sell_avg < 1.5 * ms.med
ORDER BY p.hour, p.i, p.div_h DESC;
ANALYZE flips;
