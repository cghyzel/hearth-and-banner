import { COMMANDS, EDGE, SKILLS, STEP, UNITS, WAY, unitOf, folkOf, type Folk, type Gift, type TypeId } from "../data/units";
import { roll } from "./random";

export type Side = "player" | "enemy";
export type Row = 0 | 1; // 0 front, 1 back
export type Gone = "fallen" | "fled" | "captured" | "wounded";
export type Unit = {
  id: string;
/** The company's own number in the campaign. Below zero for townsfolk. */ cid?: number;
  type: TypeId;
/** R-266: whose people they are. */ folk?: Folk;
/** R-277: townsfolk. */ town?: boolean;
/** R-343: one of a realm's own companies, which looks to a general. */ soldier?: boolean;
/** R-347, R-349 */ rank?: number;
/** R-349: companies it has finished off. */ felled?: number;
/** Still to make their first rush. */ rush?: boolean;
  side: Side;
  row: Row;
  col: number;
  troops: number;
  max: number;
  morale: number;
  guard: boolean;
  wall: string | null;
  brace: boolean;
  fury: boolean;
  ready: boolean;
  rest: { skill: number; command: number; rally: number; shot?: number };
/** R-424: the round a healer last tended them. */ tended?: number;
  gone: Gone | null; goneRound: number; arms: number; armour: number; struck: number; goneAt: number; waited?: boolean; dragged?: boolean;
  /** R-136: who is taking the blows meant for this company. */
  ward?: string | null;
  /** Cover given up when its turn came, handed back if it waits. */
  kept?: { guard: boolean; brace: boolean; walled: string[]; warded: string[] };
};
export type Field = {
  ford: boolean;
/** R-430: walls stand between the sides, and riders can't get round them. */ walled?: boolean;
  rain: boolean;
  snow?: boolean;
  width?: 3 | 4;
  corner?: boolean;
  drilled?: boolean;
/** Whose people stand on each side. */ folk?: Record<Side, Folk>
};
export type Placement = {
  type: TypeId;
  row: Row;
  col: number;
  troops?: number;
  arms?: number;
  armour?: number;
  id?: number;
/** R-347: stars a general has earned. */ rank?: number
};
export type Outcome = "win" | "loss" | "retreat";
export type Battle = {
  rng: number; round: number; order: string[]; units: Unit[]; field: Field; outcome: Outcome | null; nightfall: boolean;
  log: string[]; mended?: Record<Side, number>; gaveUp?: boolean;
  /** R-362: who waits in reserve on each side, and how many may stand on the field at once. */
  spare?: Record<Side, { size: number; wait: Placement[] }>;
};
export type Action =
  | { kind: "attack" | "skill" | "command" | "rally"; target: string }
  | { kind: "guard" | "retreat" | "wait" }
  | { kind: "swap"; col?: number }
  | { kind: "bring"; id: number; row: Row; col: number };
export type Event =
  | { kind: "hit"; from: string; to: string; troops: number; counter: boolean; shared?: true }
  | { kind: "morale" | "heal"; to: string; amount: number }
  | { kind: "gone"; to: string; how: Gone }
  | { kind: "word"; from: string; text: string };
export type Forecast = { target: string; min: number; max: number; counter: boolean; cost: [number, number] };

export const MAX_ROUNDS = 15;
export const WAVER = 40;
/** R-94: the lines are still closing in round 1. */
export const CLOSING = 0.8;
/** R-100: what holding a turn adds to the next blow. */
export const READY = 0.5;
/** R-10: what a company hits with when it is down to its last few, as a share of full strength. */
export const REMNANT = (globalThis as { REMNANT?: number }).REMNANT ?? 0.1;
/** R-18: how far along the row locked shields reach. */
export const WALL = Number((globalThis as { WALL?: number }).WALL ?? 2);
/** R-132: a company this small breaks and runs. */
export const BROKEN = 4;
/** Whether losing this many men finishes a company. */
export const breaks = (u: Unit, lost: number) => lost >= u.troops - BROKEN;
export const WADING_ROUNDS = 2;

/** R-120: the slots in a row. */
export const columns = (f: Field) => [0, 1, 2, 3].slice(0, f.width ?? 4);
/** R-24: orders that leave the turn to use. */
export const FREE = ["cry", "whisper", "relight"];
/** R-112: fired, and not yet loaded again. */
export const reloading = (u: Unit) => !!u.rest.shot;
/** Loading is done by its next turn, unless it still has that turn to lose. */
export const loadState = (b: Battle, u: Unit) => (!u.rest.shot
  ? null
  : u.rest.shot > 1 || current(b).id === u.id
    ? "Reloading"
    : "Nearly loaded");
/** R-125: nothing to choose: a cannon that is reloading can only wait. */
export const forced = (b: Battle) => !b.outcome && legalActions(b).every((a) => a.kind === "guard" || a.kind === "retreat");
export const typeOf = (u: Unit) => unitOf(u.type, u.town ? "town" : u.folk);
/** R-266: turns until a skill can be used again. */
export const restOf = (u: Unit) => { const n = SKILLS[typeOf(u).skill!].rest; return u.folk === "anjou" && n > 1 ? n - 1 : n; };
/** R-266: English companies cover each other along the row. */
export const closed = (b: Battle, u: Unit) => u.folk === "england"
  && alive(b, u.side).some((x) => x.row === u.row && Math.abs(x.col - u.col) === 1);
