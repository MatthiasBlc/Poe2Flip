-- État à la dernière heure importée, avec les mêmes choix que le backtest.
WITH now AS (SELECT max(hour) AS h FROM venues),
stats AS (
  SELECT side, item, hub,
         -- Valeur = échanges réels des 3 dernières heures, pondérés par les quantités.
         CASE side WHEN 'sell' THEN sum(units * price_avg) / sum(units)
                   ELSE sum(vol_div) / sum(units) END AS price,
         sum(hub_units)::float8 / sum(units) AS rate,
         sum(units)::float8 / 3 AS units_h
  FROM venues, now WHERE hour > h - interval '3 hours' GROUP BY 1, 2, 3
),
hours AS (SELECT side, item, hub, count(*)::int AS hours12 FROM venues GROUP BY 1, 2, 3),
opts AS (
  SELECT v.side, v.item, json_agg(json_build_object(
           'hubId', v.hub, 'hub', ih.name, 'price', s.price, 'prudent', v.prudent3,
           'rate', s.rate, 'unitsPerHour', s.units_h, 'hours12', hr.hours12,
           'liquid', v.hub_units3 >= 30,
           -- Offres affichées : manipulables, donc jamais utilisées pour la valeur.
           'queueHours', v.rival_stock / CASE v.side WHEN 'sell' THEN s.units_h ELSE v.hub_units3::float8 / 3 END,
           'goldPerItem', CASE v.side WHEN 'sell' THEN s.rate * ih.gold_fee ELSE ii.gold_fee END
         ) ORDER BY CASE v.side WHEN 'sell' THEN -v.prudent3 ELSE v.prudent3 END) AS options
  FROM venues3 v
  JOIN now ON v.hour = now.h
  JOIN stats s USING (side, item, hub)
  JOIN hours hr USING (side, item, hub)
  JOIN items ih ON ih.id = v.hub
  JOIN items ii ON ii.id = v.item
  GROUP BY v.side, v.item
)
SELECT o.side, o.item AS "itemId", i.name, s.best AS "bestHubId", s.usual AS "usualHubId",
       s.expected AS gain, s.div_h AS "divPerHour", o.options
FROM opts o
JOIN now ON true
JOIN items i ON i.id = o.item
JOIN signals s ON s.side = o.side AND s.item = o.item AND s.hour = now.h
ORDER BY s.div_h DESC
