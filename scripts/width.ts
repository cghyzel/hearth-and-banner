// R-120: the same battles with lines 3 and 4 wide. Usage: vite-node scripts/width.ts <wide3|wide4>
import { alive, current, forecast, perform } from "../src/core/battle";
import { arrange, begin, choose, next, NARROW, scenario, scene, captured, startAt, width } from "../src/core/journey";
import { decide } from "../src/core/tactics";
import { HABITS, PLAYERS } from "./simulate";

const [, , ...rest] = process.argv, narrow = rest.includes("wide3"), N = Number(process.env.N ?? 100);
if (process.env.K) NARROW.fill(Number(process.env.K));
type Tally = {
  battles: number;
  wins: number;
  rounds: number;
  turns: number;
  mine: number;
  walls: number;
  covered: number;
  front: number;
  idle: number;
  fielded: number;
  lead: number
};
for (const who of ["sensible", "careless"]) for (const from of [0, 3, 4]) {
  const t: Record<number, Tally> = {};
  for (let s = 0; s < N; s++) {
    let j = startAt(s * 7919 + 3, from, narrow);
    while (j.stage !== "done") {
      j = HABITS["one hire, then arms"](j);
      j = begin({ ...j, line: arrange(j.army, j.wary, width(j)) });
      let b = j.battle!, turns = 0, lead = 0, last = 0;
      const k = (t[j.index] ??= {
        battles: 0,
        wins: 0,
        rounds: 0,
        turns: 0,
        mine: 0,
        walls: 0,
        covered: 0,
        front: 0,
        idle: 0,
        fielded: 0,
        lead: 0
      });
      while (!b.outcome) {
        const u = current(b), a = u.side === "enemy" ? decide(b, scenario(j).wits) : PLAYERS[who](b);
        const n = (side: "player" | "enemy") => alive(b, side).reduce((x, y) => x + y.troops, 0), now = Math.sign(n("player") - n("enemy"));
        if (now && last && now !== last) lead++;
        if (now) last = now;
        turns++;
        if (u.side === "player") k.mine++;
        if (u.side === "player" && a.kind === "skill" && (u.type === "aldith" || u.type === "menatarms")) {
          const f = alive(b, "player").filter((x) => x.row === u.row);
          k.walls++; k.front += f.length; k.covered += f.filter((x) => Math.abs(x.col - u.col) <= 1).length;
        }
        if (u.side === "player" && a.kind === "guard" && !forecast(b, a).length) k.idle++;
        b = perform(b, a).battle;
      }
      if (j.tries === 0) {
        k.battles++;
        k.wins += +(b.outcome === "win");
        k.rounds += b.round;
        k.turns += turns;
        k.fielded += j.line.length;
        k.lead += lead;
      }
      j = { ...j, battle: b, stage: "result" };
      if (j.tries >= 5 && b.outcome !== "win") break;
      j = next(j);
      if (j.stage === "story") j = choose(j, scene(j) && captured(j, "duncan") && j.index === 1 ? "duncan" : "hild");
    }
  }
  for (const [i, k] of Object.entries(t)) if (!(from === 3 && i === "4"))
    console.log(`${narrow ? "3" : "4"} wide ${who.padEnd(8)} battle ${Number(i) + 1}: win ${String(Math.round(100 * k.wins / k.battles)).padStart(3)}% | rounds ${(k.rounds / k.battles).toFixed(1)} | turns ${(k.turns / k.battles).toFixed(0)} | fielded ${(k.fielded / k.battles).toFixed(1)} | lead changes ${(k.lead / k.battles).toFixed(1)} | shields cover ${k.walls ? `${(100 * k.covered / k.front).toFixed(0)}% of front, ${(100 * k.walls / k.mine).toFixed(1)}% of turns` : "-"} | guards ${(100 * k.idle / k.mine).toFixed(0)}%`);
}
