import {
  ANSWERS, BIG, BUILDINGS, COMING, CRAFTS, CRAFT_IDS, DEVELOP, DILEMMAS, GOVERNOR, LAWS, FORDS, FORTIFY, HAPPENINGS, HELD, HOLD,
  HOUSES, HOUSE_IDS, LEAGUE, LEVY, LOYAL, MAP, FIRST_MAP, useMap, many, folkIn, PROVINCES, PROVINCE_IDS, REALMS, REALM_IDS,
  START_YEAR, TAXES, TOLL_OF_WAR, TO_WIN, END_TURN, seasons, turnAt,
  named,
  type AnswerId, type BuildingId, type CraftId, type House, type Owner, type ProvinceId, type RealmId, type Talent
} from "../data/realm";
import { UNITS, unitOf as kindOf, type TypeId } from "../data/units";
import { createBattle, waiting, DRILL, STAR, type Battle, type Placement } from "./battle";
import { arrange, refillCost, type Company, type Journey, type Kit } from "./journey";
import { roll } from "./random";
import { rival } from "./rivals";
import { autoResolve } from "./tactics";
import {
  betray, brokeUntil, cheaper, leagueBar, tradeBar, worth, holdings, missing, peace, review, shunBy, siegeBetween, tolls, trading
} from "./trade";

export type Work = {
  kind: "develop" | "fortify" | "build" | "study";
  what?: BuildingId | CraftId;
  left: number;
/** R-358: silver paid, and whether a season has gone into it. */ paid?: number;
  begun?: boolean
};
export type City = {
  owner: Owner;
  pop: number;
  dev: number;
  unrest: number;
  fort: number;
/** Stormed, and not yet repaired. */ breach: boolean;
/** R-363: buildings burned in a storm, cheaper to repair than to build. */ burned?: BuildingId[];
/** Silver was spent on a feast this turn. */ feast: boolean;
/** Feasts still remembered here. Each makes the next one dearer. */ fed?: number;
/** Turns of siege still felt this turn, after a storm was beaten off. */ weary?: number;
/** The last season of a siege that ended this turn, to tell who went hungry. */ camped?: number;
/** The share of the townsfolk lost beating off a storm, until they recover. */ worn?: number;
/** Realms that ruled here long enough to be remembered. */ knew?: RealmId[];
  buildings: BuildingId[];
  work: Work | null;
  tax: 0 | 1 | 2;
  /** Turns since it last changed hands. */ held: number;
/** Companies raised this turn. */ raised: number;
  siege: {
    army: number;
/** Seasons that have worn the city down: three at most. */ turns: number;
    on: number;
/** R-414: seasons since the camp was pitched. */ all?: number;
/** R-427: pitched when five companies were needed. */ ring?: number
  } | null
};
/** R-414 */
export const camping = (s: NonNullable<City["siege"]>) => s.all ?? s.turns;
export type Army = {
  id: number;
  owner: Owner;
  at: ProvinceId;
  companies: Company[];
  acted: boolean;
/** R-271: they fought or camped this turn, and can't be refilled. */ spent?: boolean;
/** R-419: the player has been told there are few of them left. */ thin?: boolean;
/** The turn they last marched into one of their own cities. */ came?: number;
/** R-334: the season they were driven out of their camp, and can't attack again. */ beat?: number;
/** R-429: refills a beaten rival army still has to spread its losses over. */ mend?: number;
/** R-342: where they were raised, to name them by while nobody leads them. */ from?: ProvinceId;
/** R-352: camped in somebody else's province, and the city they go home to. */ base?: ProvinceId
};
export type Lord = {
/** Cities stormed, and the last of them. */ stormed?: number;
  took?: ProvinceId;
/** The first city they held against a storm. */ kept?: ProvinceId;
/** Which of the family earned each name. */ tookBy?: number;
  keptBy?: number;
/** The turn they earned it. */ keptOn?: number;
  gen: number;
  age: number;
  owner: Owner;
  state: "army" | "court" | "captive" | "away";
  holder?: RealmId;
  askedOn: number;
/** The turn they were taken. */ since?: number;
/** R-347: battles won. */ wins?: number;
/** R-345: went without pay last turn. */ unpaid?: boolean;
/** R-373: the season they last went to court, and can't be sent out again. */ rested?: number;
/** R-387: said no to whoever holds them. */ refused?: boolean;
/** R-388: the city they look after while at court. */ governs?: ProvinceId
};
/** `side` is where the player stands, or null when two rivals fight. */
export type Fight = {
  at: ProvinceId;
  from: ProvinceId;
  army: number;
  side: "att" | "def" | null;
  seed: number;
  rain: boolean;
/** R-334: the besieging army attacked in its camp outside `at`, which belongs to the attacker. */ camp?: number
};
export type News = {
  title: string;
  text: string;
/** When it happened. */ turn?: number;
/** It is in the journal already. */ kept?: boolean;
/** How the battle went, for the journal. */ tale?: string;
  who?: House;
  at?: ProvinceId;
/** A realm to talk to about it. */ with?: RealmId;
  big?: boolean;
/** Said one under another, each with what it is about. */ points?: [what: string, text: string][]
};
/** R-396: a line of the journal. `by` tells what the player did or wrote from what they heard. */
export type Entry = { turn: number; title: string; text?: string; who?: House; by?: "you" | "pen" };
export type Ending = "win" | "loss" | "judged-win" | "judged-loss";
export type Campaign = {
  version: 5;
/** R-392: the map it is played on. */ map: string;
/** R-396: what has happened so far, oldest first. */ journal?: Entry[];
/** Provinces each realm held as a season began. */ held?: Record<number, Record<RealmId, number>>;
/** R-344: generals who have offered to serve the player, and the turn they give up waiting. */ callers: { who: House; until: number }[];
/** R-287: chosen at the start, for those who want it. */ hard?: boolean;
/** Told, once, about holding many cities. */ warned?: boolean;
/** R-390: real events waiting for an answer, and the turn they pass. */ asks?: { id: string; until: number }[];
/** Answers that last. */ laws?: AnswerId[];
/** Truces bought from each realm so far. */ deals: Record<string, number>;
/** Turns running that the player has held enough. */ hold: number;
/** Won, and chose to play on. */ crowned: boolean;
  seed: number;
  rng: number;
  turn: number;
  you: RealmId;
  cities: Record<ProvinceId, City>;
  armies: Army[];
  lords: Record<House, Lord>;
  silver: Record<RealmId, number>;
  crafts: Record<RealmId, CraftId[]>;
  truce: Record<string, number>;
  news: News[];
  fight: Fight | null;
  todo: string[];
  /** R-313: pairs of realms that trade. */ trade: string[];
/** R-317: the big realm the other two have sworn against. */ league: RealmId | null;
/** The turn it was sworn. */ swore?: number;
/** What the player had when the turn ended. */ had?: { goods: ProvinceId[]; silver: number };
/** R-316: until when nobody trusts them. */ broke: Partial<Record<RealmId, number>>;
  /** The turn each pair last signed, or parted openly. */ dealt: Record<string, number>;
/** R-318: what rivals are asking the player, and when each last asked. */ offers: { from: RealmId; kind: "trade" | "league" }[];
  askedYou: Partial<Record<RealmId, number>>;
  /** R-425: the last season anybody attacked or besieged a city. */ struck?: number;
/** R-435: the last season the player fought, besieged or was besieged. */ stirred?: number;
/** The season each rival last saw to its cities. */ minded?: Partial<Record<RealmId, number>>;
  over: Ending | null; nextId: number; won: number; lost: number;
};

export const FULL = 100,
  MOST = 8,
  WAGES = 7,
  KEEP = 3,
  RAISE_MEN = 80,
  MAX_RAISE = 2,
  RIOT = 75,
  GENERAL_MEN = 70,
  RANSOM = 120,
  MILITIA = 4,
  MILITIA_MEN = 60,
/** R-213: cities one ruler can hold before it starts to tell. */ REACH = 4,
  TRUCE = 90,
  FEAST = 15,
/** R-344: turns an offer stands. */ PATIENCE = 3,
  TRUCE_TURNS = 4,
/** R-333: unrest a siege adds in its first season, and how much more in each of the next two. */ SIEGED = 6,
  WORSE = 3,
/** R-427: companies it takes to surround a city, and what it took before. */ RING = 5,
  OLD_RING = 3,
/** R-433: men a company needs to count towards them. */ WHOLE = 40,
/** R-425: quiet seasons before a rival marches. */ LULL = 2,
/** R-337: the share of its men an army loses when it is chased off its camp. */ CHASED = 0.15;
/** R-333 */
export const siegeUnrest = (x: City) => (x.siege ? SIEGED + WORSE * Math.max(0, Math.min(2, x.siege.turns - 1)) : 0);
const unitOf = (t: TypeId, o: Owner) => kindOf(t, folkIn(o));
const isHouse = (t: TypeId): t is House => Object.hasOwn(HOUSES, t);
export const generals = (l: { type: TypeId }[]) => l.filter((c) => isHouse(c.type)).map((c) => c.type as House);
export const yearOf = (c: Campaign, turn = c.turn) => START_YEAR + Math.floor(turn / 2);
/** R-254 */
export const isWinter = (c: Campaign, turn = c.turn) => turn % 2 === 1;
export const whenOf = (c: Campaign, turn = c.turn) => named(turn);
/** Men lost on the way to an attack in winter, and by the army outside a city it besieges. */
const COLD = 0.08, campWear = (c: Campaign) => (isWinter(c) ? 0.14 : 0.07);
const knows = (c: Campaign, r: Owner, k: CraftId) => r !== "free" && c.crafts[r].includes(k);
/** Siege engines count against walls whenever their owner attacks. */
export const engines = (c: Campaign, r: Owner) => knows(c, r, "engines");
export const citiesOf = (c: Campaign, o: Owner) => PROVINCE_IDS.filter((p) => c.cities[p].owner === o);
export const armiesAt = (c: Campaign, p: ProvinceId, o?: Owner) => c.armies.filter((a) => a.at === p && (o === undefined || a.owner === o));
export const armyOf = (c: Campaign, id: number) => c.armies.find((a) => a.id === id);
/** Unrest a turn, in every city, from holding this many. */
export const strain = (cities: number) => {
  const over = Math.max(0, cities - REACH);
  return Math.min(18, 6 * over) + Math.max(0, over - 3);
};
export const ownerName = (o: Owner) => (o === "free" ? "nobody" : REALMS[o].name);
const roman = ["", "", " the younger", " III", " IV", " V", " VI", " VII", " VIII", " IX", " X", " XI", " XII"];
export const REAL = Object.fromEntries(Object.values(UNITS).filter((u) => u.general).map((u) => [u.id, u.name])) as Record<House, string>;
/** R-344: whoever leads this house now. When the real heirs run out, the last name goes on with a number. */
const line1 = (c: Campaign, h: House) => {
  const l: [string, string][] = [[REAL[h], HOUSES[h].short], ...HOUSES[h].heirs.map(([n, s]): [string, string] => [n, s])],
    g = c.lords[h].gen,
    last = Math.min(g, l.length);
  return { full: l[last - 1][0], short: l[last - 1][1], extra: g - last + 1 };
};
export const lordName = (c: Campaign, h: House) => { const n = line1(c, h); return n.full + (roman[n.extra] ?? ` ${n.extra}`); };
export const shortName = (c: Campaign, h: House) => line1(c, h).short;
/** R-347: battles won, in stars. */
const STARS = [0, 2, 4, 7];
export const rank = (c: Campaign, h: House) => STARS.filter((n) => n && (c.lords[h].wins ?? 0) >= n).length;
export const toNextStar = (c: Campaign, h: House) => (rank(c, h) < 3 ? STARS[rank(c, h) + 1] - (c.lords[h].wins ?? 0) : 0);
/** R-349: a company's own stars, from the battles it has fought and the companies it has beaten. */
export const LEARNT = [0, 3, 7, 12];
export const drilled = (u: Pick<Company, "xp">) => LEARNT.filter((n) => n && (u.xp ?? 0) >= n).length;
/** R-346 */
export const gifted = (l: { type: TypeId }[], t: Talent) => generals(l).some((h) => HOUSES[h].talent === t);
/** R-388 */
export const governorOf = (c: Campaign, p: ProvinceId) => HOUSE_IDS.find((h) => {
  const l = c.lords[h];
  return l.state === "court" && l.governs === p && l.owner === c.cities[p].owner;
});
export const governors = (c: Campaign, r: RealmId) => citiesOf(c, r).filter((p) => governorOf(c, p)).length;
/** What a governor does for a city, in a few words. */
export const governing = (h: House) => {
  const t = HOUSES[h].talent;
  return t === "calm"
    ? "Unrest −4 a turn"
    : t === "steward"
      ? "This city pays 25% more"
      : `Unrest −${GOVERNOR.calm} a turn${t === "keeper" ? ", and hunger weakens it half as much in a siege" : ""}`;
};
/** R-390: whether an answer still holds in this city or realm. */
const law = (c: Campaign, o: Owner, id: AnswerId) => o === c.you && !!c.laws?.includes(id);
const resident = (c: Campaign, p: ProvinceId, t: Talent) => {
  const g = governorOf(c, p);
  return (!!g && HOUSES[g].talent === t) || armiesAt(c, p, c.cities[p].owner).some((a) => gifted(a.companies, t));
};
/** R-342: an army goes by its generals, or by the city it was raised in. */
export function armyName(c: Campaign, a: Army): { led: boolean; name: string; the: string } {
  const g = generals(a.companies).map((h) => shortName(c, h));
  if (g.length) return { led: true, name: g.join(" and "), the: `${g.join(" and ")}'s army` };
  const same = c.armies.filter((k) => k.owner === a.owner && !generals(k.companies).length && k.from === a.from),
    n = same.indexOf(a),
    name = `${PROVINCES[a.from ?? a.at].city} men${n > 0 ? ` (${n + 1})` : ""}`;
  return { led: false, name, the: `the ${name}` };
}

/** R-259: names earned in the field. The house keeps them. */
export const isTaker = (c: Campaign, h: House) => (c.lords[h].stormed ?? 0) >= 2 && !!c.lords[h].took;
export const fame = (c: Campaign, h: House): string[] => {
  const l = c.lords[h], of = (by: number | undefined, name: string) => (by && by < l.gen ? `heir to the ${name}` : name);
  return [...(isTaker(c, h)
    ? [of(l.tookBy, `Taker of ${PROVINCES[l.took!].city}`)]
    : []), ...(l.kept ? [of(l.keptBy, `Shield of ${PROVINCES[l.kept].city}`)] : [])];
};
const hardy = (c: Campaign, a: Army) => (gifted(a.companies, "hardy") || generals(a.companies).some((h) => isTaker(c, h)) ? 0.5 : 1);
const salted = (c: Campaign, a: Army) => 1 - worth(c, a.owner, "salt");
/** The share of its men an army loses on the way to an attack, and in a season outside a city. */
export const marchLoss = (c: Campaign, a: Army) => (isWinter(c) && hardy(c, a) === 1 ? COLD * salted(c, a) : 0),
  siegeLoss = (c: Campaign, a: Army) => campWear(c) * hardy(c, a) * salted(c, a);
const no = (why: string): never => { throw new Error(why); };
export function random(c: Campaign): number { const [v, next] = roll(c.rng); c.rng = next; return v; }

