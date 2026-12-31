-- S'exécute après track-flips.sql ou track-venues.sql : bilan des conseils des 7 derniers jours déjà vérifiables.
SELECT tab, count(*)::int AS cases, count(DISTINCT hour)::int AS hours,
       avg((coalesce(g, -1) > 0)::int)::float8 AS won,
       avg((coalesce(g, -1) > 0)::int) FILTER (WHERE hour > last - interval '24 hours')::float8 AS "won24h",
       percentile_cont(0.5) WITHIN GROUP (ORDER BY planned) AS planned,
       -- Un conseil resté sans échange n'a rien rapporté.
       percentile_cont(0.5) WITHIN GROUP (ORDER BY coalesce(g, 0)) AS actual
FROM results WHERE hour > last - interval '168 hours' AND hour <= last GROUP BY tab
