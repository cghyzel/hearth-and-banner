import { type Action, type Battle, alive, current, exposed, forecast, legalActions, perform, tending, typeOf, unit } from "./battle";
import { roll } from "./random";

/** Scores an action by what it is likely to be worth, in troops. Used by the enemy and by auto-resolve alike (R-31). */
export function worth(b: Battle, a: Action): number {
  const u = current(b);
  const t = typeOf(u);
  const mates = alive(b, u.side), foes = alive(b, u.side === "player" ? "enemy" : "player");
  const hurt = 1 - u.troops / u.max;
  if (a.kind === "retreat") return -999;
  if (a.kind === "guard") return u.row === 0 ? 5 + hurt * 14 : 2;
  if (a.kind === "swap") {
    const other = a.col !== undefined ? undefined : mates.find((x) => x.col === u.col && x.row !== u.row);
    const tough = (x: typeof u) => typeOf(x).armour * x.troops / 100;
    const wantsFront = t.reach === "melee" && t.id !== "chaplain";
    if (u.row === 1 && wantsFront && !other) return 30 - (a.col !== undefined ? 2 : 0);
    if (u.row === 1 && wantsFront && other) return tough(u) > tough(other) + 5 ? 22 : -60;
    if (u.row === 0 && other && !wantsFront && tough(other) > tough(u) + 4) return 20;
    return -60;
  }
  if (a.kind === "rally") { const x = unit(b, a.target); return x.morale < 55 ? 200 - x.morale : -5; }
  if (a.kind === "skill") {
    const x = unit(b, a.target);
    if (t.skill === "tend") return mates.reduce((n, y) => n + (y === x ? Math.min(tending(u, false), y.max - y.troops) : y.row === x.row && Math.abs(y.col - x.col) === 1 ? Math.min(tending(u, true), y.max - y.troops) : 0), 0) + (x.morale < 45 ? 12 : 3);
    if (t.skill === "wall") return mates.filter((m) => m.row === u.row && Math.abs(m.col - u.col) <= 1).length * 7;
    if (t.skill === "brace") return u.row === 0 ? 11 + foes.filter((f) => typeOf(f).mounted).length * 4 : 0;
  }
  if (a.kind === "command" && t.general!.command === "hold") return mates.filter((m) => m.row === 0).length > 1 ? 150 : -5;
  if (a.kind === "command" && t.general!.command === "whisper") return 150 - unit(b, a.target).morale / 2;
  if (a.kind === "command" && t.general!.command === "cry") return 150;
  return forecast(b, a).reduce((sum, f) => {
    const x = unit(b, f.target), mid = (f.min + f.max) / 2;
    return sum + mid + (mid >= x.troops ? 26 : 0) + mid * (1 - x.troops / x.max) * 0.5 + typeOf(x).attack * 0.25
      + (x.morale < 30 ? 8 : 0) - (f.counter ? 14 : 0) + (x.row === 1 && exposed(b, x) ? 4 : 0);
  }, 0);
}

/** Picks an action. `wits` runs from 0 (guesses) to 1 (always the best it can see). Deterministic for a given battle. */
export function decide(b: Battle, wits = 1): Action {
  let seed = (b.rng ^ 0x5bd1e995) >>> 0, best: Action = { kind: "guard" }, top = -Infinity;
  for (const a of legalActions(b)) {
    if (a.kind === "retreat") continue;
    const [r, next] = roll(seed);
    seed = next;
    const score = worth(b, a) + r * (1 - wits) * 60;
    if (score > top) { top = score; best = a; }
  }
  return best;
}

export function autoResolve(b: Battle, enemyWits: number, wits = 0.9): Battle {
  while (!b.outcome) b = perform(b, decide(b, current(b).side === "enemy" ? enemyWits : wits)).battle;
  return b;
}