export const label = (u: Unit) => `${u.side === "enemy" && !typeOf(u).general ? "Enemy " : ""}${typeOf(u).name}`;
/** R-37: names a company in the reports, with its place when its side has another like it. */
const named = (b: Battle, u: Unit) => b.units.some((x) => x !== u && x.side === u.side && x.type === u.type)
  ? `${label(u)} (${u.row ? "back" : "front"} ${u.col + 1})` : label(u);
/** Companies are many, generals and the chaplain are one: "Axemen hit", "Duncan mac Raith hits". */
const one = (u: Unit) => !!typeOf(u).general || u.type === "chaplain";
const does = (u: Unit, single: string, many: string) => (one(u) ? single : many);
export const alive = (b: Battle, side?: Side) => b.units.filter((u) => !u.gone && (!side || u.side === side));
export const unit = (b: Battle, id: string) => b.units.find((u) => u.id === id)!;
export const current = (b: Battle) => unit(b, b.order[0]);
const foe = (s: Side): Side => (s === "player" ? "enemy" : "player");
const at = (b: Battle, side: Side, row: Row, col: number) => alive(b, side).find((u) => u.row === row && u.col === col);
const leads = (b: Battle, side: Side, gift: Gift) => alive(b, side).some((u) => UNITS[u.type].general?.gift === gift);
/** R-343: soldiers in the campaign with no general of theirs left on the field. Townsfolk never had one. */
export const adrift = (b: Battle, u: Unit) => !!u.soldier && !alive(b, u.side).some((x) => typeOf(x).general);
/** R-347: what each star adds to every blow of a general's side. */
export const STAR = 0.03,
/** R-349: and what each of its own stars does for a company. */ DRILL = { hits: 0.03, morale: 0.06 },
/** R-343 */ LOST = { hits: 0.9, morale: 1.25 };
const stars = (b: Battle, side: Side) => Math.max(0, ...alive(b, side).map((u) => (typeOf(u).general ? u.rank ?? 0 : 0)));
const drill = (u: Unit) => (typeOf(u).general ? 0 : u.rank ?? 0);
export const exposed = (b: Battle, u: Unit) => u.row === 0 || !at(b, u.side, 0, u.col);
export const wading = (b: Battle, u: Unit) => b.field.ford && b.round <= WADING_ROUNDS && u.side === "player" && u.row === 0;
export const speed = (b: Battle, u: Unit) => typeOf(u).speed - STEP.speed * u.armour + (leads(b, u.side, "swift") ? 1 : 0);

/** A company as it takes its place on the field. */
const stand = (field: Field, side: Side, p: Placement, id: string): Unit => ({
  id,
  ...(p.id !== undefined ? { cid: p.id } : {}),
  type: p.type,
  row: p.row,
  col: p.col,
  side,
  troops: p.troops ?? 100,
  max: p.troops ?? 100,
  morale: unitOf(p.type, folkOf(p, field.folk?.[side])).morale,
  ...(folkOf(p, field.folk?.[side]) === "town" ? { town: true } : {}),
  ...(field.folk ? { folk: field.folk[side], rush: field.folk[side] === "scotland" } : {}),
  guard: false, wall: null, brace: false, fury: false, ready: false, rest: { skill: 0, command: 0, rally: 0 }, gone: null, goneRound: 0,
  ...(p.rank ? { rank: p.rank } : {}), ...(field.folk && p.id !== undefined && p.id >= 0 ? { soldier: true } : {}),
  arms: p.arms ?? 0, armour: p.armour ?? 0, struck: 0, goneAt: 0,
});

export function createBattle(player: Placement[], enemy: Placement[], field: Field, seed: number, spare?: Record<Side, Placement[]>): Battle {
  const make = (side: Side, list: Placement[]) => {
    if (!list.length || list.length > 2 * columns(field).length) throw new Error(`A side has 1 to ${2 * columns(field).length} units`);
    const slots = new Set(list.map((p) => `${p.row}${p.col}`));
    if (slots.size !== list.length || list.some((p) => ![0, 1].includes(p.row) || !columns(field).includes(p.col)))
      throw new Error("Each unit needs its own slot in the front or back row");
    return list.map((p, i) => stand(field, side, p, `${side[0]}${i + 1}`));
  };
  const b: Battle = {
    rng: seed >>> 0, round: 0, order: [], units: [...make("player", player), ...make("enemy", enemy)],
    field,
    outcome: null,
    nightfall: false,
    log: [],
    ...(spare && spare.player.length + spare.enemy.length
      ? { spare: { player: { size: player.length, wait: spare.player }, enemy: { size: enemy.length, wait: spare.enemy } } }
      : {})
  };
  // R-19: a planned line is ready before the first blow lands.
  for (const u of b.units) if (u.row === 0 && (field.drilled || ["shields", "spears"].includes(typeOf(u).kind))) u.guard = true;
  startRound(b);
  beginTurn(b);
  return b;
}

function random(b: Battle): number {
  const [value, next] = roll(b.rng);
  b.rng = next;
  return value;
}

// ---- Reserves (R-362) ----

