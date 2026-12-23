import { BATTLES } from "../data/battles";
import { DUNCAN, HILD, type Flag, type Scene } from "../data/story";
import { UNITS, type TypeId } from "../data/units";
import { type Action, type Battle, type Event, type Placement, alive, createBattle, current, legalActions, perform } from "./battle";
import { autoResolve, decide } from "./tactics";

export type Rating = { battle: number; outcome: string; fun?: number; hard?: number; clear?: number; note?: string };
export type Journey = {
  version: 1; seed: number; stage: "muster" | "battle" | "result" | "story" | "done"; index: number; tries: number;
  flags: Flag[]; line: Placement[]; battle: Battle | null; auto: boolean; ratings: Rating[];
};

const fresh = (index: number) => structuredClone(BATTLES[index].suggested);
export const newJourney = (seed: number): Journey =>
  ({ version: 1, seed, stage: "muster", index: 0, tries: 0, flags: [], line: fresh(0), battle: null, auto: false, ratings: [] });
export const scenario = (j: Journey) => BATTLES[j.index];

/** Every company that may be mustered, including those won along the way. */
export function pool(j: Journey): TypeId[] {
  const won: Record<Flag, TypeId[]> = { hild: ["hild"], horses: ["knights"], duncan: ["duncan"], ransom: ["axemen", "axemen"] };
  return [...scenario(j).pool, ...j.flags.flatMap((f) => won[f])];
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
  if (j.index === BATTLES.length - 1) return { ...j, stage: "done", battle: null };
  return { ...j, index: j.index + 1, tries: 0, stage: "muster", line: fresh(j.index + 1), battle: null, auto: false };
}

export function feedbackText(j: Journey): string {
  const show = (n?: number) => (n ? `${n}/5` : "–");
  return ["Hearth & Banner: battle feedback", ...j.ratings.map((r) =>
    `Battle ${r.battle}: ${r.outcome}\n  Fun ${show(r.fun)} · Difficulty ${show(r.hard)} · Clear ${show(r.clear)}${r.note ? `\n  "${r.note}"` : ""}`),
  `Choices: ${j.flags.join(", ") || "none yet"}`,
  ...(j.battle ? ["", "Last battle:", ...j.battle.log] : [])].join("\n");
}
