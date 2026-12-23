// Plays many battles with simple habits, to spot anything that always wins (R-70).
import { type Action, type Battle, type Placement, createBattle, current, legalActions, perform, typeOf } from "../src/core/battle";
import { decide } from "../src/core/tactics";
import { choose, newJourney } from "../src/core/journey";
import { BATTLES } from "../src/data/battles";
import type { TypeId } from "../src/data/units";

type Player = (b: Battle) => Action;
const only = (kinds: string[]): Player => (b) => {
  const first = legalActions(b).find((a) => kinds.includes(a.kind));
  return first ?? { kind: "guard" };
};
export const PLAYERS: Record<string, Player> = {
  sensible: (b) => decide(b, 0.95), careless: (b) => decide(b, 0.2), attackFirst: only(["attack"]), guardOnly: only(["guard"]),
  skillFirst: (b) => { const l = legalActions(b); return l.find((a) => a.kind === "command") ?? l.find((a) => a.kind === "skill") ?? l.find((a) => a.kind === "attack") ?? { kind: "guard" }; },
};
export function play(index: number, player: Player, seed: number, line: Placement[] = BATTLES[index].suggested): Battle {
  const s = BATTLES[index];
  let b = createBattle(line, s.enemy, s.field, seed);
  while (!b.outcome) b = perform(b, current(b).side === "enemy" ? decide(b, s.wits) : player(b)).battle;
  return b;
}
const L = (f: TypeId[], k: TypeId[]): Placement[] => [f, k].flatMap((r, row) => r.map((type, col) => ({ type, row: row as 0 | 1, col })));
export const LINES: Record<string, Placement[]> = {
  allShoot: L(["aldith", "menatarms", "menatarms", "spearmen"], ["archers", "archers", "crossbows", "hild"]),
  horse: L(["knights", "knights", "wymond", "aldith"], ["spearmen", "spearmen", "chaplain", "crossbows"]),
  axes: L(["axemen", "duncan", "axemen", "axemen"], ["archers", "crossbows", "chaplain", "spearmen"]),
  best: L(["knights", "duncan", "axemen", "wymond"], ["spearmen", "crossbows", "archers", "archers"]),
  swift: L(["knights", "axemen", "menatarms", "wymond"], ["spearmen", "spearmen", "archers", "archers"]),
  spears: L(["spearmen", "aldith", "spearmen", "menatarms"], ["crossbows", "archers", "chaplain", "archers"]),
};
if (process.argv[1]?.includes("vite-node") || process.argv.some((a) => a.endsWith("simulate.ts"))) {
  const N = 150;
  const wanted = process.argv.at(-1);
  const row = (i: number, p: Player, line?: Placement[]) => {
    let w = 0, r = 0, cap = 0, turns = 0;
    for (let s = 0; s < N; s++) { const b = play(i, p, s * 31 + 7, line); w += +(b.outcome === "win"); r += b.round; turns += b.log.length;
      cap += +b.units.some((u) => u.side === "enemy" && u.gone === "captured" && typeOf(u).general); }
    return `${Math.round(w / N * 100)}% win, ${(r / N).toFixed(1)} rounds, general taken ${Math.round(cap / N * 100)}%`;
  };
  BATTLES.forEach((s, i) => {
    if (/^[1-3]$/.test(wanted!) && +wanted! !== i + 1) return;
    console.log(`\n${s.name}`);
    for (const [n, p] of Object.entries(PLAYERS)) console.log(`  ${n.padEnd(12)} ${row(i, p)}`);
    // The lines the game itself suggests after each story choice.
    const after = (index: number, flags: string[]) => {
      const j = { ...newJourney(1), index, stage: "story" as const, flags: flags.slice(0, -1) as [], battle: createBattle(s.suggested, BATTLES[index].enemy, s.field, 1) };
      j.battle.outcome = "win"; for (const u of j.battle.units) if (u.type === "duncan") u.gone = "captured";
      return choose(j, flags.at(-1) as "hild").line;
    };
    const sets = i === 1 ? [["hild"], ["horses"]] : i === 2 ? [["hild", "duncan"], ["hild", "ransom"], ["horses", "duncan"], ["horses", "ransom"]] : [];
    for (const f of sets) console.log(`  ${`after ${f.join("+")}`.padEnd(20)} ${row(i, PLAYERS.sensible, after(i - 1, f))}`);
    if (i) for (const [n, l] of Object.entries(LINES)) console.log(`  line ${n.padEnd(9)} ${row(i, PLAYERS.sensible, l)}`);
  });
}