export const waiting = (b: Battle, side: Side) => b.spare?.[side].wait ?? [];
/** How many companies a side counts as, for deciding when it has had enough. */
const strength = (b: Battle, side: Side) => b.spare?.[side].size ?? b.units.filter((u) => u.side === side).length;
/** The empty places a reserve may fill: none until somebody has fallen. */
export const gaps = (b: Battle, side: Side): { row: Row; col: number }[] => (b.outcome
  || !waiting(b, side).length
  || alive(b, side).length >= strength(b, side)
  ? []
  : ([0, 1] as Row[]).flatMap((row) => columns(b.field).filter((col) => !at(b, side, row, col)).map((col) => ({ row, col }))));
/** Two generals at most stand on a side. */
export const newcomers = (b: Battle, side: Side) => {
  const full = alive(b, side).filter((u) => typeOf(u).general).length >= 2;
  return waiting(b, side).filter((p) => !full || !UNITS[p.type].general);
};
/** Whom the captains would send in, and where: fighters to the front, ahead of somebody if they can, and bows behind. */
export function bestBring(b: Battle, side: Side): Action | undefined {
  const free = gaps(b, side), able = newcomers(b, side); if (!free.length || !able.length) return undefined;
  const shoots = (p: Placement) => UNITS[p.type].reach === "ranged" || p.type === "chaplain",
    worth = (p: Placement) => (p.troops ?? 100) * (UNITS[p.type].armour + 10);
  const l = [...able].sort((x, y) => worth(y) - worth(x)),
    front = free.filter((g) => !g.row).sort((x, y) => +!!at(b, side, 1, y.col) - +!!at(b, side, 1, x.col)),
    back = free.filter((g) => g.row).sort((x, y) => +!!at(b, side, 0, y.col) - +!!at(b, side, 0, x.col));
  const foot = l.find((p) => !shoots(p)), bow = l.find(shoots);
  const [p, g] = front.length && foot ? [foot, front[0]] : bow && back.length ? [bow, back[0]] : [l[0], free[0]];
  return { kind: "bring", id: p.id!, ...g };
}

function enter(b: Battle, side: Side, a: Action & { kind: "bring" }): Unit {
  const s = b.spare![side],
    p = s.wait.find((k) => k.id === a.id)!,
    u = stand(b.field, side, { ...p, row: a.row, col: a.col }, `${side[0]}${b.units.filter((k) => k.side === side).length + 1}`);
  s.wait = s.wait.filter((k) => k !== p); u.guard = u.row === 0 && ["shields", "spears"].includes(typeOf(u).kind); b.units.push(u);
  b.log.push(`${named(b, u)} ${one(u) ? "comes" : "come"} in from the reserve.`);
  return u;
}

function startRound(b: Battle) {
  // Nobody is left to give the order, so the reserve comes in on its own.
  for (const side of ["player", "enemy"] as const) if (!alive(b, side).length)
    for (let a; (a = bestBring(b, side));) enter(b, side, a as Action & { kind: "bring" });
  b.round++;
  for (const u of b.units) u.waited = false;
  const keyed = alive(b).map((u) => ({ id: u.id, key: speed(b, u) + random(b) * 4 }));
  b.order = keyed.sort((x, y) => y.key - x.key).map((x) => x.id);
  b.log.push(`— Round ${b.round} —`);
}

function beginTurn(b: Battle) {
  const u = current(b);
  u.kept = {
    guard: u.guard,
    brace: u.brace,
    walled: b.units.filter((x) => x.wall === u.id).map((x) => x.id),
    warded: b.units.filter((x) => x.ward === u.id).map((x) => x.id)
  };
  u.guard = u.brace = false;
  for (const x of b.units) if (x.wall === u.id) x.wall = null; // R-18: cover lasts until its caller acts again
  for (const x of b.units) if (x.ward === u.id) x.ward = null;
  if (u.waited) return; // R-127: the same turn, taken later
  for (const k of ["skill", "command", "rally"] as const) u.rest[k] = Math.max(0, u.rest[k] - 1);
  if (u.rest.shot) u.rest.shot--;
}

/** R-18, R-134: whom this company's locked shields cover: its row, two each way, and whoever is behind it. */
export const covers = (b: Battle, u: Unit) => alive(b, u.side).filter((x) => (x.row === u.row && Math.abs(x.col - u.col) <= WALL)
  || (u.row === 0 && x.row === 1 && x.col === u.col));

/** R-23: a general with two companies close by, beside or behind, is shielded by them. */
export function sheltered(b: Battle, u: Unit): boolean {
  if (!typeOf(u).general) return false;
  return alive(b, u.side).filter((x) => (x.row === u.row && Math.abs(x.col - u.col) === 1)
    || (x.col === u.col && x.row !== u.row)).length >= 2;
}

// ---- What may be done ----

/** Enemies this unit can strike with an ordinary attack (R-04, R-05). */
export function reachable(b: Battle, u: Unit): Unit[] {
  const foes = alive(b, foe(u.side));
  const reach = typeOf(u).reach;
  if (reach === "ranged") return foes;
  if (reach === "melee" && u.row === 1) return [];
  const open = foes.filter((f) => exposed(b, f));
  if (typeOf(u).mounted && !b.field.walled) return open; // R-133: riders go wherever nobody stands in the way
  const far = (f: Unit) => Math.abs(f.col - u.col), near = Math.max(1, Math.min(...open.map(far)));
  return open.filter((f) => far(f) <= near);
}

