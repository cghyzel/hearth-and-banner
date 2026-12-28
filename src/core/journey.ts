import { BATTLES, LATE_START, LATER, START, type Scenario } from "../data/battles";
import { DUNCAN, HILD, type Flag, type Scene } from "../data/story";
import { KIT, KIT_COST, LATE_KIT_COST, STEP, UNITS, unitOf, folkOf, WAGE, type TypeId } from "../data/units";
import {
  columns, type Action, type Battle, type Event, type Placement, alive, typeOf, yielded, createBattle, current, legalActions,
  perform, unit
} from "./battle";
import { autoResolve, decide } from "./tactics";

export type Rating = { battle: number; outcome: string; fun?: number; hard?: number; clear?: number; note?: string };
export type Kit = "arms" | "armour";
export type Company = {
  id: number;
  type: TypeId;
  men: number;
  arms: number;
  armour: number;
/** R-347: a general's stars, put here when a battle is set up. */ rank?: number;
/** R-349: a point for each battle, and one for each company beaten. */ xp?: number;
/** R-401: the season they were raised, in the campaign. */ raised?: number
};
type Purse = { army: Company[]; silver: number; forHire: TypeId[] };
export type Journey = Purse & {
  version: 5; seed: number; stage: "muster" | "battle" | "result" | "story" | "done"; index: number; tries: number;
  flags: Flag[]; line: Placement[]; battle: Battle | null; auto: boolean; ratings: Rating[]; past: Purse[]; wary?: Wary; narrow?: boolean;
  /** A battle from the campaign, with its own enemy and ground. */
  custom?: Custom;
};
export type Custom = Scenario & {
  late: boolean;
  attacking: boolean;
/** Nobody has a general here, so nobody has to lead. */ leaderless: boolean;
/** The city defended has nowhere for its generals to run. */ cornered?: boolean;
/** R-334: a fight over a besiegers' camp, not a city. */ camp?: boolean;
/** Whose colours each side wears: yours, then theirs. */ sides?: [string, string];
/** R-386: walls still standing at the city, so that they can be drawn. */ walls?: number;
/** R-272: how likely the captains are to hold, when defending. */ hope?: number;
/** R-362: whom the other side keeps in reserve. */ spare?: Placement[]
};

const FULL = 100;
/** R-80: hired companies arrive a little short of full strength. */
export const GREEN = 80;
const recruit = (army: Company[], type: TypeId, men = FULL): Company[] =>
  [...army, { id: Math.max(0, ...army.map((c) => c.id)) + 1, type, men, arms: 0, armour: 0 }];
/** Whose troops the player leads, in a campaign battle. */
export const ours = (j: Journey) => j.custom?.sides?.[0];
const isGeneral = (c: { type: TypeId }) => !!UNITS[c.type].general;
const strength = (c: Company) => (0.25 + 0.75 * c.men / FULL);
const sturdy = (c: Company) => (UNITS[c.type].armour + STEP.armour * c.armour) * strength(c);
/** How much a company adds to the line: who fights, before who stands where. */
const value = (c: Company) => strength(c) * (10 + 4 * c.arms + 4 * c.armour);
export const WEAK = 65;
/** R-122: a company lost in 1432 is raised again by 1464, at this strength and with plain arms. */
export const RAISED = 60;