/** R-287: what Hard changes. Only the player's own cities are harder to calm, and only rivals earn more. */
export const HARD = { feast: 10, income: 1.25 };
/** R-368: what each development level adds to a city's silver. */
export const GROWN = 0.25;
/** R-369: fresh men cost more than they did, and come from the city. */
const CALLED = 1.6;
/** R-365: what the other realms collect on Normal, against the player for the same city. */
export const GENTLE = 0.85;
export const feastCalm = (c: Campaign) => (c.hard ? HARD.feast : FEAST);
export function newCampaign(seed: number, you: RealmId, hard = false, on = FIRST_MAP): Campaign {
  useMap(on);
  const c: Campaign = {
    version: 5,
    map: on,
    callers: [],
    ...(hard ? { hard } : {}),
    deals: {},
    hold: 0,
    crowned: false,
    seed,
    rng: seed >>> 0,
    turn: 0,
    struck: 0,
    stirred: 0,
    you,
    armies: [],
    nextId: 1,
    fight: null,
    todo: [],
    over: null,
    won: 0,
    lost: 0,
    news: [],
    cities: Object.fromEntries(PROVINCE_IDS.map((p) => {
      const x = PROVINCES[p];
      return [p, {
        owner: x.owner,
        pop: x.pop,
        dev: x.dev,
        unrest: x.unrest,
        fort: x.fort,
        breach: false,
        feast: false,
        buildings: x.dev >= 3 ? ["market"] : [],
        work: null,
        tax: 1,
        held: 9,
        raised: 0,
        siege: null
      }];
    })) as unknown as Campaign["cities"],
    lords: Object.fromEntries(HOUSE_IDS.map((h) => [h, {
      gen: 1,
      age: HOUSES[h].age,
      owner: HOUSES[h].realm ?? "free",
      state: HOUSES[h].realm ? "army" : "away",
      askedOn: -1
    }])) as unknown as Campaign["lords"],
    silver: { ...MAP.start.silver },
    crafts: Object.fromEntries(REALM_IDS.map((r) => [r, []])),
    truce: {},
    trade: [],
    dealt: {},
    league: null,
    broke: {},
    offers: [],
    askedYou: {}
  };
  const muster = (h: House, at: ProvinceId, ...types: TypeId[]) => c.armies.push({
    id: c.nextId++,
    owner: HOUSES[h].realm!,
    at,
    acted: false,
    from: at,
    companies: [h, ...types].map((type) => fresh(c, type, FULL))
  });
  for (const [h, at, ...types] of MAP.start.armies) muster(h, at, ...types);
  c.journal = [{
    turn: 0,
    title: `${REALMS[you].ruler}: the story begins`,
    text: `${citiesOf(c, you).map((p) => PROVINCES[p].city).join(", ")}, and everything still to win.`
  }];
  count(c);
  return c;
}

const fresh = (c: Campaign, type: TypeId, men: number): Company => ({ id: c.nextId++, type, men, arms: 0, armour: 0 });
/** Orders never change the campaign they're given. */
export function order(c: Campaign, f: (d: Campaign) => void): Campaign {
  if (MAP.id !== c.map) useMap(c.map);
  const d = structuredClone(c);
  f(d);
  return d;
}

// ---- Cities ----
export function distance(from: ProvinceId, to: ProvinceId): number {
  let ring = [from], n = 0; const seen = new Set(ring);
  while (ring.length && !seen.has(to)) { ring = ring.flatMap((p) => PROVINCES[p].near).filter((p) => !seen.has(p) && !!seen.add(p)); n++; }
  return n;
}

/** The capital, or the biggest city left if that is lost. */
export const seat = (c: Campaign, r: RealmId): ProvinceId | null => {
  const l = citiesOf(c, r);
  return l.includes(REALMS[r].capital) ? REALMS[r].capital : l.sort((x, y) => c.cities[y].pop - c.cities[x].pop)[0] ?? null;
};
/** Where a general takes the field: the capital, or the biggest city nobody is camped outside. */
export const court = (c: Campaign, r: RealmId): ProvinceId | null => {
  const at = seat(c, r);
  return at && c.cities[at].siege
    ? citiesOf(c, r).filter((p) => !c.cities[p].siege).sort((x, y) => c.cities[y].pop - c.cities[x].pop)[0] ?? at
    : at;
};
/** Whether a city has been ruled by these people before. */
const known = (x: City, p: ProvinceId) => PROVINCES[p].owner === x.owner || !!x.knew?.includes(x.owner as RealmId);
const CAP = (t: string) => t[0].toUpperCase() + t.slice(1);
/** What armies take off unrest: 3 for each company, up to 9, and 3 more if a general is there (R-350). */
export const watch = (c: Campaign, p: ProvinceId) => {
  const each = c.hard && c.cities[p].owner === c.you ? REALMS[c.you].guard : 3, l = armiesAt(c, p, c.cities[p].owner);
  return Math.min(9, each * l.reduce((n, a) => n + a.companies.length, 0)) + (l.some((a) => generals(a.companies).length) ? each : 0);
};
/** R-213: everything that moves unrest this turn, by name. */
export function unrestCauses(c: Campaign, p: ProvinceId): [cause: string, amount: number][] {
  const x = c.cities[p];
  if (x.owner === "free") return [["Left to themselves", -3]];
  const far = Math.max(0, distance(seat(c, x.owner) ?? p, p) - 1), guard = watch(c, p), gov = governorOf(c, p);
  return ([
    ["Everyday grumbling", 4], [`${TAXES[x.tax].name} taxes`, TAXES[x.tax].unrest],
    [known(x, p) ? "Back under old rulers" : "New rulers", x.held < 4 ? (16 - 4 * x.held) / (known(x, p) ? 2 : 1) : 0],
    ["Far from the capital", 2 * far],
    ["Too many cities to watch", strain(citiesOf(c, x.owner).length)],
    ["Men taken for the army", 3 * x.raised],
    ["Used to your rule", x.held >= 4 ? -4 : 0], ["An army keeps order", -guard],
    ["A general who held a city", [governorOf(c, p), ...armiesAt(c, p, x.owner).flatMap((a) => generals(a.companies))].some((h) => h
      && c.lords[h].kept)
      ? -5
      : 0],
    ["A governor", gov && !["calm", "steward"].includes(HOUSES[gov].talent) ? -GOVERNOR.calm : 0],
    ["New castles pulled down", law(c, x.owner, "razed") ? -LAWS.razed : 0], ["A peacemaker", resident(c, p, "calm") ? -4 : 0],
    ["Abbey", x.buildings.includes("church") ? -5 - (law(c, x.owner, "church") ? LAWS.church : 0) : 0], ["Fortress", -x.fort],
    ["Under siege", siegeUnrest(x)], ["Grain for bread", -worth(c, x.owner, "grain")]
  ] as [string, number][]).filter(([, n]) => n);
}

export const unrestChange = (c: Campaign, p: ProvinceId) => unrestCauses(c, p).reduce((n, [, x]) => n + x, 0);
export const mood = (n: number) => (n >= RIOT ? "Riot" : n >= 50 ? "Defiant" : n >= 25 ? "Grumbling" : "Calm");
/** R-212 */
export function income(c: Campaign, p: ProvinceId): number {
  const x = c.cities[p];
  return x.owner === "free" || x.unrest >= RIOT
    ? 0
    : Math.round(x.pop * 2 * TAXES[x.tax].rate * (1
      + GROWN * (x.dev - 1)) * (x.buildings.includes("market")
        ? 1.4
        : 1) * (knows(c, x.owner, "clerks")
          ? 1.1
          : 1) * (law(c, x.owner, "crown")
            ? 1 + LAWS.crown
            : 1) * (1
              + worth(c, x.owner, "wool")) * (1 - shunBy(c, x.owner)) * (resident(c, p, "steward")
                ? 1.25
                : 1) * (x.siege ? 0.75 : 1) * (1 - x.unrest / 150));
}

/** Good arms and armour have to be kept up. */
export const wage = (u: Company, keep = KEEP) => (isHouse(u.type) ? UNITS[u.type].general!.wage ?? 0 : WAGES + keep * (u.arms + u.armour));
/** R-310: with iron, a smith mends instead of making new. */
export const keepOf = (c: Campaign, r: Owner) => (worth(c, r, "iron") ? KEEP - 1 : KEEP);
/** R-351: carts, cooks and horses. A realm keeps two armies easily, and pays for each one more. */
export const SUPPLY = { each: 4, more: 16, easy: 2 };
export const supplies = (c: Campaign, r: RealmId) => {
  const n = c.armies.filter((a) => a.owner === r).length;
  return n * SUPPLY.each + Math.max(0, n - SUPPLY.easy) * SUPPLY.more;
};
export const wagesOf = (c: Campaign, r: RealmId) => {
  const keep = keepOf(c, r);
  return supplies(c, r)
    + GOVERNOR.wage * governors(c, r)
    + c.armies.filter((a) => a.owner === r).reduce((n, a) => n + a.companies.reduce((m, u) => m + wage(u, keep), 0), 0);
};
export const balance = (c: Campaign, r: RealmId) => citiesOf(c, r).reduce((n, p) => n + income(c, p), 0) + tolls(c, r) - wagesOf(c, r);
export const room = (x: City) => 12 + 10 * x.dev + (x.buildings.includes("market") ? 5 : 0);

export type Job = {
  kind: Work["kind"];
  what?: BuildingId | CraftId;
  cost: number;
  turns: number;
/** Why it can't be done now. */ why: string | null
};
/** R-211: every project a city could take on. */
export function jobs(c: Campaign, p: ProvinceId): Job[] {
  const x = c.cities[p], r = x.owner as RealmId, list: Job[] = [];
  const add = (kind: Work["kind"], full: number, turns: number, why: string | null, what?: Job["what"], cost = kind === "fortify"
    ? cheaper(c, r, "lead", full)
    : kind === "build"
      ? cheaper(c, r, "oak", full)
      : kind === "study"
        ? cheaper(c, r, "tin", full)
        : full) => list.push({
          kind,
          what,
          cost,
          turns,
          why: why ?? (cost > c.silver[r] ? `You have ${Math.max(0, c.silver[r])} silver` : null)
        });
  if (x.dev < 5)
    add("develop", DEVELOP.cost[x.dev], DEVELOP.turns, Math.round(x.pop) < DEVELOP.people[x.dev]
      ? `Needs ${DEVELOP.people[x.dev]}0,000 people. It has ${Math.round(x.pop)}0,000`
      : null);
  if (x.breach) add("fortify", FORTIFY.repair, 1, null);
  else if (x.fort < 4)
    add("fortify", FORTIFY.cost[x.fort], FORTIFY.turns, x.fort >= x.dev + 1
      ? `Needs development ${x.fort}`
      : x.fort >= 2 && !knows(c, r, "masons")
        ? "Needs building in stone"
        : null);
  for (const b of Object.keys(BUILDINGS) as BuildingId[]) if (!x.buildings.includes(b))
    add("build", x.burned?.includes(b)
      ? Math.round(BUILDINGS[b].cost / 2)
      : BUILDINGS[b].cost, x.burned?.includes(b)
      ? 1
      : BUILDINGS[b].turns, x.buildings.length > x.dev ? `Needs development ${x.buildings.length}` : null, b);
  for (const k of CRAFT_IDS) if (!c.crafts[r].includes(k)) {
    const t = CRAFTS[k], elsewhere = citiesOf(c, r).some((q) => q !== p && c.cities[q].work?.what === k);
    add("study", t.cost, t.turns, !x.buildings.includes(t.needs)
      ? `Needs ${a(t.needs)}`
      : x.dev < t.dev
        ? `Needs development ${t.dev}`
        : elsewhere
          ? "Already being studied"
          : null, k);
  }
  return list;
}

const mine = (d: Campaign, r: RealmId, p: ProvinceId) => (d.cities[p].owner === r ? d.cities[p] : no("That city isn't yours."));
export function startWork(d: Campaign, r: RealmId, p: ProvinceId, kind: Work["kind"], what?: Job["what"]) {
  const x = mine(d, r, p), job = jobs(d, p).find((k) => k.kind === kind && k.what === what) ?? no("That can't be done here.");
  if (x.siege) no("Nobody can build while the city is besieged.");
  if (x.work) no("The city is busy with something else.");
  if (job.why) no(job.why);
  d.silver[r] -= job.cost; x.work = { kind, ...(what ? { what } : {}), left: job.turns, paid: job.cost };
}

/** R-358: what stopping a city's work gives back: everything on the day it was ordered, half after that. */
export function refund(c: Campaign, p: ProvinceId): number {
  const w = c.cities[p].work; if (!w) return 0;
  const paid = w.paid ?? jobs(c, p).find((j) => j.kind === w.kind && j.what === w.what)?.cost ?? 0;
  return w.paid !== undefined && !w.begun ? paid : Math.floor(paid / 2);
}

export function stopWork(d: Campaign, r: RealmId, p: ProvinceId) {
  const x = mine(d, r, p); if (!x.work) no("Nothing is being built there.");
  d.silver[r] += refund(d, p); x.work = null;
}

/** R-253: a city let go looks after itself, and the rest are easier to watch. Its walls and buildings go with it. */
export function letGo(d: Campaign, r: RealmId, p: ProvinceId) {
  const x = mine(d, r, p);
  if (citiesOf(d, r).length < 2) no("It's the only city you have.");
  if (p === REALMS[r].capital) no("That's the capital. Nobody rules a realm from nowhere.");
  if (armiesAt(d, p, r).length) no("March your army out first.");
  if (x.siege) no("It is besieged. Nobody would call that a gift.");
  if (r === d.you) jot(d, `You let ${PROVINCES[p].city} go`);
  vacate(d, p);
  Object.assign(x, { owner: "free", held: 0, work: null, raised: 0, feast: false, tax: 1 });
}

export const setTax = (d: Campaign, r: RealmId, p: ProvinceId, tax: 0 | 1 | 2) => { mine(d, r, p).tax = tax; };

// ---- Armies ----
/** R-215, R-216: what a city can raise. */
export function raises(c: Campaign, p: ProvinceId): TypeId[] {
  const x = c.cities[p]; if (x.owner === "free") return [];
  return [...LEVY, ...x.buildings.flatMap((b) => BUILDINGS[b].opens)];
}

const own = (d: Campaign, r: RealmId, id: number) => { const a = armyOf(d, id); return a?.owner === r ? a : no("That army isn't yours."); };
const home = (d: Campaign, a: Army) => (d.cities[a.at].owner === a.owner ? d.cities[a.at] : no("Only in one of your own cities."));
/** What a building does, by the names this realm's own troops go by. */
export const raising = (c: Campaign, b: BuildingId) => {
  const l = BUILDINGS[b].opens.map((t) => unitOf(t, c.you).name);
  return [BUILDINGS[b].text, l.length && `Raises ${l.join(" and ")}.`].filter(Boolean).join(" ");
};
const a = (b: BuildingId) => `${/s$/.test(BUILDINGS[b].name) ? "" : /^[aeiou]/i.test(BUILDINGS[b].name) ? "an " : "a "}${BUILDINGS[b].name.toLowerCase()}`;
const pay = (d: Campaign, r: RealmId, n: number) => { if (n > d.silver[r]) no("Not enough silver."); d.silver[r] -= n; };
/** R-346: a recruiter gets men for less. */
const THRIFTY = 0.75;
export const raisePrice = (r: Owner, type: TypeId, a?: Army) => Math.round(unitOf(type, r).price * (a && gifted(a.companies, "recruiter")
  ? THRIFTY
  : 1));