export function targets(b: Battle, kind: "attack" | "skill" | "command" | "rally", u = current(b)): Unit[] {
  const t = typeOf(u);
  if (kind === "attack") return reloading(u) ? [] : reachable(b, u);
  if (kind === "rally") return t.general && !u.rest.rally ? alive(b, u.side).filter((a) => a.morale < 100) : [];
  if (kind === "command") {
    if (!t.general || u.rest.command) return [];
    if (t.general.command === "hold") return alive(b, u.side).some((a) => a.row === 0) ? [u] : [];
    if (t.general.command === "cry") return [u];
    if (t.general.command === "relight") return alive(b, u.side).some((x) => x !== u && reloading(x)) ? [u] : [];
    if (t.general.command === "ride")
      return alive(b, foe(u.side)).filter((f) => exposed(b, f)
        && (!b.field.walled || f.row === 0 || reachable(b, u).includes(f))); // R-133, R-430
    return alive(b, foe(u.side));
  }
  if (!t.skill || u.rest.skill || (u.dragged && (t.skill === "wall" || t.skill === "brace" || t.skill === "ward"))) return [];
  switch (t.skill) {
    case "wall": case "brace": return [u];
    case "ward":
      return alive(b, u.side).filter((a) => (a.row === u.row
        ? Math.abs(a.col - u.col) === 1
        : a.col === u.col && a.row > u.row)); // R-136: never from behind
    case "tend": return alive(b, u.side).filter((a) => a.id !== u.id && a.tended !== b.round && (a.troops < a.max || a.morale < 100));
    case "hail": return reloading(u) ? [] : reachable(b, u).filter((f) => f.row === 0).slice(0, 1);
    default: return reachable(b, u);
  }
}

/** R-07: empty front slots in other columns that a back-row unit may step into. */
export const openings = (b: Battle, u: Unit): number[] => (typeOf(u).fixed ? []
  : columns(b.field).filter((c) => c !== u.col && !at(b, u.side, 0, c) && (u.row === 1 || Math.abs(c - u.col) === 1))); // R-126

/** R-115: a cannon stays where it was set down. */
export const canSwap = (b: Battle, u: Unit) => !typeOf(u).fixed
  && !alive(b, u.side).some((x) => x.col === u.col && x.row !== u.row && typeOf(x).fixed);

/** R-127: once a round, while somebody else is still to act. */
export const canWait = (b: Battle) => !b.outcome && !current(b).waited && b.order.length > 1;

export function legalActions(b: Battle): Action[] {
  if (b.outcome) return [];
  const u = current(b);
  const out: Action[] = [];
  for (const kind of ["attack", "skill", "command", "rally"] as const) {
    const rows = new Set<Row>();
    for (const t of targets(b, kind)) {
      // A volley strikes a row, so one target stands for each row.
      const twin = kind === "skill" && typeOf(u).skill === "volley" && rows.has(t.row);
      rows.add(t.row);
      if (!twin) out.push({ kind, target: t.id });
    }
  }
  if (!u.dragged || !out.length) out.push({ kind: "guard" });
  out.push(...(canSwap(b, u) ? [{ kind: "swap" } as Action] : []), ...openings(b, u).map((col): Action => ({ kind: "swap", col })));
  if (canWait(b) && out.some((a) => a.kind !== "guard")) out.push({ kind: "wait" });
  const fresh = bestBring(b, u.side); if (fresh) out.push(fresh);
  if (u.side === "player") out.push({ kind: "retreat" });
  return out;
}

const isLegal = (b: Battle, a: Action) => {
  if (b.outcome) return false;
  if (a.kind === "swap" && a.col !== undefined) return openings(b, current(b)).includes(a.col);
  if (a.kind === "wait") return canWait(b);
  if (a.kind === "bring")
    return newcomers(b, current(b).side).some((p) => p.id === a.id)
      && gaps(b, current(b).side).some((g) => g.row === a.row && g.col === a.col);
  if (a.kind === "swap") return canSwap(b, current(b));
  if (a.kind === "guard" && current(b).dragged) return legalActions(b).some((x) => x.kind === "guard");
  if (!("target" in a)) return a.kind !== "retreat" || current(b).side === "player";
  return targets(b, a.kind).some((t) => t.id === a.target);
};

// ---- Strikes ----

export type Strike = {
  from: Unit;
  to: Unit;
  power: number;
  charge?: boolean;
  aimed?: boolean;
  hook?: boolean;
  counter?: boolean;
/** R-137: a defender's share of a blow meant for this company. `answers` when the defender may strike back. */ meant?: Unit;
  answers?: boolean
};
/** R-137: how much of a blow falls on whoever is defending its target. */
export const SHARE = { ward: 0.5, wall: 0.25 };

/** R-136, R-137: a blow is shared with whoever stands in for its target, or called the locked shields over it. */
function strikes(b: Battle, a: Action): Strike[] {
  const t = typeOf(current(b));
  const sweeps = (a.kind === "attack" && t.fixed) || (a.kind === "skill" && ["cleave", "volley", "hail"].includes(t.skill!));
  const standing = (id?: string | null) => (id ? b.units.find((x) => x.id === id && !x.gone) : undefined);
  return aim(b, a).flatMap((s) => {
    const ward = sweeps ? undefined : standing(s.to.ward),
      far = s.aimed ? undefined : standing(s.to.wall),
      wall = far && (typeOf(s.from).reach === "ranged" || exposed(b, far))
        ? far
        : undefined /* only arrows reach past a standing company */,
      by = ward ?? wall;
    if (!by || by === s.to) return [s];
    const part = ward ? SHARE.ward : SHARE.wall;
    return [{ ...s, power: s.power * (1 - part) }, {
      ...s,
      to: by,
      power: s.power * part,
      hook: false,
      meant: s.to,
      answers: !!ward && !s.hook
    }];
  });
}

