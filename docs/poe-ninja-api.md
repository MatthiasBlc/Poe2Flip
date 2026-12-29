# poe.ninja PoE2 API — Reference

**Last verified:** 2026-06-03  
**League tested:** Runes of Aldur (patch 0.5.0)

> To re-verify, run the snippet at the bottom of this file.

---

## Base URL

All PoE2 economy endpoints share the same base:

```
https://poe.ninja/poe2/api/economy/exchange/current/overview
  ?league={leagueName}
  &type={type}
```

The `league` parameter is the **display name** of the league (e.g. `Runes of Aldur`, `Standard`).  
The `type` parameter is **case-sensitive** and listed in the table below.

---

## Currency Exchange endpoints

All return the same JSON shape (see Response Shape below).

| `type` value        | poe.ninja page slug       | Display label        | Lines (Runes of Aldur) |
|---------------------|---------------------------|----------------------|------------------------|
| `Currency`          | `/currency`               | Currency             | ~48                    |
| `Fragments`         | `/fragments`              | Fragment             | ~19                    |
| `Essences`          | `/essences`               | Essence              | ~80                    |
| `Runes`             | `/runes`                  | Rune                 | ~136                   |
| `SoulCores`         | `/soul-cores`             | Soul Core            | ~34                    |
| `Ritual`            | `/omens`                  | Omen (Ritual)        | ~38                    |
| `Breach`            | `/breach-catalyst`        | Breach Catalyst      | ~26                    |
| `Delirium`          | `/liquid-emotions`        | Distilled Emotion    | ~26                    |
| `UncutGems`         | `/uncut-gems`             | Uncut Gem            | ~42                    |
| `Idols`             | `/idols`                  | Idol                 | ~28                    |
| `Expedition`        | `/expedition`             | Expedition           | ~32                    |
| `Verisium`          | `/verisium`               | Verisium             | ~22                    |
| `Abyss`             | `/abyssal-bones`          | Abyssal Bone         | ~15                    |
| `LineageSupportGems`| `/lineage-support-gems`   | Lineage Support Gem  | ~74                    |

**Types with 0 lines** (wrong names or not yet active):
`Artifact`, `Distilled`, `Catalysts`, `Omens`, `SoulCore`, `Rune`, `Essence`, `Fragment`

---

## Other endpoints

### League list
```
GET https://poe.ninja/poe2/api/data/index-state
```
Returns `{ economyLeagues: [{ name, url, displayName, hardcore, indexed }] }`  
Use `name` as the `league` parameter above.

---

## Response shape

```typescript
interface NinjaExchangeResponse {
  core: {
    items: Array<{ id: string; name: string; image: string; category: string; detailsId: string }>
    rates: Record<string, number>  // e.g. { exalted: 74.96, chaos: 24.57 }
    primary: string                // "divine" — all primaryValues are in divine orbs
    secondary: string              // "exalted"
  }
  lines: Array<{
    id: string                     // matches items[].id
    primaryValue: number           // value in divine orbs
    volumePrimaryValue: number     // trading volume in divine orbs
    maxVolumeCurrency: string      // "exalted" | "divine" | "chaos"
    maxVolumeRate: number          // items of THIS type per 1 maxVolumeCurrency
    sparkline: { totalChange: number; data: (number | null)[] }
  }>
  items: Array<{                   // item definitions for every line
    id: string
    name: string
    image: string                  // relative path — prepend https://poe.ninja
    category: string
    detailsId: string
  }>
}
```

### Key derived values

```
// Value in exalted orbs
exValue = line.primaryValue * core.rates.exalted

// Items per exalted (for flip engine)
if maxVolumeCurrency == "exalted":  itemsPerEx = maxVolumeRate
if maxVolumeCurrency == "divine":   itemsPerEx = maxVolumeRate / core.rates.exalted
if maxVolumeCurrency == "chaos":    itemsPerEx = maxVolumeRate * (core.rates.chaos / core.rates.exalted)
```

---

## ⚠️ Common mistakes

- Type names are **case-sensitive** and mostly **plural** (`Essences` not `Essence`, `Runes` not `Rune`)
- `Omen` items are under type `Ritual`, not `Omen`
- `Breach Catalysts` are under type `Breach`, not `Catalyst`
- `Distilled Emotions / Liquid Emotions` are under type `Delirium`
- `Abyssal Bones` are under type `Abyss`
- Image URLs are relative — prepend `https://poe.ninja` to get the full URL

---

## Re-verification script

Run this to update the line counts after a new league starts:

```bash
python3 << 'EOF'
import urllib.request, json, urllib.parse

LEAGUE = "Runes of Aldur"  # update this each league
TYPES = [
    "Currency", "Fragments", "Essences", "Runes", "SoulCores",
    "Ritual", "Breach", "Delirium", "UncutGems", "Idols",
    "Expedition", "Verisium", "Abyss", "LineageSupportGems",
]

for t in TYPES:
    url = f"https://poe.ninja/poe2/api/economy/exchange/current/overview?league={urllib.parse.quote(LEAGUE)}&type={t}"
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
    with urllib.request.urlopen(req, timeout=10) as r:
        d = json.load(r)
        n = len(d.get('lines', []))
        mark = "✓" if n > 0 else "·"
        print(f"  {mark} {t:25s} → {n:3d} lines")
EOF
```
