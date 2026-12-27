# Making a campaign map

A map is one file in `src/data/maps/`, holding one `World` (the type is at the end of `src/data/realm.ts`). `britain.ts` is the example to copy. `tests/fixtures/small-map.ts` is the smallest map that works; only the tests play on it.

1. Write the file. Give the map an `id` of its own: saves use it, so it can't change later.
2. Add it to `MAPS` in `src/data/realm.ts`. With two maps there, the choosing screen offers both.
3. Run `npx vitest run tests/maps.test.ts`. It runs `checkMap` on every map in the game and lists anything missing in plain words.
4. Check the balance: `MAP=<id> npx vite-node scripts/simulate-campaign.ts -- 1 12`. Without `MAP` it plays Britain.

| Part | What it holds |
|---|---|
| `years`, `toWin`, `hold`, `big`, `far` | How long it lasts, and how much of the map wins |
| `realms`, `provinces`, `fords`, `goods` | The land. Roads must run both ways. A good's `kind` picks its effect and picture from the eleven the game has; `by` is how strong it is |
| `start` | Silver and the first armies |
| `houses`, `loyal`, `coming` | Generals: who starts, who can't be won over, who arrives later |
| `happenings`, `dilemmas`, `chronicle`, `reigns` | What really happened, and the choices it gives |
| `envoys`, `words` | What the realms say, the title page and the endings |
| `story` | How it began, and who the sides are, shown before the choice of realm. Can be left out |
| `art` | Coastlines, where cities stand, seas and ships |

## What every map shares, for now

- Exactly three realms. The league of two against the biggest depends on it.
- The three peoples' troops, looks and ways of fighting: each realm picks one as its `folk`.
- The generals in `src/data/units.ts`. A map uses the ones it wants; new ones need a portrait and a command there.
- Weapons and building costs, which belong to the 1100s.
