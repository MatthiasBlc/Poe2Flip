-- S'exécute après flips.sql. Tous les flips, avec les prix prudents constatés ensuite :
-- achat à h+1, revente à h+2, change à h+3 (« real »), et une heure plus tard s'il faut d'abord
-- changer sa monnaie (« late »). Le budget s'applique dans backtest.ts, avec le code de l'app.
SELECT extract(epoch FROM t.hour)::float8 AS hour, hb.name AS "buyHub", 1 / t.buy AS "buyRate", t.sell AS "sellRate", t.gain,
       t.div_h AS "divPerHour", t.qty, t.stake, NULL::float8 AS "goldPerDiv", NULL::float8 AS "goldBackPerDiv",
       ARRAY[1 / x1.prudent, x2.prudent, x3.prudent] AS real, ARRAY[1 / l1.prudent, l2.prudent, l3.prudent] AS late
FROM flips t JOIN items hb ON hb.id = t.b
LEFT JOIN legs x1 ON x1.from_id = t.b AND x1.to_id = t.i AND x1.hour = t.hour + interval '1 hour'
LEFT JOIN legs x2 ON x2.from_id = t.i AND x2.to_id = t.c AND x2.hour = t.hour + interval '2 hours'
LEFT JOIN legs x3 ON x3.from_id = t.c AND x3.to_id = t.b AND x3.hour = t.hour + interval '3 hours'
LEFT JOIN legs l1 ON l1.from_id = t.b AND l1.to_id = t.i AND l1.hour = t.hour + interval '2 hours'
LEFT JOIN legs l2 ON l2.from_id = t.i AND l2.to_id = t.c AND l2.hour = t.hour + interval '3 hours'
LEFT JOIN legs l3 ON l3.from_id = t.c AND l3.to_id = t.b AND l3.hour = t.hour + interval '4 hours'
WHERE t.hour <= (SELECT max(hour) FROM e) - interval '4 hours'
ORDER BY t.hour, t.div_h DESC
