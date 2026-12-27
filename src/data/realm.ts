import type { Folk, House, TypeId } from "./units";
import { britain } from "./maps/britain";
export type { House } from "./units";

/** Realms and provinces are named by the map a campaign is played on (R-392). */
export type RealmId = string;
export type Owner = RealmId | "free";
export type ProvinceId = string;
export type BuildingId = "market" | "church" | "barracks" | "yard" | "stables" | "smithy";
export type CraftId = "engines" | "masons" | "mail" | "clerks";

export const seasons = (n: number) => `${n} season${n === 1 ? "" : "s"}`;


export type Realm = { name: string; ruler: string; capital: ProvinceId; colour: string; pitch: string; people: string; /** How its troops look and fight. */ folk: Exclude<Folk, "free">; /** "The Angevins hold", not "holds". */ many?: boolean; /** R-287: what a company on guard takes off unrest on Hard. */ guard: number; /** R-391 */ harder?: boolean };
export type Province = { name: string; city: string; owner: Owner; pop: number; dev: number; fort: number; unrest: number; near: ProvinceId[]; home?: House; note: string };
export const BUILDINGS: Record<BuildingId, { name: string; cost: number; turns: number; text: string; opens: TypeId[] }> = {
  market: { name: "Market", cost: 130, turns: 2, text: "This city pays 40% more.", opens: [] },
  church: { name: "Abbey", cost: 110, turns: 2, text: "Unrest −5 a turn.", opens: ["chaplain"] },
  barracks: { name: "Garrison", cost: 110, turns: 2, text: "", opens: ["menatarms", "axemen"] },
  yard: { name: "Archery yard", cost: 110, turns: 2, text: "", opens: ["crossbows"] },
  stables: { name: "Stables", cost: 145, turns: 2, text: "", opens: ["knights"] },
  smithy: { name: "Smithy", cost: 130, turns: 2, text: "Forges better arms and armour.", opens: [] },
};
export const BUILDING_IDS = Object.keys(BUILDINGS) as BuildingId[];
/** R-222: things a city can learn, for the whole realm. */
export const CRAFTS: Record<CraftId, { name: string; cost: number; turns: number; needs: BuildingId; dev: number; text: string }> = {
  engines: { name: "Siege engines", cost: 200, turns: 2, needs: "smithy", dev: 2, text: "Enemy walls protect one step less." },
  masons: { name: "Building in stone", cost: 90, turns: 2, needs: "church", dev: 2, text: "Your cities can build strong castles and curtain walls." },
  mail: { name: "Master smiths", cost: 260, turns: 2, needs: "smithy", dev: 3, text: "Your smithies can make the best arms and armour." },
  clerks: { name: "Clerks and tallies", cost: 220, turns: 2, needs: "church", dev: 3, text: "Every city pays 10% more." },
};
export const CRAFT_IDS = Object.keys(CRAFTS) as CraftId[];
/** Any city can raise these. */
export const LEVY: TypeId[] = ["spearmen", "archers"];

/** R-356: `people` is what a city needs, in tens of thousands, before it can grow past each level. */
export const DEVELOP = { cost: [0, 115, 195, 300, 415], turns: 3, people: [0, 15, 22, 32, 42] };
/** R-360: what comes back to those who hold a city: a share of their own lost men, a share of the beaten who are taken and join them, and how much of the townsfolk's losses is still felt a season later. */
export const HELD = { back: 0.2, captives: 0.25, felt: 0.6 };
/** R-357: the share of its people a city loses to a storm, and to each season under siege. */
export const TOLL_OF_WAR = { storm: 0.15, siege: 0.04 };
export const FORTS = ["No walls", "Motte and ditch", "Castle keep", "Strong castle", "Curtain wall"];
export const FORTIFY = { cost: [70, 115, 195, 300], turns: 2, repair: 50 };
export const TAXES = [{ name: "Low", rate: 0.6, unrest: -6 }, { name: "Fair", rate: 1, unrest: 0 }, { name: "High", rate: 1.45, unrest: 9 }];

