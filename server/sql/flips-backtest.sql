-- Tous les flips de chaque heure h, par rang au classement div/h : achat constaté à h+1, revente à h+2, change à h+3.
-- Chaque étape au prix prudent, sauf « à mi-chemin du pire prix ».
WITH top AS (
  SELECT *, CASE WHEN rk <= 20 THEN 'objets, rangs 1 à 20' WHEN rk <= 50 THEN 'objets, rangs 21 à 50'
                 ELSE 'objets, au-delà' END AS via
  FROM (SELECT *, row_number() OVER (PARTITION BY hour ORDER BY div_h DESC, i) AS rk FROM flips) x
  UNION ALL
  SELECT *, 1, 'devises seules' FROM (SELECT DISTINCT ON (hour) * FROM paths WHERE pure ORDER BY hour, gain DESC) y
),
res AS (
  SELECT t.*,
         x1.prudent * x2.prudent * x3.prudent - 1 AS g,
         x1.prudent * l2.prudent * l3.prudent - 1 AS g_late,
         (x1.rate_avg + x1.rate_worst) / 2 * (x2.rate_avg + x2.rate_worst) / 2 * (x3.rate_avg + x3.rate_worst) / 2 - 1 AS g_half,
         least(x1.vol_to, x2.vol_from) * current_setting('bt.share')::float8 / x1.prudent * t.dv AS real_stake,
         t.qty * (gi.gold_fee + t.sell * gc.gold_fee) AS gold, t.qty * t.sell * t.back * gb.gold_fee AS gold_back
  FROM top t
  JOIN items gb ON gb.id = t.b JOIN items gi ON gi.id = t.i JOIN items gc ON gc.id = t.c
  LEFT JOIN legs x1 ON x1.from_id = t.b AND x1.to_id = t.i AND x1.hour = t.hour + interval '1 hour'
  LEFT JOIN legs x2 ON x2.from_id = t.i AND x2.to_id = t.c AND x2.hour = t.hour + interval '2 hours'
  LEFT JOIN legs x3 ON x3.from_id = t.c AND x3.to_id = t.b AND x3.hour = t.hour + interval '3 hours'
  LEFT JOIN legs l2 ON l2.from_id = t.i AND l2.to_id = t.c AND l2.hour = t.hour + interval '12 hours'
  LEFT JOIN legs l3 ON l3.from_id = t.c AND l3.to_id = t.b AND l3.hour = t.hour + interval '13 hours'
  WHERE t.hour <= (SELECT max(hour) FROM e) - interval '13 hours'
)
SELECT via, CASE WHEN hour < (SELECT min(hour) + (max(hour) - min(hour)) / 2 FROM e) THEN '1re' ELSE '2e' END AS moitié,
       count(*)::int AS cas, count(DISTINCT i)::int AS objets,
       100 * avg((g IS NULL)::int)::float8 AS "sans échange%",
       100 * percentile_cont(0.5) WITHIN GROUP (ORDER BY gain) AS "prévu%",
       100 * percentile_cont(0.5) WITHIN GROUP (ORDER BY g) AS "constaté%",
       100 * percentile_cont(0.25) WITHIN GROUP (ORDER BY g) AS "1er quart%",
       100 * avg((coalesce(g, -1) > 0)::int)::float8 AS "gagnants%",
       100 * percentile_cont(0.5) WITHIN GROUP (ORDER BY g_late) AS "revente 12 h après%",
       100 * percentile_cont(0.5) WITHIN GROUP (ORDER BY g_half) AS "mi-chemin du pire%",
       percentile_cont(0.5) WITHIN GROUP (ORDER BY stake) AS "mise div",
       percentile_cont(0.5) WITHIN GROUP (ORDER BY div_h) AS "div/h prévu",
       percentile_cont(0.5) WITHIN GROUP (ORDER BY coalesce(g * real_stake, 0)) AS "div/h constaté",
       percentile_cont(0.5) WITHIN GROUP (ORDER BY gold / nullif(greatest(div_h, 0), 0)) / 1000 AS "k or/div",
       percentile_cont(0.5) WITHIN GROUP (ORDER BY gold_back / nullif(greatest(div_h, 0), 0)) / 1000 AS "k or/div change"
FROM res GROUP BY 1, 2 ORDER BY min(rk), min(via) DESC, 2;