const levy = (d: Campaign, r: RealmId, p: ProvinceId, type: TypeId, price: number) => {
  const x = mine(d, r, p);
  if (x.siege) no("Nobody can join an army while the city is besieged.");
  if (!raises(d, p).includes(type)) no("This city can't raise them.");
  if (x.raised >= MAX_RAISE) no("Two companies a turn is all a city will give.");
  if (x.pop < 8) no("There aren't enough people left to take.");
  pay(d, r, price); x.raised++; x.pop -= 1; return { ...fresh(d, type, RAISE_MEN), raised: d.turn };
};
/** R-401: companies raised this season stay where they are until the next. */
export const newIn = (c: Campaign, a: Army) => a.companies.filter((u) => u.raised === c.turn);
export function raise(d: Campaign, r: RealmId, id: number, type: TypeId) {
  const a = own(d, r, id); home(d, a);
  if (a.companies.length >= MOST) no("Eight companies is a full army.");
  a.companies.push(levy(d, r, a.at, type, raisePrice(r, type, a)));
}

/** R-342: a new army, with nobody to lead it yet. */
export function muster(d: Campaign, r: RealmId, p: ProvinceId, type: TypeId) {
  const u = levy(d, r, p, type, raisePrice(r, type));
  d.armies.push({ id: d.nextId++, owner: r, at: p, acted: false, from: p, came: d.turn, companies: [u] });
}

/** Cattle make fresh men cheaper to bring in. */
export const refillPrice = (c: Campaign, r: RealmId, u: Company, silver = Infinity) => refillCost(u, silver, CALLED * (1 - worth(c, r, "cattle")) * (gifted(c.armies.find((a) => a.companies.some((k) => k.id === u.id))?.companies ?? [], "recruiter")
  ? THRIFTY
  : 1));
/** R-429: fewer men than could be had, for less. */
const part = (k: { men: number; cost: number }, most: number) => (k.men <= most
  ? k
  : { men: Math.max(0, most), cost: Math.ceil((k.cost * Math.max(0, most)) / k.men) });
export function refillOne(d: Campaign, r: RealmId, id: number, company: number, most = FULL) {
  const a = own(d, r, id);
  const at = home(d, a);
  if (at.siege) no("They're shut in, and nobody can reach them.");
  if (a.spent) no("They've only just stopped fighting. Refill them next turn.");
  const u = a.companies.find((k) => k.id === company) ?? no("No such company."),
    { men, cost } = part(refillPrice(d, r, u, d.silver[r]), most - u.men);
  if (men <= 0) no(u.men >= FULL ? "They're at full strength." : "Not enough silver.");
  pay(d, r, cost);
/* R-349: fresh men have it all to learn. */ if (u.xp) u.xp = Math.round(10 * u.xp * u.men / (u.men + men)) / 10;
  u.men += men;
  at.pop = Math.max(5, at.pop - men / RAISE_MEN);
}

/** R-263: a first step costs about as much as a new company, and the best as much as two. */
export const FORGE: Record<Kit, number[]> = { arms: [60, 140], armour: [70, 160] };
export const equipCost = (c: Campaign, r: RealmId, u: Company, kit: Kit) => cheaper(c, r, "iron", FORGE[kit][u[kit]] ?? 0) || null;
export function equip(d: Campaign, r: RealmId, id: number, company: number, kit: Kit) {
  const a = own(d, r, id),
    x = home(d, a),
    u = a.companies.find((k) => k.id === company) ?? no("No such company."),
    cost = equipCost(d, r, u, kit) ?? no("That can't be made any better.");
  if (!x.buildings.includes("smithy")) no("You need a smithy here.");
  if (u[kit] >= 1 && !knows(d, r, "mail")) no("Your smiths don't know how. Study master smiths first.");
  pay(d, r, cost); u[kit]++;
}

/** Moves a company to another of your armies in the same place. */
/** R-433: companies with men enough to hold part of a siege. One begun by the older rule counts them all. */
export const ringers = (l: Company[], s?: City["siege"]) => (s && !s.ring ? l.length : l.filter((k) => k.men >= WHOLE).length);
/** R-364: a siege needs its general and enough companies. */
function keepRing(d: Campaign, a: Army, going: Company) {
  const s = PROVINCE_IDS.map((p) => d.cities[p].siege).find((x) => x?.army === a.id);
  if (!s) return;
  const need = s.ring ?? OLD_RING, left = a.companies.filter((k) => k !== going);
  if (!generals(left).length) no("Not during a siege: only a general can lead it.");
  if (ringers(left, s) < need && ringers(left, s) < ringers(a.companies, s)) no(`Not during a siege: it takes ${need} companies.`);
}

export function transfer(d: Campaign, r: RealmId, from: number, company: number, to: number) {
  const a = own(d, r, from), b = own(d, r, to), i = a.companies.findIndex((k) => k.id === company);
  if (i < 0 || a === b || a.at !== b.at) no("They aren't in the same place.");
  if (b.companies.length >= MOST) no("Eight companies is a full army.");
  const u = a.companies[i]; keepRing(d, a, u);
  if (isHouse(u.type) && generals(b.companies).length >= 2) no("Two generals at most.");
  a.companies.splice(i, 1); b.companies.push(u);
  if (a.acted) b.acted = true;
  // Nobody gets round a rule by changing captains: they bring their hunger, their tiredness and their defeat along.
  if (a.spent) b.spent = true;
  if (a.beat === d.turn) b.beat = a.beat;
  if (a.mend) b.mend = Math.max(a.mend, b.mend ?? 0);
  if (shutIn(d, a) > shutIn(d, b)) b.came = a.came;
  if (!a.companies.length) { d.armies = d.armies.filter((x) => x !== a); lift(d); }
}

/** R-342: one army into another, if everybody fits. */
export const joinBar = (a: Army, b: Army) => (a.companies.length + b.companies.length > MOST
  ? "Eight companies is a full army."
  : generals([...a.companies, ...b.companies]).length > 2
    ? "Two generals at most."
    : null);
export function join(d: Campaign, r: RealmId, from: number, to: number) {
  const a = own(d, r, from), b = own(d, r, to), bar = joinBar(a, b); if (bar) no(bar);
  for (const u of [...a.companies]) transfer(d, r, from, u.id, to);
}

/** R-342: a company leaves to be an army of its own. */
export function split(d: Campaign, r: RealmId, id: number, company: number | number[]) {
  const a = own(d, r, id), ids = [company].flat(), go = a.companies.filter((k) => ids.includes(k.id));
  if (!go.length || go.length !== ids.length) no("No such company.");
  if (a.companies.length < 2) no("They are on their own already.");
  if (go.length === a.companies.length) no("Somebody has to stay.");
  if (a.base) no("Not while they are camped outside a city.");
  a.companies = a.companies.filter((k) => !go.includes(k));
  d.armies.push({
    id: d.nextId++,
    owner: r,
    at: a.at,
    acted: a.acted,
    from: a.at,
    companies: go,
    ...(a.spent ? { spent: true } : {}),
    ...(a.came !== undefined ? { came: a.came } : {}),
    ...(a.beat !== undefined ? { beat: a.beat } : {})
  });
}

/** R-345: a general rests at court, unpaid, and their men stay where they are. */
export function rest(d: Campaign, r: RealmId, id: number, h: House) {
  const a = own(d, r, id);
  if (!generals(a.companies).includes(h)) no("They aren't in that army.");
  if (penned(d, a)) no("Nobody gets out past the siege.");
  keepRing(d, a, a.companies.find((k) => k.type === h)!);
  a.companies = a.companies.filter((k) => k.type !== h); Object.assign(d.lords[h], { state: "court", unpaid: false, rested: d.turn });
  disband(d, a); lift(d);
}

export function dismiss(d: Campaign, r: RealmId, id: number, company: number) {
  const a = own(d, r, id), u = a.companies.find((k) => k.id === company) ?? no("No such company.");
  if (isHouse(u.type)) no("A general can't be sent home."); keepRing(d, a, u);
  a.companies = a.companies.filter((k) => k !== u); disband(d, a); lift(d);
}

/** R-351: sends a whole army home. Its generals go to court, and in a city of its own the men go back to work. */
export function sendHome(d: Campaign, r: RealmId, id: number) {
  const a = own(d, r, id), x = d.cities[a.at]; if (penned(d, a)) no("Nobody gets out past the siege.");
  for (const h of generals(a.companies)) Object.assign(d.lords[h], { state: "court", unpaid: false, rested: d.turn });
  if (x.owner === r) x.pop = Math.round(10 * (x.pop + a.companies.reduce((n, u) => n + (isHouse(u.type) ? 0 : u.men / FULL), 0))) / 10;
  d.armies = d.armies.filter((k) => k !== a); lift(d);
}

/** R-351: what one army costs a turn. */
/** What an army draws, with its even share of the supplies, so that the armies add up to the whole. */
export const draws = (c: Campaign, a: Army) => {
  const l = c.armies.filter((k) => k.owner === a.owner),
    keep = keepOf(c, a.owner as RealmId),
    all = supplies(c, a.owner as RealmId),
    i = l.indexOf(a);
  return a.owner === "free" ? 0 : a.companies.reduce((n, u) => n + wage(u, keep), 0) + Math.floor(all / l.length) + +(i < all % l.length);
};
/** What sending an army home would save. */
export const upkeep = (c: Campaign, a: Army) => (a.owner === "free"
  ? 0
  : wagesOf(c, a.owner) - wagesOf({ ...c, armies: c.armies.filter((k) => k !== a) }, a.owner));
/** R-344: takes up a general's offer. They come with a household, to a city of yours. */
/** R-370: what a general would really add to the bill each turn, as an army alone. */
export const joining = (c: Campaign, r: RealmId, h: House) => wagesOf({
  ...c, armies: [...c.armies, {
    id: -1,
    owner: r,
    at: PROVINCE_IDS[0],
    acted: false,
    companies: [{ id: -1, type: h, men: GENERAL_MEN, arms: 0, armour: 0 }]
  } as unknown as Army]
}, r) - wagesOf(c, r);
/** R-370: what putting two armies together saves each turn. */
export const joined = (c: Campaign, a: Army, b: Army) => wagesOf(c, a.owner as RealmId) - wagesOf({
  ...c, armies: [...c.armies.filter((k) => k !== a
    && k !== b), { ...b, companies: [...a.companies, ...b.companies] }]
}, a.owner as RealmId);
export function hire(d: Campaign, r: RealmId, h: House, p: ProvinceId) {
  if (r === d.you && !d.callers.some((k) => k.who === h)) no("They are no longer waiting.");
  if (mine(d, r, p).siege) no("They can't get past the siege.");
  pay(d, r, UNITS[h].price);
  d.callers = d.callers.filter((k) => k.who !== h);
  Object.assign(d.lords[h], { owner: r, state: "army", unpaid: false });
  if (r === d.you) jot(d, `${lordName(d, h)} enters your service`, "", h);
  d.armies.push({ id: d.nextId++, owner: r, at: p, acted: false, from: p, came: d.turn, companies: [fresh(d, h, GENERAL_MEN)] });
}

/** R-388: a general at court looks after a city, or moves from one to another. */
export function appoint(d: Campaign, r: RealmId, h: House, p: ProvinceId) {
  const l = d.lords[h], x = mine(d, r, p);
  if (l.owner !== r || l.state !== "court") no("They aren't at your court.");
  if (x.siege || (l.governs && d.cities[l.governs].siege)) no("Nobody gets past the siege.");
  if (governorOf(d, p)) no("The city has a governor already.");
  if (!l.governs && governors(d, r) >= GOVERNOR.most) no("Three governors are all you can keep an eye on.");
  l.governs = p; if (r === d.you) jot(d, `${lordName(d, h)} governs ${PROVINCES[p].city}`);
}

export function recall(d: Campaign, r: RealmId, p: ProvinceId) {
  if (mine(d, r, p).siege) no("Nobody gets past the siege."); if (!governorOf(d, p)) no("Nobody governs that city."); vacate(d, p);
}

/** The governor goes back to court. */
function vacate(d: Campaign, p: ProvinceId) { const g = governorOf(d, p); if (g) delete d.lords[g].governs; return g; }
/** R-390: answers an event. */
export function decide(d: Campaign, id: string, answer: AnswerId) {
  const e = DILEMMAS.find((k) => k.id === id), o = e?.answers.find((k) => k.id === answer);
  if (!e || !o || !d.asks?.some((k) => k.id === id)) return no("Nobody is asking any more.");
  pay(d, d.you, ANSWERS[answer].cost ?? 0);
  if (answer === "paid") d.silver[d.you] += LAWS.silver;
  else if (answer === "served") {
    const at = court(d, d.you);
    if (!at || d.cities[at].siege) no("They can't get past the siege.");
    const u: Company = { ...fresh(d, "knights", FULL), arms: 1 }, a = armiesAt(d, at!, d.you).find((k) => k.companies.length < MOST);
    if (a)
      a.companies.push(u);
    else d.armies.push({ id: d.nextId++, owner: d.you, at: at!, acted: false, from: at!, came: d.turn, companies: [u] });
  }
  else d.laws = [...(d.laws ?? []), answer];
  d.asks = d.asks.filter((k) => k.id !== id); jot(d, e.title, `${o.name}.`);
}

/** A general at court takes the field again. */
export function callUp(d: Campaign, r: RealmId, h: House, p: ProvinceId) {
  const l = d.lords[h], x = mine(d, r, p);
  if (l.owner !== r || l.state !== "court") no("They aren't at your court.");
  if (l.rested === d.turn) no("They came to court this season. Send them out next season.");
  if (x.siege || (l.governs && governorOf(d, l.governs) === h && d.cities[l.governs].siege)) no("They can't get past the siege.");
  pay(d, r, UNITS[h].price); l.state = "army"; delete l.governs;
  d.armies.push({ id: d.nextId++, owner: r, at: p, acted: false, from: p, came: d.turn, companies: [fresh(d, h, GENERAL_MEN)] });
}

// ---- Truces and captives ----
export const pair = (a: RealmId, b: RealmId) => [a, b].sort().join("+");
export const truceLeft = (c: Campaign, a: Owner, b: Owner) => (a === "free" || b === "free" || a === b
  ? 0
  : Math.max(0, (c.truce[pair(a, b)] ?? 0) - c.turn));
export const might = (l: Company[]) => l.reduce((n, u) => n
  + (0.2
    + 0.8 * u.men / FULL) * (UNITS[u.type].attack
      + 1.2 * UNITS[u.type].armour) * (1 + 0.2 * u.arms + 0.2 * u.armour) * (1 + DRILL.hits * drilled(u)), 0);
export const realmMight = (c: Campaign, r: RealmId) => c.armies.filter((a) => a.owner === r).reduce((n, a) => n + might(a.companies), 0);
/** R-231: peace costs the rich more. */
export const trucePrice = (c: Campaign, r: RealmId, other: RealmId) => 5 * Math.round(Math.max(TRUCE, citiesOf(c, r).reduce((n, p) => n
  + income(c, p) * (c.cities[p].siege ? 4 / 3 : 1), 0) * 0.5) * 1.5 ** (c.deals[pair(r, other)] ?? 0) * (camped(c, r, other) ? 2 : 1) / 5);
/** R-328: buying off an army that is already at the gates costs double. */
export const camped = (c: Campaign, r: RealmId, by: RealmId) => {
  const p = siegeBetween(c, r, by);
  return p && c.cities[p].owner === r ? p : null;
};
/** R-231, R-328: why they won't sell a truce, or null. */
export const truceBar = (c: Campaign, r: RealmId, other: RealmId): string | null => truceLeft(c, r, other)
  ? "There is a truce already."
  : nearlyKing(c, r)
    ? "You're a step from ruling them all. Nobody will sell you peace now."
    : c.league === r
      ? "They have sworn to fight you."
      : brokeUntil(c, r)
        ? `Your word is worth nothing until ${whenOf(c, c.turn + brokeUntil(c, r))}.`
        : realmMight(c, other) > 1.6 * realmMight(c, r)
          ? "They think they can win."
          : null;
