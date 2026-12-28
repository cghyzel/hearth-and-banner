/** R-266: does any people win a fair fight too often? The same kinds of company on both sides, in several line-ups.
 *  npx vite-node scripts/simulate-peoples.ts -- <battles for each pair and line-up> */
import { createBattle, type Placement } from "../src/core/battle";
import { autoResolve } from "../src/core/tactics";
import type { Folk, TypeId } from "../src/data/units";
const n = Number(process.argv.at(-1)) || 40, F: Folk[] = ["england", "scotland", "anjou", "free"];
const LINES: Record<string, TypeId[][]> = {
  mixed: [["menatarms", "spearmen", "axemen", "knights"], ["archers", "crossbows", "archers", "chaplain"]],
  levy: [["spearmen", "spearmen", "spearmen"], ["archers", "archers", "archers"]],
  foot: [["menatarms", "axemen", "axemen", "menatarms"], ["archers", "archers"]],
  horse: [["knights", "knights", "spearmen", "menatarms"], ["crossbows", "crossbows"]]
};
const place = (l: TypeId[][]): Placement[] => l.flatMap((r, row) => r.map((type, col) => ({ type, row: row as 0 | 1, col })));
const all: Record<string, [number, number]> = {};
for (const [name, l] of Object.entries(LINES)) {
  const out: Record<string, number> = {};
  for (const a of F) for (const b of F) if (a !== b)
    for (let s = 1; s <= n; s++) {
      const w = autoResolve(createBattle(place(l), place(l), {
        ford: false,
        rain: false,
        folk: { player: a, enemy: b }
      }, s * 7919), 0.8, 0.8).outcome === "win"
        ? a
        : b;
      out[w] = (out[w] ?? 0) + 1;
      (all[w] ??= [0, 0])[0]++;
    }
  console.log(name.padEnd(6), F.map((f) => `${f} ${Math.round(100 * (out[f] ?? 0) / (6 * n))}%`).join("  "));
}
console.log("all   ", F.map((f) => `${f} ${Math.round(100 * (all[f]?.[0] ?? 0) / (24 * n))}%`).join("  "));
