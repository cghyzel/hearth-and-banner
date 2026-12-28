import {
  breaks, CLOSING, damage, reachable, READY, type Action, type Battle, alive, current, exposed, forecast, legalActions, perform,
  given, WALL, typeOf, unit
} from "./battle";
import { roll } from "./random";

/** Scores an action by what it is likely to be worth, in troops. Used by the enemy and by auto-resolve alike (R-31). */
export function worth(b: Battle, a: Action): number {
  const u = current(b);
  const t = typeOf(u);
  const mates = alive(b, u.side), foes = alive(b, u.side === "player" ? "enemy" : "player");
  if (a.kind === "retreat" || a.kind === "wait" || a.kind === "bring") return -999;
  if (a.kind === "guard" || (a.kind === "skill" && (t.skill === "wall" || t.skill === "brace" || t.skill === "ward"))) return defend(b, a);
  if (a.kind === "swap") {
    const other = a.col !== undefined ? undefined : mates.find((x) => x.col === u.col && x.row !== u.row);
    const tough = (x: typeof u) => typeOf(x).armour * x.troops / 100;
    const wantsFront = t.reach === "melee" && t.id !== "chaplain";
    if (u.row === 1 && wantsFront && !other) return 30 - (a.col !== undefined ? 2 : 0);
    if (u.row === 1 && wantsFront && other) return tough(u) > tough(other) + 5 ? 22 : -60;
    if (u.row === 0 && other && !wantsFront && !(typeOf(other).reach === "ranged" && t.reach !== "ranged") && tough(other) > tough(u) + 4)
      return 20;
    return -60;
  }
  if (a.kind === "rally") { const x = unit(b, a.target); return x.morale < 55 ? 200 - x.morale : -5; }
  if (a.kind === "skill") {
    const x = unit(b, a.target);
    if (t.skill === "tend")
      return mates.reduce((n, y) => n
        + (y === x
          ? given(u, y, false)
          : y.row === x.row && Math.abs(y.col - x.col) === 1 && y.tended !== b.round
            ? given(u, y, true)
            : 0), 0)
        + (x.morale < 45 ? 12 : 3);
  }
  if (a.kind === "command" && t.general!.command === "hold") return defend(b, a);
  if (a.kind === "command" && t.general!.command === "whisper") {
    const x = unit(b, a.target), loss = foes.some((f) => typeOf(f).general?.gift === "steady") ? 18 : 24;
    return 150 - x.morale / 2 + (x.morale <= loss ? 60 : x.troops < 40 ? -40 : 0);
  }
  if (a.kind === "command" && t.general!.command === "cry") return 150;
  if (a.kind === "command" && t.general!.command === "relight") return 150;
  // A hook is best spent on somebody under cover.
  const covered = a.kind === "skill" && t.skill === "hook" ? ((x) => (x.guard || x.wall || x.brace ? 10 : -8))(unit(b, a.target)) : 0;
  return covered + forecast(b, a).reduce((sum, f) => {
    const x = unit(b, f.target), mid = (f.min + f.max) / 2;
    return sum
      + mid
      + (breaks(x, mid) ? 26 : 0)
      + (breaks(x, f.min) ? 20 : 0)
      + mid * (1 - x.troops / x.max) * 0.5
      + typeOf(x).attack * 0.25
      + (x.morale < 30 ? 8 : 0) - (f.counter ? 14 : 0) + (x.row === 1 && exposed(b, x) ? 4 : 0);
  }, 0);
}

/** R-100: what holding is worth: blows softened, and a harder one to come. */
function defend(b: Battle, a: Action): number {
  const u = current(b),
    mates = alive(b, u.side),
    foes = alive(b, u.side === "player" ? "enemy" : "player"),
    skill = a.kind === "skill" ? typeOf(u).skill : null;
  const covered = skill === "wall"
    ? mates.filter((m) => m.row === u.row && Math.abs(m.col - u.col) <= WALL)
    : a.kind === "command"
      ? mates.filter((m) => m.row === 0 && !m.dragged)
      : [u];
  // Each foe is taken to spread its blows evenly over whoever it can reach.
  const danger = (m: typeof u) => foes.reduce((n, f) => {
    const l = reachable(b, f);
    return l.includes(m) ? n + damage(b, { from: f, to: m, power: 1 }) / l.length : n;
  }, 0);
  const saved = covered.filter((m) => !m.guard && !m.wall).reduce((n, m) => n + 0.27 * danger(m) * (2 - m.troops / m.max), 0);
  const friend = skill === "ward" && "target" in a ? unit(b, a.target) : undefined;
  const stood = friend ? 0.3 * danger(friend) * (2 - friend.troops / friend.max) * (u.troops < 45 ? 0.3 : 1) : 0;
  const best = Math.max(0, ...reachable(b, u).map((f) => damage(b, {
    from: u,
    to: f,
    power: 1
  }))) / (u.ready ? 1 + READY : 1) / (b.round === 1 ? CLOSING : 1);
  if (a.kind === "command") return saved + covered.reduce((n, m) => n + (m.morale < 60 ? 6 : 2), 0) - 4; // no harder blow after it
  return saved + stood + (skill === "brace" ? 5 : 0) + (u.ready ? 0 : READY * best * 0.9) - 4;
}

/** Picks an action. `wits` runs from 0 (guesses) to 1 (always the best it can see). Deterministic for a given battle. */
export function decide(b: Battle, wits = 1): Action {
  let seed = (b.rng ^ 0x5bd1e995) >>> 0, best: Action = { kind: "guard" }, top = -Infinity;
  const all = legalActions(b), fresh = all.find((a) => a.kind === "bring"); if (fresh) return fresh; // R-362
  for (const a of all) {
    if (a.kind === "retreat" || a.kind === "wait") continue;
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