/** What the last feast does to the price of the next. */
const FED = 1.5;
/** R-213: silver spent on a city that is close to boiling over. */
export const feastCost = (c: Campaign, p: ProvinceId) => 5 * Math.round(c.cities[p].pop * 0.8 * FED ** (c.cities[p].fed ?? 0) * (1 - worth(c, c.cities[p].owner, "wine")));
export function feast(d: Campaign, r: RealmId, p: ProvinceId) {
  const x = mine(d, r, p);
  if (x.feast) no("One feast a turn is enough for anybody.");
  if (x.unrest <= 0) no("They have nothing to complain about.");
  pay(d, r, feastCost(d, p));
  x.feast = true;
  x.fed = (x.fed ?? 0) + 1;
  x.unrest = Math.max(0, x.unrest - (r === d.you ? feastCalm(d) : FEAST));
}

/** R-269: whoever holds enough to win has run out of friends. */
/** Cities of yours at the end of their patience, with no army inside: lost when this turn ends. */
export const leaving = (c: Campaign) => citiesOf(c, c.you).filter((p) => c.cities[p].unrest + unrestChange(c, p) >= 100
  && !armiesAt(c, p, c.you).length);
/** R-407 */
export const ownsAll = (c: Campaign, r: RealmId) => citiesOf(c, r).length === PROVINCE_IDS.length;
/** The cities whose riots stop the player from winning: none, for whoever holds everything. */
export const inTheWay = (c: Campaign) => (ownsAll(c, c.you) ? [] : citiesOf(c, c.you).filter((p) => c.cities[p].unrest >= RIOT));
export const nearlyKing = (c: Campaign, r: RealmId) => citiesOf(c, r).length >= TO_WIN;
export function buyTruce(d: Campaign, r: RealmId, other: RealmId) {
  const bar = truceBar(d, r, other); if (bar) no(bar);
  const price = trucePrice(d, r, other);
  pay(d, r, price);
  d.silver[other] += price;
  d.truce[pair(r, other)] = d.turn + TRUCE_TURNS;
  d.deals[pair(r, other)] = (d.deals[pair(r, other)] ?? 0) + 1;
  if (r === d.you) jot(d, `A truce with ${REALMS[other].name.replace(/^The /, "the ")}`, `Bought for ${price} silver.`);
  lift(d);
}

/** R-374 */
export const loyal = (c: Campaign, h: House, r: RealmId) => {
  const l = LOYAL[h];
  return l && l.to !== r && c.lords[h].gen === 1 && (l.always || citiesOf(c, l.to).length) ? l.why : null;
};
export const oathChance = (c: Campaign, h: House, r: RealmId) => loyal(c, h, r)
  ? 0
  : c.lords[h].refused
    ? 0
    : PROVINCE_IDS.some((p) => PROVINCES[p].home === h && c.cities[p].owner === r)
      ? 0.8
      : 0.5;
export function askOath(d: Campaign, r: RealmId, h: House): boolean {
  const l = d.lords[h];
  if (l.state !== "captive" || l.holder !== r) no("They aren't your prisoner.");
  if (l.refused) no("They have refused you, and won't be asked again.");
  const yes = random(d) < oathChance(d, h, r);
  l.askedOn = d.turn;
  /* R-417 */
  if (yes && l.owner === d.you && r !== d.you)
    tell(d, `${lordName(d, h)} now serves ${REALMS[r].name.replace(/^The /, "the ")}`, "", { who: h, big: true });
  if (yes) Object.assign(l, { owner: r, state: "court", holder: undefined });
  if (yes && r === d.you) jot(d, `${lordName(d, h)} swears to you`, "", h);
  if (!yes && !loyal(d, h, r)) l.refused = true;
  return yes;
}

export function ransom(d: Campaign, h: House) {
  const l = d.lords[h], to = l.owner, by = l.holder;
  if (l.state !== "captive" || !by || to === "free" || !citiesOf(d, to).length) return no("Nobody will pay for them.");
  if (by === d.you && l.askedOn === d.turn) no("You asked for their oath this season. Ransom them next season.");
  if (d.silver[to] < RANSOM) no(to === d.you ? "Not enough silver." : "They can't pay yet.");
  d.silver[to] -= RANSOM; d.silver[by] += RANSOM; Object.assign(l, { state: "court", holder: undefined }); delete l.refused;
  if (to === d.you) jot(d, `You buy ${lordName(d, h)} back`, `${RANSOM} silver.`, h);
}

const capture = (d: Campaign, h: House, by: RealmId) => {
  Object.assign(d.lords[h], { state: "captive", holder: by, askedOn: -1, since: d.turn });
  delete d.lords[h].refused;
  delete d.lords[h].governs;
};

// ---- Marching and fighting ----
/** R-352: an army with no camp to keep goes back to the city it came from, or the nearest one left. */
export function strays(d: Campaign) {
  for (const a of d.armies) if (a.base && d.cities[a.at].siege?.army !== a.id) {
    const l = citiesOf(d, a.owner),
      to = d.cities[a.at].owner === a.owner
        ? a.at
        : l.includes(a.base)
          ? a.base
          : l.sort((p, q) => distance(a.at, p) - distance(a.at, q))[0];
    if (to) { if (to !== a.at) a.came = d.turn; a.at = to; } delete a.base;
  }
}

/** A siege lasts only while its army is there, at war, and able to hold it. */
function lift(d: Campaign) {
  for (const p of PROVINCE_IDS) {
    const x = d.cities[p], s = x.siege, by = s && armyOf(d, s.army);
    if (s
      && (!by
        || by.owner === x.owner
        || by.at !== p
        || peace(d, by.owner, x.owner))) {
      if (x.owner === d.you || by?.owner === d.you) tell(d, `The siege of ${PROVINCES[p].city} is lifted`, "", { at: p });
      x.siege = null;
    }
  }
  strays(d);
}

/** R-276: whoever is concerned hears of it, unless it was the player's own order. */
const breakCamp = (d: Campaign, id: number, but?: ProvinceId) => {
  const by = armyOf(d, id);
  for (const p of PROVINCE_IDS) {
    const x = d.cities[p]; if (p === but || x.siege?.army !== id) continue; x.siege = null;
    if (x.owner === d.you)
      tell(d, `The siege of ${PROVINCES[p].city} is lifted`, "", { at: p });
    else if (by?.owner === d.you && d.todo.length)
      tell(d, `The siege of ${PROVINCES[p].city} is given up`, `Your army was needed at ${PROVINCES[by.at].city}.`, { at: p });
  }
};
/** R-399: the player's sieges go on by themselves until the army is called away. Once a city has starved for three seasons it gets no weaker, and no stronger. */
function carryOn(d: Campaign) {
  for (const p of PROVINCE_IDS) {
    const s = d.cities[p].siege, a = s && armyOf(d, s.army);
    if (!s || !a || a.owner !== d.you || a.acted || s.on >= d.turn || a.at !== p) continue;
    if (!generals(a.companies).length || ringers(a.companies, s) < (s.ring ?? OLD_RING) || peace(d, a.owner, d.cities[p].owner)) continue;
    encamp(d, a, d.cities[p], siegeLoss(d, a));
  }
}

function encamp(d: Campaign, a: Army, x: City, lost: number) {
  x.siege = {
    army: a.id,
    turns: Math.min(3, (x.siege?.turns ?? 0) + 1),
    on: d.turn,
    all: (x.siege ? camping(x.siege) : 0) + 1,
    ...(x.siege && !x.siege.ring ? {} : { ring: RING })
  };
  d.struck = d.turn; if (a.owner === d.you || x.owner === d.you) d.stirred = d.turn;
  for (const u of a.companies) u.men = Math.max(5, Math.round(u.men * (1 - lost)));
  a.acted = a.spent = true;
}

/** R-416: the share of its men an army would lose in the second season outside this city: by then it is another time of year, and the siege may have cut off their salt. */
export const campLoss = (c: Campaign, a: Army, p: ProvinceId) => {
  const x = c.cities[p],
    o = x.owner,
    d = {
      ...c,
      turn: c.turn + 1,
      trade: a.owner !== "free" && o !== "free" && c.trade.includes(pair(a.owner, o))
        ? c.trade.filter((k) => !k.split("+").includes(a.owner))
        : c.trade,
      cities: { ...c.cities, [p]: { ...x, siege: x.siege ?? { army: a.id, turns: 1, on: c.turn } } }
    };
  return siegeLoss(d, a);
};
export function besiege(d: Campaign, r: RealmId, id: number, to: ProvinceId) {
  const a = ready(d, r, id, to), x = d.cities[to];
  if (!defenders(d, to).length) no("Nobody is defending it. March in.");
  if ((x.siege?.turns ?? 0) >= 3) no("They have nothing left to starve. Storm it.");
  if (x.siege && x.siege.army !== id) no("Another army is camped there.");
  if (a.at !== to && d.cities[a.at].siege) no("They're shut in themselves. Attack the army outside first.");
  if (!generals(a.companies).length) no("Only a general can keep men outside a city all season.");
  if (ringers(a.companies, x.siege) < (x.siege ? x.siege.ring ?? OLD_RING : RING))
    no(`It takes ${RING} companies of ${WHOLE} men or more to surround a city.`);
  // Reckoned before the camp is pitched, as the attack page does: a siege can cut off the besiegers' own goods.
  const lost = siegeLoss(d, a);
  breakCamp(d, id, to); betray(d, r, x.owner);
  if (r === d.you && !x.siege) jot(d, `You besiege ${PROVINCES[to].city}`);
  encamp(d, a, x, lost);
  if (a.at !== to) { a.base ??= a.at; a.at = to; }
}

/** R-428: why this army can't join the camp there, or null when it can. */
export const reinforceBar = (c: Campaign, r: Owner, id: number, p: ProvinceId): string | null => {
  const a = armyOf(c, id), s = c.cities[p].siege, k = s ? armyOf(c, s.army) : undefined;
  if (!a || !k || a === k || a.owner !== r || k.owner !== r || c.cities[p].owner === r || !PROVINCES[a.at].near.includes(p))
    return "You have no camp there.";
  return a.acted
    ? "They have marched already this turn."
    : a.base
      ? "They're camped outside another city."
      : a.beat === c.turn
        ? "They've just been driven out of their camp."
        : penned(c, a)
          ? "They're shut in themselves."
          : newIn(c, a).length
            ? "The new companies can't march until next season."
            : joinBar(a, k);
};
/** R-428: the two as one army. */
export const together = (c: Campaign, id: number, p: ProvinceId): Army => {
  const k = armyOf(c, c.cities[p].siege!.army)!;
  return { ...k, companies: [...k.companies, ...armyOf(c, id)!.companies] };
};
/** R-427: companies this camp needs, when it hasn't enough to go on with the siege. */
export const tooFew = (c: Campaign, a: Army): number | null => {
  const s = PROVINCE_IDS.map((p) => c.cities[p].siege).find((x) => x?.army === a.id), need = s?.ring ?? OLD_RING;
  return s && s.on < c.turn && ringers(a.companies, s) < need ? need : null;
};
/** R-428: marches into the camp of another army of the same realm, and becomes part of it. This season's losses are shared by all. */
export function reinforce(d: Campaign, r: RealmId, id: number, p: ProvinceId) {
  const bar = reinforceBar(d, r, id, p); if (bar) no(bar);
  const a = armyOf(d, id)!,
    x = d.cities[p],
    s = x.siege!,
    k = armyOf(d, s.army)!,
    worn = s.on === d.turn,
    lost = siegeLoss(d, together(d, id, p));
  if (r === d.you) jot(d, `${CAP(armyName(d, a).the)} ${armyName(d, a).led ? "joins" : "join"} the siege of ${PROVINCES[p].city}`);
  // The camp has paid for this season already, so only those who have just come do.
  if (worn) for (const u of a.companies) u.men = Math.max(5, Math.round(u.men * (1 - lost)));
  k.companies.push(...a.companies); if (a.mend) k.mend = Math.max(a.mend, k.mend ?? 0); d.armies = d.armies.filter((z) => z !== a);
  if (!worn) encamp(d, k, x, lost);
}

function ready(d: Campaign, r: Owner, id: number, to: ProvinceId): Army {
  const a = armyOf(d, id);
  if (!a || a.owner !== r) return no("That army isn't yours.");
  if (a.acted) no("They have marched already this turn.");
  if (a.at !== to && penned(d, a)) no("They're shut in themselves. They have to break the siege first.");
  if (a.at !== to && !PROVINCES[a.at].near.includes(to)) no("Too far for one turn.");
  if (a.at !== to && newIn(d, a).length) no("The new companies can't march until next season.");
  if (a.base && a.at !== to && d.cities[to].owner !== r) no("They're camped in somebody else's land. Bring them home first.");
  if (a.beat === d.turn && d.cities[to].owner !== r) no("They've just been driven out of their camp.");
  if (peace(d, r, d.cities[to].owner)) no(truceLeft(d, r, d.cities[to].owner) ? "There is a truce." : "You are sworn to the same league.");
  const camp = campAt(d, r, to);
  if (camp && d.cities[to].owner !== r)
    no(`${ownerName(camp.owner)} ${many(camp.owner) ? "are" : "is"} camped there. Beat that army first.`);
  return a;
}

/** R-290: turns of hunger the defenders are feeling. A camp pitched this turn hasn't starved anybody yet. */
export const starved = (c: Campaign, x: City) => Math.max(x.siege ? x.siege.turns - +(x.siege.on === c.turn) : 0, x.weary ?? 0);
/** R-426: and how hard it bites: half as hard with a keeper inside. */
const ease = (c: Campaign, x: City) => (fed(c, x) ? 0.5 : 1);
export const hunger = (c: Campaign, x: City) => starved(c, x) * ease(c, x);
/** R-346: the general inside whose care halves hunger. */
export const keeperIn = (c: Campaign, p: ProvinceId) => [...armiesAt(c, p, c.cities[p].owner).flatMap((a) => generals(a.companies)), ...[governorOf(c, p) ?? []].flat()].find((h) => HOUSES[h].talent === "keeper");
/** R-426: a keeper inside makes the bread last. */
const fed = (c: Campaign, x: City) => (x.siege || x.weary ? resident(c, PROVINCE_IDS.find((p) => c.cities[p] === x)!, "keeper") : false);
/** R-279: how much weaker an army is for being shut in. Those who came later have gone without for less. */
export const shutIn = (c: Campaign, a: Army) => {
  const x = c.cities[a.at], s = x.siege;
  return x.owner !== a.owner
    ? 0
    : 0.15 * ease(c, x) * Math.min(starved(c, x), Math.max(0, (s?.on ?? x.camped ?? c.turn) - (a.came ?? -99)));
};
/** R-280: the share of men lost getting out past a camp: a tenth, or more once they have starved a while. */
export const penned = (c: Campaign, a: Army) => !!c.cities[a.at].siege && c.cities[a.at].owner === a.owner;
/** R-217: steps of armour the walls still give. A breach, each turn of siege and cannon take one away. */
/** R-217, R-346: steps of wall this army gets past: siege engines, and a general who knows castles. */
export const breakers = (c: Campaign, a: Army) => +engines(c, a.owner) + +gifted(a.companies, "siege");
export const walls = (c: Campaign, p: ProvinceId, guns = 0) => {
  const x = c.cities[p];
  return Math.max(0, +(x.fort >= 1) + +(x.fort >= 3) - +x.breach - Math.floor(hunger(c, x)) - guns);
};
/** Townsfolk who turn out for their own walls. They aren't anybody's army. */
/** R-262: a realm with no general at large. Its cities look after themselves. */
export const leaderless = (c: Campaign, r: Owner) => r !== "free" && r !== c.you && !c.armies.some((a) => a.owner === r);
export function militia(c: Campaign, p: ProvinceId): Company[] {
  // Townsfolk who have just been beaten turn out at half strength for their new ruler, through one turn of everybody else's.
  const beaten = c.cities[p].held < (c.cities[p].owner === c.you ? 1 : 2) && c.cities[p].owner !== "free";
  const x = c.cities[p],
    n = MILITIA - 1
      + (leaderless(c, x.owner) ? 2 : 0)
      + (c.league && x.owner !== "free" && x.owner !== c.league ? LEAGUE.help : 0)
      + +law(c, x.owner, "kept")
      + +(x.dev >= 3)
      + +(x.fort >= 2)
      + +(x.fort >= 4);
  return Array.from({ length: n }, (_, i) => ({
    id: -1 - i,
    type: (i % 2 ? "archers" : "spearmen") as TypeId,
    men: Math.round(Math.min(100, MILITIA_MEN + x.pop) * (beaten ? 0.5 : 1) * (1 - (x.worn ?? 0))),
    arms: 0,
    armour: 0
  }));
}