/** R-346: what a general does for the realm, apart from battle. */
export type Talent = "calm" | "steward" | "recruiter" | "siege" | "hardy" | "keeper" | "raider";
export const TALENTS: Record<Talent, { name: string; text: string }> = {
  calm: { name: "Peacemaker", text: "Unrest −4 a turn in the city where they stay." },
  steward: { name: "Steward", text: "The city where they stay pays 25% more." },
  recruiter: { name: "Recruiter", text: "New companies and fresh men cost their army 25% less." },
  siege: { name: "Castle-breaker", text: "Enemy walls protect one step less." },
  hardy: { name: "Hardy", text: "Their army loses nobody to winter marches, and half as many to sieges." },
  keeper: { name: "Keeper", text: "Hunger weakens a besieged city half as much while they are in it." },
  raider: { name: "Raider", text: "60 silver for every city they take." },
};
export type HouseOf = { short: string; realm: Owner | null; age: number; talent: Talent; oath: string; /** Whom they serve, when it is none of the realms. */ serves?: string; heirs: Heir[] };
export type Heir = [name: string, short: string, says: string];
export type Coming = { who: House; /** Told in place of the text when they join this realm. */ said?: { realm: RealmId; text: string }; /** They go wherever this general is. The event itself needs them taken prisoner from the realm they began in. */ husband?: { who: House; of: RealmId }; when: [season: "summer" | "winter", year: number]; /** Whom they come to: a realm, whoever holds a province, or the smallest realm. */ to: RealmId | ProvinceId | "smallest"; /** Whom they go to if nobody holds that place. */ or?: RealmId; title: string; text: string; /** Said when the game has gone another way. */ also?: string };
/** R-388: what a governor costs a season, how many a realm can have, and what most of them take off unrest. */
export const GOVERNOR = { wage: 10, most: 3, calm: 3 };
/** R-390: real events that ask the player something. What happened is told first. The bargain is the game's own. */
export type AnswerId = "razed" | "kept" | "paid" | "served" | "crown" | "church";
/** What it is called on this map. What it does is in ANSWERS. */
export type Answer = { id: AnswerId; name: string };
export type Dilemma = { id: string; when: [season: "summer" | "winter", year: number]; title: string; real: string; asks: string; answers: [Answer, Answer] };
export const LAWS = { razed: 2, crown: 0.05, church: 3, silver: 120 };
export const ANSWERS: Record<AnswerId, { text: string; cost?: number }> = {
  razed: { cost: 100, text: `Unrest −${LAWS.razed} a turn in all your cities, for good` }, kept: { text: "One more company of townsfolk defends each of your cities, for good" },
  paid: { text: `+${LAWS.silver} silver, once` }, served: { text: "" },
  crown: { text: `Your cities pay ${LAWS.crown * 100}% more, for good` }, church: { text: `Every abbey of yours takes ${LAWS.church} more off unrest a turn, for good` },
};

type Season = [season: "summer" | "winter", year: number];
/** R-242: real events that stir the game, in the season they are heard of. The story itself is in CHRONICLE. Summer is April to September; winter is named for the year it begins in. */
export type Happening = { when: Season; /** Its entry in CHRONICLE. */ title: string; pop?: number; unrest?: number; /** Only here, or only this realm. */ at?: ProvinceId; realm?: RealmId };
/** R-331: what was really going on, season by season, whatever has become of the game's own kingdoms. See the note in 03-tasks.md. */
export type Entry = { when: Season; /** As it is known: a day, a month or only a year. */ date: string; title: string; text: string };
/** Who really ruled, by the season it began in. */
export type Reign = [...Season, who: string];
export const turnAt = (season: "summer" | "winter", year: number) => (year - START_YEAR) * 2 + +(season === "winter");
/** "summer 1141", or "winter 1140–41", which runs into the next year. */
export const named = (turn: number) => { const y = START_YEAR + Math.floor(turn / 2); return turn % 2 ? `winter ${y}–${String(y + 1).slice(2)}` : `summer ${y}`; };
/** R-251 */
export const realRulers = (turn: number) => Object.keys(REIGNS).map((land) => ({ land, who: REIGNS[land].filter(([s, y]) => turnAt(s, y) <= turn).at(-1)![2] }));
export const chronicle = (turn: number) => CHRONICLE.filter((x) => turnAt(...x.when) === turn);

/** R-335: how hard a province is to reach: 2 far off, 1 on the edge, 0 in the middle. Far off is a long way from everywhere with two roads in at most. */
export const remote = (p: ProvinceId): 0 | 1 | 2 => {
  let ring = [p], steps = 0, sum = 0; const seen = new Set(ring);
  while (ring.length) { sum += steps++ * ring.length; ring = ring.flatMap((q) => PROVINCES[q].near).filter((q) => !seen.has(q) && !!seen.add(q)); }
  const mean = sum / (PROVINCE_IDS.length - 1); return mean < FAR ? 0 : PROVINCES[p].near.length <= 2 ? 2 : 1;
};
/** R-310: one good for each province. What it does is for the whole realm that has it. The more remote the province, the more it does (R-335). */
export const GOOD_KINDS = ["cattle", "herring", "ore", "lead", "wool", "salt", "oak", "iron", "grain", "tin", "wine"] as const;
export type GoodKind = (typeof GOOD_KINDS)[number];
export type Good = { /** Which of the game's effects it has. */ kind: GoodKind; name: string; text: string; /** How strong it is, as a share of the price saved or a figure to add. */ by: number; /** Silver a turn besides. */ pays?: number };
/** Silver for each good that comes from a trade partner, and how long a broken word is remembered. */
export const TOLL = 10, FAITHLESS = 8, /** Unrest in every city of whoever does it. */ ANGER = 10;
/** Seasons a rival keeps a new agreement at least, and seasons before two realms that parted openly will trade again. */
export const KEPT = 2, PARTED = 4;
/** R-317: while a league stands, its cities turn out this many more companies of townsfolk, and a big realm's pay this much less at 6, 7 and 8 provinces. */
export const LEAGUE = { help: 1, embargo: [0.2, 0.3, 0.4] };