/** R-54, R-36: a sound line from whoever you have: sturdy companies in front, generals inside, bows behind somebody. */
/** R-96: the company to hold back, its slot, and who should take it. */
export type Wary = { id: number; col: number; stand?: TypeId };
export function arrange(army: Company[], wary?: Wary, width: 3 | 4 = 4): Placement[] {
  const newest = army.filter(isGeneral).at(-1)?.type;
  const leaders = ([
    newest, "aldith", "maud", "hild", "duncan", "wymond", "voss",
    ...army.filter(isGeneral).sort((x, y) => (y.rank ?? 0) - (x.rank ?? 0)).map((c) => c.type)
  ] as TypeId[]).filter((t, i, l) => l.indexOf(t) === i && army.some((c) => c.type === t))
    // A general with few men left gives way to a stronger one.
    .sort((x, y) => +(army.find((c) => c.type === x)!.men < WEAK) - +(army.find((c) => c.type === y)!.men < WEAK)).slice(0, 2);
  const able = army.filter((c) => !isGeneral(c) || leaders.includes(c.type));
  const close = able.filter((c) => UNITS[c.type].reach !== "ranged" && c.type !== "chaplain");
  // With nobody meant for it, the sturdiest still have to stand in front.
  const fights = (close.length
    ? close
    : [...able].sort((x, y) => sturdy(y) - sturdy(x)).slice(0, Math.min(width, Math.ceil(able.length / 2))))
    // Spears can work from the back, so they give way first when the front is full.
    .sort((x, y) => +(x.id === wary?.id) - +(y.id === wary?.id) || +(y.type === wary?.stand) - +(x.type === wary?.stand)
      || +(x.men < WEAK) - +(y.men < WEAK)
      || +isGeneral(y) - +isGeneral(x)
      || +(x.type === "spearmen") - +(y.type === "spearmen")
      || value(y) - value(x)
      || sturdy(y) - sturdy(x));
  // R-96: whoever broke waits behind the stand-in, if three others can hold and nobody is left uncovered by it.
  const bows = able.filter((c) => UNITS[c.type].reach === "ranged" || c.type === "chaplain").length;
  const hold = wary?.stand && fights.length === width && fights[width - 1].id === wary.id && bows <= 2;
  const front = fights.slice(0, hold ? width - 1 : width).sort((x, y) => +isGeneral(y) - +isGeneral(x) || sturdy(y) - sturdy(x));
  const back = able.filter((c) => !front.includes(c) && !(UNITS[c.type].reach === "melee" && c.type !== "chaplain"))
    .sort((x, y) => +isGeneral(y) - +isGeneral(x)
      || +(y.type === "chaplain") - +(x.type === "chaplain")
      || value(y) - value(x)).slice(0, width);
  // Spare fighters wait behind, ready to step into a gap. Bows get the covered slots first.
  for (const c of fights) if (back.length < width && !front.includes(c) && !back.includes(c)) back.push(c);
  back.sort((x, y) => +(UNITS[y.type].reach === "ranged") - +(UNITS[x.type].reach === "ranged"));
  // R-103: somebody has to lead, however few of their men are left.
  if (![...front, ...back].some(isGeneral) && leaders.length) back.splice(width - 1, 1, army.find((c) => c.type === leaders[0])!);
  const cols = [1, 2, 0, 3].filter((c) => c < width), held = cols.slice(0, front.length);
  if (wary?.stand && front.some((c) => c.type === wary.stand) && !held.includes(wary.col)) held[held.length - 1] = wary.col;
  const free = cols.filter((c) => !held.includes(c));
  // R-96: the advised stand-in takes the slot that broke.
  const from = front.map((c) => c.type === wary?.stand).lastIndexOf(true), to = held.indexOf(wary?.col ?? -1);
  if (from >= 0 && to >= 0) [front[from], front[to]] = [front[to], front[from]];
  const put = (c: Company, row: 0 | 1, col: number): Placement => ({ id: c.id, type: c.type, row, col });
  return [...front.map((c, i) => put(c, 0, held[i])), ...back.map((c, i) => put(c, 1, [...held, ...free][i]))];
}

function pitch(j: Omit<Journey, "past" | "line">): Journey {
  return { ...j, past: [], line: arrange(j.army, undefined, j.narrow ? 3 : 4) };
}

export const newJourney = (seed: number): Journey => pitch({
  version: 5,
  seed,
  stage: "muster",
  index: 0,
  tries: 0,
  flags: [],
  battle: null,
  auto: false,
  ratings: [],
  army: START.army.reduce<Company[]>((a, t) => recruit(a, t), []), silver: START.silver, forHire: [...BATTLES[0].forHire]
});
/** R-110, R-120: any starting point, with a line 3 or 4 wide. */
export function startAt(seed: number, index = 0, narrow = false): Journey {
  const s = LATE_START[index];
  if (index && !s) throw new Error("No army is waiting there");
  const j = { ...newJourney(seed), ...(narrow ? { narrow } : {}) };
  return pitch(!s
    ? j
    : {
      ...j,
      index,
      silver: s.silver - (narrow ? s.less : 0),
      forHire: [...BATTLES[index].forHire],
      army: (narrow ? s.army.filter((t) => t !== "spearmen" && t !== "billmen") : s.army).reduce<Company[]>((a, t) => recruit(a, t), [])
    });
}

