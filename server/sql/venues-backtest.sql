-- Choix fait à l'heure h, prix constaté à h+1.
WITH cmp AS (
  SELECT c.side, c.hour, c.item, c.hub <> r.hub AS switched,
         CASE c.side WHEN 'sell' THEN c.prudent3 / r.prudent3 ELSE r.prudent3 / c.prudent3 END - 1 AS expected,
         -- gain à prix comparables, puis choix au prix prudent contre référence au prix moyen
         CASE c.side WHEN 'sell' THEN a.price_avg / b.price_avg ELSE b.price_avg / a.price_avg END - 1 AS g_avg,
         CASE c.side WHEN 'sell' THEN a.price_prudent / b.price_prudent ELSE b.price_prudent / a.price_prudent END - 1 AS g_prudent,
         CASE c.side WHEN 'sell' THEN a.price_prudent / b.price_avg ELSE b.price_avg / a.price_prudent END - 1 AS g_severe,
         (a.item IS NULL) AS missing
  FROM choice c JOIN ref r USING (side, hour, item)
  LEFT JOIN venues a ON a.side = c.side AND a.item = c.item AND a.hub = c.hub AND a.hour = c.hour + interval '1 hour'
  LEFT JOIN venues b ON b.side = r.side AND b.item = r.item AND b.hub = r.hub AND b.hour = r.hour + interval '1 hour'
  WHERE c.hour < (SELECT max(hour) FROM venues)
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
