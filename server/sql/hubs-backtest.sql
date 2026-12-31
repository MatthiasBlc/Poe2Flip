-- S'exécute après base.sql. Changer une devise contre une autre : passer par la troisième vaut-il
-- mieux que le troc direct ? Écart vu à l'heure h sur 3 h (comme l'affichage), constaté ensuite :
-- premier ordre à h+1, second à h+2, contre le troc direct à h+1.
CREATE TEMP TABLE hub_legs ON COMMIT DROP AS
  SELECT * FROM (
    SELECT hour, from_id, to_id, rate_avg, rate_avg * 0.75 + rate_worst * 0.25 AS prudent,
           (sum(vol_to) OVER w)::float8 / (sum(vol_from) OVER w)::float8 AS rate3, count(*) OVER w AS n3
    FROM e WHERE from_id IN (SELECT id FROM hubs) AND to_id IN (SELECT id FROM hubs)
    WINDOW w AS (PARTITION BY from_id, to_id ORDER BY hour RANGE '2 hours' PRECEDING)
  ) x;
CREATE INDEX ON hub_legs (hour, from_id, to_id);
ANALYZE hub_legs;

WITH res AS (
  SELECT d.hour, d.from_id, d.to_id, m1.rate3 * m2.rate3 / d.rate3 - 1 AS seen,
         x1.rate_avg * x2.rate_avg / xd.rate_avg - 1 AS real,
         x1.prudent * x2.prudent / xd.rate_avg - 1 AS severe
  FROM hub_legs d
  JOIN hub_legs m1 ON m1.hour = d.hour AND m1.from_id = d.from_id AND m1.to_id <> d.to_id AND m1.n3 = 3
  JOIN hub_legs m2 ON m2.hour = d.hour AND m2.from_id = m1.to_id AND m2.to_id = d.to_id AND m2.n3 = 3
  JOIN hub_legs xd ON xd.hour = d.hour + interval '1 hour' AND xd.from_id = d.from_id AND xd.to_id = d.to_id
  JOIN hub_legs x1 ON x1.hour = d.hour + interval '1 hour' AND x1.from_id = m1.from_id AND x1.to_id = m1.to_id
  JOIN hub_legs x2 ON x2.hour = d.hour + interval '2 hours' AND x2.from_id = m2.from_id AND x2.to_id = m2.to_id
  WHERE d.n3 = 3
)
SELECT f.name || ' → ' || t.name AS change,
       CASE WHEN seen < 0.02 THEN '0 à 2 %' WHEN seen < 0.03 THEN '2 à 3 %' WHEN seen < 0.05 THEN '3 à 5 %'
            WHEN seen < 0.1 THEN '5 à 10 %' ELSE 'plus de 10 %' END AS "écart vu",
       count(*)::int AS cas,
       100 * percentile_cont(0.5) WITHIN GROUP (ORDER BY seen) AS "prévu%",
       100 * percentile_cont(0.5) WITHIN GROUP (ORDER BY real) AS "constaté%",
       100 * avg((real > 0)::int)::float8 AS "gagnants%",
       100 * percentile_cont(0.5) WITHIN GROUP (ORDER BY severe) AS "sévère%",
       100 * avg((severe > 0)::int)::float8 AS "gagnants sévère%"
FROM res JOIN items f ON f.id = from_id JOIN items t ON t.id = to_id
WHERE seen > 0 GROUP BY 1, 2 ORDER BY 1, min(seen)