function aim(b: Battle, a: Action): Strike[] {
  const u = current(b);
  if (a.kind === "attack") {
    const to = unit(b, a.target), aimed = !!typeOf(u).fixed;
    const behind = aimed && to.row === 0 ? at(b, to.side, 1, to.col) : undefined; // R-114
    return [{ from: u, to, power: 1, aimed }, ...(behind ? [{ from: u, to: behind, power: 0.5, aimed }] : [])];
  }
  if (a.kind === "command") {
    const to = unit(b, a.target);
    const c = typeOf(u).general!.command;
    if (c === "ride") return [{ from: u, to, power: 1.5 }];
    if (c === "loose")
      return alive(b, u.side).filter((x) => typeOf(x).reach === "ranged" && !reloading(x)).map((from) => ({ from, to, power: 0.6 }));
    return [];
  }
  if (a.kind !== "skill") return [];
  const to = unit(b, a.target);
  switch (typeOf(u).skill) {
    case "cleave": return [{ from: u, to, power: 0.85 }, ...alive(b, to.side)
      .filter((x) => x.row === to.row && Math.abs(x.col - to.col) === 1 && exposed(b, x)).map((x) => ({ from: u, to: x, power: 0.55 }))];
    case "volley": return alive(b, to.side).filter((x) => x.row === to.row).map((x) => ({ from: u, to: x, power: 0.6 }));
    case "aimed": case "picked": return [{ from: u, to, power: 1.5, aimed: true }];
    case "hook": return [{ from: u, to, power: 1, aimed: true, hook: true }];
    case "ranks": return [{ from: u, to, power: 0.55 }];
    case "hail": return alive(b, to.side).filter((x) => x.row === 0).map((x) => ({ from: u, to: x, power: 0.65 }));
    case "charge": return [{ from: u, to, power: 1.5, charge: true }];
    default: return [];
  }
}

export function damage(b: Battle, s: Strike): number {
  const A = typeOf(s.from), D = typeOf(s.to);
  const armour = (D.armour + STEP.armour * s.to.armour) * (A.id === "crossbows" ? 0.5 : A.pierce ?? 1);
  let n = A.attack * (1
    + STEP.arms * s.from.arms) * 2.1 * (REMNANT + (1 - REMNANT) * s.from.troops / Math.max(100, s.from.max)) * 100 / (100 + armour * 4);
  let power = s.power;
  if (s.charge && D.id === "spearmen") power *= 0.8 / 1.5;
  if (s.charge && b.field.ford) power *= 0.7;
  n *= power;
  if (b.round === 1) n *= CLOSING;
  if (A.gun && leads(b, s.from.side, "guns")) n *= 1.1;
  if (A.beats.includes(D.kind)) n *= 1 + EDGE; // R-130
  if (A.id === "spearmen") n *= s.from.row === 0 ? 1.2 : 0.85;
  if (A.reach === "ranged") {
    if (b.field.rain) n *= 0.7;
    if (s.to.row === 1 && A.id !== "longbowmen") n *= 0.8;
    if (leads(b, s.from.side, "bows")) n *= 1.1;
  }
  if (A.id === "axemen" && leads(b, s.from.side, "axes")) n *= 1.15;
  n *= (1 + STAR * stars(b, s.from.side)) * (1 + DRILL.hits * drill(s.from));
  if (adrift(b, s.from)) n *= LOST.hits;
  if (s.from.morale < WAVER) n *= 0.8;
  if (s.from.fury) n *= 1.2;
  if (s.from.ready && !s.counter) n *= 1 + READY;
  if (wading(b, s.from)) n *= 0.8;
  if (closed(b, s.to)) n *= WAY.close;
  if (s.to.folk === "free") n *= WAY.cover;
  if (s.from.rush && !s.counter && A.reach !== "ranged") n *= WAY.rush;
  if (sheltered(b, s.to)) n *= 0.8;
  if (!s.aimed) {
    if (s.to.guard || s.to.brace || s.to.wall) n *= 0.55; // R-12: one kind of cover at a time
  }
  return n;
}

const LOW = 0.9, HIGH = 1.1;

/** R-11, R-25: who strikes back. Set spears also cover the units beside them and the one in front. */
function striker(b: Battle, s: Strike): Unit | undefined {
  if (typeOf(s.from).reach === "ranged" || s.hook) return undefined;
  if (s.meant) return s.answers && !striker(b, { ...s, to: s.meant, meant: undefined }) ? s.to : undefined; // one answer to a blow
  if (s.to.brace || (s.charge && s.to.type === "spearmen")) return s.to;
  return spearCover(b, s.to);
}

/** Set spears that would strike back on this unit's behalf. */
export const spearCover = (b: Battle, u: Unit): Unit | undefined => spearsBy(b, u)[0];
/** R-406: every company whose set spears cover this one. */
export const spearsBy = (b: Battle, u: Unit): Unit[] => alive(b, u.side).filter((x) => x.brace && x !== u
  && ((x.row === u.row && Math.abs(x.col - u.col) === 1) || (x.row === 1 && u.row === 0 && x.col === u.col)));

