WITH half AS (SELECT min(hour) + (max(hour) - min(hour)) / 2 AS mid FROM crafts)
SELECT label AS signal, CASE WHEN hour < mid THEN '1re' ELSE '2e' END AS moitié,
       count(*)::int AS cas, count(DISTINCT input)::int AS recettes,
       100 * avg(missing::int)::float8 AS "sans échange%",
       100 * percentile_cont(0.5) WITHIN GROUP (ORDER BY expected) AS "marge prévue",
       100 * percentile_cont(0.5) WITHIN GROUP (ORDER BY m_avg) AS "constatée (moyen)",
       100 * percentile_cont(0.5) WITHIN GROUP (ORDER BY m_prudent) AS "constatée (prudent)",
       100 * percentile_cont(0.25) WITHIN GROUP (ORDER BY m_prudent) AS "1er quart (prudent)",
       100 * avg((m_prudent > 0)::int) FILTER (WHERE NOT missing)::float8 AS "gagnants%",
       percentile_cont(0.5) WITHIN GROUP (ORDER BY div_h) AS "div/h (médian)"
FROM crafts CROSS JOIN half
JOIN (VALUES (-1.0, 'toutes'), (0, 'marge > 0 %'), (0.2, 'marge > 20 %'), (0.5, 'marge > 50 %')) b(lo, label) ON expected > lo
GROUP BY lo, label, 2 ORDER BY lo, 2;
