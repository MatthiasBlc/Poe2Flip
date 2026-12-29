-- S'exécute après venues.sql. bt.recipes = JSON [[id entrée, id sortie], …].
-- Recette vue à l'heure h, comme à l'écran : 3 achats et 1 vente, chacun dans la devise
-- conseillée. On achète à h+1, on revend à h+2, dans les devises choisies à h.
CREATE TEMP TABLE crafts ON COMMIT DROP AS
SELECT b.hour, b.item AS input, s.item AS output,
       s.prudent3 / (3 * b.prudent3) - 1 AS expected,
       vb.item IS NULL OR vs.item IS NULL AS missing,
       vs.price_avg / (3 * vb.price_avg) - 1 AS m_avg,
       vs.price_prudent / (3 * vb.price_prudent) - 1 AS m_prudent,
       least(b.units3 / 9.0, s.units3 / 3.0) AS crafts_h,
       coalesce(vs.price_prudent - 3 * vb.price_prudent, 0)
         * least(vb.units / 3.0, vs.units) * current_setting('bt.share')::float8 AS div_h
FROM jsonb_array_elements(current_setting('bt.recipes')::jsonb) r
JOIN choice b ON b.side = 'buy' AND b.item = (r->>0)::int
JOIN choice s ON s.side = 'sell' AND s.item = (r->>1)::int AND s.hour = b.hour
LEFT JOIN venues vb ON vb.side = 'buy' AND vb.item = b.item AND vb.hub = b.hub AND vb.hour = b.hour + interval '1 hour'
LEFT JOIN venues vs ON vs.side = 'sell' AND vs.item = s.item AND vs.hub = s.hub AND vs.hour = b.hour + interval '2 hours'
WHERE b.hour < (SELECT max(hour) - interval '1 hour' FROM venues);