/** R-13, R-102: what an action would do, played out once with the weakest blows and once with the strongest. */
export function forecast(b: Battle, a: Action): Forecast[] {
  const runs = [LOW, HIGH].map((edge) => {
    const c: Battle = { ...b, units: b.units.map((u) => ({ ...u })), log: [] };
    const whole = edge === LOW ? Math.floor : Math.ceil, other = edge === LOW ? HIGH : LOW, back = edge === LOW ? Math.ceil : Math.floor;
    const out = new Map<string, { lost: number; cost: number; counter: boolean }>();
    const blow = (s: Strike, n: number) => {
      const lost = Math.min(s.to.troops, Math.max(1, n));
      s.to.troops -= lost;
      if (s.to.troops <= 0)
        leave(c, s.to, "fallen", []);
      else if (s.to.troops <= BROKEN) leave(c, s.to, "fled", []); else shake(c, s.to, jolt(s, lost), []);
      return lost;
    };
    for (const s of strikes(c, a)) {
      const f = out.get(s.to.id) ?? { lost: 0, cost: 0, counter: false };
      out.set(s.to.id, f);
      const from = striker(c, s);
      f.counter ||= !!from;
      if (s.to.gone || s.from.gone) continue;
      f.lost += blow(s, whole(damage(c, s) * edge));
      if (!from || from.gone || s.from.gone) continue;
      const answer: Strike = { from, to: s.from, power: 0.8, counter: true };
      f.cost += blow(answer, back(damage(c, answer) * other));
    }
    return out;
  });
  const [weak, strong] = runs;
  return [...weak].map(([target, w]) => {
    const g = strong.get(target)!;
    return {
      target,
      min: Math.min(w.lost, g.lost),
      max: Math.max(w.lost, g.lost),
      counter: w.counter,
      cost: [Math.min(w.cost, g.cost), Math.max(w.cost, g.cost)]
    };
  });
}

// ---- Doing it ----

function shake(b: Battle, u: Unit, amount: number, ev: Event[]) {
  if (u.gone) return;
  const loss = Math.round(amount * (leads(b, u.side, "steady")
    ? 0.75
    : 1) * (adrift(b, u) ? LOST.morale : 1) * (1 - DRILL.morale * drill(u)) * (u.folk === "free" ? WAY.home : 1));
  if (loss <= 0) return;
  u.morale = Math.max(0, u.morale - loss);
  ev.push({ kind: "morale", to: u.id, amount: -loss });
  if (u.morale === 0) leave(b, u, "fled", ev);
}

function lift(u: Unit, amount: number, ev: Event[]) {
  const gain = Math.min(100 - u.morale, amount);
  if (gain > 0) { u.morale += gain; ev.push({ kind: "morale", to: u.id, amount: gain }); }
}

function leave(b: Battle, u: Unit, how: Gone, ev: Event[]) {
  const general = !!typeOf(u).general;
  const side = b.units.filter((x) => x.side === u.side);
  // R-43: an enemy general is taken only while no more than two of their companies are gone, and slips away after that.
  if (general)
    u.gone = u.side === "player" ? "wounded" : b.field.corner || side.length - alive(b, u.side).length <= 2 ? "captured" : "fled";
  else u.gone = how;
  u.goneRound = b.round;
  u.goneAt = b.log.length;
  for (const x of b.units) { if (x.wall === u.id) x.wall = null; if (x.ward === u.id) x.ward = null; } // R-26
  ev.push({ kind: "gone", to: u.id, how: u.gone });
  b.log.push(`${named(b, u)} ${u.gone === "fled" ? (u.troops <= 0 ? "is beaten, and slips away" : does(u, "flees the field", "flee the field")) : u.gone === "captured" ? "is taken prisoner" : u.gone === "wounded" ? "is carried from the field, wounded" : does(u, "is destroyed", "are destroyed")}.`);
  for (const f of alive(b, foe(u.side))) lift(f, general ? 8 : 4, ev);
  for (const a of alive(b, u.side)) shake(b, a, general ? 14 : 7, ev);
}

/** How far a blow shakes the company it lands on. */
const jolt = (s: Strike, n: number) => n * 0.6 + (typeOf(s.from).shock ?? 0) * s.power + (s.charge && s.to.type !== "spearmen" ? 8 : 0);
function hit(b: Battle, s: Strike, ev: Event[], counter = false) {
  if (s.to.gone || s.from.gone) return;
  const d = damage(b, s) * (LOW + random(b) * (HIGH - LOW));
  const n = Math.min(s.to.troops, Math.max(1, Math.round(d)));
  s.to.troops -= n;
  if (b.round === 1) s.to.struck++;
  ev.push({ kind: "hit", from: s.from.id, to: s.to.id, troops: n, counter, ...(s.meant ? { shared: true as const } : {}) });
  if (s.meant)
    b.log.push(`${named(b, s.to)} ${does(s.to, "shares", "share")} the blow meant for ${named(b, s.meant)}: ${n} lost, ${s.to.troops} left.`);
  else b.log.push(`${named(b, s.from)} ${counter ? does(s.from, "strikes back at", "strike back at") : does(s.from, "hits", "hit")} ${named(b, s.to)}: ${n} lost, ${s.to.troops} left.`);
  if (s.hook) { // R-117
    s.to.dragged = true;
    s.to.guard = s.to.brace = false; s.to.wall = s.to.ward = null;
    for (const x of b.units) { if (x.wall === s.to.id) x.wall = null; if (x.ward === s.to.id) x.ward = null; }
  }
  if (s.to.troops <= 0) leave(b, s.to, "fallen", ev);
  else if (s.to.troops <= BROKEN) leave(b, s.to, "fled", ev);
  else shake(b, s.to, jolt(s, n), ev);
  if (unit(b, s.to.id).gone) s.from.felled = (s.from.felled ?? 0) + 1;
}