// ---- Camp ----
export const company = (j: Journey, id: number | undefined) => j.army.find((c) => c.id === id);
/** R-83: what it costs to bring a company back to strength, or as near as the silver goes. */
export function refillCost(c: Company, silver = Infinity, share = 1): { men: number; cost: number } {
  const each = UNITS[c.type].price * 0.5 * share / FULL, men = Math.min(FULL - c.men, Math.floor(silver / each));
  return { men, cost: Math.ceil(men * each) };
}

export const kitCost = (c: Company, kit: Kit, j?: { index: number }): number | null => (j && j.index >= LATER
  ? LATE_KIT_COST
  : KIT_COST)[c[kit]] ?? null;
const before = (j: Journey): Purse[] => [...j.past, structuredClone({ army: j.army, silver: j.silver, forHire: j.forHire })];
const change = (j: Journey, c: Company, cost: number): Journey => ({
  ...j,
  past: before(j),
  silver: j.silver - cost,
  army: j.army.map((x) => (x.id === c.id ? c : x))
});
const atCamp = (j: Journey) => { if (j.stage !== "muster") throw new Error("Only at camp, before a battle"); };

/** R-105: a covered slot for bows and the chaplain; for the rest a gap in the front, over somebody uncovered first. */
function opening(line: Placement[], type: TypeId, width: number): { row: 0 | 1; col: number } | null {
  const has = (row: 0 | 1, col: number) => line.some((p) => p.row === row && p.col === col), cols = [1, 2, 0, 3].filter((c) => c < width);
  const behind = () => {
    const col = cols.find((c) => has(0, c) && !has(1, c)) ?? cols.find((c) => !has(1, c));
    return col === undefined ? null : { row: 1 as const, col };
  };
  if (soft(type)) return behind();
  const col = cols.find((c) => !has(0, c) && has(1, c)) ?? cols.find((c) => !has(0, c));
  return col === undefined ? behind() : { row: 0, col };
}

export function hire(j: Journey, type: TypeId): Journey {
  atCamp(j);
  const i = j.forHire.indexOf(type);
  if (i < 0) throw new Error(`No ${UNITS[type]?.name ?? "such company"} for hire here.`);
  if (UNITS[type].price > j.silver) throw new Error("Not enough silver.");
  const army = recruit(j.army, type, GREEN), slot = opening(j.line, type, width(j));
  return {
    ...j,
    line: slot ? [...j.line, { id: army.at(-1)!.id, type, ...slot }] : j.line,
    past: before(j),
    silver: j.silver - UNITS[type].price,
    army,
    forHire: j.forHire.filter((_, k) => k !== i)
  };
}

export function improve(j: Journey, id: number, kit: Kit): Journey {
  atCamp(j);
  const c = company(j, id), cost = c && kitCost(c, kit, j);
  if (!c) throw new Error("No such company.");
  if (cost === null || cost === undefined) throw new Error("That can't be made any better.");
  if (cost > j.silver) throw new Error("Not enough silver.");
  return change(j, { ...c, [kit]: c[kit] + 1 }, cost);
}

export function refill(j: Journey, id: number): Journey {
  atCamp(j);
  const c = company(j, id);
  if (!c) throw new Error("No such company.");
  const { men, cost } = refillCost(c, j.silver);
  if (men <= 0) throw new Error(c.men >= FULL ? "They're at full strength." : "Not enough silver.");
  return change(j, { ...c, men: c.men + men }, cost);
}

/** Who "refill all" serves: the line first, then new companies. Generals waiting in camp can wait. */
export const thinned = (j: Journey): Company[] => {
  const lined = j.army.filter((c) => j.line.some((p) => p.id === c.id));
  return [...lined, ...j.army.filter((c) => !lined.includes(c) && !isGeneral(c))].filter((c) => c.men < FULL);
};
export const refillAll = (j: Journey): Journey => ({
  ...thinned(j).reduce((k, c) => (refillCost(c, k.silver).men > 0
    ? refill(k, c.id)
    : k), j),
  past: thinned(j).some((c) => refillCost(c, j.silver).men > 0) ? before(j) : j.past
});
/** R-85: the last purchase is handed back. */
export function takeBack(j: Journey): Journey {
  atCamp(j);
  const last = j.past.at(-1);
  if (!last) throw new Error("Nothing to hand back.");
  return { ...j, ...structuredClone(last), past: j.past.slice(0, -1), line: j.line.filter((p) => last.army.some((c) => c.id === p.id)) };
}

