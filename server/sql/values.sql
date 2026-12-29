-- S'exécute après base.sql, sur 7 jours. Valeur de chaque objet en divines, d'après les seuls
-- échanges réels faits dans UNE devise de référence (mélanger les devises fausserait l'évolution).
WITH now AS (SELECT max(hour) AS h FROM e),
trades AS (
  SELECT e.hour, e.from_id AS item, e.to_id AS hub, e.vol_from AS units, e.vol_to * v.dv AS div,
         e.vol_to AS hub_units
  FROM e JOIN val v ON v.hour = e.hour AND v.id = e.to_id
  WHERE e.to_id IN (SELECT id FROM hubs)
    -- Les trois devises se mesurent directement en divines.
    AND (e.from_id NOT IN (SELECT id FROM hubs) OR e.to_id = (SELECT id FROM dv))
),
-- Référence : devise où passent le plus d'objets, d'abord sur 24 h, sinon sur la semaine.
ref AS (
  SELECT DISTINCT ON (item) item, hub FROM (
    SELECT item, hub, sum(units) AS week, sum(units) FILTER (WHERE hour > h - interval '24 hours') AS day
    FROM trades, now GROUP BY 1, 2
  ) x ORDER BY item, day DESC NULLS LAST, week DESC
),
r AS (SELECT t.*, now.h, max(t.hour) OVER (PARTITION BY t.item) AS last
      FROM trades t JOIN ref USING (item, hub), now),
agg AS (
  SELECT item, hub, max(last) AS last,
         -- 3 h se terminant au dernier échange connu.
         sum(div) FILTER (WHERE hour > last - interval '3 hours')
           / sum(units) FILTER (WHERE hour > last - interval '3 hours') AS div,
         sum(div) FILTER (WHERE hour > h - interval '27 hours' AND hour <= h - interval '24 hours')
           / sum(units) FILTER (WHERE hour > h - interval '27 hours' AND hour <= h - interval '24 hours') AS div_1d,
         sum(div) FILTER (WHERE hour <= h - interval '165 hours')
           / sum(units) FILTER (WHERE hour <= h - interval '165 hours') AS div_7d
  FROM r GROUP BY item, hub
),
-- Même objet, autre devise : le prix réellement payé peut être très différent.
day AS (
  SELECT item, hub, sum(units)::float8 AS units, sum(div) / sum(units) AS div, sum(hub_units) AS hub_units
  FROM trades, now WHERE hour > h - interval '24 hours' GROUP BY 1, 2
),
volume AS (SELECT item, sum(units) AS units_day FROM day GROUP BY 1),
-- Marché le mieux payé, à partir de 10 unités de devise échangées par heure en moyenne.
top AS (SELECT DISTINCT ON (item) item, hub, div FROM day WHERE hub_units >= 240 ORDER BY item, div DESC)
SELECT i.id, i.metadata_id AS "metadataId", i.name, i.icon, h.name AS hub, a.last AS "lastHour",
       a.div, a.div_1d AS "div1d", a.div_7d AS "div7d", coalesce(v.units_day, 0) AS "unitsDay",
       ht.name AS "topHub", top.div / d.div AS "topRatio"
FROM agg a JOIN items i ON i.id = a.item JOIN items h ON h.id = a.hub LEFT JOIN volume v ON v.item = a.item
LEFT JOIN day d ON d.item = a.item AND d.hub = a.hub
LEFT JOIN top ON top.item = a.item AND top.hub <> a.hub AND top.div > d.div LEFT JOIN items ht ON ht.id = top.hub
WHERE i.name IS NOT NULL
UNION ALL
SELECT i.id, i.metadata_id, i.name, i.icon, i.name, now.h, 1, 1, 1,
       (SELECT coalesce(sum(vol_from), 0)::float8 FROM e WHERE from_id = i.id AND hour > now.h - interval '24 hours'),
       NULL, NULL
FROM items i JOIN dv ON dv.id = i.id, now
ORDER BY div DESC
