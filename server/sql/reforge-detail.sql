-- Recettes les plus rentables quand l'écran les affiche (marge prévue > 0).
SELECT i.name AS "3 ×", count(*)::int AS heures,
       100 * percentile_cont(0.5) WITHIN GROUP (ORDER BY m_prudent) AS "marge constatée (prudent)",
       100 * avg((m_prudent > 0)::int) FILTER (WHERE NOT missing)::float8 AS "gagnants%",
       percentile_cont(0.5) WITHIN GROUP (ORDER BY crafts_h) AS "crafts/h échangés",
       percentile_cont(0.5) WITHIN GROUP (ORDER BY div_h) AS "div/h (médian)"
FROM crafts JOIN items i ON i.id = input
WHERE expected > 0
GROUP BY i.name HAVING count(*) >= 24
ORDER BY 6 DESC LIMIT 15;