/** R-256: cities of yours that will riot when this turn ends, if nothing is done. */
export const brewing = (c: Campaign) => citiesOf(c, c.you).filter((p) => c.cities[p].unrest < RIOT
  && c.cities[p].unrest + unrestChange(c, p) >= RIOT);
/** Where a led army goes when the city it is in is lost. */
export const fleeTo = (c: Campaign, p: ProvinceId, r: RealmId): ProvinceId | undefined => PROVINCES[p].near.filter((q) => c.cities[q].owner === r).sort((a, b) => +!!c.cities[a].siege - +!!c.cities[b].siege
  || c.cities[b].fort - c.cities[a].fort)[0];
/** R-250: your cities with no army in them, and an enemy army next door. */
export const exposed = (c: Campaign) => citiesOf(c, c.you).filter((p) => !armiesAt(c, p, c.you).length
  && c.armies.some((a) => a.owner !== c.you
    && a.owner !== "free"
    && PROVINCES[p].near.includes(a.at)
    && !peace(c, c.you, a.owner)
    && !trading(c, c.you, a.owner)));
/** Everybody who would defend a province: at most eight, and two generals. */
/** R-361: how many wait behind the line. */
export const RESERVE = 2;
/** The eight who would stand first. */
export const defenders = (c: Campaign, p: ProvinceId, guns = 0) => garrison(c, p, guns).slice(0, MOST);
/** R-361: everybody who would defend a city, the armies there and the townsfolk alike, best first. */
export function garrison(c: Campaign, p: ProvinceId, guns = 0): Company[] {
  const x = c.cities[p], wear = 1 - 0.15 * hunger(c, x), up = walls(c, p, guns);
  // R-372: two generals at most, and the best two.
  const lead = armiesAt(c, p, x.owner).flatMap((a) => a.companies.filter((u) => isHouse(u.type))).sort((a, b) => rank(c, b.type as House) - rank(c, a.type as House)
    || might([b]) - might([a])).slice(0, 2);
  // R-281: soldiers before townsfolk, unless there is hardly anything left of them.
  const fit = (u: Company) => +(u.id >= 0 && u.men >= 40);
  const all = [...armiesAt(c, p, x.owner).flatMap((a) => a.companies.map((u) => ({ u, by: 1 - shutIn(c, a) }))), ...militia(c, p).map((u) => ({ u, by: wear }))].filter(({ u }) => !isHouse(u.type)
    || lead.some((k) => k.id === u.id))
    .sort(({ u: a }, { u: b }) => +isHouse(b.type) - +isHouse(a.type)
      || (isHouse(a.type) && isHouse(b.type) ? rank(c, b.type) - rank(c, a.type) : 0)
      || fit(b) - fit(a)
      || might([b]) - might([a])).slice(0, MOST + RESERVE);
  return all.map(({ u, by }) => ({ ...u, men: Math.max(5, Math.round(u.men * by)), armour: Math.min(2, u.armour + up) }));
}

/** R-203, R-204: marches in, or starts a fight. */
export function march(d: Campaign, r: Owner, id: number, to: ProvinceId) {
  const a = ready(d, r, id, to), x = d.cities[to], from = a.at;
  a.acted = true; breakCamp(d, id, to);
  if (x.owner === r) { a.at = to; a.came = d.turn; delete a.base; return; }
  a.spent = true; d.struck = d.turn; if (x.owner === d.you) d.stirred = d.turn; betray(d, r, x.owner);
  const cold = a.at === to ? 0 : marchLoss(d, a);
  if (cold) for (const u of a.companies) u.men = Math.max(Math.min(u.men, 10), Math.round(u.men * (1 - cold)));
  d.fight = {
    at: to,
    from,
    army: id,
    side: r === d.you ? "att" : x.owner === d.you ? "def" : null,
    seed: Math.floor(random(d) * 2 ** 31),
    rain: random(d) < (isWinter(d) ? 0.45 : 0.15)
  };
}

/** R-334, R-353: the army camped outside a city, if this realm could attack it there. */
export const campAt = (c: Campaign, r: Owner, p: ProvinceId) => {
  const s = c.cities[p].siege, k = s ? armyOf(c, s.army) : undefined;
  return k && k.owner !== r ? k : undefined;
};
/** Armies that could attack that camp now: from inside the city, or from next door. */
export const relievers = (c: Campaign, r: Owner, p: ProvinceId) => (campAt(c, r, p) && !peace(c, r, campAt(c, r, p)!.owner)
  ? c.armies.filter((a) => a.owner === r
    && !a.acted
    && a.beat !== c.turn
    && (a.at === p || (PROVINCES[p].near.includes(a.at) && !newIn(c, a).length))
    && (a.at === p || !c.cities[a.at].siege || c.cities[a.at].owner !== r))
  : []);
/** R-334: attacks the besiegers in the open. A win ends the siege. */
export function relieve(d: Campaign, r: Owner, id: number, p: ProvinceId) {
  const camp = campAt(d, r, p) ?? no("Nobody is camped there."), a = armyOf(d, id);
  if (!a || a.owner !== r) return no("That army isn't yours.");
  if (!relievers(d, r, p).includes(a))
    no(a.acted
      ? "They have marched already this turn."
      : a.beat === d.turn
        ? "They've just been driven out of their camp."
        : a.at !== p && d.cities[a.at].siege && d.cities[a.at].owner === r
          ? "They're shut in themselves."
          : a.at !== p && newIn(d, a).length
            ? "The new companies can't march until next season."
            : "They can't reach the camp this turn.");
  if (d.cities[p].owner !== r) betray(d, r, camp.owner);
  a.acted = a.spent = true; breakCamp(d, id);
  const cold = a.at === p ? 0 : marchLoss(d, a);
  if (cold) for (const u of a.companies) u.men = Math.max(Math.min(u.men, 10), Math.round(u.men * (1 - cold)));
  d.fight = {
    at: p,
    from: a.at,
    army: id,
    side: r === d.you ? "att" : camp.owner === d.you ? "def" : null,
    seed: Math.floor(random(d) * 2 ** 31),
    rain: random(d) < (isWinter(d) ? 0.45 : 0.15),
    camp: camp.id
  };
}

export const fordAt = (f: Fight) => f.camp === undefined
  && FORDS.some(([a, b]) => (a === f.from && b === f.at) || (b === f.from && a === f.at));
const folk = (d: Campaign, f: Fight) => ({ player: folkIn(armyOf(d, f.army)!.owner), enemy: folkIn(holder(d, f)) });
/** R-430: walls still standing, which no rider gets round. */
export const walled = (c: Campaign, f: Fight) => f.camp === undefined && walls(c, f.at, breakers(c, armyOf(c, f.army)!)) > 0;
/** Whose men are being attacked: the city's, or the besiegers' in their camp. */
const holder = (c: Campaign, f: Fight): Owner => (f.camp === undefined ? c.cities[f.at].owner : armyOf(c, f.camp)!.owner);
/** Those who come out of a besieged city fight as hungry as they are. */
export const attackers = (c: Campaign, f: Fight): Company[] => {
  const a = armyOf(c, f.army)!, by = f.camp !== undefined && a.at === f.at ? 1 - shutIn(c, a) : 1;
  return by === 1 ? a.companies : a.companies.map((u) => ({ ...u, men: Math.max(5, Math.round(u.men * by)) }));
};
/** Everybody they will meet there. A camp has tents, and neither walls nor townsfolk. */
export const facing = (c: Campaign, f: Fight): Company[] => (f.camp === undefined
  ? defenders(c, f.at, breakers(c, armyOf(c, f.army)!))
  : armyOf(c, f.camp)!.companies);
const pool = (c: Campaign, f: Fight): Company[] => (f.camp === undefined
  ? garrison(c, f.at, breakers(c, armyOf(c, f.army)!))
  : armyOf(c, f.camp)!.companies);
/** R-347: generals fight with the stars they have earned. */
const starred = (c: Campaign, l: Company[]) => l.map((u) => {
  const n = isHouse(u.type) ? rank(c, u.type) : drilled(u);
  return n ? { ...u, rank: n } : u;
});
const line = (c: Campaign, m: Company[], l = starred(c, m)): Placement[] => arrange(l).map((p) => {
  const u = l.find((k) => k.id === p.id)!;
  return { ...p, troops: u.men, arms: u.arms, armour: u.armour, ...(u.rank ? { rank: u.rank } : {}) };
});
/** Whoever isn't in the line waits behind it. */
const spares = (c: Campaign, all: Company[], l: Placement[]): Placement[] => starred(c, all).filter((u) => !l.some((p) => p.id === u.id)).map((u) => ({
  id: u.id,
  type: u.type,
  row: 0,
  col: 0,
  troops: u.men,
  arms: u.arms,
  armour: u.armour,
  ...(u.rank ? { rank: u.rank } : {})
}));
/** Both lines and both reserves, attackers first. */
const lineUp = (c: Campaign, f: Fight) => {
  const a = attackers(c, f), att = line(c, a), def = line(c, facing(c, f));
  return { att, def, spare: { player: spares(c, a, att), enemy: spares(c, pool(c, f), def) } };
};

/** The player's battle, for the battle screen. */
/** Said by whoever holds the city, and at a wall that is broken or starved. */
const REPLIES = [
  "That's close enough. These walls are taken.", "We've eaten worse than this and held.", "The gate's shut. It'll stay shut.",
  "You'll want to turn round. The road's better that way.", "Come on, then. We've been bored."
];
const GAPS = [
  "Their walls won't help them now. In through the gap, and stay together.",
  "There's a hole in that wall you could drive a cart through. So we will.", "Those walls are for show. Mind the loose stones.",
  "They've mended it with doors and barrels. I almost feel sorry for them."
];
/** What an attacker shouts from outside your walls. */
const DEMANDS = [
  "Open the gates, and nobody needs to be hurt. Much.", "We've marched a long way. It would be a shame to waste it.",
  "You have until I finish my breakfast.", "I'd sooner have your city whole. It's up to you.",
  "Send out whoever is in charge. We'll wait. Not long."
];
/** Said by besiegers whose camp is attacked. */
const TENTS = [
  "You came out? We were about to come in.", "Somebody wake the cooks. We've got company.",
  "We've been sat in this mud for weeks. A fight will do us good."
];
const OPEN = [
  "No walls worth the name. It'll be settled in the open.", "They've come out to meet us. That's either brave or badly advised.",
  "A ditch and a fence. My mother's hens have better.", "Nothing between us but grass. Keep together.",
  "No walls. So it's us and them, and whoever stays longest."
];
export function fightJourney(c: Campaign): Journey {
  const f = c.fight!,
    att = starred(c, attackers(c, f)),
    def = starred(c, facing(c, f)),
    you = f.side === "att" ? att : def,
    them = f.side === "att" ? def : att;
  const foe = f.side === "att" ? holder(c, f) : armyOf(c, f.army)!.owner,
    x = c.cities[f.at],
    who = generals(you)[0],
    against = generals(them)[0];
  const w = walls(c, f.at, breakers(c, armyOf(c, f.army)!));
  const city = PROVINCES[f.at].city, tents = f.camp !== undefined, sally = armyOf(c, f.army)!.at === f.at;
  return {
    version: 5,
    seed: f.seed,
    stage: "muster",
    index: 0,
    tries: 0,
    flags: [],
    battle: null,
    auto: false,
    ratings: [],
    past: [],
    silver: 0,
    forHire: [],
    army: structuredClone(f.side === "att" ? you : starred(c, pool(c, f))), line: arrange(you),
    custom: {
      name: tents ? `The camp outside ${city}` : `${f.side === "att" ? "The storming of" : "The defence of"} ${city}`,
      place: `${PROVINCES[f.at].name}, ${whenOf(c)}${f.side === "def" ? ` · ${`${ownerName(foe)} ${many(foe) ? "attack" : "attacks"}${!tents && c.news.some((n) => n.title === `${city} is saved`) ? " again" : ""}`}${tents ? " your camp" : you.some((u) => u.id >= 0) ? "" : ", and only the townsfolk are here"}` : ""}`,
      prize: 0,
      wits: 0.8,
      late: false,
      ...(w && !tents ? { walls: w } : {}),
      attacking: f.side === "att",
      leaderless: !who,
      sides: [folkIn(c.you), folkIn(foe)],
      ...(tents ? { camp: true } : {}),
      cornered: !tents && PROVINCES[f.at].near.every((p) => c.cities[p].owner !== c.cities[f.at].owner),
      field: {
        ford: f.side === "att" && fordAt(f),
        ...(w && !tents ? { walled: true } : {}),
        rain: f.rain,
        snow: isWinter(c),
        folk: { player: folkIn(c.you), enemy: folkIn(foe) }
      },
      enemy: line(c, them),
      spare: spares(c, f.side === "att" ? pool(c, f) : attackers(c, f), line(c, them)),
      narrow: [],
      forHire: [],
      intro: tents
        ? [...(against
          ? [{
            who: against as TypeId, text: f.side === "att"
              ? TENTS[f.seed % TENTS.length]
              : "You've sat outside our walls long enough. Pack up, or be packed up."
          }]
          : []), ...(who
            ? [{
              who: who as TypeId, text: f.side === "att"
                ? `They've no walls out here, only tents. ${sally ? "Open the gate, and all of us at once." : `Beat them, and ${city} can breathe again.`}`
                : `They've come to break the siege${sally ? " from inside the walls" : ""}. Hold the camp, and the siege goes on.`
            }]
            : [])]
        : [...(against
          ? [{
            who: against as TypeId, text: f.side === "att"
              ? REPLIES[(f.seed >> 3) % REPLIES.length]
              : DEMANDS[f.seed % DEMANDS.length]
          }]
          : []),
        ...(who
          ? [{
            who: who as TypeId, text: f.side === "att"
              ? (fordAt(f) && !w
                ? "There's a river to cross, and they're on the dry side of it. Keep the front row together."
                : w
                  ? `They have walls, so every company of theirs is better protected${w >= 2 ? ". Much better" : ""}.`
                  : x.fort > 1
                    ? GAPS[f.seed % GAPS.length]
                    : OPEN[f.seed % OPEN.length])
              : `${foe === "free" ? "They've" : `${REALMS[foe].name} ${many(foe) ? "have" : "has"}`} come for ${PROVINCES[f.at].city}. ${w ? "We have the walls." : walls(c, f.at) ? "They know a way past our walls. We'll have to do." : x.fort ? "The walls are broken. We'll have to do." : "We have no walls. We'll have to do."}`
          }]
          : [])]
    }
  };
}

