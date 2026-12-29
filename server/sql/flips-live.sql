-- Flips de la dernière heure importée, plus le meilleur tour entre devises seules, pour comparaison.
SELECT f.i AS "itemId", i.name, f.pure, hb.name AS "buyHub", hc.name AS "sellHub",
       1 / f.buy AS "buyRate", f.sell AS "sellRate", f.gain, f.div_h AS "divPerHour",
       f.qty, f.stake, f.units_h AS "unitsPerHour",
       -- Offres affichées : manipulables, donc jamais utilisées pour la valeur.
       f.buy_queue + f.sell_queue AS "queueHours",
       -- Or par divine gagnée : les deux ordres, puis le change de retour.
       CASE WHEN f.div_h > 0 THEN f.qty * (i.gold_fee + f.sell * hc.gold_fee) / f.div_h END AS "goldPerDiv",
       CASE WHEN f.div_h > 0 THEN f.qty * f.sell * f.back * hb.gold_fee / f.div_h END AS "goldBackPerDiv"
FROM (
  SELECT * FROM flips
  UNION ALL
  SELECT * FROM (SELECT DISTINCT ON (hour) * FROM paths WHERE pure ORDER BY hour, gain DESC) x
) f
JOIN items i ON i.id = f.i JOIN items hb ON hb.id = f.b JOIN items hc ON hc.id = f.c
WHERE f.hour = (SELECT max(hour) FROM e)
ORDER BY f.div_h DESC