export const spent = (j: Journey) => (j.past[0]?.silver ?? j.silver) - j.silver;
/** R-90 */
export const weak = (j: Journey) => j.line.map((p) => company(j, p.id)!).filter((c) => c.men < WEAK);
export const wages = (army: Company[]) => WAGE * army.filter((c) => !isGeneral(c)).length;
/** R-89: the prize, less what the survivors are owed. */
export const payday = (j: Journey) => Math.max(0, scenario(j).prize - wages(homecoming(j)));

/** The company as it stood in the last battle, if it was on the field. */
const stood = (j: Journey, id: number) => {
  const i = j.line.findIndex((p) => p.id === id);
  return j.battle!.units.find((u) => u.side === "player" && u.cid === id) ?? (i < 0 ? null : unit(j.battle!, `p${i + 1}`));
};
/** R-82: who comes home, and how many. */
export function homecoming(j: Journey): Company[] {
  return j.army.flatMap((c) => {
    const u = stood(j, c.id);
    if (!u) return [isGeneral(c) ? { ...c, men: Math.min(FULL, c.men + 20) } : c]; // R-97
    if (u.gone === "fallen") return [];
    const men = u.troops + Math.floor((c.men - u.troops) / 3);
    return [{ ...c, men: Math.min(FULL, Math.max(isGeneral(c) ? 40 : 1, men)) }];
  });
}

/** R-120: fewer enemies, so each is larger, to keep the battle as hard as the wide one. */
export const NARROW = (globalThis as { NARROW?: number[] }).NARROW ?? [1.2, 1.3, 1.25, 1.05, 1];
export function scenario(j: Journey): Scenario {
  if (j.custom) return j.custom;
  const s = BATTLES[j.index];
  return j.narrow
    ? {
      ...s,
      enemy: s.narrow.map((p) => ({ ...p, troops: Math.round((p.troops ?? 100) * NARROW[j.index]) })),
      field: { ...s.field, width: 3 }
    }
    : s;
}

export const width = (j: Journey) => (j.narrow ? 3 : 4);

export function lineProblem(j: Journey, line = j.line): string | null {
  for (const p of line) if (company(j, p.id)?.type !== p.type) return `You have no such company of ${UNITS[p.type].name}.`;
  if (new Set(line.map((p) => p.id)).size < line.length) return "A company can't stand in two places.";
  if (new Set(line.map((p) => `${p.row}${p.col}`)).size < line.length) return "Two companies can't share a slot.";
  if (line.some((p) => !columns(scenario(j).field).includes(p.col))) return `The line is ${width(j)} wide here.`;
  if (!line.some(isGeneral) && !j.custom?.leaderless) return "Somebody has to lead. Add a general.";
  if (line.filter(isGeneral).length > 2) return "Two generals at most. A third would only argue.";
  if (!line.some((p) => p.row === 0)) return "Put at least one company in the front row.";
  return null;
}

export function setLine(j: Journey, line: Placement[]): Journey {
  return { ...j, line };
}

/** R-361: everybody who isn't in the line. In a campaign battle they wait in reserve. */
export const spareOf = (j: Journey) => j.army.filter((c) => !j.line.some((p) => p.id === c.id));
export function begin(j: Journey): Journey {
  const problem = lineProblem(j);
  if (problem) throw new Error(problem);
  const s = scenario(j),
    ready = (p: Placement): Placement => {
      const c = company(j, p.id)!;
      return { ...p, troops: c.men, arms: c.arms, armour: c.armour, ...(c.rank ? { rank: c.rank } : {}) };
    };
  return {
    ...j,
    stage: "battle",
    auto: false,
    battle: createBattle(j.line.map(ready), s.enemy, s.field, j.seed
      + j.index * 101
      + j.tries * 977, j.custom?.sides
      ? { player: spareOf(j).map((c) => ready({ id: c.id, type: c.type, row: 0, col: 0 })), enemy: j.custom.spare ?? [] }
      : undefined)
  };
}

const settle = (j: Journey, battle: Battle): Journey => ({ ...j, battle, stage: battle.outcome ? "result" : "battle" });

export function act(j: Journey, a: Action): { journey: Journey; events: Event[] } {
  const { battle, events } = perform(j.battle!, a);
  return { journey: settle(j, battle), events };
}

export const enemyAction = (j: Journey) => decide(j.battle!, scenario(j).wits);
export const isPlayersTurn = (j: Journey) => !!j.battle && !j.battle.outcome && current(j.battle).side === "player";
export const actions = (j: Journey) => legalActions(j.battle!);
/** R-147: what your captains would do. Watching them and skipping to the end give the same battle. */
export const captainAction = (j: Journey) => decide(j.battle!, 0.9);
export const autoBattle = (j: Journey): Journey => ({ ...settle(j, autoResolve(j.battle!, scenario(j).wits)), auto: true });

