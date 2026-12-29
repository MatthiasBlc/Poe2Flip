---
name: project-triangular-arbitrage
description: Key finding about triangular arbitrage in PoE2 flip finder — only one real triangle exists in poe.ninja data
metadata:
  type: project
---

Only 1 real triangular arbitrage exists in poe.ninja PoE2 data: **Divine→Exalted→Chaos→Divine at +10.51%** (7.875ex profit per divine cycled, volume 4k, confidence high).

**Why:** All non-base-currency items price their exalted and chaos pairs consistently via divine (the primary reference). The divine/exalted/chaos triangle is unique because the direct exalted↔chaos market is set independently of the divine-mediated prices.

**Why:** Adding more nodes (Mirror, Hinekora, etc.) to the triangle graph yields no new triangles — their 3 pairs always multiply to exactly 1.0.

**To find more triangles:** Would need the PoE2 official trade API (pathofexile.com/api/trade2) for actual bid/ask listings, or items that trade directly against each other beyond the 3 base currencies.

**How to apply:** Don't waste time trying to expand the triangle graph from poe.ninja data — focus energy on integrating the official trade API for richer opportunities.