/** Takes the finished battle back to the map, and carries on with the turn. */
export function finish(d: Campaign, j: Journey) {
  const f = d.fight ?? no("There is no battle to finish."), foe = j.custom!.enemy;
  const lines = f.side === "att" ? { att: j.line, def: foe } : { att: foe, def: j.line };
  settle(d, j.battle!, lines, f.side === "att" ? "player" : "enemy");
  if (f.side === "def") run(d);
}

/** Turns back before a blow is struck. The army's turn is spent. */
export function callOff(d: Campaign) { if (d.fight?.side !== "att") no("They're coming, whether you like it or not."); d.fight = null; }

/** Leaves a city to whoever is storming it. The army inside gets away whole. */
export function yieldCity(d: Campaign) {
  if (d.fight?.side !== "def") no("Nobody is attacking you.");
  settle(d, null, { att: [], def: [] }, "enemy"); run(d);
}

/** A company as it stood in the battle, if it was on the field. */
const stood = (b: Battle, l: Placement[], side: "p" | "e", id: number) => {
  const i = l.findIndex((p) => p.id === id);
  return b.units.find((k) => k.side[0] === side && (k.cid === undefined ? k.id === `${side}${i + 1}` : k.cid === id));
};
/** What is left of an army after a battle. Generals the winners caught are added to `taken`. */
function survivors(d: Campaign, b: Battle, l: Placement[], side: "p" | "e", armies: Army[], won: boolean, taken: House[], back = won
  ? 1 / 3
  : 1 / 5) {
  const up: string[] = [];
  for (const army of armies) army.companies = army.companies.filter((u) => {
    const t = stood(b, l, side, u.id); if (!t) return true;
    const lord = isHouse(u.type);
    if (t.gone === "captured" && lord && !won) { taken.push(u.type as House); return false; }
    if (t.gone === "fallen" && !lord) return false;
    // Those too hungry to fight stayed out of it, and are still there.
    const idle = Math.max(0, u.men - t.max);
    const men = idle + t.troops + Math.floor((Math.max(t.max, t.troops) - t.troops) * back + 1e-9);
    u.men = Math.min(FULL, Math.max(lord ? 35 : 1, men));
    if (!lord) {
      const was = drilled(u);
      u.xp = (u.xp ?? 0) + 1 + (t.felled ?? 0);
      if (drilled(u) > was && army.owner === d.you && u.men >= 8) up.push(`${unitOf(u.type, d.you).name} ${"★".repeat(drilled(u))}`);
    }
    return u.men >= 8;
  });
  if (up.length)
    tell(d, up.length > 1
      ? "Companies earn stars"
      : "A company earns a star", `${up.join(", ")}. Each star: hits ${DRILL.hits * 100}% harder, and loses ${DRILL.morale * 100}% less morale.`);
}

/** R-360: whoever holds a city keeps some of the men who ran from it. They fill the gaps, and no more. Returns how many joined. */
function captives(b: Battle, lines: { att: Placement[]; def: Placement[] }, side: "p" | "e", beaten: Army, held: Army[]): number {
  const other = side === "p" ? "e" : "p", ran = beaten.companies.filter((u) => !isHouse(u.type) && stood(b, lines.att, other, u.id)?.gone);
  const short = held.flatMap((a) => a.companies).flatMap((u) => {
    const t = stood(b, lines.def, side, u.id);
    return t && t.max > t.troops ? [{ u, n: Math.min(FULL - u.men, t.max - u.men) }] : [];
  }).filter((k) => k.n > 0);
  const need = short.reduce((n, k) => n + k.n, 0),
    pool = ran.reduce((n, u) => n + Math.floor(u.men * HELD.captives), 0),
    share = need ? Math.min(1, pool / need) : 0;
  if (!share) return 0;
  for (const u of ran) u.men -= Math.floor(u.men * HELD.captives);
  beaten.companies = beaten.companies.filter((u) => u.men >= 8);
  return short.reduce((n, k) => { const come = Math.floor(k.n * share); k.u.men += come; return n + come; }, 0);
}

/** R-396: one sentence for a battle of the player's: who led, how many stood on each side, and what it cost. */
function tale(d: Campaign, b: Battle, attackerIs: "player" | "enemy", mine: Army[], before: number, attacking: boolean, taken: House[]): string {
  const side = (attackerIs === "player") === attacking ? "player" : "enemy",
    all = (s: "player" | "enemy") => b.units.filter((u) => u.side === s).reduce((n, u) => n + u.max, 0)
      + waiting(b, s).reduce((n, p) => n + (p.troops ?? 0), 0);
  const us = all(side),
    them = all(side === "player" ? "enemy" : "player"),
    gone = attacking && (b.outcome === "win") !== (side === "player") && !generals(mine[0].companies).length,
    lost = gone ? before : Math.max(0, before - headcount(mine)),
    h = b.units.find((u) => u.side === side && isHouse(u.type))?.type as House | undefined,
    who = h && lordName(d, h);
  const cost = lost ? `lost ${lost}` : "lost nobody";
  if (!mine.length) return `${them} men came against ${us} townsfolk.`;
  return `${attacking ? `${who ? `${who} led ${us} men` : `${us} men went`} against ${them}, and ${cost}.` : `${them} men came against ${who ? `${who} and ${us} men` : `${us}`}. You ${cost}.`}${taken.length ? ` ${taken.map((k) => lordName(d, k)).join(" and ")} ${taken.length > 1 ? "were" : "was"} taken prisoner.` : ""}`;
}

const heads = (l: Company[]) => l.reduce((n, u) => n + u.men, 0);
const headcount = (l: Army[]) => l.reduce((n, a) => n + a.companies.reduce((m, u) => m + u.men, 0), 0);
/** R-347: every battle an army wins is remembered to its generals. */
function won(d: Campaign, l: Army[]) {
  for (const a of l) for (const h of generals(a.companies)) {
    const was = rank(d, h);
    d.lords[h].wins = (d.lords[h].wins ?? 0) + 1;
    const n = rank(d, h);
    if (n > was && d.lords[h].owner === d.you)
      tell(d, `${lordName(d, h)} earns ${n === 1 ? "a star" : `star ${n}`} ${"★".repeat(n)}`, `${d.lords[h].wins} battles won. Their side hits ${Math.round(n * STAR * 100)}% harder.`, { who: h });
  }
}

/** R-429: a rival's beaten army makes good its losses over two seasons. */
const beaten = (d: Campaign, l: Army[]) => { for (const a of l) if (a.owner !== d.you && a.owner !== "free") a.mend = 2; };
/** R-334: the end of a fight over a camp. A camp given up without a blow counts as broken. */
function settleCamp(d: Campaign, b: Battle | null, lines: { att: Placement[]; def: Placement[] }, attackerIs: "player" | "enemy") {
  const f = d.fight!,
    a = armyOf(d, f.army)!,
    k = armyOf(d, f.camp!)!,
    x = d.cities[f.at],
    city = PROVINCES[f.at].city,
    you = d.you,
    broken = !b || (b.outcome === "win") === (attackerIs === "player"),
    taken: House[] = [],
    by = a.owner,
    them = k.owner,
    ours = by === d.you ? [a] : [k],
    before = headcount(ours);
  if (b) {
    survivors(d, b, lines.att, attackerIs === "player" ? "p" : "e", [a], broken, taken);
    survivors(d, b, lines.def, attackerIs === "player" ? "e" : "p", [k], !broken, taken);
  }
  for (const h of taken) capture(d, h, (broken ? by : them) as RealmId);
  if (b) won(d, [broken ? a : k]);
  if (b) beaten(d, [broken ? k : a]);
  d.fight = null;
  // They are as hungry as they were until the season is out, though nobody is keeping the bread away.
  if (broken) {
    x.weary = starved(d, x);
    x.camped = x.siege!.on;
    x.siege = null;
    if (!b) for (const u of k.companies) u.men = Math.max(Math.min(u.men, 8), Math.round(u.men * (1 - CHASED)));
    k.beat = d.turn;
    k.spent = true;
    if (a.at !== f.at && x.owner === by) { a.at = f.at; a.came = d.turn; delete a.base; }
  }
  const story = b && (by === you || them === you) ? tale(d, b, attackerIs, ours, before, by === you, taken) : undefined;
  disband(d, a, !broken); disband(d, k, broken);
  if (b && (by === you || them === you)) (by === you) === broken ? d.won++ : d.lost++;
  if (by === you || them === you)
    tell(d, broken
      ? `The siege of ${city} is broken`
      : `The siege of ${city} goes on`, `${broken ? by === you ? `Their camp is yours, and they have gone home. ${x.owner === you ? "" : "The way to the city is open."}` : b ? "Your camp is lost, and your army has gone home." : `Your army got away, and lost ${Math.round(CHASED * 100)}% of its men on the run.` : by === you ? "They held their camp, and your army has fallen back." : "Your army held its camp."}${taken.length ? ` ${taken.map((h) => lordName(d, h)).join(" and ")} ${taken.length > 1 ? "are" : "is"} taken prisoner.` : ""}`, {
      at: f.at,
      big: true,
      who: taken[0],
      tale: story
    });
  else if (x.owner === you && broken)
    tell(d, `The siege of ${city} is broken`, `${ownerName(by)} drove them off.`, { at: f.at, big: true });
  lift(d);
}

function settle(d: Campaign, b: Battle | null, lines: { att: Placement[]; def: Placement[] }, attackerIs: "player" | "enemy") {
  if ([armyOf(d, d.fight!.army)?.owner, d.cities[d.fight!.at].owner, armyOf(d, d.fight!.camp ?? -1)?.owner].includes(d.you))
    d.stirred = d.turn;
  if (d.fight!.camp !== undefined) return settleCamp(d, b, lines, attackerIs);
  const f = d.fight!,
    a = armyOf(d, f.army)!,
    x = d.cities[f.at],
    loser = x.owner,
    stormed = !b || (b.outcome === "win") === (attackerIs === "player");
  const by = a.owner,
    defending = armiesAt(d, f.at, loser),
    taken: House[] = [],
    ours = by === d.you ? [a] : defending,
    before = headcount(ours);
  // As the city page had it, before anything burns.
  const paid = loser === d.you ? income(d, f.at) : 0;
  if (b) {
    survivors(d, b, lines.att, attackerIs === "player" ? "p" : "e", [a], stormed, taken);
    survivors(d, b, lines.def, attackerIs === "player" ? "e" : "p", defending, !stormed, taken, stormed ? undefined : HELD.back);
  }
  const joined = b && !stormed ? captives(b, lines, attackerIs === "player" ? "e" : "p", a, defending) : 0;
  if (!stormed) { x.weary = starved(d, x); x.camped = x.siege?.on; }
  // Reckoned now, before the beaten scatter and prisoners change hands.
  const tell1 = () => (by !== d.you && loser !== d.you
    ? undefined
    : b
      ? tale(d, b, attackerIs, ours, before, by === d.you, taken)
      : by === d.you
        ? "Nobody defended it."
        : "You gave it up without a fight."),
    held = tell1();
  if (x.siege?.army === a.id) x.siege = null;
  d.fight = null; breakCamp(d, a.id); for (const k of defending) breakCamp(d, k.id);
  const you = d.you, yours = by === you || loser === you;
  if (yours && b) (by === you) === stormed ? d.won++ : d.lost++;
  const city = PROVINCES[f.at].city,
    caught = () => (taken.length
      ? ` ${taken.map((h) => lordName(d, h)).join(" and ")} ${taken.length > 1 ? "are" : "is"} taken prisoner.`
      : "");
  const named = (h: House, what: "took" | "kept") => {
    const l = d.lords[h], before = fame(d, h).length;
    if (what === "took") {
      l.stormed = (l.stormed ?? 0) + 1;
      if (l.stormed <= 2) { l.took = f.at; l.tookBy = l.gen; }
    } else if (!l.kept) { l.kept = f.at; l.keptBy = l.gen; l.keptOn = d.turn; }
    if (fame(d, h).length > before && l.owner === you)
      tell(d, `${lordName(d, h)}, ${fame(d, h).at(what === "took" ? 0 : -1)}`, what === "took"
        ? d.news.some((n) => /^Their army loses nobody/.test(n.text))
          ? ""
          : "Their army loses nobody to the winter march, and half as many to sieges."
        : "Wherever they stay, unrest falls by 5 more a turn.", { who: h, big: true });
  };
  const siegeWas = x.siege && armyOf(d, x.siege.army)?.owner === you && by !== you;
  if (!stormed) {
    if (b) {
      const side = attackerIs === "player" ? "e" : "p",
        folk = b.units.filter((u) => u.side[0] === side && (u.cid ?? lines.def[Number(u.id.slice(1)) - 1]?.id ?? 0) < 0),
        rest = waiting(b, side === "e" ? "enemy" : "player").filter((p) => p.id! < 0).reduce((n, p) => n + p.troops!, 0);
      const was = folk.reduce((n, u) => n + u.max, 0) + rest;
      if (was) x.worn = 1 - (1 - (x.worn ?? 0)) * (1 - folk.reduce((n, u) => n + Math.max(0, u.max - u.troops), 0) / was);
    }
    for (const k of defending) for (const h of generals(k.companies)) if (!taken.includes(h)) named(h, "kept");
    if (b) { won(d, defending); beaten(d, [a]); }
    for (const h of taken) if (loser !== "free") capture(d, h, loser); else d.lords[h].state = "court";
    disband(d, a, true); for (const k of defending) disband(d, k); strays(d);
    if (yours)
      tell(d, by === you
        ? `${city} holds out`
        : `${city} is saved`, `${by === you ? d.armies.includes(a) ? "Your army falls back to where it started." : taken.length ? "Your army is gone." : "Nobody was there to lead your men home, and the army is gone." : `${ownerName(by)} ${many(by) ? "fall" : "falls"} back.`}${joined ? ` ${joined} of ${by === you ? "your" : "their"} men were taken, and have joined ${by === you ? "the defenders" : "your companies"}.` : ""}${caught()}`, {
        at: f.at,
        big: true,
        who: taken[0],
        tale: held
      });
    return;
  }
  if (b) { won(d, [a]); beaten(d, defending); }
  if (gifted(a.companies, "raider") && by !== "free") d.silver[by] += RAID;
  // The beaten fall back to a friendly city. With none in reach, their generals are taken and the rest go home.
  const refuge = loser === "free" ? undefined : fleeTo(d, f.at, loser);
  for (const k of defending) if (refuge
    && generals(k.companies).length) {
    k.at = refuge;
    k.acted = true;
  } else { taken.push(...generals(k.companies)); d.armies = d.armies.filter((z) => z !== k); }
  for (const k of defending) disband(d, k);
  // R-389
  const gov = governorOf(d, f.at); if (gov) taken.push(gov);
  for (const h of taken) capture(d, h, by as RealmId);
  a.at = f.at; delete a.base;
  if (loser !== "free" && x.held >= 8) x.knew = [...new Set([...(x.knew ?? []), loser])];
  // R-363: a storm sets a city back. It doesn't start it again from nothing.
  const low = b && x.dev > 1 && Math.round(x.pop * (1 - TOLL_OF_WAR.storm)) < DEVELOP.people[x.dev - 1],
    burnt = b ? x.buildings.at(-1) : undefined;
  if (burnt) { x.buildings = x.buildings.filter((k) => k !== burnt); x.burned = [...(x.burned ?? []), burnt]; }
  if (low) x.dev--;
  const harm = [burnt
    && `The ${BUILDINGS[burnt].name.toLowerCase()} burned, and can be repaired for half the price`, low
  && `development fell to ${x.dev}`].filter(Boolean).join(", and ");
  const earlier = loser === you ? d.news.filter((n) => n.title === `${city} is saved`) : [];
  // R-375: two storms in one season are told as one story, in order.
  if (earlier.length) d.news = d.news.filter((n) => !earlier.includes(n));
  // R-418: nobody is remembered for holding a city that fell the same season.
  for (const h of HOUSE_IDS) {
    const l = d.lords[h];
    if (l.kept !== f.at || l.keptOn !== d.turn) continue;
    const t = `${lordName(d, h)}, ${fame(d, h).at(-1)}`;
    d.news = d.news.filter((n) => n.title !== t);
    delete l.kept;
    delete l.keptBy;
    delete l.keptOn;
  }
  Object.assign(x, {
    owner: by,
    held: 0,
    worn: 0,
    unrest: Math.min(70, Math.max(35, x.unrest + 15)),
    pop: b ? Math.max(5, Math.round(x.pop * (1 - TOLL_OF_WAR.storm))) : x.pop,
    breach: b ? x.fort > 0 : x.breach,
    work: null,
    tax: 1,
    raised: 0,
    siege: null
  });
  tell(d, `${city} falls to ${by === you ? "you" : ownerName(by).replace(/^The /, "the ")}`, `${earlier.length ? `${earlier.length > 1 ? `${COUNT[earlier.length] ?? earlier.length} attacks were` : "The first attack was"} beaten off, and the ${NTH[earlier.length + 1] ?? "last"} took it. ` : ""}${caught().trim()} ${loser === you ? `You have lost the city${paid ? `, and ${paid} silver a turn` : ""}.` : by === you ? "The city is yours, and not happy about it." : siegeWas ? "Your siege had weakened it, and they got there first." : ""}${harm && yours ? ` ${CAP(harm)}.` : ""}`.trim(), {
    at: f.at,
    big: yours,
    who: taken[0],
    tale: tell1()
  });
  if (b) for (const h of generals(a.companies)) named(h, "took");
  if (by === you) sixth(d);
  d.offers = d.offers.filter((o) => !(o.kind === "league" ? leagueBar : tradeBar)(d, d.you, o.from));
  // R-326: a city taken is a quarrel. They won't trade for a while.
  if (loser !== "free" && by !== "free") d.dealt[pair(loser, by)] = d.turn;
  if (loser !== "free" && !citiesOf(d, loser).length) { fallen(d, loser, by as RealmId); review(d); }
  lift(d); verdict(d);
}

