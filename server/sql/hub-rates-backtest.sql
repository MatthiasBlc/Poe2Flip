-- S'exécute après base.sql. Change direct entre monnaies : taux affichés à l'heure h (3 h, comme
-- values.ts), puis taux prudent constaté à h+1.
SELECT extract(epoch FROM x.hour)::float8 AS hour, f.name AS "from", t.name AS "to", rate, safe, n.rate_avg * 0.75 + n.rate_worst * 0.25 AS next
FROM (
  SELECT hour, from_id, to_id, (sum(vol_to) OVER w)::float8 / (sum(vol_from) OVER w)::float8 AS rate,
         avg(rate_avg * 0.75 + rate_worst * 0.25) OVER w AS safe
  FROM e WHERE from_id IN (SELECT id FROM hubs) AND to_id IN (SELECT id FROM hubs)
  WINDOW w AS (PARTITION BY from_id, to_id ORDER BY hour RANGE '2 hours' PRECEDING)
) x
JOIN items f ON f.id = x.from_id JOIN items t ON t.id = x.to_id
LEFT JOIN e n ON n.from_id = x.from_id AND n.to_id = x.to_id AND n.hour = x.hour + interval '1 hour'