// ---- Maps (R-392) ----
export type End = "win" | "loss" | "judged-win" | "judged-loss";
type P = [number, number];
/** Everything a campaign map brings with it. The rules are the same on every map. */
export type World = {
  id: string; name: string; years: [first: number, last: number];
  /** Provinces that win, the turns they must be held with none in riot, the size nobody trades with, and how many steps on average make a province remote. */
  toWin: number; hold: number; big: number; far: number;
  realms: Record<RealmId, Realm>; provinces: Record<ProvinceId, Province>; fords: [ProvinceId, ProvinceId][]; goods: Record<ProvinceId, Good>;
  start: { silver: Record<RealmId, number>; armies: [who: House, at: ProvinceId, ...rest: TypeId[]][] };
  houses: Partial<Record<House, HouseOf>>; loyal: Partial<Record<House, { to: RealmId; always?: boolean; why: string }>>; coming: Coming[]; happenings: Happening[]; dilemmas: Dilemma[]; chronicle: Entry[]; reigns: Record<string, Reign[]>;
  envoys: Record<RealmId, { friend: string; open: string; cold: string; sworn: string }>;
  /** R-408: how it began, told before the player chooses a realm. A map without one goes straight to the choice. */
  story?: { title: string; past: { date: string; title: string; text: string }[]; sides: Record<RealmId, { who: string; text: string }> };
  words: { intro: string; span: string; nearly: string; ends: Record<End, [title: string, text: string]> };
  art: { view: string; heads: House[]; land: Record<ProvinceId, P[]>; at: Record<ProvinceId, P>; camps?: Partial<Record<ProvinceId, P>>; /** Where three armies stand one above another, because there is somebody else's land beside them. */ column?: ProvinceId[]; west: ProvinceId[]; ships: [x: number, y: number, colour: string][]; seas: [x: number, y: number, name: string][]; waves: P[]; /** Scenery nobody can tap: islands (in the colours of a province, or nobody's), hills, woods and rivers, and the middle of any road that has to go round water. */ isles?: { of?: ProvinceId; shape: P[] }[]; hills?: P[]; woods?: P[]; rivers?: string[]; bends?: Record<string, P[]> };
};
export const MAPS: Record<string, World> = { [britain.id]: britain };
/** A campaign saved before there were maps was played on this one. */
export const FIRST_MAP = britain.id;
export let MAP: World = britain;
export let START_YEAR: number, END_YEAR: number, /** R-200: two turns a year, summer then winter. */ END_TURN: number, /** R-232 */ TO_WIN: number, HOLD: number, /** R-315, R-317 */ BIG: number, FAR: number;
export let REALMS: World["realms"], REALM_IDS: RealmId[], PROVINCES: World["provinces"], PROVINCE_IDS: ProvinceId[], FORDS: World["fords"], GOODS: World["goods"], HOUSES: Record<House, HouseOf>, HOUSE_IDS: House[];
export let COMING: Coming[], HAPPENINGS: Happening[], DILEMMAS: Dilemma[], CHRONICLE: Entry[], ENVOYS: World["envoys"], LOYAL: World["loyal"];
let REIGNS: World["reigns"], MADE: Partial<Record<GoodKind, ProvinceId[]>>;
/** Puts a map on the table. Everything above is that map's until the next call. */
export function useMap(id: string = FIRST_MAP): void {
  const m = MAPS[id]; if (!m) throw new Error(`There is no map called ${id}.`);
  MAP = m; [START_YEAR, END_YEAR] = m.years; END_TURN = (END_YEAR - START_YEAR) * 2 + 1; TO_WIN = m.toWin; HOLD = m.hold; BIG = m.big; FAR = m.far;
  REALMS = m.realms; REALM_IDS = Object.keys(m.realms); PROVINCES = m.provinces; PROVINCE_IDS = Object.keys(m.provinces); FORDS = m.fords; GOODS = m.goods; HOUSES = m.houses as Record<House, HouseOf>; HOUSE_IDS = Object.keys(m.houses) as House[];
  COMING = m.coming; HAPPENINGS = m.happenings; DILEMMAS = m.dilemmas; CHRONICLE = m.chronicle; ENVOYS = m.envoys; LOYAL = m.loyal; REIGNS = m.reigns;
  MADE = {}; for (const p of PROVINCE_IDS) (MADE[GOODS[p].kind] ??= []).push(p);
}
useMap();
/** Provinces that make this. */
export const makers = (k: GoodKind): ProvinceId[] => MADE[k] ?? [];
/** "hold" or "holds", as the realm's name asks. */
export const many = (o: Owner) => !!REALMS[o]?.many;
/** The people a realm's troops belong to. */
export const folkIn = (o: Owner): Folk => (REALMS[o]?.folk ?? o) as Folk;
