import { BATTLES } from "../data/battles";
import { DUNCAN, HILD, type Flag, type Scene } from "../data/story";
import { UNITS, type TypeId } from "../data/units";
import { type Action, type Battle, type Event, type Placement, alive, typeOf, yielded, createBattle, current, legalActions, perform } from "./battle";
import { autoResolve, decide } from "./tactics";

export type Rating = { battle: number; outcome: string; fun?: number; hard?: number; clear?: number; note?: string };
export type Journey = {
  version: 2; seed: number; stage: "muster" | "battle" | "result" | "story" | "done"; index: number; tries: number;
  flags: Flag[]; line: Placement[]; battle: Battle | null; auto: boolean; ratings: Rating[];
};

const WON: Record<Flag, TypeId[]> = { hild: ["hild"], horses: ["knights"], duncan: ["duncan"], ransom: ["crossbows", "crossbows"], voss: [] };

/** R-54, R-36: whoever you have just won gets a place in the suggested line, and shields or spears fill the front. */
function fresh(index: number, flags: Flag[] = []): Placement[] {
  const line = structuredClone(BATTLES[index].suggested);
  const swaps: Record<Flag, [TypeId, TypeId[]] | null> = { hild: ["hild", ["archers"]], horses: ["knights", ["archers", "spearmen"]],
    duncan: ["duncan", ["menatarms"]], ransom: ["crossbows", ["chaplain"]], voss: null };
  for (const f of flags) {
    const s = swaps[f], spot = s && s[1].map((t) => line.filter((p) => p.type === t && (f === "duncan" || p.row === 1)).at(-1)).find(Boolean);
    if (s && spot) spot.type = s[0];
  }
  // R-08: a newcomer takes an older general's place, and a plain company fills in.
  const newest = flags.at(-1);
  const spare = (t: TypeId) => [...BATTLES[index].pool, ...flags.flatMap((f) => WON[f])].filter((x) => x === t).length > line.filter((p) => p.type === t).length;
  for (const old of ["wymond", "hild", "aldith"] as TypeId[]) {
    const spot = line.find((p) => p.type === old);
    if (spot && old !== newest && line.filter((p) => UNITS[p.type].general).length > 2)
      spot.type = ((spot.row ? ["archers", "crossbows", "spearmen"] : ["spearmen", "menatarms", "knights"]) as TypeId[]).find(spare)!;
  }
  return line;
}
export const newJourney = (seed: number): Journey =>
  ({ version: 2, seed, stage: "muster", index: 0, tries: 0, flags: [], line: fresh(0), battle: null, auto: false, ratings: [] });
export const scenario = (j: Journey) => BATTLES[j.index];

/** Every company that may be mustered, including those won along the way. */
export function pool(j: Journey): TypeId[] {
  return [...scenario(j).pool, ...j.flags.flatMap((f) => WON[f])];
}

export function lineProblem(j: Journey, line = j.line): string | null {
  const left = pool(j);
  for (const p of line) {
    const i = left.indexOf(p.type);
    if (i < 0) return `You have no more ${UNITS[p.type].name}.`;
    left.splice(i, 1);
  }
  if (line.length > scenario(j).limit) return `This battle has room for ${scenario(j).limit}.`;
  if (new Set(line.map((p) => `${p.row}${p.col}`)).size < line.length) return "Two companies can't share a slot.";
  if (!line.some((p) => UNITS[p.type].general)) return "Somebody has to lead. Add a general.";
  if (line.filter((p) => UNITS[p.type].general).length > 2) return "Two generals at most. A third would only argue.";
  if (!line.some((p) => p.row === 0)) return "Put at least one company in the front row.";
  return null;
}

export function setLine(j: Journey, line: Placement[]): Journey {
  return { ...j, line };
}

export function begin(j: Journey): Journey {
  const problem = lineProblem(j);
  if (problem) throw new Error(problem);
  const s = scenario(j);
  return { ...j, stage: "battle", auto: false, battle: createBattle(j.line, s.enemy, s.field, j.seed + j.index * 101 + j.tries * 977) };
}

const settle = (j: Journey, battle: Battle): Journey => ({ ...j, battle, stage: battle.outcome ? "result" : "battle" });

export function act(j: Journey, a: Action): { journey: Journey; events: Event[] } {
  const { battle, events } = perform(j.battle!, a);
  return { journey: settle(j, battle), events };
}
export const enemyAction = (j: Journey) => decide(j.battle!, scenario(j).wits);
export const isPlayersTurn = (j: Journey) => !!j.battle && !j.battle.outcome && current(j.battle).side === "player";
export const actions = (j: Journey) => legalActions(j.battle!);
export const autoBattle = (j: Journey): Journey => ({ ...settle(j, autoResolve(j.battle!, scenario(j).wits)), auto: true });

export const rate = (j: Journey, r: Omit<Rating, "battle" | "outcome">): Journey => ({
  ...j, ratings: [...j.ratings, { ...r, battle: j.index + 1, outcome: outcomeText(j) }],
});
export function outcomeText(j: Journey): string {
  const b = j.battle!;
  const men = (s: "player" | "enemy") => alive(b, s).reduce((n, u) => n + u.troops, 0);
  return `${b.outcome}${j.auto ? " (auto)" : ""} in round ${b.round}${b.nightfall ? ", at nightfall" : ""}; yours left ${men("player")}, theirs ${men("enemy")}`;
}

