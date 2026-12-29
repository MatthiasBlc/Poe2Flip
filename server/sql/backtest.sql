-- Une seule boucle par objet et par heure, la plus rentable attendue :
-- sinon le même volume de vente serait compté plusieurs fois.
CREATE TEMP TABLE signals ON COMMIT DROP AS
WITH rules(rule, ord) AS (
  VALUES ('écart > 5 %, 1 h', 1), ('écart > 20 %, 12 h', 2), ('pire prix > 0, 3 h', 3),
         ('prudent > 0, or < 100k', 4), ('prudent > 0, or < 30k', 5),
         ('écart > 20 %, 12 h, or < 100k', 6), ('écart > 20 %, 12 h, or < 30k', 7),
         ('pire prix > 0, 3 h, or < 30k', 8)
)
  SELECT DISTINCT ON (r.ord, h.hour, h.i) r.rule, r.ord, h.*
  FROM hist h
  JOIN rules r ON CASE r.ord
    WHEN 1 THEN gap_avg > 0.05
    WHEN 2 THEN n12 = 12 AND avg12 > 0.20
    WHEN 3 THEN n3 = 3 AND worst3 > 0
    WHEN 4 THEN gold_per_div < 100000
    WHEN 5 THEN gold_per_div < 30000
    WHEN 6 THEN n12 = 12 AND avg12 > 0.20 AND gold_per_div < 100000
    WHEN 7 THEN n12 = 12 AND avg12 > 0.20 AND gold_per_div < 30000
    WHEN 8 THEN n3 = 3 AND worst3 > 0 AND gold_per_div < 30000
  END
  -- Taille minimale : au moins 1 objet acheté et 1 unité de c reçue.
  WHERE floor(floor(qty_b * r1) * r2) >= 1
  ORDER BY r.ord, h.hour, h.i, qty_b * b_dv * gap_prudent DESC;
ANALYZE signals;

CREATE TEMP TABLE exec ON COMMIT DROP AS
  SELECT s.*, x.rate_avg AS a1, x.rate_worst AS z1,
         e2.rate_avg AS a2, e2.rate_worst AS z2, e3.rate_avg AS a3, e3.rate_worst AS z3,
         -- Quantité réellement captable à l'exécution, bornée par la taille prévue.
         least(s.qty_b, current_setting('bt.share')::float8 * x.vol_from) AS q, current_setting('bt.share')::float8 * e2.vol_from AS sell_cap
  FROM signals s
  JOIN e x ON x.hour = s.hour + interval '1 hour' AND x.from_id = s.b AND x.to_id = s.i
  LEFT JOIN e e2 ON e2.hour = s.hour + interval '2 hours' AND e2.from_id = s.i AND e2.to_id = s.c
  LEFT JOIN e e3 ON e3.hour = s.hour + interval '3 hours' AND e3.from_id = s.c AND e3.to_id = s.b
  WHERE s.hour <= (SELECT max(hour) FROM e) - interval '3 hours';

-- slip = position du prix obtenu entre le prix moyen (0) et le pire prix de l'heure (1).
-- Limite connue : la taille achetée est bornée par le volume de vente de h+2, donc
-- un reliquat difficile à écouler n'est pas pénalisé.
WITH fills AS (
  SELECT rule, ord, hour, i, slip, b_dv, gb, gi, gc, p.r1, p.r2, p.r3,
         floor(least(q * p.r1, coalesce(sell_cap, q * p.r1))) AS n
  FROM exec
  CROSS JOIN LATERAL (
    SELECT (SELECT gold_fee FROM items WHERE id = b) AS gb,
           (SELECT gold_fee FROM items WHERE id = i) AS gi,
           (SELECT gold_fee FROM items WHERE id = c) AS gc
  ) g
  CROSS JOIN (VALUES (0), (0.1), (0.25), (0.5), (1)) s(slip)
  CROSS JOIN LATERAL (
    SELECT a1 + (z1 - a1) * slip AS r1, a2 + (z2 - a2) * slip AS r2, a3 + (z3 - a3) * slip AS r3
  ) p
),
trades AS (
  SELECT ord, rule, hour, slip, i IN (SELECT id FROM hubs) AS hub, i,
         -- Taxe en or sur chaque unité reçue : objets, puis devise c, puis devise b.
         n * gi + floor(n * r2) * gc AS gold_2,
         floor(floor(n * r2) * r3) * gb AS gold_3,
         n / r1 * b_dv AS cost,
         -- Invendu à h+2 = perte totale (hypothèse volontairement sévère).
         coalesce(floor(n * r2) * r3, 0) * b_dv AS proceeds
  FROM fills WHERE n >= 1
),
mid AS (SELECT min(hour) + (max(hour) - min(hour)) / 2 AS t FROM e),
sums AS (
  SELECT ord, rule, hub, slip,
         count(*) AS trades, count(DISTINCT i) AS items,
         sum(gold_2 + gold_3) FILTER (WHERE gold_2 IS NOT NULL) / nullif(greatest(sum(proceeds - cost) FILTER (WHERE gold_2 IS NOT NULL), 0), 0) / 1000 AS kgold3,
         sum(gold_2) / nullif(greatest(sum(proceeds - cost) FILTER (WHERE gold_2 IS NOT NULL), 0), 0) / 1000 AS kgold2,
         sum(proceeds - cost) / count(DISTINCT hour) AS div_h,
         100 * avg((proceeds > cost)::int)::float8 AS win,
         100 * (sum(proceeds) / sum(cost) - 1) AS ret,
         100 * (sum(proceeds) FILTER (WHERE hour < t) / sum(cost) FILTER (WHERE hour < t) - 1) AS ret1,
         100 * (sum(proceeds) FILTER (WHERE hour >= t) / sum(cost) FILTER (WHERE hour >= t) - 1) AS ret2
  FROM trades, mid GROUP BY ord, rule, hub, slip
)
SELECT CASE WHEN hub THEN 'devises' ELSE 'objets' END AS boucle, rule AS signal,
       max(trades) FILTER (WHERE slip = 0)::int AS trades,
       max(items) FILTER (WHERE slip = 0)::int AS objets,
       max(win) FILTER (WHERE slip = 0) AS "gagnants%",
       max(ret) FILTER (WHERE slip = 0) AS "moyen",
       max(ret) FILTER (WHERE slip = 0.1) AS "gliss.10",
       max(ret) FILTER (WHERE slip = 0.25) AS "gliss.25",
       max(ret) FILTER (WHERE slip = 0.5) AS "gliss.50",
       max(ret) FILTER (WHERE slip = 1) AS "pire",
       max(ret1) FILTER (WHERE slip = 0.25) AS "gl.25 moitié 1",
       max(ret2) FILTER (WHERE slip = 0.25) AS "gl.25 moitié 2",
       max(div_h) FILTER (WHERE slip = 0.25) AS "gl.25 div/h",
       max(kgold2) FILTER (WHERE slip = 0.25) AS "k or/div sans change",
       max(kgold3) FILTER (WHERE slip = 0.25) AS "k or/div avec change"
FROM sums GROUP BY hub, ord, rule ORDER BY hub, ord;
