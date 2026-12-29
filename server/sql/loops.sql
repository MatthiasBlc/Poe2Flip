-- S'exécute après base.sql.
-- Boucle testée : devise b → objet i → devise c → devise b.
-- Signal lu sur l'heure h, puis une étape par heure : achat h+1, vente h+2, change h+3.
-- Rien de postérieur à h n'entre dans le signal.
CREATE TEMP TABLE loops ON COMMIT DROP AS
  SELECT e1.hour, e1.from_id AS b, e1.to_id AS i, e2.to_id AS c,
         e1.rate_avg * e2.rate_avg * e3.rate_avg - 1 AS gap_avg,
         e1.rate_worst * e2.rate_worst * e3.rate_worst - 1 AS gap_worst,
         current_setting('bt.share')::float8 * least(e1.vol_from, e2.vol_from / e1.rate_avg) AS qty_b,
         e1.rate_avg AS r1, e2.rate_avg AS r2, e3.rate_avg AS r3,
         e1.rate_worst AS w1, e2.rate_worst AS w2, e3.rate_worst AS w3,
         e1.vol_from AS buy_vol, e2.vol_from AS sell_vol, e2.rival_stock,
         -- Écart « prudent » : chaque étape au quart du chemin entre prix moyen et pire prix.
         (e1.rate_avg * 0.75 + e1.rate_worst * 0.25) * (e2.rate_avg * 0.75 + e2.rate_worst * 0.25)
           * (e3.rate_avg * 0.75 + e3.rate_worst * 0.25) - 1 AS gap_prudent,
         v.dv AS b_dv,
         -- Or par unité de b engagée : objets reçus + c reçus + b reçus.
         e1.rate_avg * gi.gold_fee + e1.rate_avg * e2.rate_avg * gc.gold_fee
           + e1.rate_avg * e2.rate_avg * e3.rate_avg * gb.gold_fee AS gold_per_b
  FROM e e1
  JOIN e e2 ON e2.hour = e1.hour AND e2.from_id = e1.to_id AND e2.to_id <> e1.from_id
  JOIN e e3 ON e3.hour = e1.hour AND e3.from_id = e2.to_id AND e3.to_id = e1.from_id
  JOIN val v ON v.hour = e1.hour AND v.id = e1.from_id
  JOIN items gb ON gb.id = e1.from_id
  JOIN items gi ON gi.id = e1.to_id
  JOIN items gc ON gc.id = e2.to_id
  WHERE e1.from_id IN (SELECT id FROM hubs) AND e2.to_id IN (SELECT id FROM hubs);
ANALYZE loops;

CREATE TEMP TABLE hist ON COMMIT DROP AS
  SELECT *,
         -- Or dépensé par divine gagnée, au prix prudent. NULL si perte ou taxe inconnue.
         CASE WHEN gap_prudent > 0 THEN gold_per_b / (gap_prudent * b_dv) END AS gold_per_div,
         count(*) OVER w3 AS n3, min(gap_avg) OVER w3 AS avg3, min(gap_worst) OVER w3 AS worst3,
         count(*) OVER w12 AS n12, min(gap_avg) OVER w12 AS avg12, min(gap_worst) OVER w12 AS worst12
  FROM loops
  WINDOW w3 AS (PARTITION BY b, i, c ORDER BY hour RANGE '2 hours' PRECEDING),
         w12 AS (PARTITION BY b, i, c ORDER BY hour RANGE '11 hours' PRECEDING);
ANALYZE hist;