/** Things worth knowing after a battle that the losses alone don't say. */
export function aftermath(j: Journey): string[] {
  const b = j.battle!;
  const hurt = b.units.filter((u) => u.gone === "wounded").map((u) => typeOf(u).name);
  return [...(yielded(b) ? [b.outcome === "win" ? "What was left of them yielded." : "There were too few of yours left to go on, and they yielded."] : []),
    ...(hurt.length ? [`${hurt.join(" and ")} ${hurt.length > 1 ? "were" : "was"} wounded, but will be fit for the next fight.`] : [])];
}
/** Swordsmen and riders behind the line can't strike until they step forward. */
export const idle = (line: Placement[]) => line.filter((p) => p.row === 1 && UNITS[p.type].reach === "melee" && p.type !== "chaplain" && UNITS[p.type].general?.command !== "ride").map((p) => UNITS[p.type].name);

/** R-36: lightly armoured companies in the front row. */
export const fragile = (line: Placement[]) => [...new Set(line.filter((p) => p.row === 0 && UNITS[p.type].armour < 9).map((p) => UNITS[p.type].name))];

/** R-32: what went wrong, drawn from the battle itself. */
export function whyLost(j: Journey): string {
  const b = j.battle!;
  const lost = b.units.filter((u) => u.side === "player" && u.gone).sort((x, y) => x.goneRound - y.goneRound);
  if (b.outcome === "retreat" && !lost.length) return "You left the field before you'd lost a company.";
  if (b.nightfall) return "Night fell with more of them standing than of yours. Guarding holds a line, but it doesn't win one.";
  const first = lost[0], name = typeOf(first).name;
  const began = j.line[Number(first.id.slice(1)) - 1] ?? first; // where the company stood at the muster
  const beside = j.line.filter((p) => (p.row === began.row && Math.abs(p.col - began.col) === 1) || (p.col === began.col && p.row !== began.row)).length;
  const reasons: string[] = [];
  const hurt = alive(b, "enemy").filter((u) => u.troops < u.max * 0.75).length;
  const healed = b.mended?.enemy ?? 0;
  const fled = lost.filter((u) => u.gone === "fled").length;
  if (first.goneRound === 1) {
    if (began.row === 1 && first.row === 0) reasons.push(`${name} came forward in round 1 and went down there. Let the first blows land on shields before you send anyone up.`);
    else if (typeOf(first).general && beside < 2) reasons.push(`${name} was beaten in round 1. A general with two companies touching theirs is harder to bring down.`);
    else if (first.row === 0 && typeOf(first).armour < 16 && first.type !== "spearmen") reasons.push(`${name} went down in round 1. They pile onto whoever stands out: start shields or spears in that slot, and bring ${typeOf(first).general ? "your general" : "them"} up later.`);
    else reasons.push(`${name} went down in round 1, though they were the right company for it. Nobody survives eight blows. Beat one or two of theirs before they've acted, and fewer land.`);
  }
  if (hurt >= 3) reasons.push(`${hurt} of their companies were hurt but still fighting. Finishing one is worth more than bruising three.`);
  if (healed >= 50) reasons.push(`Their chaplain put ${healed} men back on their feet. A bow can reach him.`);
  if (fled >= 3) reasons.push(`${fled} of your companies ran with men still standing. Rally the ones whose morale runs short.`);
  const refilled = lost.some((u) => u !== first && u.col === first.col && u.row === 0);
  if (!reasons.length) reasons.push(`${name} went first, in round ${first.goneRound}. ${first.row === 0 && !refilled ? "That slot stayed empty. A reserve can step into any gap in the front."
    : "The rest went one after another. Guard whoever they're all hitting, and set your own companies on one of theirs together."}`);
  return reasons.slice(0, 2).join(" ");
}

export const captured = (j: Journey, type: TypeId) =>
  j.battle?.outcome === "win" && j.battle.units.some((u) => u.side === "enemy" && u.type === type && u.gone === "captured");

export function scene(j: Journey): Scene | null {
  if (j.battle?.outcome !== "win") return null;
  if (j.index === 0) return HILD;
  if (j.index === 1 && captured(j, "duncan")) return DUNCAN;
  return null;
}

export function next(j: Journey): Journey {
  if (j.stage !== "result") return j;
  if (j.battle!.outcome !== "win") return { ...j, stage: "muster", tries: j.tries + 1, battle: null, auto: false };
  return scene(j) ? { ...j, stage: "story" } : march(j);
}

export function choose(j: Journey, flag: Flag): Journey {
  if (j.stage !== "story" || !scene(j)?.choices.some((c) => c.flag === flag)) throw new Error("No such choice here");
  return march({ ...j, flags: [...j.flags, flag] });
}

function march(j: Journey): Journey {
  if (j.index === BATTLES.length - 1) return { ...j, stage: "done", flags: captured(j, "voss") ? [...j.flags, "voss"] : j.flags, battle: null };
  return { ...j, index: j.index + 1, tries: 0, stage: "muster", line: fresh(j.index + 1, j.flags), battle: null, auto: false };
}

export function feedbackText(j: Journey): string {
  const show = (n?: number) => (n ? `${n}/5` : "–");
  return ["Hearth & Banner: battle feedback", ...j.ratings.map((r) =>
    `Battle ${r.battle}: ${r.outcome}\n  Fun ${show(r.fun)} · Difficulty ${show(r.hard)} · Clear ${show(r.clear)}${r.note ? `\n  "${r.note}"` : ""}`),
  `Choices: ${j.flags.join(", ") || "none yet"}`,
  ...(j.battle ? ["", "Last battle:", ...j.battle.log] : [])].join("\n");
}