/** R-346: silver a raider brings back from a city. */
export const RAID = 60;
/** An army of nobody is no army, and a beaten one with no general scatters (R-343). */
function disband(d: Campaign, a: Army, beaten = false) {
  if (!a.companies.length || (beaten && !generals(a.companies).length)) d.armies = d.armies.filter((x) => x !== a);
}

/** `by` is whoever took the last city, or null when its own people did (R-415). */
function fallen(d: Campaign, r: RealmId, by: RealmId | null) {
  d.armies = d.armies.filter((a) => a.owner !== r);
  // Somebody else's prisoner stays theirs.
  for (const h of HOUSE_IDS) {
    const l = d.lords[h];
    if (l.owner === r && !(l.state === "captive" && l.holder && l.holder !== r))
      if (by) capture(d, h, by); else { l.state = "court"; delete l.holder; delete l.governs; }
  }
  for (const h of HOUSE_IDS) if (d.lords[h].holder === r)
    Object.assign(d.lords[h], {
      refused: undefined,
      state: d.lords[h].owner === "free" && by ? "captive" : "court",
      holder: d.lords[h].owner === "free" && by ? by : undefined
    });
  const lots = many(r),
    yours = HOUSE_IDS.filter((h) => d.lords[h].owner === r && d.lords[h].state === "captive" && d.lords[h].holder === d.you);
  tell(d, `${REALMS[r].name} ${lots ? "are" : "is"} finished`, `${REALMS[r].name} ${lots ? "have" : "has"} no city left.${yours.length ? ` You hold ${yours.map((h) => lordName(d, h)).join(" and ")}.` : ""}`, { big: true });
}

/** News of the moment, which means nothing a season later. */
/** The few pieces of news whose first words are still worth reading later. */
const TELLS = / is dead$|throws you out$|has left you$| is broken$/;
const PASSING = /^A company earns|^Companies earn|^You are besieging|thin$|count is broken$|is defiant$|is in riot$|want their pay$|^No more |reach(es)? you now$|changes everything$|has noticed$|people −|unrest [+−]|is given up$| grows$| has (an? )?(market|abbey|garrison|archery yard|stables|smithy)$|^New walls at |is whole again$/;
/** What a piece of news comes to when it is looked back on, or null. Advice is left out. */
function recall1(d: Campaign, n: News): Entry | null {
  const turn = n.turn ?? d.turn, past = d.journal ?? [];
  if (PASSING.test(n.title) || n.title === MAP.words.nearly) return null;
  // Riots that drag on are told when they start, and a siege once, until something ends it.
  if (/^Riots in/.test(n.title) && past.some((k) => k.title === n.title && k.turn >= turn - 3)) return null;
  if (/ is besieged$/.test(n.title)) {
    const city = n.title.slice(0, -12), last = past.filter((k) => !k.by && k.title.includes(city) && /siege|falls to/.test(k.title)).at(-1);
    if (last && /besieged$/.test(last.title) && last.turn >= turn - 3) return null;
  }
  // An offer goes by its general's name: the event behind it belongs to real history.
  const offer = n.who && COMING.some((e) => e.who === n.who && e.title === n.title),
    title = offer ? `${lordName(d, n.who!)} offers to serve you` : n.title;
  const text = n.tale ?? (TELLS.test(n.title) ? /^.*?[.!?](?= |$)/s.exec(n.text)?.[0] ?? n.text : "");
  return { turn, title, ...(text ? { text } : {}), ...(n.who ? { who: n.who } : {}) };
}

/** Puts what has been heard so far in the journal, so that whatever is done next comes after it. */
function note(d: Campaign) {
  for (const n of d.news) { if (n.kept) continue; n.kept = true; const e = recall1(d, n); if (e) (d.journal ??= []).push(e); }
}

/** R-396: puts this season's news away in the journal, before there is any more. */
export function putAway(d: Campaign) { note(d); d.news = []; }
/** The whole journal, this season's news included, in the order it happened. */
export function journalOf(c: Campaign): Entry[] {
  const d = { ...c, journal: [...(c.journal ?? [])], news: c.news.map((n) => ({ ...n })) };
  note(d);
  return d.journal;
}

/** R-396: something the player did that is worth remembering. */
export function jot(d: Campaign, title: string, text = "", who?: House) {
  note(d);
  (d.journal ??= []).push({ turn: d.turn, title, ...(text ? { text } : {}), ...(who ? { who } : {}), by: "you" });
}

/** R-397: something the player wrote. */
export const NOTE = 280;
export function write(d: Campaign, text: string) {
  const t = [...text.trim()].slice(0, NOTE).join("");
  if (!t) no("There is nothing written yet.");
  note(d);
  (d.journal ??= []).push({ turn: d.turn, title: t, by: "pen" });
}

export function tell(d: Campaign, title: string, text: string, more: Partial<News> = {}) {
  d.news.push({ title, text, turn: d.turn, ...Object.fromEntries(Object.entries(more).filter(([, v]) => v !== undefined)) });
}

// ---- The turn ----
export function endTurn(d: Campaign) {
  if (d.over) no("The campaign is over.");
  if (d.fight) no("There is a battle to fight first.");
  putAway(d); d.struck ??= d.turn; d.stirred ??= d.turn; carryOn(d); d.offers = []; d.had = holdings(d);
  d.todo = [...REALM_IDS.filter((r) => r !== d.you), "close"];
  run(d);
}

/** Plays rivals until somebody attacks the player, or the turn is done. */
export function run(d: Campaign) {
  while (d.todo.length && !d.over) {
    const step = d.todo[0];
    if (step === "close") { d.todo = []; close(d); return; }
    const more = citiesOf(d, step as RealmId).length > 0 && rival(d, step as RealmId);
    if (d.fight) {
      if ((d.fight as Fight).side) return;
      autoFight(d);
    } else if (!more) d.todo.shift();
  }
}

/** R-205 */
export function autoFight(d: Campaign) {
  const f = d.fight!, { att, def, spare } = lineUp(d, f);
  settle(d, autoResolve(createBattle(att, def, {
    ford: fordAt(f),
    walled: walled(d, f),
    rain: f.rain,
    folk: folk(d, f)
  }, f.seed, spare), 0.8, 0.8), { att, def }, "player");
}

/** R-261: how often the captains win this storm, out of a few tries. The dice of the real battle aren't touched. */
export const chances = (c: Campaign, id: number, to: ProvinceId, tries = 20) => prospects(c, id, to, tries).odds;
/** R-283: the same tries also tell what a win would cost, in men who won't be back. */
export function prospects(c: Campaign, id: number, to: ProvinceId, tries = 20): { odds: number; cost: number } {
  const d = structuredClone(c), r = armyOf(d, id)!.owner; (campAt(d, r, to) ? relieve : march)(d, r, id, to);
  const f = d.fight!, { att, def, spare } = lineUp(d, f), wet = tries * (isWinter(d) ? 0.45 : 0.15);
  let won = 0, lost = 0;
  const all = (n: number) => ({ odds: won / n, cost: won ? Math.round(lost / won) : 0 });
  for (let i = 0; i < tries; i++) {
    // Most storms are plain from the start: when the first eight agree, that settles it.
    if (i === 8 && (!won || won === 8)) return all(8);
    const b = autoResolve(createBattle(att, def, {
      ford: fordAt(f),
      walled: walled(d, f),
      rain: (i * 7) % tries < wet,
      folk: folk(d, f)
    }, 7919 * (i + 1), spare), 0.8, 0.8);
    if (b.outcome === "win") {
      won++;
      for (const u of b.units) if (u.side === "player")
        lost += u.gone === "fallen" ? u.max : Math.ceil(Math.max(0, u.max - u.troops) * 2 / 3);
    }
  }
  return all(tries);
}

/** R-272: how often the captains would hold a city that is under attack now. */
export function holding(c: Campaign, tries = 12): number {
  const f = c.fight!, { att, def, spare } = lineUp(c, f); let held = 0;
  for (let i = 0; i < tries; i++) {
    if (i === 8 && (!held || held === 8)) return held / 8;
    if (autoResolve(createBattle(att, def, {
      ford: fordAt(f),
      walled: walled(c, f),
      rain: f.rain,
      folk: folk(c, f)
    }, 7919 * (i + 1), spare), 0.8, 0.8).outcome !== "win")
      held++;
  }
  return held / tries;
}

/** How many of these companies find a place in the line. */
export const placed = (l: Company[]) => arrange(l).length;
/** After winning, the story can go on to its last year. */
export function playOn(d: Campaign) {
  if (d.over !== "win") no("It is over.");
  d.over = null;
  d.crowned = true;
  putAway(d);
  jot(d, "You play on");
}

function verdict(d: Campaign, end = false) {
  const was = d.over,
    n = (r: RealmId) => citiesOf(d, r).length,
    best = [...REALM_IDS].sort((a, b) => n(b) - n(a)
      || citiesOf(d, b).reduce((s, p) => s + d.cities[p].pop, 0) - citiesOf(d, a).reduce((s, p) => s + d.cities[p].pop, 0))[0];
  if (!n(d.you)) d.over = "loss"; else if (d.hold >= HOLD && !d.crowned) d.over = "win";
  else if (end) d.over = best === d.you ? "judged-win" : "judged-loss";
  if (d.over) d.todo = [];
  // R-396: the last page of the story.
  if (d.over
    && !was) {
    note(d);
    const k = n(d.you);
    (d.journal ??= []).push({ turn: d.turn, title: MAP.words.ends[d.over][0], text: `${k || "No"} province${k === 1 ? "" : "s"}.` });
  }
}