export const rate = (j: Journey, r: Omit<Rating, "battle" | "outcome">): Journey => ({
  ...j, ratings: [...j.ratings, { ...r, battle: j.index + 1, outcome: outcomeText(j) }],
});
export function outcomeText(j: Journey): string {
  const b = j.battle!;
  const men = (s: "player" | "enemy") => alive(b, s).reduce((n, u) => n + u.troops, 0);
  return `${b.outcome}${j.auto ? " (auto)" : ""} in round ${b.round}${b.nightfall ? ", at nightfall" : ""}; yours left ${men("player")}, theirs on the field ${men("enemy")}; ${j.line.length} fielded, ${j.silver} silver unspent`;
}

function homeward(j: Journey): string[] {
  const after = homecoming(j), men = (l: Company[]) => l.reduce((n, c) => n + c.men, 0);
  const lost = j.army.filter((c) => !after.some((x) => x.id === c.id)).map((c) => unitOf(c.type, folkOf(c, ours(j))).name);
  const back = men(after) - men(j.army.flatMap((c) => {
    const u = stood(j, c.id);
    return !u ? [c] : u.gone === "fallen" ? [] : [{ ...c, men: u.troops }];
  }));
  if (!scenario(j).prize) return lost.length ? [`Lost: ${lost.join(", ")}.`] : [];
  return [
    ...(lost.length ? [`${j.index === LATER ? "Destroyed" : "Lost for good"}, with all they carried: ${lost.join(", ")}.`] : []),
    ...(back ? [`${back} of the hurt will be back on their feet.`] : []),
    `The dale pays you ${scenario(j).prize} silver, ${wages(homecoming(j)) ? `less ${scenario(j).prize - payday(j)} in wages` : "and there is nobody left to draw wages"}.`,
    ...(j.index === LATER
      ? [`Thirty years pass. The companies that came home are full again${lost.length ? `, and those that were lost are raised anew, ${RAISED} strong, with plain arms` : ""}.`]
      : [])
  ];
}

const DRY = " The farms have no more silver to send.";
/** Things worth knowing after a battle that the losses alone don't say. */
export function aftermath(j: Journey): string[] {
  const b = j.battle!;
  const home = b.outcome === "win" ? homecoming(j) : [];
  const hurt = b.units.filter((u) => u.gone === "wounded").map((u) => typeOf(u).name);
  const runaway = b.units.find((u) => u.side === "enemy" && typeOf(u).general && u.gone === "fled");
  return [...(yielded(b) ? [b.outcome === "win" ? "What was left of them saw no way to win, and yielded." : ""].filter(Boolean) : []),
  ...(b.outcome === "win" && b.gaveUp && runaway && !j.battle!.units.some((u) => u.gone === "captured")
    ? [`${typeOf(runaway).name} rode away.`]
    : []),
  ...(!home.length || !scenario(j).prize
    ? []
    : b.units.filter((u) => u.gone === "wounded").map((u) => `${typeOf(u).name} will live, but with only ${home.find((c) => c.type === u.type)!.men} of 100 men fit to fight. Refill them, or leave them in camp to recover.`)),
  ...(hurt.length && b.outcome === "win" && !scenario(j).prize
    ? [`${hurt.join(" and ")} ${hurt.length > 1 ? "were" : "was"} wounded, but will mend.`]
    : []),
  ...(b.outcome === "win" ? homeward(j) : []),
  ...(b.outcome === "loss"
    ? [`Your army is as it was before the battle.${helped(j) ? ` Farms round about send ${AID} silver so you can try again.` : token(j) ? " Nobody sends silver for a fight that was barely fought." : DRY}`]
    : []),
  ...(b.outcome === "retreat"
    ? [`Your army is as it was before the battle. ${helped(j) ? `You made a fight of it, so farms round about send ${AID} silver.` : beaten(j) && !token(j) ? DRY.trim() : "Make a real fight of it before you go, and the farms will send silver."}`]
    : [])
  ];
}

/** Swordsmen and riders behind the line can't strike until they step forward. */
export const idle = (line: Placement[], of?: string) => line.filter((p) => p.row === 1
  && UNITS[p.type].reach === "melee"
  && p.type !== "chaplain"
  && UNITS[p.type].general?.command !== "ride").map((p) => unitOf(p.type, folkOf(p, of)).name);

