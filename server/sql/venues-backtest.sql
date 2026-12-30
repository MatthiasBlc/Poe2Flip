-- Choix fait à l'heure h, prix constaté à h+1.
WITH cmp AS (
  SELECT s.side, s.hour, s.item, s.best <> s.usual AS switched, s.expected,
         -- gain à prix comparables, puis choix au prix prudent contre référence au prix moyen
         CASE s.side WHEN 'sell' THEN a.price_avg / b.price_avg ELSE b.price_avg / a.price_avg END - 1 AS g_avg,
         CASE s.side WHEN 'sell' THEN a.price_prudent / b.price_prudent ELSE b.price_prudent / a.price_prudent END - 1 AS g_prudent,
         CASE s.side WHEN 'sell' THEN a.price_prudent / b.price_avg ELSE b.price_avg / a.price_prudent END - 1 AS g_severe,
         (a.item IS NULL) AS missing
  FROM signals s
  LEFT JOIN venues a ON a.side = s.side AND a.item = s.item AND a.hub = s.best AND a.hour = s.hour + interval '1 hour'
  LEFT JOIN venues b ON b.side = s.side AND b.item = s.item AND b.hub = s.usual AND b.hour = s.hour + interval '1 hour'
  WHERE s.hour < (SELECT max(hour) FROM venues)
),
bands(lo, label) AS (VALUES (0.05, 'écart prévu > 5 %'), (0.2, 'écart prévu > 20 %'), (0.5, 'écart prévu > 50 %'))
SELECT CASE side WHEN 'sell' THEN 'vendre' ELSE 'acheter' END AS sens, label AS signal,
       count(*)::int AS cas, count(DISTINCT item)::int AS objets,
       100 * avg(missing::int)::float8 AS "sans échange%",
       100 * percentile_cont(0.5) WITHIN GROUP (ORDER BY g_avg) AS "gain médian (moyen)",
       100 * percentile_cont(0.5) WITHIN GROUP (ORDER BY g_prudent) AS "médian (prudent)",
       100 * percentile_cont(0.5) WITHIN GROUP (ORDER BY g_severe) AS "médian (sévère)",
       100 * percentile_cont(0.25) WITHIN GROUP (ORDER BY g_severe) AS "1er quart (sévère)",
       100 * avg((g_severe > 0)::int) FILTER (WHERE g_severe IS NOT NULL)::float8 AS "gagnants% (sévère)"
FROM cmp JOIN bands ON expected > lo
WHERE switched
GROUP BY side, lo, label ORDER BY side DESC, lo;
