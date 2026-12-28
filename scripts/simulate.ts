// Plays many battles with simple habits, to spot anything that always wins (R-70).
import { type Action, type Battle, type Placement, createBattle, current, legalActions, perform } from "../src/core/battle";
import { decide } from "../src/core/tactics";
import {
  scenario, startAt, width, arrange, choose, begin, captured, hire, improve, kitCost, newJourney, next, refillAll, scene,
  type Journey, type Kit
} from "../src/core/journey";
import { BATTLES } from "../src/data/battles";
import { UNITS, type TypeId } from "../src/data/units";

type Player = (b: Battle) => Action;
const only = (kinds: string[]): Player => (b) => {
  const first = legalActions(b).find((a) => kinds.includes(a.kind));
  return first ?? { kind: "guard" };
};
export const PLAYERS: Record<string, Player> = {
  sensible: (b) => decide(b, 0.95), careless: (b) => decide(b, 0.2), attackFirst: only(["attack"]), guardOnly: only(["guard"]),
  skillFirst: (b) => {
    const l = legalActions(b);
    return l.find((a) => a.kind === "command") ?? l.find((a) => a.kind === "skill") ?? l.find((a) => a.kind === "attack") ?? { kind: "guard" };
  },
};
/** An ordinary army for each battle, for tests that need a fixed one. */
const at = (row: 0 | 1, ...l: (TypeId | null)[]): Placement[] => l.flatMap((type, col) => (type ? [{ type, row, col }] : []));
export const USUAL: Placement[][] = [
  [...at(0, "menatarms", "aldith", "wymond", "spearmen"), ...at(1, null, "archers")],
  [...at(0, "menatarms", "aldith", "spearmen", "spearmen"), ...at(1, null, "hild", "archers")].map((p) => ({ ...p, troops: 85 })),
  [...at(0, "menatarms", "aldith", "spearmen", "spearmen"), ...at(1, "archers", "hild", "archers", "crossbows")],
];
export function play(index: number, player: Player, seed: number, line: Placement[] = USUAL[index]): Battle {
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

// ---- Whole campaigns, by spending habit (R-87) ----
type Habit = (j: Journey) => Journey;
const tryTo = (f: () => Journey, j: Journey) => { try { return f(); } catch { return j; } };
const hireAll = (want: TypeId[], most = 9): Habit => (j) => {
  let left = most;
  for (const t of want) if (left > 0) { const k = tryTo(() => hire(j, t), j); if (k !== j) left--; j = k; }
  return j;
};
const kitOut = (kits: Kit[]): Habit => (j) => {
  const lined = new Set(arrange(j.army, undefined, width(j)).map((p) => p.id));
  for (let level = 0; level < 2; level++) for (const c of j.army) for (const kit of kits) {
    const now = j.army.find((x) => x.id === c.id)!;
    if (lined.has(c.id) && c.type !== "chaplain" && now[kit] === level && kitCost(now, kit, j)! <= j.silver) j = improve(j, c.id, kit);
  }
  return j;
};
const chain = (...h: Habit[]): Habit => (j) => h.reduce((k, f) => f(k), j);
const BODIES: TypeId[] = ["spearmen", "archers", "menatarms", "spearmen", "archers", "crossbows", "axemen"];
export const HABITS: Record<string, Habit> = {
  miser: (j) => j, "refill only": refillAll,
  "hire first": chain(hireAll(BODIES), refillAll, kitOut(["arms", "armour"])),
  "refill, hire": chain(refillAll, hireAll(BODIES), kitOut(["arms", "armour"])),
  "arms first": chain(refillAll, kitOut(["arms"]), hireAll(BODIES)),
  "armour first": chain(refillAll, kitOut(["armour"]), hireAll(BODIES)),
  "arms+armour": chain(refillAll, kitOut(["arms", "armour"]), hireAll(BODIES)),
  "one hire, then arms": chain(refillAll, hireAll(BODIES, 1), kitOut(["arms", "armour"]), hireAll(BODIES)),
  targeted: chain(refillAll, hireAll(BODIES, 1), (j) => {
    // Armour for whoever takes the blows, arms for whoever shoots.
    for (const p of arrange(j.army, undefined, width(j))) if (p.type !== "chaplain")
      j = tryTo(() => improve(j, p.id!, UNITS[p.type].reach === "ranged" ? "arms" : "armour"), j);
    return j;
  }, hireAll(BODIES), kitOut(["arms", "armour"])),
  guns: chain(refillAll, hireAll(["handgunners", "cannon", "handgunners", ...BODIES]), kitOut(["arms", "armour"])),
  bows: chain(refillAll, hireAll(["longbowmen", "longbowmen", "billmen", ...BODIES]), kitOut(["arms", "armour"])),
  mixed: chain(refillAll, hireAll(["billmen", "handgunners", "longbowmen", "cannon", ...BODIES]), kitOut(["arms", "armour"])),
  knights: chain(refillAll, hireAll(["knights", ...BODIES]), kitOut(["armour", "arms"])),
};
export function campaign(habit: Habit, seed: number, grain: "hild" | "horses", singer: "duncan" | "ransom", player = PLAYERS.sensible, from = 0, narrow = false, most = 18) {
  let j = from || narrow ? startAt(seed, from, narrow) : newJourney(seed);
  const log: { index: number; win: boolean; fielded: number; unspent: number; tries: number }[] = [];
  while (j.stage !== "done" && log.length < most) {
    j = habit(j);
    j = begin({ ...j, line: arrange(j.army, j.wary, width(j)) });
    let b = j.battle!;
    while (!b.outcome) b = perform(b, current(b).side === "enemy" ? decide(b, scenario(j).wits) : player(b)).battle;
    j = { ...j, battle: b, stage: "result" };
    log.push({ index: j.index, win: b.outcome === "win", fielded: j.line.length, unspent: j.silver, tries: j.tries });
    if (j.tries >= 5 && b.outcome !== "win") break;
    j = next(j);
    if (j.stage === "story") j = choose(j, scene(j) && captured(j, "duncan") && j.index === 1 ? singer : grain);
  }
  return { log, finished: j.stage === "done", flags: j.flags };
}
if (process.argv[1]?.includes("vite-node") && !process.argv.at(-1)!.startsWith("wide")) {
  const part = process.argv.at(-1), N = 100, avg = (l: number[]) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : NaN);
  const row = (name: string, habit: Habit, grain: "hild" | "horses", singer: "duncan" | "ransom", player: Player) => {
    const runs = Array.from({ length: N }, (_, s) => campaign(habit, s * 7919 + 3, grain, singer, player));
    const cell = (i: number) => {
      const f = runs.flatMap((r) => r.log.filter((x) => x.index === i && !x.tries));
      return `${String(Math.round(100 * avg(f.map((x) => +x.win)))).padStart(3)}% with ${avg(f.map((x) => x.fielded)).toFixed(1)}`;
    };
    console.log(`${name.padEnd(34)} | ${[0, 1, 2].map(cell).join(" | ")} | finished ${Math.round(100 * avg(runs.map((r) => +r.finished)))}% | battles ${avg(runs.map((r) => r.log.length)).toFixed(1)}`);
  };
  if (part === "kit") { // what each improvement is worth to each kind of company, everything else equal
    const wins = (i: number, line: Placement[]) => {
      let w = 0;
      for (let s = 0; s < 250; s++) w += +(play(i, PLAYERS.sensible, s * 31 + 7, line).outcome === "win");
      return w / 2.5;
    };
    const i = 2,
      base: Placement[] = [...at(0, "menatarms", "aldith", "axemen", "spearmen"), ...at(1, "crossbows", "hild", "archers")],
      none = wins(i, base);
    console.log(`Points of win rate over ${none.toFixed(0)}% for a plain line of seven, ${BATTLES[i].name}, 250 battles each (about ±8)`);
    base.forEach((p, k) => console.log(`  ${p.type.padEnd(10)} ${([[1, 0], [2, 0], [0, 1], [0, 2]] as const).map(([arms, armour]) => `${arms ? `arms ${arms}` : `armour ${armour}`}: ${(wins(i, base.map((x, m) => (m === k ? { ...x, arms, armour } : x))) - none).toFixed(0).padStart(3)}`).join("   ")}`));
    for (const t of [
      "spearmen", "archers", "crossbows"
    ] as const) console.log(`  one more company, ${t} at 80 (${UNITS[t].price} silver): ${(wins(i, [...base, { type: t, row: 1, col: 3, troops: 80 }]) - none).toFixed(0)}`);
    console.log(`  arms 1 for all but one, armour 1 for the front (110 silver): ${(wins(i, base.map((x) => (x.row ? { ...x, arms: 1 } : { ...x, arms: 1, armour: 1 }))) - none).toFixed(0)}`);
    process.exit();
  }
  console.log(`First-try wins, with companies fielded; ${N} campaigns a row`);
  if (!["2", "3", "late3", "late4"].includes(part!))
    for (const [n, h] of Object.entries(HABITS).slice(0, 5)) row(`hild, ${n}`, h, "hild", "duncan", PLAYERS.sensible);
  if (part === "late3" || part === "late4") {
    for (const narrow of [part === "late3"]) for (const n of [
      "one hire, then arms", "armour first", "bows", "mixed", "guns", "knights"
    ]) for (const who of ["sensible", "careless"]) {
      const f = [3, 4].map((i) => Math.round(avg(Array.from({ length: 60 }, (_, s) => +campaign(HABITS[n], s * 7919
        + 3, "hild", "duncan", PLAYERS[who], i, narrow).log[0].win)) * 100));
      console.log(`${narrow ? 3 : 4} wide ${n.padEnd(20)} ${who.padEnd(8)} | 1432 ${f[0]}% | 1464 ${f[1]}%`);
    }
    process.exit();
  }
  if (part !== "1" && part !== "3")
    for (const [n, h] of Object.entries(HABITS).slice(5).filter(([n]) => ![
      "guns", "bows", "mixed"
    ].includes(n))) row(`hild, ${n}`, h, "hild", "duncan", PLAYERS.sensible);
  if (part !== "1" && part !== "2") {
    for (const g of ["hild", "horses"] as const) for (const d of ["duncan", "ransom"] as const) row(`${g}+${d}, one hire then arms`, HABITS["one hire, then arms"], g, d, PLAYERS.sensible);
    row("careless, one hire then arms", HABITS["one hire, then arms"], "hild", "duncan", PLAYERS.careless);
  }
}