export const count = (d: Campaign) => { (d.held ??= {})[d.turn] = Object.fromEntries(REALM_IDS.map((r) => [r, citiesOf(d, r).length])); };
function close(d: Campaign) {
  const you = d.you;
  // A camp left empty this season is gone before anybody counts silver or unrest.
  for (const p of PROVINCE_IDS) {
    const x = d.cities[p];
    if (!x.siege || x.siege.on >= d.turn) continue;
    const yours = armyOf(d, x.siege.army)?.owner === you;
    x.siege = null;
    if (x.owner === you)
      tell(d, `The siege of ${PROVINCES[p].city} is lifted`, "", { at: p });
    else if (yours) tell(d, `The siege of ${PROVINCES[p].city} is over`, "Your army couldn't hold it.", { at: p });
  }
  for (const p of citiesOf(d, you)) {
    const s = d.cities[p].siege, by = s && s.on === d.turn && armyOf(d, s.army);
    if (!by) continue;
    const saved = d.news.find((n) => n.title === `${PROVINCES[p].city} is saved`);
    if (saved) { saved.title += ", but still besieged"; continue; }
    tell(d, `${PROVINCES[p].city} is besieged`, `${ownerName(by.owner)} ${many(by.owner) ? "are" : "is"} camped outside. It weakens each season. Attack the camp, or buy a truce.`, { at: p, big: true });
  }
  strays(d);
  const riots: ProvinceId[] = [];
  // Goods that count for the whole turn are settled before any city changes.
  const fish = Object.fromEntries(REALM_IDS.map((r) => [r, worth(d, r, "herring")])) as Record<RealmId, number>,
    toll = Object.fromEntries(REALM_IDS.map((r) => [r, tolls(d, r)])) as Record<RealmId, number>;
  const bill = Object.fromEntries(REALM_IDS.map((r) => [r, wagesOf(d, r)])) as Record<RealmId, number>;
  const pays = Object.fromEntries(PROVINCE_IDS.map((p) => [p, income(d, p)])),
    moves = Object.fromEntries(PROVINCE_IDS.map((p) => [p, unrestChange(d, p)]));
  for (const p of PROVINCE_IDS) {
    const x = d.cities[p], r = x.owner, change = moves[p], before = x.unrest;
    x.weary = 0; delete x.camped;
    if (r !== "free") d.silver[r] += Math.round(pays[p] * (r === you ? 1 : d.hard ? HARD.income : GENTLE));
    x.unrest = Math.max(0, Math.min(100, x.unrest + change));
    x.held++;
    x.raised = 0;
/* R-434: nobody makes good their losses with an army at the gates. */ if (!x.siege) x.worn = (x.worn ?? 0) > 0.1 ? x.worn! * HELD.felt : 0;
    if (!x.feast) x.fed = Math.max(0, (x.fed ?? 0) - 0.25);
    x.feast = false;
    const grow = x.siege
      ? -x.pop * TOLL_OF_WAR.siege
      : x.pop * 0.09 * (r !== "free" ? 1 + fish[r] : 1) * (1 - x.pop / room(x)) * (x.unrest >= 50 ? 0.4 : 1) + (x.pop < 6 ? 0.5 : 0);
    x.pop = Math.max(4, Math.round((x.pop + grow) * 10) / 10);
    if (r !== "free" && x.unrest >= 100) {
      if (armiesAt(d, p, r).length) x.unrest = 95;
      else {
        const g = vacate(d, p);
        Object.assign(x, { owner: "free", unrest: 30, held: 0, work: null, siege: null });
        tell(d, `${PROVINCES[p].city} throws you out`.replace("you", r === you
          ? "you"
          : ownerName(r)), `No army was there to stop it.${g && r === you ? ` ${lordName(d, g)} is back at your court.` : ""}`, { at: p, big: r === you });
        if (!citiesOf(d, r).length) { fallen(d, r, null); lift(d); }
        continue;
      }
    } else if (r === you && x.unrest >= 50 && x.unrest < RIOT && before < 50)
      tell(d, `${PROVINCES[p].city} is defiant`, `Unrest is ${Math.round(x.unrest)}${unrestChange(d, p) > 0 ? " and still rising" : ", but settling"}. At ${RIOT} the city riots, and stops paying.`, { at: p });
    else if (r === you && x.unrest >= RIOT) riots.push(p);
    // R-332: nothing gets built while there is an army outside.
    if (x.work) x.work.begun = true;
    if (x.work && r !== "free" && !x.siege && --x.work.left <= 0) { finishWork(d, r, p, x.work); x.work = null; }
  }
  if (riots.length) {
    const one = riots.length === 1, names = riots.map((p) => PROVINCES[p].city), last = names.pop();
    tell(d, `Riots in ${names.length ? `${names.join(", ")} and ` : ""}${last}`, `No silver until ${one ? "it calms" : "they calm"}. At 100, a city with no army is lost.`, { at: riots[0], big: true });
  }
  for (const r of REALM_IDS) {
    d.silver[r] += toll[r] - bill[r]; const short = d.silver[r] < 0;
    if (d.silver[r] < 0) {
      d.silver[r] = 0;
      for (const a of d.armies) if (a.owner === r) for (const u of a.companies) if (!isHouse(u.type)) u.men = Math.max(10, u.men - 12);
      if (r === you) tell(d, "The army goes unpaid", "There wasn't silver for the wages, and men are walking home.", { big: true });
    }
    unpaid(d, r, short);
  }
  d.turn++; count(d); review(d); if (d.had) missing(d, d.had); delete d.had;
  for (const a of d.armies) { a.acted = false; a.spent = false; }
  for (const h of HOUSE_IDS) grow(d, h);
  arrivals(d);
  // R-390
  d.asks = [...(d.asks ?? []).filter((k) => k.until > d.turn), ...DILEMMAS.filter((e) => turnAt(...e.when) === d.turn).map((e) => ({
    id: e.id, until: d.turn
      + PATIENCE
  }))];
  for (const e of HAPPENINGS) if (turnAt(...e.when) === d.turn && (!e.realm || citiesOf(d, e.realm).length)) {
    for (const p of PROVINCE_IDS) {
      const x = d.cities[p];
      if ((e.at && e.at !== p) || (e.realm && e.realm !== x.owner)) continue;
      if (e.pop) x.pop = Math.max(4, Math.round(x.pop * (1 + e.pop)));
      if (e.unrest && x.owner !== "free") x.unrest = Math.max(0, Math.min(95, x.unrest + e.unrest));
    }
    // Told as game news: what changed, and why. The story behind it is the chronicle's.
    const free = !!e.at && d.cities[e.at].owner === "free",
      felt = [e.pop
        ? `people −${Math.round(-e.pop * 100)}%`
        : "", e.unrest && !free ? `unrest ${e.unrest > 0 ? "+" : "−"}${Math.abs(e.unrest)}` : ""].filter(Boolean).join(", ");
    if (felt)
      tell(d, `${e.at ? PROVINCES[e.at].city : e.realm ? `Every city of ${REALMS[e.realm].name.replace(/^The /, "the ")}` : "Every city"}: ${felt}`, `${e.title}.`, {
        big: e.at
          ? d.cities[e.at].owner === you
          : !e.realm || e.realm === you, at: e.at
      });
  }
  // The year's events can stir a city after its unrest was reported, so the report is brought up to date.
  for (const p of citiesOf(d, you)) {
    const x = d.cities[p], city = PROVINCES[p].city, n = d.news.find((k) => k.title === `${city} is defiant`);
    if (!n && x.unrest >= RIOT && !riots.includes(p))
      tell(d, `${city} is in riot`, `Unrest is ${Math.round(x.unrest)}. It pays nothing until it is calm again.`, { at: p, big: true });
    else if (n && x.unrest < 50)
      d.news = d.news.filter((k) => k !== n);
    else if (n)
      Object.assign(n, x.unrest >= RIOT
        ? { title: `${city} is in riot`, text: `Unrest is ${Math.round(x.unrest)}. It pays nothing until it is calm again.`, big: true }
        : { text: n.text.replace(/^Unrest is \d+/, `Unrest is ${Math.round(x.unrest)}`) });
  }
  // R-288: a truce doesn't run out behind anybody's back.
  for (const r of REALM_IDS) if (r !== you
    && d.truce[pair(you, r)] === d.turn
    && !trading(d, you, r)
    && citiesOf(d, r).length) {
    const open1 = exposed(d)[0],
      open = exposed(d).map((p) => PROVINCES[p].city),
      parted = d.news.find((n) => /ends? the trade$/.test(n.title) && n.title.startsWith(REALMS[r].name));
    // A trade that has just ended says it all in one piece of news.
    if (parted) {
      if (open.length) parted.at = open1;
      if (open.length) parted.text += ` ${open.join(" and ")} ${open.length > 1 ? "have" : "has"} no army.`;
    } else tell(d, `Your truce with ${REALMS[r].name.replace(/^The /, "the ")} is over`, open.length
      ? `${open.join(" and ")} ${open.length > 1 ? "have" : "has"} no army.`
      : "", { big: true });
  }
  sixth(d);
  const held = citiesOf(d, you), angry = inTheWay(d).map((p) => PROVINCES[p].city), was = d.hold, whole = ownsAll(d, you);
  // R-407: seasons of holding everything count, also those spent under a riot before this rule.
  d.hold = held.length < TO_WIN || angry.length ? 0 : Math.max(was + 1, whole ? Math.min(HOLD, ...held.map((p) => d.cities[p].held)) : 0);
  if (!d.crowned && !d.hold && was)
    tell(d, "The count is broken", held.length < TO_WIN
      ? `You hold ${held.length} provinces, and need ${TO_WIN}.`
      : `${angry.join(" and ")} ${angry.length > 1 ? "are" : "is"} in riot. Calm them, and the count begins again.`, { big: true });
  else if (!d.crowned && d.hold && d.hold < HOLD)
    tell(d, MAP.words.nearly, `Hold ${whole ? "them all" : `${TO_WIN} provinces with none in riot`} for ${seasons(HOLD - d.hold).replace(" ", " more ")}.`, { big: true });
  for (const a of d.armies) if (a.owner !== you || a.companies.reduce((n, u) => n + u.men, 0) >= 50 * a.companies.length)
    delete a.thin;
  else if (!a.thin) {
    a.thin = true;
    tell(d, `${armyName(d, a).led ? `${armyName(d, a).the} is` : `${CAP(armyName(d, a).the)} are`} thin`, `Fewer than half its men are left. Refill it in one of your own cities, for ${a.companies.reduce((n, u) => n + refillPrice(d, you, u).cost, 0)} silver.`, { at: a.at, who: generals(a.companies)[0] });
  }
  for (const p of PROVINCE_IDS) {
    const s = d.cities[p].siege, a = s && armyOf(d, s.army);
    if (a?.owner === you)
      tell(d, `You are besieging ${PROVINCES[p].city}`, `${heads(garrison(d, p))} of theirs left, ${heads(a.companies)} of yours.${s!.turns < 3 ? "" : " It won't get any weaker."}`, { at: p });
  }
  strays(d); verdict(d, d.turn >= END_TURN);
}

const COUNT = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"],
  NTH = ["", "first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth"];
/** R-289: the sixth province is where realms come apart, so all it brings is said once, in time. */
function sixth(d: Campaign) {
  const n = citiesOf(d, d.you).length, others = REALM_IDS.filter((r) => r !== d.you && citiesOf(d, r).length).length;
  if (n < BIG - 1 || d.warned) return;
  d.warned = true; const [a, b, z] = LEAGUE.embargo.map((k) => `${Math.round(k * 100)}%`);
  tell(d, n < BIG
    ? `${COUNT[n] ?? n} provinces. The ${NTH[BIG] ?? `${BIG}th`} changes everything`
    : `${n} provinces, and everybody has noticed`, `Build abbeys and save silver for feasts first.`, {
    big: true, points: [
      ["Unrest", `+${strain(BIG)} a turn in every city, not +${strain(BIG - 1)}`],
      ...(others
        ? [["Silver", `your cities pay ${a} less with ${BIG} provinces, ${b} with ${BIG + 1} and ${z} with ${BIG + 2}`], ["Trade", "nobody will trade with you"]] as [string, string][]
        : []),
      ...(others > 1 ? [["Enemies", "the other two may swear a league against you"]] as [string, string][] : [])
    ]
  });
}

function finishWork(d: Campaign, r: RealmId, p: ProvinceId, w: Work) {
  const x = d.cities[p],
    city = PROVINCES[p].city,
    say = (t: string, s: string, more: Partial<News> = {}) => { if (r === d.you) tell(d, t, s, { at: p, ...more }); };
  if (w.kind === "develop") { x.dev++; say(`${city} grows`, `Development ${x.dev}.`); }
  if (w.kind === "fortify" && x.breach) { x.breach = false; say(`${city} is whole again`, "The breach in the walls is closed."); }
  else if (w.kind === "fortify") { x.fort++; say(`New walls at ${city}`, ""); }
  if (w.kind === "build") {
    x.buildings.push(w.what as BuildingId);
    if (x.burned) x.burned = x.burned.filter((k) => k !== w.what);
    say(`${city} has ${a(w.what as BuildingId)}`, raising(d, w.what as BuildingId));
  }
  if (w.kind === "study") {
    const k = w.what as CraftId;
    if (!d.crafts[r].includes(k)) d.crafts[r].push(k);
    say(`${CRAFTS[k].name}: learned`, CRAFTS[k].text, { big: true });
  }
}

/** The living realm with the fewest cities, but this one. */
const smallest = (d: Campaign, but?: RealmId) => REALM_IDS.filter((r) => r !== but
  && citiesOf(d, r).length).sort((a, b) => citiesOf(d, a).length - citiesOf(d, b).length)[0];
/** R-345: a general forgives one season without pay. After the second the dearest of them leaves, unless there is only one. */
function unpaid(d: Campaign, r: RealmId, short: boolean) {
  if (short) {
    const back = citiesOf(d, r).map((p) => vacate(d, p)).filter((h) => !!h) as House[];
    if (back.length && r === d.you)
      tell(d, back.length > 1
        ? "Your governors come back to court"
        : "Your governor comes back to court", `${back.map((h) => lordName(d, h)).join(" and ")} went unpaid.`, { who: back[0] });
  }
  const l = HOUSE_IDS.filter((h) => d.lords[h].owner === r && d.lords[h].state === "army");
  if (!short) { for (const h of l) d.lords[h].unpaid = false; return; }
  const h = l.filter((k) => d.lords[k].unpaid).sort((a, b) => UNITS[b].general!.wage! - UNITS[a].general!.wage!)[0], to = smallest(d, r);
  for (const k of l) d.lords[k].unpaid = true;
  if (!h
    || l.length < 2
    || !to) {
    if (r === d.you && l.length > 1)
      tell(d, "Your generals want their pay", "They'll wait one season. After a second, one of them will go.");
    return;
  }
  const a = d.armies.find((k) => k.companies.some((u) => u.type === h))!;
  a.companies = a.companies.filter((u) => u.type !== h);
  if (!generals(a.companies).length) breakCamp(d, a.id);
  disband(d, a);
  lift(d);
  strays(d);
  Object.assign(d.lords[h], { owner: to, state: "court", unpaid: false });
  if (r === d.you)
    tell(d, `${lordName(d, h)} has left you`, `Two seasons without pay was one too many. ${REALMS[to].name} ${many(to) ? "have" : "has"} silver.`, { who: h, big: true });
  if (to === d.you) tell(d, `${lordName(d, h)} comes to your court`, `${REALMS[r].name} stopped paying them.`, { who: h, big: true });
}

/** What is said of a general who offers to serve, as things stand in this game. */
export const offerOf = (c: Campaign, h: House) => {
  const e = COMING.find((k) => k.who === h)!, r = e.husband && c.lords[e.husband.who];
  return e.also && !(r?.owner === e.husband?.of && r?.state === "captive") ? e.also : e.text;
};
/** R-376: news travels slowly, and never quite the same way twice: up to two seasons late, by the campaign's own seed. */
export const late = (c: Campaign, h: House) => Math.floor(roll((c.seed + 7919 * (HOUSE_IDS.indexOf(h) + 1)) >>> 0)[0] * 3);
/** R-344: real events bring generals, one a turn at most. A realm past four provinces has favourites enough, so they try the smallest instead. Whoever turns one away may meet them again. */
/** R-420: the realms a general would serve at all. A wife won't fight against her husband, nor Stephen's queen against Stephen. */
export const takers = (c: Campaign, h: House): RealmId[] => {
  const w = COMING.find((k) => k.who === h)?.husband,
    his = w && c.lords[w.who].owner,
    l = REALM_IDS.filter((r) => citiesOf(c, r).length && !loyal(c, h, r));
  return his && his !== "free" ? l.filter((r) => r === his) : l;
};
/** An offer from somebody with nowhere else to go never runs out. */
export const Infinite = 999;
function arrivals(d: Campaign) {
  const joins = (h: House, r: RealmId, why: string) => {
    Object.assign(d.lords[h], { owner: r, state: "court" });
    tell(d, `${lordName(d, h)} joins ${REALMS[r].name.replace(/^The /, "the ")}`, why, { who: h });
  };
  for (const k of d.callers.filter((x) => x.until <= d.turn
    || !takers(d, x.who).includes(d.you))) {
    d.callers = d.callers.filter((x) => x !== k);
    const r = takers(d, k.who).filter((x) => x !== d.you).sort((a, b) => citiesOf(d, a).length - citiesOf(d, b).length)[0];
    if (r) joins(k.who, r, "Tired of waiting for you.");
  }
  const e = COMING.find((k) => d.lords[k.who].state === "away"
    && turnAt(...k.when) + late(d, k.who) <= d.turn
    && !d.callers.some((x) => x.who === k.who)
    && takers(d, k.who).length);
  if (!e) return;
  const text = offerOf(d, e.who), open = takers(d, e.who);
  const holds = open.length === 1
    ? open[0]
    : e.to === "smallest"
      ? "free"
      : e.to in REALMS
        ? e.to
        : d.cities[e.to as ProvinceId].owner === "free"
          ? e.or ?? "free"
          : d.cities[e.to as ProvinceId].owner,
    r = holds !== "free" && citiesOf(d, holds).length && (open.length === 1 || citiesOf(d, holds).length <= REACH) ? holds : smallest(d);
  if (!r) return;
  if (r !== d.you) return joins(e.who, r, e.said?.realm === r ? e.said.text : text);
  d.callers.push({ who: e.who, until: open.length === 1 ? Infinite : d.turn + PATIENCE });
  tell(d, e.title, text, { who: e.who, big: true });
}

/** R-220: a season passes for a general. */
function grow(d: Campaign, h: House) {
  const l = d.lords[h]; if (l.state === "away") return;
  l.age += 0.5;
  if (l.age < 55 || random(d) >= (l.age - 50) * 0.006) return;
  const old = lordName(d, h);
  l.wins = STARS[Math.max(0, rank(d, h) - 1)]; l.gen++; l.age = 20 + Math.floor(random(d) * 10); delete l.refused;
  const a = d.armies.find((k) => k.companies.some((u) => u.type === h)), u = a?.companies.find((k) => k.type === h);
  if (u) u.men = Math.min(u.men, 65);
  if (l.owner === d.you || l.holder === d.you)
    tell(d, `${old} is dead`, `${lordName(d, h)} takes over.${HOUSES[h].heirs[l.gen - 2] ? ` “${HOUSES[h].heirs[l.gen - 2][2]}”` : ""}`, { who: h, big: true });
}
