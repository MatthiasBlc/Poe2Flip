-- S'exécute après base.sql, sur 7 jours. Quantités et valeur échangées de chaque objet, par tranche
-- de 24 h (0 = la plus récente). Prix : devise où passent le plus d'objets, comme dans values.sql.
WITH now AS (SELECT max(hour) AS h FROM e),
trades AS (
  SELECT floor(extract(epoch FROM h - e.hour) / 86400)::int AS day,
         e.from_id AS item, e.to_id AS hub, e.vol_from AS units, e.vol_to * v.dv AS div
  FROM e JOIN val v ON v.hour = e.hour AND v.id = e.to_id, now
  WHERE e.to_id IN (SELECT id FROM hubs) AND e.from_id NOT IN (SELECT id FROM hubs)
),
ref AS (
  SELECT DISTINCT ON (item) item, hub FROM (SELECT item, hub, sum(units) AS units FROM trades GROUP BY 1, 2) x
  ORDER BY item, units DESC
)
SELECT i.name, t.day, sum(t.units)::float8 AS units,
       sum(t.div) FILTER (WHERE t.hub = r.hub) / sum(t.units) FILTER (WHERE t.hub = r.hub) AS div
FROM trades t JOIN ref r USING (item) JOIN items i ON i.id = t.item
WHERE i.name IS NOT NULL
GROUP BY i.name, t.day
HAVING sum(t.units) FILTER (WHERE t.hub = r.hub) > 0
