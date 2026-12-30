-- Quel classement met en tête les ordres qui rapportent le plus ? À chaque heure, on prend
-- les 20 premiers objets de chaque classement et on constate le résultat à h+1.
-- Gain sévère : prix prudent obtenu contre prix moyen de la devise habituelle.
WITH res AS (
  SELECT s.side, s.hour, s.item, s.expected, s.div_h,
         CASE s.side WHEN 'sell' THEN a.price_prudent - b.price_avg ELSE b.price_avg - a.price_prudent END AS per_item,
         CASE s.side WHEN 'sell' THEN a.price_prudent / b.price_avg ELSE b.price_avg / a.price_prudent END - 1 AS g,
         -- Valeur, au prix habituel, de ce qu'il faut vendre ou acheter en une heure.
         b.price_avg * a.units * current_setting('bt.share')::float8 AS goods,
         a.units * current_setting('bt.share')::float8 AS qty
  FROM signals s
  LEFT JOIN venues a ON a.side = s.side AND a.item = s.item AND a.hub = s.best AND a.hour = s.hour + interval '1 hour'
  LEFT JOIN venues b ON b.side = s.side AND b.item = s.item AND b.hub = s.usual AND b.hour = s.hour + interval '1 hour'
  -- Mêmes filtres que l'écran.
  WHERE s.best <> s.usual AND s.expected > 0.05 AND s.units_h >= 10
    AND s.hour < (SELECT max(hour) FROM venues)
),
ranked AS (
  SELECT res.*, k.label,
         row_number() OVER (PARTITION BY k.label, side, hour ORDER BY k.score DESC, item) AS rk
  FROM res CROSS JOIN LATERAL (VALUES ('par %', expected), ('par div/h', div_h)) k(label, score)
  WHERE div_h > 0
)
SELECT CASE side WHEN 'sell' THEN 'vendre' ELSE 'acheter' END AS sens, label AS classement,
       CASE WHEN hour < (SELECT min(hour) + (max(hour) - min(hour)) / 2 FROM venues) THEN '1re' ELSE '2e' END AS moitié,
       count(*)::int AS cas, count(DISTINCT item)::int AS objets,
       100 * avg((per_item IS NULL)::int)::float8 AS "sans échange%",
       100 * percentile_cont(0.5) WITHIN GROUP (ORDER BY expected) AS "gain prévu%",
       100 * percentile_cont(0.5) WITHIN GROUP (ORDER BY g) AS "gain constaté%",
       percentile_cont(0.5) WITHIN GROUP (ORDER BY goods) AS "marchandise div/h",
       percentile_cont(0.5) WITHIN GROUP (ORDER BY div_h) AS "div/h prévu (médian)",
       percentile_cont(0.5) WITHIN GROUP (ORDER BY coalesce(per_item * qty, 0)) AS "div/h constaté (médian)",
       percentile_cont(0.25) WITHIN GROUP (ORDER BY coalesce(per_item * qty, 0)) AS "div/h constaté (1er quart)",
       100 * avg((coalesce(per_item, 0) > 0)::int)::float8 AS "gagnants%"
FROM ranked WHERE rk <= 20
GROUP BY side, label, 3 ORDER BY side DESC, label, 3;