/** R-36: archers and the like in the front row while someone who fights hand to hand stands behind. */
const soft = (t: TypeId) => UNITS[t].reach === "ranged" || t === "chaplain";
export const fragile = (line: Placement[], of?: string) => !line.some((p) => p.row === 1 && !soft(p.type)) ? []
  : [...new Set(line.filter((p) => p.row === 0 && soft(p.type)).map((p) => unitOf(p.type, folkOf(p, of)).name))];

/** R-91: back-row companies with nobody in front of them. */
export const bare = (line: Placement[], of?: string) => line.filter((p) => p.row === 1
  && !line.some((x) => x.row === 0 && x.col === p.col)).map((p) => unitOf(p.type, folkOf(p, of)).name);
/** R-91: why somebody is waiting in camp. */
export function waiting(j: Journey): string[] {
  const out = j.army.filter((c) => !j.line.some((p) => p.id === c.id));
  const led = j.line.filter(isGeneral).length >= 2, full = j.line.filter((p) => p.row === 0).length >= width(j);
  const why = (c: Company) => (isGeneral(c) && led ? "only two generals can lead"
    : j.line.length >= 2 * width(j)
      ? "the line is full"
      : full && UNITS[c.type].reach === "melee" && c.type !== "chaplain"
        ? "the front row is full, and they fight hand to hand"
        : "not placed yet");
  // One line for each reason, however many are waiting.
  return [...new Set(out.map(why))].map((r) => `${out.filter((c) => why(c) === r).map((c) => unitOf(c.type, folkOf(c, ours(j))).name).join(" and ")}: ${r}`);
}

/** R-95: another hand-to-hand company would have to wait behind. */
export const crowded = (j: Journey, type: TypeId) => UNITS[type].reach === "melee"
  && type !== "chaplain"
  && j.line.filter((p) => p.row === 0 && !soft(p.type)).length >= width(j);
/** R-104 */
export const spoiled = (j: Journey, type: TypeId): string | null => {
  const f = scenario(j).field;
  return f.ford && UNITS[type].skill === "charge"
    ? "The mud here weakens a charge by 30%, all battle."
    : f.rain && UNITS[type].reach === "ranged"
      ? "The rain here weakens bows by 30%, all battle."
      : null;
};
/** R-93 */
export const numbers = (c: {
  id?: number;
  type: TypeId;
  arms: number;
  armour: number
}, of?: string) => ({
  attack: Math.round(unitOf(c.type, folkOf(c, of)).attack * (1 + STEP.arms * c.arms)),
  armour: unitOf(c.type, folkOf(c, of)).armour + STEP.armour * c.armour,
  speed: unitOf(c.type, folkOf(c, of)).speed - STEP.speed * c.armour
});

const firstLost = (j: Journey) => j.battle!.units.filter((u) => u.side === "player"
  && u.gone).sort((x, y) => x.goneRound - y.goneRound || x.goneAt - y.goneAt)[0];
/** Only advice that can be followed: someone sturdy who wasn't in front, or who can be hired. */
function standIn(j: Journey): { type: TypeId; hired: boolean } | null {
  const shields = ["menatarms", "spearmen", "aldith"] as TypeId[], funds = j.silver + helped(j);
  const inFront = (t: TypeId) => j.line.filter((p) => p.type === t && p.row === 0).length;
  // Aldith is no answer when two others already lead.
  const lead = j.line.filter(isGeneral).length < 2;
  const own = shields.find((t) => (t !== "aldith" || lead) && j.army.filter((c) => c.type === t && c.men >= WEAK).length > inFront(t));
  const buy = shields.find((t) => j.forHire.includes(t) && UNITS[t].price <= funds);
  return own ? { type: own, hired: false } : buy ? { type: buy, hired: true } : null;
}

/** R-96: whoever broke first in round 1 for want of shields. */
function heldBack(j: Journey): Wary | undefined {
  const first = firstLost(j);
  if (!first || first.goneRound > 1 || typeOf(first).armour >= 16 || first.type === "spearmen") return undefined;
  const began = j.line[Number(first.id.slice(1)) - 1];
  return began.row === 1 ? undefined : { id: began.id!, col: began.col, stand: standIn(j)?.type };
}