export function perform(before: Battle, a: Action): { battle: Battle; events: Event[] } {
  if (!isLegal(before, a)) throw new Error("That action isn't possible now");
  const b = structuredClone(before);
  const ev: Event[] = [];
  const u = current(b);
  const t = typeOf(u);
  const wasFired = u.fury;
  const say = (text: string) => { ev.push({ kind: "word", from: u.id, text }); b.log.push(`${named(b, u)}: ${text}.`); };

  if (a.kind === "retreat") {
    b.log.push("You sound the retreat.");
    b.outcome = "retreat";
    return { battle: b, events: ev };
  }
  if (a.kind === "bring") { // it costs nobody's turn, and they act from the next round
    ev.push({ kind: "word", from: enter(b, u.side, a).id, text: "Comes in" });
    return { battle: b, events: ev };
  }
  if (a.kind === "wait") {
    u.waited = true;
    u.guard = u.kept?.guard ?? false; u.brace = u.kept?.brace ?? false;
    for (const x of b.units) if (u.kept?.walled.includes(x.id) && !x.gone && !x.wall) x.wall = u.id;
    for (const x of b.units) if (u.kept?.warded?.includes(x.id) && !x.gone) x.ward = u.id;
    b.order = [...b.order.slice(1), u.id];
    say("Wait");
    beginTurn(b);
    return { battle: b, events: ev };
  }
  if (a.kind === "attack") ev.push({ kind: "word", from: u.id, text: typeOf(u).reach === "ranged" ? "Shoot" : "Attack" });
  const list = strikes(b, a), wasReady = u.ready;
  if (a.kind === "guard" || (a.kind === "skill" && (t.skill === "wall" || t.skill === "brace" || t.skill === "ward")))
    u.ready = true; // R-100
  if (a.kind === "guard") { u.guard = true; say("Guard"); lift(u, 5, ev); }
  if (a.kind === "swap") {
    const aside = a.col !== undefined && u.row === 0;
    if (a.col !== undefined) u.col = a.col;
    if (aside) u.row = 1; // stepping sideways: the front again, below
    const other = aside ? undefined : at(b, u.side, u.row ? 0 : 1, u.col);
    if (other) { other.row = u.row; if (other.row === 0) other.guard = true; }
    u.row = u.row ? 0 : 1;
    if (u.row === 0) u.guard = true; // R-17
    say(u.row
      ? does(u, "Falls back", "Fall back")
      : aside
        ? does(u, "Steps across", "Step across")
        : does(u, "Steps forward", "Step forward"));
  }
  if (a.kind === "rally") { u.rest.rally = 3; say("Rally"); lift(unit(b, a.target), 20, ev); }
  if (a.kind === "skill") {
    const skill = t.skill!;
    u.rest.skill = restOf(u);
    say(SKILLS[skill].name);
    if (skill === "wall") for (const x of covers(b, u)) x.wall = u.id;
    if (skill === "brace") u.brace = true;
    if (skill === "ward") {
      u.guard = true;
      const x = unit(b, a.target);
      x.ward = u.id;
      b.log.push(`${typeOf(u).name} stands in for ${named(b, x)}.`);
    }
    if (skill === "tend") {
      const x = unit(b, a.target);
      for (const y of alive(b, u.side)) {
        const near = y.row === x.row && Math.abs(y.col - x.col) === 1;
        if ((y !== x && !near) || y.tended === b.round) continue;
        const n = given(u, y, near);
        y.troops += n; if (n || y === x) y.tended = b.round;
        b.mended ??= { player: 0, enemy: 0 };
        b.mended[u.side] += n;
        if (n) {
          ev.push({ kind: "heal", to: y.id, amount: n });
          b.log.push(`${named(b, y)} ${does(y, "gets", "get")} ${n} back, ${y.troops} standing.`);
        }
        else if (y.morale < 100) b.log.push(`${named(b, y)} ${does(y, "takes", "take")} heart.`);
        lift(y, near ? 6 : 12, ev);
      }
    }
  }
  if (a.kind === "command") {
    const c = t.general!.command;
    u.rest.command = COMMANDS[c].rest;
    say(COMMANDS[c].name);
    if (c === "hold") for (const x of alive(b, u.side)) if (x.row === 0) { if (!x.dragged) x.guard = true; lift(x, 12, ev); }
    if (c === "whisper" || c === "cry") {
      const n = Math.round((c === "cry" ? 12 : 24) * (leads(b, foe(u.side), "steady") ? 0.75 : 1));
      const steady = alive(b, foe(u.side)).find((x) => typeOf(x).general?.gift === "steady");
      b.log.push(`${c === "cry" ? "Every company facing them" : named(b, unit(b, a.target))} ${c === "cry" || one(unit(b, a.target)) ? "loses" : "lose"} ${n} morale${steady && (c === "cry" || steady !== unit(b, a.target)) ? `; ${typeOf(steady).name} steadies them` : ""}.`);
    }
    if (c === "relight") for (const x of alive(b, u.side)) if (x !== u) x.rest.shot = 0; // R-119
    if (c === "whisper") shake(b, unit(b, a.target), 24, ev);
    if (c === "cry") {
      for (const x of alive(b, u.side)) x.fury = true;
      for (const x of alive(b, foe(u.side))) shake(b, x, 12, ev);
    }
  }
  for (const s of list) {
    const back = striker(b, s);
    hit(b, s, ev);
    if (back) hit(b, { from: back, to: s.from, power: 0.8, counter: true }, ev, true);
  }
  // R-112: whoever fired misses their next turn's shot, unless they fired by ranks.
  if (!(a.kind === "skill" && t.skill === "ranks")) for (const s of list) if (typeOf(s.from).gun) s.from.rest.shot = 2;
  for (const s of list) if (s.from !== u || wasReady) s.from.ready = false;
  if (list.length) u.rush = false;
  if (!isFree(before, a)) u.dragged = false;
  if (isFree(before, a)) { settleOutcome(b); return { battle: b, events: ev }; }
  if (wasFired) u.fury = false; // R-16: the cry lasts through the next action
  advance(b);
  return { battle: b, events: ev };
}

