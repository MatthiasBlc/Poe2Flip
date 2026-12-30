-- S'exécute après base.sql. Compare, pour un même objet, les devises où le vendre
-- et avec lesquelles l'acheter. Tout est ramené en divines par objet.
CREATE TEMP TABLE venues ON COMMIT DROP AS
SELECT 'sell' AS side, e.hour, e.from_id AS item, e.to_id AS hub,
       e.rate_avg * v.dv AS price_avg,
       (e.rate_avg * 0.75 + e.rate_worst * 0.25) * v.dv AS price_prudent,
       e.vol_from AS units, e.vol_to * v.dv AS vol_div, e.vol_to AS hub_units, e.rival_stock
FROM e JOIN val v ON v.hour = e.hour AND v.id = e.to_id
WHERE e.to_id IN (SELECT id FROM hubs) AND e.from_id NOT IN (SELECT id FROM hubs)
UNION ALL
SELECT 'buy', e.hour, e.to_id, e.from_id,
       v.dv / e.rate_avg,
       v.dv / (e.rate_avg * 0.75 + e.rate_worst * 0.25),
       e.vol_to, e.vol_from * v.dv, e.vol_from, e.rival_stock
FROM e JOIN val v ON v.hour = e.hour AND v.id = e.from_id
WHERE e.from_id IN (SELECT id FROM hubs) AND e.to_id NOT IN (SELECT id FROM hubs);
ANALYZE venues;

-- Moyennes sur 3 h, uniquement si la paire s'est échangée à chacune des 3 heures.
CREATE TEMP TABLE venues3 ON COMMIT DROP AS
SELECT * FROM (
  SELECT *,
         count(*) OVER w AS n3,
         avg(price_prudent) OVER w AS prudent3,
         avg(price_avg) OVER w AS avg3,
         sum(units) OVER w AS units3,
         sum(hub_units) OVER w AS hub_units3
  FROM venues
  WINDOW w AS (PARTITION BY side, item, hub ORDER BY hour RANGE '2 hours' PRECEDING)
) x WHERE n3 = 3;
CREATE INDEX ON venues3 (side, hour, item);
ANALYZE venues3;

-- Devise conseillée : meilleur prix prudent parmi les marchés d'au moins 10 unités
-- de devise échangées par heure.
CREATE TEMP TABLE choice ON COMMIT DROP AS
SELECT DISTINCT ON (side, hour, item) side, hour, item, hub, prudent3, units3
FROM venues3 WHERE hub_units3 >= 30
ORDER BY side, hour, item, CASE side WHEN 'sell' THEN -prudent3 ELSE prudent3 END;

-- Devise habituelle : celle où passent le plus d'OBJETS. Surtout pas la plus grosse valeur
-- échangée : quelques échanges à prix absurde suffiraient à en faire la référence.
CREATE TEMP TABLE ref ON COMMIT DROP AS
SELECT DISTINCT ON (side, hour, item) side, hour, item, hub, prudent3, avg3, units3
FROM venues3 ORDER BY side, hour, item, units3 DESC;
ANALYZE choice; ANALYZE ref;

-- Gain attendu, partagé par l'affichage et le backtest : en proportion, et en divines
-- par heure si l'on capte bt.share des échanges de la devise conseillée. Les deux
-- opposent le prix prudent au prix MOYEN de la devise habituelle : avec deux prix prudents,
-- le pire prix d'un marché habituel agité gonflait le gain (20 % annoncés pour 8 % constatés
-- dans les 20 premières ventes).
CREATE TEMP TABLE signals ON COMMIT DROP AS
SELECT c.side, c.hour, c.item, c.hub AS best, r.hub AS usual, c.units3::float8 / 3 AS units_h,
       CASE c.side WHEN 'sell' THEN c.prudent3 / r.avg3 ELSE r.avg3 / c.prudent3 END - 1 AS expected,
       CASE c.side WHEN 'sell' THEN c.prudent3 - r.avg3 ELSE r.avg3 - c.prudent3 END
         * c.units3 / 3 * current_setting('bt.share')::float8 AS div_h
FROM choice c JOIN ref r USING (side, hour, item);
ANALYZE signals;
