-- S'exécute après venues.sql. Ce que les conseils Vendre et Acheter affichés ces 7 derniers jours ont donné
-- ensuite : mêmes règles que venues-rank-backtest.sql, sur les 20 premiers de chaque heure, constatés à h+1.
-- Prix prudent obtenu contre prix moyen de la devise habituelle. Sans échange, le conseil est perdu.
CREATE TEMP TABLE results ON COMMIT DROP AS
WITH top AS (
  SELECT * FROM (
    SELECT *, row_number() OVER (PARTITION BY side, hour ORDER BY div_h DESC, item) AS rk
    FROM signals
    -- Mêmes filtres que l'écran (advised, src/lib/venues.ts).
    WHERE best <> usual AND expected > 0.05 AND units_h >= 10 AND div_h > 0
  ) x WHERE rk <= 20
)
-- Comme à l'écran : part gagnée à la vente, part économisée à l'achat.
SELECT s.side AS tab, s.hour,
       CASE s.side WHEN 'sell' THEN s.expected ELSE 1 - 1 / (1 + s.expected) END AS planned,
       CASE s.side WHEN 'sell' THEN a.price_prudent / b.price_avg - 1 ELSE 1 - a.price_prudent / b.price_avg END AS g,
       (SELECT max(hour) FROM venues) - interval '1 hour' AS last
FROM top s
LEFT JOIN venues a ON a.side = s.side AND a.item = s.item AND a.hub = s.best AND a.hour = s.hour + interval '1 hour'
LEFT JOIN venues b ON b.side = s.side AND b.item = s.item AND b.hub = s.usual AND b.hour = s.hour + interval '1 hour';
