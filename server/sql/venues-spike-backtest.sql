-- Un prix conseillé loin de sa propre médiane annonce-t-il un faux signal ?
-- Mêmes ordres que l'écran (20 premiers par div/h), constatés à h+1.
-- ecart = prix des 3 h du signal / médiane des 12 h d'avant, compté positif dans le sens
-- qui rend l'ordre alléchant (vente trop chère, achat trop bon marché).
CREATE INDEX ON venues (side, item, hub, hour);
ANALYZE venues;
WITH top AS (
  SELECT * FROM (
    SELECT s.*, row_number() OVER (PARTITION BY side, hour ORDER BY div_h DESC, item) AS rk
    FROM signals s
    WHERE best <> usual AND expected > 0.05 AND units_h >= 10 AND div_h > 0
      AND hour < (SELECT max(hour) FROM venues)
  ) x WHERE rk <= 20
),
res AS (
  SELECT t.side, t.hour, t.item, t.div_h, m.n,
         CASE t.side WHEN 'sell' THEN v3.avg3 / m.med ELSE m.med / v3.avg3 END - 1 AS ecart,
         CASE t.side WHEN 'sell' THEN a.price_prudent / b.price_avg ELSE b.price_avg / a.price_prudent END - 1 AS g,
         CASE t.side WHEN 'sell' THEN a.price_prudent - b.price_avg ELSE b.price_avg - a.price_prudent END
           * a.units * current_setting('bt.share')::float8 AS real_div_h
  FROM top t
  JOIN venues3 v3 ON v3.side = t.side AND v3.item = t.item AND v3.hub = t.best AND v3.hour = t.hour
  CROSS JOIN LATERAL (
    SELECT count(*) AS n, percentile_cont(0.5) WITHIN GROUP (ORDER BY price_avg) AS med
    FROM venues p WHERE p.side = t.side AND p.item = t.item AND p.hub = t.best
      AND p.hour >= t.hour - interval '14 hours' AND p.hour <= t.hour - interval '3 hours'
  ) m
  LEFT JOIN venues a ON a.side = t.side AND a.item = t.item AND a.hub = t.best AND a.hour = t.hour + interval '1 hour'
  LEFT JOIN venues b ON b.side = t.side AND b.item = t.item AND b.hub = t.usual AND b.hour = t.hour + interval '1 hour'
),
banded AS (
  SELECT *, CASE WHEN n < 6 THEN '0. moins de 6 h de recul'
                 WHEN ecart < -0.2 THEN '1. sous la médiane (> 20 %)'
                 WHEN ecart < 0.2 THEN '2. normal (± 20 %)'
                 WHEN ecart < 0.5 THEN '3. +20 à 50 %'
                 WHEN ecart < 1 THEN '4. +50 à 100 %'
                 ELSE '5. plus du double' END AS band
  FROM res
)
SELECT CASE side WHEN 'sell' THEN 'vendre' ELSE 'acheter' END AS sens, band AS "prix contre médiane 12 h",
       CASE WHEN hour < (SELECT min(hour) + (max(hour) - min(hour)) / 2 FROM venues) THEN '1re' ELSE '2e' END AS moitié,
       count(*)::int AS cas, count(DISTINCT item)::int AS objets,
       100 * avg((g IS NULL)::int)::float8 AS "sans échange%",
       100 * percentile_cont(0.5) WITHIN GROUP (ORDER BY g) AS "gain médian%",
       100 * percentile_cont(0.25) WITHIN GROUP (ORDER BY g) AS "1er quart%",
       percentile_cont(0.5) WITHIN GROUP (ORDER BY div_h) AS "div/h prévu",
       percentile_cont(0.5) WITHIN GROUP (ORDER BY coalesce(real_div_h, 0)) AS "div/h constaté",
       100 * avg((coalesce(g, 0) > 0)::int)::float8 AS "gagnants%"
FROM banded GROUP BY side, band, 3 ORDER BY side DESC, band, 3;