const share = (b: Battle, side: Side) => {
  const all = b.units.filter((u) => u.side === side);
  return alive(b, side).reduce((n, u) => n + u.troops, 0) / all.reduce((n, u) => n + u.max, 0);
};

/** R-35: what a chaplain can give back, to the company tended or to one beside it. */
export const tending = (u: Unit, near: boolean) => Math.ceil((near ? 12 : 25) * Math.min(1, u.troops / 100));

/** R-35: nobody gets back more than are still standing to be tended. */
export const given = (u: Unit, to: Unit, near: boolean) => Math.max(0, Math.min(tending(u, near), to.max - to.troops, to.troops));

/** How many men tending this company would give back to it now. */
export const mends = (b: Battle, id: string) => given(current(b), unit(b, id), false);

/** R-33: the beaten side still has somebody on the field, but no hope. */
export const yielded = (b: Battle) => !!b.gaveUp
  || !b.nightfall && (b.outcome === "win" ? alive(b, "enemy") : b.outcome === "loss" ? alive(b, "player") : []).length > 0;
const troops = (b: Battle, side: Side) => alive(b, side).filter((u) => u.type !== "chaplain").reduce((n, u) => n + u.troops, 0);
const helpless = (b: Battle, side: Side) => !waiting(b, side).length && (alive(b, side).every((u) => u.type === "chaplain")
  || (alive(b, side).length <= strength(b, side) * 3 / 8
    && troops(b, side) < troops(b, foe(side)) / (b.round >= 7 || alive(b, side).length === 1 ? 2 : 4))); // R-107

/** R-273: one more company lost, and the rest may give up. */
export const brink = (b: Battle, side: Side) => {
  const n = alive(b, side).length - 1;
  return !waiting(b, side).length
    && n > 0
    && n <= strength(b, side) * 3 / 8
    && troops(b, side) < troops(b, foe(side)) / (b.round >= 7 || n === 1 ? 1.5 : 3);
};

/** R-24: words are free, blows cost the turn. */
export const isFree = (b: Battle, a: Action) => a.kind === "rally"
  || (a.kind === "command" && FREE.includes(typeOf(current(b)).general!.command));

function settleOutcome(b: Battle) {
  if (helpless(b, "enemy")) b.outcome = "win"; // chaplains left alone yield
  else if (helpless(b, "player")) b.outcome = "loss";
  if (!b.outcome || !yielded(b)) return;
  b.gaveUp = true;
  const lost = b.outcome === "win" ? "enemy" : "player", all = b.units.filter((u) => u.side === lost);
  b.log.push(`What is left of ${lost === "enemy" ? "their" : "your"} side yields: ${all.filter((u) => u.gone).length} of ${all.length} companies are gone.`);
  // R-98
  for (const u of b.outcome === "win" ? alive(b, "enemy") : []) {
    if (!typeOf(u).general) continue;
    if (b.field.corner) { // R-123
      Object.assign(u, { gone: "captured", goneRound: b.round, goneAt: b.log.length });
      b.log.push(`${typeOf(u).name} is taken, with nowhere left to ride.`);
      continue;
    }
    const alone = alive(b, "enemy").length === 1;
    Object.assign(u, { gone: "fled", goneRound: b.round, goneAt: b.log.length });
    b.log.push(`${typeOf(u).name} ${alone ? "sees it is over, and rides away" : "rides away while the others lay down their arms"}.`);
  }
}

function advance(b: Battle) {
  settleOutcome(b);
  if (b.outcome) return;
  b.order = b.order.slice(1).filter((id) => !unit(b, id).gone);
  if (!b.order.length) {
    if (b.round >= MAX_ROUNDS) {
      b.nightfall = true;
      b.outcome = share(b, "player") > share(b, "enemy") ? "win" : "loss";
      b.log.push("Night falls.");
      return;
    }
    startRound(b);
  }
  beginTurn(b);
}
