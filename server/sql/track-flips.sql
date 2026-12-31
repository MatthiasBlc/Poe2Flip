-- S'exécute après flips.sql. Ce que les flips affichés ces 7 derniers jours ont donné ensuite :
-- mêmes règles que flips-backtest.sql, sur les 20 premiers de chaque heure.
-- Achat constaté à h+1, revente à h+2, change à h+3, au prix prudent. Sans échange, le conseil est perdu.
CREATE TEMP TABLE results ON COMMIT DROP AS
WITH top AS (
  SELECT * FROM (SELECT *, row_number() OVER (PARTITION BY hour ORDER BY div_h DESC, i) AS rk FROM flips) x WHERE rk <= 20
)
SELECT 'flip' AS tab, t.hour, t.gain AS planned, x1.prudent * x2.prudent * x3.prudent - 1 AS g,
       (SELECT max(hour) FROM e) - interval '3 hours' AS last
FROM top t
LEFT JOIN legs x1 ON x1.from_id = t.b AND x1.to_id = t.i AND x1.hour = t.hour + interval '1 hour'
LEFT JOIN legs x2 ON x2.from_id = t.i AND x2.to_id = t.c AND x2.hour = t.hour + interval '2 hours'
LEFT JOIN legs x3 ON x3.from_id = t.c AND x3.to_id = t.b AND x3.hour = t.hour + interval '3 hours';