/** R-32: what went wrong, drawn from the battle itself. */
export function whyLost(j: Journey): string {
  const b = j.battle!;
  const lost = b.units.filter((u) => u.side === "player" && u.gone).sort((x, y) => x.goneRound - y.goneRound || x.goneAt - y.goneAt);
  if (b.outcome === "retreat" && !lost.length) return "Nothing yet: you left before you'd lost a company.";
  if (b.nightfall) return "Night fell with more of them standing than of yours.";
  const first = lost[0], name = typeOf(first).name;
  const began = j.line[Number(first.id.slice(1)) - 1] ?? first; // where the company stood at the muster
  const beside = j.line.filter((p) => (p.row === began.row && Math.abs(p.col - began.col) === 1)
    || (p.col === began.col && p.row !== began.row)).length;
  const reasons: string[] = [], foes = b.units.filter((u) => u.side === "enemy").length;
  const hurt = alive(b, "enemy").filter((u) => u.troops < u.max * 0.75).length;
  const healed = b.mended?.enemy ?? 0;
  const fled = lost.filter((u) => u.gone === "fled").length;
  const stand = standIn(j);
  const steady = stand
    && (stand.hired
      ? `hire ${unitOf(stand.type, ours(j)).name} and start them`
      : `start ${UNITS[stand.type].general ? "" : "your "}${unitOf(stand.type, ours(j)).name}`);
  const open = began.row === 1 && !j.line.some((p) => p.row === 0 && p.col === began.col);
  if (first.goneRound <= 2 && open)
    reasons.push(`${name} stood behind an empty front slot. Put somebody in front of them, or move them behind a company that holds.`);
  else if (first.goneRound === 1) {
    if (began.row === 1 && first.row === 0)
      reasons.push(`${name} came forward in round 1 and went down there. Let the first blows land on shields before you send anyone up.`);
    else if (typeOf(first).general && beside < 2)
      reasons.push(`${name} was beaten in round 1. A general with two companies close by, beside, behind or in front, is harder to bring down.`);
    else if (first.row === 0 && typeOf(first).armour < 16 && first.type !== "spearmen")
      reasons.push(`${name} went down in round 1. ${steady ? `Next time, ${steady} in that slot instead.${j.custom ? "" : " “Arrange for me” will do it."}` : "Start them in the back row, and have them step forward after round 1."}`);
    else reasons.push(`${name} went down in round 1. ${first.struck > 1 ? `They took ${first.struck} blows. ` : ""}Guard first, or beat one of theirs before it acts.`);
  }
  const thin = [...new Set(j.line.filter((p) => (p.id ?? 0) >= 0
    && (company(j, p.id)?.men ?? FULL) < WEAK).map((p) => `${unitOf(p.type, folkOf(p, ours(j))).name} with ${company(j, p.id)!.men} men`))];
  if (thin.length)
    reasons.unshift(`You sent in ${thin.join(" and ")}. Fewer men hit softer and break sooner${j.custom ? "." : ", so refill them before you buy anything else."}`);
  const total = (side: "player" | "enemy") => b.units.filter((u) => u.side === side).reduce((n, u) => n + u.max, 0);
  if (j.custom?.sides && total("enemy") > total("player") * 1.2)
    reasons.unshift(`They had ${total("enemy")} men to your ${total("player")}.`);
  if (j.custom?.sides?.[0] === "scotland"
    && b.units.some((u) => u.side === "player" && u.rush && typeOf(u).reach !== "ranged" && u.type !== "chaplain")
    && b.round >= 2)
    reasons.push("Some of your companies never made their first rush. Scots win early or not at all, so send them in together.");
  const cheapest = Math.min(...j.forHire.map((t) => UNITS[t].price), KIT_COST[0]);
  const purse = j.silver >= Math.max(30, cheapest);
  if (purse) reasons.unshift(`You still had ${j.silver} silver. More men or better armour would have been worth it.`);
  if (hurt >= 3) reasons.push(`${hurt} of their companies were hurt but still fighting. Finishing one is worth more than bruising three.`);
  if (healed >= 50) reasons.push(`Their chaplain put ${healed} men back on their feet. A bow or a gun can reach him.`);
  if (fled >= 3)
    reasons.push(`${fled} of your companies ran. ${b.units.some((u) => u.side === "player" && typeOf(u).general) ? "Rally them sooner." : "Bring a general, to rally them."}`);
  const refilled = lost.some((u) => u !== first && u.col === first.col && u.row === 0);
  if (reasons.length <= +purse)
    reasons.push(`${name} went first, in round ${first.goneRound}. ${first.row === 0 && !refilled ? "That slot stayed empty. Move a back-row company into the gap."
      : "The rest went one after another. Guard whoever they're all hitting, and set your own companies on one of theirs together."}`);
  if (j.line.length <= foes - 3 && j.silver + helped(j) >= Math.min(...j.forHire.map((t) => UNITS[t].price)))
    reasons.splice(1, 0, `You had ${j.line.length} companies against ${foes}. Numbers tell, so fill another slot before you improve anyone.`);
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

export const AID = 65, AID_TIMES = 4;
/** Those who could have fought: everyone, but only two of the generals. */
const able = (j: Journey) => j.army.filter((c) => !isGeneral(c)).length + Math.min(2, j.army.filter(isGeneral).length);
const beaten = (j: Journey) => j.battle!.units.some((u) => u.side === "enemy" && u.gone);
const token = (j: Journey) => j.line.length < able(j) / 2 || (j.battle!.round <= 2 && !beaten(j));
const helped = (j: Journey) => ((j.battle!.outcome === "loss" || beaten(j))
  && j.battle!.outcome !== "win"
  && j.tries < AID_TIMES
  && !token(j)
  ? AID
  : 0);

export function next(j: Journey): Journey {
  if (j.stage !== "result") return j;
  if (j.battle!.outcome !== "win") {
    // R-86: help arrives a few times, and it can't be taken back.
    const aid = helped(j);
    return {
      ...j,
      stage: "muster",
      wary: heldBack(j),
      tries: j.tries + (aid || j.battle!.outcome === "loss" ? 1 : 0),
      battle: null,
      auto: false,
      silver: j.silver + aid,
      past: []
    };
  }
  return scene(j) ? { ...j, stage: "story" } : march(j);
}

export function choose(j: Journey, flag: Flag): Journey {
  if (j.stage !== "story" || !scene(j)?.choices.some((c) => c.flag === flag)) throw new Error("No such choice here");
  return march({ ...j, flags: [...j.flags, flag] }, flag);
}

function march(j: Journey, won?: Flag): Journey {
  let army = homecoming(j), silver = j.silver + payday(j);
  if (won === "hild") army = recruit(recruit(army, "hild"), "archers", 60);
  if (won === "horses") army = recruit(army, "knights", 80);
  if (won === "duncan") army = recruit(recruit(army, "duncan"), "axemen", 80);
  if (won === "ransom") silver += 160;
  if (j.index === 1 && !captured(j, "duncan")) silver += 90; // R-92
  // R-122: between the later wars there is time to make good.
  if (j.index === LATER)
    army = j.army.map((c) => (army.some((x) => x.id === c.id)
      ? { ...army.find((x) => x.id === c.id)!, men: FULL }
      : { ...c, men: RAISED, arms: 0, armour: 0 }));
  if (j.index === LATER - 1 || j.index === BATTLES.length - 1)
    return { ...j, army, stage: "done", flags: j.index < LATER && captured(j, "voss") ? [...j.flags, "voss"] : j.flags, battle: null };
  return pitch({
    ...j,
    army,
    silver,
    forHire: [...BATTLES[j.index + 1].forHire],
    index: j.index + 1,
    tries: 0,
    wary: undefined,
    stage: "muster",
    battle: null,
    auto: false
  });
}

export const describe = (c: Company, of?: string) => `${unitOf(c.type, folkOf(c, of)).name} ${c.men}${c.arms ? `, ${KIT[c.arms].toLowerCase()} arms` : ""}${c.armour ? `, ${KIT[c.armour].toLowerCase()} armour` : ""}`;

export function feedbackText(j: Journey): string {
  const show = (n?: number) => (n ? `${n}/5` : "–");
  return ["Hearth & Banner: battle feedback", ...j.ratings.map((r) =>
    `Battle ${r.battle}${j.narrow ? " (3 wide)" : ""}: ${r.outcome}\n  Fun ${show(r.fun)} · Difficulty ${show(r.hard)} · Clear ${show(r.clear)}${r.note ? `\n  "${r.note}"` : ""}`),
    `Army: ${j.army.map((c) => describe(c, ours(j))).join("; ")}. Silver ${j.silver}`,
    `Choices: ${j.flags.join(", ") || "none yet"}`,
    ...(j.battle ? ["", "Last battle:", ...j.battle.log] : [])].join("\n");
}
