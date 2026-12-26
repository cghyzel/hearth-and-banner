import { BUILDINGS, CRAFTS, CRAFT_IDS, DEVELOP, FORDS, FORTIFY, GOODS, HAPPENINGS, HOLD, HOUSES, HOUSE_IDS, LEAGUE, LEVY, PROVINCES, PROVINCE_IDS, REALMS, REALM_IDS, START_YEAR, TAXES, TO_WIN, END_TURN, seasons, turnAt, named,
  type BuildingId, type CraftId, type House, type Owner, type ProvinceId, type RealmId } from "../data/realm";
import { KIT_COST, UNITS, unitOf, type TypeId } from "../data/units";
import { createBattle, type Battle, type Placement } from "./battle";
import { arrange, refillCost, type Company, type Journey, type Kit } from "./journey";
import { roll } from "./random";
import { rival } from "./rivals";
import { autoResolve } from "./tactics";
import { betray, brokeUntil, cheaper, has, holdings, missing, peace, review, shunned, siegeBetween, tolls } from "./trade";

export type Work = { kind: "develop" | "fortify" | "build" | "study"; what?: BuildingId | CraftId; left: number };
export type City = { owner: Owner; pop: number; dev: number; unrest: number; fort: number; /** Stormed, and not yet repaired. */ breach: boolean; /** Silver was spent on a feast this turn. */ feast: boolean; /** Feasts still remembered here. Each makes the next one dearer. */ fed?: number; /** Turns of siege still felt this turn, after a storm was beaten off. */ weary?: number; /** The last season of a siege that ended this turn, to tell who went hungry. */ camped?: number; /** The share of the townsfolk lost beating off a storm, until they recover. */ worn?: number; /** Realms that ruled here long enough to be remembered. */ knew?: RealmId[]; buildings: BuildingId[]; work: Work | null; tax: 0 | 1 | 2;
  /** Turns since it last changed hands. */ held: number; /** Companies raised this turn. */ raised: number; siege: { army: number; turns: number; on: number } | null };
export type Army = { id: number; owner: Owner; at: ProvinceId; companies: Company[]; acted: boolean; /** R-271: they fought or camped this turn, and can't be refilled. */ spent?: boolean; /** The turn they last marched into one of their own cities. */ came?: number; /** R-334: the season they were driven out of their camp, and can't attack again. */ beat?: number };
export type Lord = { /** Cities stormed, and the last of them. */ stormed?: number; took?: ProvinceId; /** The first city they held against a storm. */ kept?: ProvinceId; /** Which of the family earned each name. */ tookBy?: number; keptBy?: number; gen: number; age: number; owner: Owner; state: "army" | "court" | "captive" | "away"; holder?: RealmId; asked: number; askedOn: number; /** The turn they were taken. */ since?: number };
/** `side` is where the player stands, or null when two rivals fight. */
export type Fight = { at: ProvinceId; from: ProvinceId; army: number; side: "att" | "def" | null; seed: number; rain: boolean; /** R-334: the besieging army attacked in its camp outside `at`, which belongs to the attacker. */ camp?: number };
export type News = { title: string; text: string; who?: House; at?: ProvinceId; /** A realm to talk to about it. */ with?: RealmId; big?: boolean };
export type Ending = "win" | "loss" | "judged-win" | "judged-loss";
export type Campaign = {
  version: 4; /** R-287: chosen at the start, for those who want it. */ hard?: boolean; /** Told, once, about holding many cities. */ warned?: boolean; /** Truces bought from each realm so far. */ deals: Record<string, number>; /** Turns running that the player has held enough. */ hold: number; /** Won, and chose to play on. */ crowned: boolean; seed: number; rng: number; turn: number; you: RealmId; cities: Record<ProvinceId, City>; armies: Army[]; lords: Record<House, Lord>;
  silver: Record<RealmId, number>; crafts: Record<RealmId, CraftId[]>; truce: Record<string, number>; news: News[]; fight: Fight | null; todo: string[];
  /** R-313: pairs of realms that trade. */ trade: string[]; /** R-317: the big realm the other two have sworn against. */ league: RealmId | null; /** The turn it was sworn. */ swore?: number; /** What the player had when the turn ended. */ had?: { goods: ProvinceId[]; silver: number }; /** R-316: until when nobody trusts them. */ broke: Partial<Record<RealmId, number>>;
  /** The turn each pair last signed, or parted openly. */ dealt: Record<string, number>; /** R-318: what rivals are asking the player, and when each last asked. */ offers: { from: RealmId; kind: "trade" | "league" }[]; askedYou: Partial<Record<RealmId, number>>;
  over: Ending | null; nextId: number; won: number; lost: number;
};

export const FULL = 100, MOST = 8, WAGES = 7, KEEP = 3, RAISE_MEN = 80, MAX_RAISE = 2, RIOT = 75, GENERAL_MEN = 70, RANSOM = 120, MILITIA = 4, MILITIA_MEN = 60, /** R-213: cities one ruler can hold before it starts to tell. */ REACH = 4, TRUCE = 90, FEAST = 15, TRUCE_TURNS = 4, /** R-333: unrest a siege adds in its first season, and how much more in each of the next two. */ SIEGED = 6, WORSE = 3, /** R-336: companies it takes to surround a city. */ RING = 3, /** R-337: the share of its men an army loses when it is chased off its camp. */ CHASED = 0.15;
/** R-333 */
export const siegeUnrest = (x: City) => (x.siege ? SIEGED + WORSE * Math.max(0, Math.min(2, x.siege.turns - 1)) : 0);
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
export const strain = (cities: number) => { const over = Math.max(0, cities - REACH); return Math.min(12, 4 * over) + Math.max(0, over - 3); };
export const ownerName = (o: Owner) => (o === "free" ? "nobody" : REALMS[o].name);
const roman = ["", "", " the younger", " III", " IV", " V", " VI", " VII", " VIII", " IX", " X", " XI", " XII"];
export const lordName = (c: Campaign, h: House) => UNITS[h].name + (roman[c.lords[h].gen] ?? ` ${c.lords[h].gen}`);
/** R-259: names earned in the field. The house keeps them. */
export const isTaker = (c: Campaign, h: House) => (c.lords[h].stormed ?? 0) >= 2 && !!c.lords[h].took;
export const fame = (c: Campaign, h: House): string[] => { const l = c.lords[h], of = (by: number | undefined, name: string) => (by && by < l.gen ? `heir to the ${name}` : name);
  return [...(isTaker(c, h) ? [of(l.tookBy, `Taker of ${PROVINCES[l.took!].city}`)] : []), ...(l.kept ? [of(l.keptBy, `Shield of ${PROVINCES[l.kept].city}`)] : [])]; };
const hardy = (c: Campaign, a: Army) => (generals(a.companies).some((h) => isTaker(c, h)) ? 0.5 : 1);
const salted = (c: Campaign, a: Army) => (has(c, a.owner, "mercia") ? 1 - GOODS.mercia.by : 1);
/** The share of its men an army loses on the way to an attack, and in a season outside a city. */
export const marchLoss = (c: Campaign, a: Army) => (isWinter(c) && hardy(c, a) === 1 ? COLD * salted(c, a) : 0), siegeLoss = (c: Campaign, a: Army) => campWear(c) * hardy(c, a) * salted(c, a);
const no = (why: string): never => { throw new Error(why); };
export function random(c: Campaign): number { const [v, next] = roll(c.rng); c.rng = next; return v; }

/** R-287: what Hard changes. Only the player's own cities are harder to calm, and only rivals earn more. */
export const HARD = { guard: { england: 1, scotland: 3, anjou: 1 } as Record<RealmId, number>, feast: 10, income: 1.25 };
export const feastCalm = (c: Campaign) => (c.hard ? HARD.feast : FEAST);
export function newCampaign(seed: number, you: RealmId, hard = false): Campaign {
  const c: Campaign = { version: 4, ...(hard ? { hard } : {}), deals: {}, hold: 0, crowned: false, seed, rng: seed >>> 0, turn: 0, you, armies: [], nextId: 1, fight: null, todo: [], over: null, won: 0, lost: 0, news: [],
    cities: Object.fromEntries(PROVINCE_IDS.map((p) => { const x = PROVINCES[p]; return [p, { owner: x.owner, pop: x.pop, dev: x.dev, unrest: x.unrest, fort: x.fort, breach: false, feast: false, buildings: x.dev >= 3 ? ["market"] : [], work: null, tax: 1, held: 9, raised: 0, siege: null }]; })) as unknown as Campaign["cities"],
    lords: Object.fromEntries(HOUSE_IDS.map((h) => [h, { gen: 1, age: HOUSES[h].age, owner: HOUSES[h].realm, state: "army", asked: 0, askedOn: -1 }])) as unknown as Campaign["lords"],
    silver: { england: 120, scotland: 240, anjou: 90 }, crafts: { england: [], scotland: [], anjou: [] }, truce: {}, trade: [], dealt: {}, league: null, broke: {}, offers: [], askedYou: {} };
  const muster = (h: House, at: ProvinceId, ...types: TypeId[]) => c.armies.push({ id: c.nextId++, owner: HOUSES[h].realm, at, acted: false, companies: [h, ...types].map((type) => fresh(c, type, FULL)) });
  muster("aldith", "northumbria", "menatarms", "spearmen", "archers"); muster("hild", "york", "menatarms", "spearmen", "archers");
  muster("duncan", "alba", "axemen", "spearmen"); muster("wymond", "lothian", "menatarms", "archers");
  muster("voss", "severn", "menatarms", "archers"); muster("mabel", "devon", "menatarms", "spearmen");
  muster("cadell", "gwynedd", "archers");
  return c;
}
const fresh = (c: Campaign, type: TypeId, men: number): Company => ({ id: c.nextId++, type, men, arms: 0, armour: 0 });
/** Orders never change the campaign they're given. */
export function order(c: Campaign, f: (d: Campaign) => void): Campaign { const d = structuredClone(c); f(d); return d; }

// ---- Cities ----
export function distance(from: ProvinceId, to: ProvinceId): number {
  let ring = [from], n = 0; const seen = new Set(ring);
  while (ring.length && !seen.has(to)) { ring = ring.flatMap((p) => PROVINCES[p].near).filter((p) => !seen.has(p) && !!seen.add(p)); n++; }
  return n;
}
/** The capital, or the biggest city left if that is lost. */
export const seat = (c: Campaign, r: RealmId): ProvinceId | null => { const l = citiesOf(c, r); return l.includes(REALMS[r].capital) ? REALMS[r].capital : l.sort((x, y) => c.cities[y].pop - c.cities[x].pop)[0] ?? null; };
/** Whether a city has been ruled by these people before. */
const known = (x: City, p: ProvinceId) => PROVINCES[p].owner === x.owner || !!x.knew?.includes(x.owner as RealmId);
const CAP = (t: string) => t[0].toUpperCase() + t.slice(1);
/** What hasn't been tried yet in any of these cities. */
const calmers = (c: Campaign, l: ProvinceId[]) => { const w = ["a feast", ...(l.some((p) => watch(c, p) < 9) ? ["an army"] : []), ...(l.some((p) => c.cities[p].tax > 0) ? ["low taxes"] : [])]; return w.length > 1 ? `${w.slice(0, -1).join(", ")} or ${w.at(-1)}` : w[0]; };
/** What an army takes off unrest: 3 for each company, up to 9. */
export const watch = (c: Campaign, p: ProvinceId) => Math.min(9, (c.hard && c.cities[p].owner === c.you ? HARD.guard[c.you] : 3) * armiesAt(c, p, c.cities[p].owner).reduce((n, a) => n + a.companies.length, 0));
/** R-213: everything that moves unrest this turn, by name. */
export function unrestCauses(c: Campaign, p: ProvinceId): [cause: string, amount: number][] {
  const x = c.cities[p];
  if (x.owner === "free") return [["Left to themselves", -3]];
  const far = Math.max(0, distance(seat(c, x.owner) ?? p, p) - 1), guard = watch(c, p);
  return ([["Everyday grumbling", 4], [`${TAXES[x.tax].name} taxes`, TAXES[x.tax].unrest], [known(x, p) ? "Back under old rulers" : "New rulers", x.held < 4 ? (16 - 4 * x.held) / (known(x, p) ? 2 : 1) : 0], ["Far from the capital", 2 * far], ["Too many cities to watch", strain(citiesOf(c, x.owner).length)],
    ["Men taken for the army", 3 * x.raised], ["Used to your rule", x.held >= 4 ? -4 : 0], ["An army keeps order", -guard], ["A general who held a city", armiesAt(c, p, x.owner).some((a) => generals(a.companies).some((h) => c.lords[h].kept)) ? -5 : 0], ["Abbey", x.buildings.includes("church") ? -5 : 0], ["Fortress", -x.fort], ["Under siege", siegeUnrest(x)], ["Grain for bread", has(c, x.owner, "wessex") ? -GOODS.wessex.by : 0]] as [string, number][]).filter(([, n]) => n);
}
export const unrestChange = (c: Campaign, p: ProvinceId) => unrestCauses(c, p).reduce((n, [, x]) => n + x, 0);
export const mood = (n: number) => (n >= RIOT ? "Riot" : n >= 50 ? "Defiant" : n >= 25 ? "Grumbling" : "Calm");
/** R-212 */
export function income(c: Campaign, p: ProvinceId): number {
  const x = c.cities[p];
  return x.owner === "free" || x.unrest >= RIOT ? 0 : Math.round(x.pop * 2 * TAXES[x.tax].rate * (1 + 0.15 * (x.dev - 1)) * (x.buildings.includes("market") ? 1.4 : 1) * (knows(c, x.owner, "clerks") ? 1.1 : 1) * (has(c, x.owner, "york") ? 1 + GOODS.york.by : 1) * (shunned(c, x.owner) ? 1 - LEAGUE.embargo : 1) * (x.siege ? 0.75 : 1) * (1 - x.unrest / 150));
}
/** Good arms and armour have to be kept up. */
export const wage = (u: Company, keep = KEEP) => (isHouse(u.type) ? 0 : WAGES + keep * (u.arms + u.armour));
/** R-310: with iron, a smith mends instead of making new. */
export const keepOf = (c: Campaign, r: Owner) => (has(c, r, "severn") ? KEEP - 1 : KEEP);
export const wagesOf = (c: Campaign, r: RealmId) => { const keep = keepOf(c, r); return c.armies.filter((a) => a.owner === r).reduce((n, a) => n + a.companies.reduce((m, u) => m + wage(u, keep), 0), 0); };
export const balance = (c: Campaign, r: RealmId) => citiesOf(c, r).reduce((n, p) => n + income(c, p), 0) + tolls(c, r) - wagesOf(c, r);
export const room = (x: City) => 12 + 10 * x.dev + (x.buildings.includes("market") ? 5 : 0);

export type Job = { kind: Work["kind"]; what?: BuildingId | CraftId; cost: number; turns: number; /** Why it can't be done now. */ why: string | null };
/** R-211: every project a city could take on. */
export function jobs(c: Campaign, p: ProvinceId): Job[] {
  const x = c.cities[p], r = x.owner as RealmId, list: Job[] = [];
  const add = (kind: Work["kind"], full: number, turns: number, why: string | null, what?: Job["what"], cost = kind === "fortify" ? cheaper(c, r, "northumbria", full) : kind === "build" ? cheaper(c, r, "gwynedd", full) : kind === "study" ? cheaper(c, r, "devon", full) : full) => list.push({ kind, what, cost, turns, why: why ?? (cost > c.silver[r] ? `You have ${Math.max(0, c.silver[r])} silver` : null) });
  if (x.dev < 5) add("develop", DEVELOP.cost[x.dev], DEVELOP.turns, null);
  if (x.breach) add("fortify", FORTIFY.repair, FORTIFY.turns, null);
  else if (x.fort < 4) add("fortify", FORTIFY.cost[x.fort], FORTIFY.turns, x.fort >= x.dev + 1 ? `Needs development ${x.fort}` : x.fort >= 2 && !knows(c, r, "masons") ? "Needs building in stone" : null);
  for (const b of Object.keys(BUILDINGS) as BuildingId[]) if (!x.buildings.includes(b)) add("build", BUILDINGS[b].cost, BUILDINGS[b].turns, x.buildings.length > x.dev ? `Needs development ${x.buildings.length}` : null, b);
  for (const k of CRAFT_IDS) if (!c.crafts[r].includes(k)) {
    const t = CRAFTS[k], elsewhere = citiesOf(c, r).some((q) => q !== p && c.cities[q].work?.what === k);
    add("study", t.cost, t.turns, !x.buildings.includes(t.needs) ? `Needs ${a(t.needs)}` : x.dev < t.dev ? `Needs development ${t.dev}` : elsewhere ? "Already being studied" : null, k);
  }
  return list;
}
const mine = (d: Campaign, r: RealmId, p: ProvinceId) => (d.cities[p].owner === r ? d.cities[p] : no("That city isn't yours."));
export function startWork(d: Campaign, r: RealmId, p: ProvinceId, kind: Work["kind"], what?: Job["what"]) {
  const x = mine(d, r, p), job = jobs(d, p).find((k) => k.kind === kind && k.what === what) ?? no("That can't be done here.");
  if (x.siege) no("Nobody can build while the city is besieged.");
  if (x.work) no("The city is busy with something else.");
  if (job.why) no(job.why);
  d.silver[r] -= job.cost; x.work = { kind, ...(what ? { what } : {}), left: job.turns };
}
/** R-253: a city let go looks after itself, and the rest are easier to watch. Its walls and buildings go with it. */
export function letGo(d: Campaign, r: RealmId, p: ProvinceId) {
  const x = mine(d, r, p);
  if (citiesOf(d, r).length < 2) no("It's the only city you have.");
  if (p === REALMS[r].capital) no("That's the capital. Nobody rules a realm from nowhere.");
  if (armiesAt(d, p, r).length) no("March your army out first.");
  if (x.siege) no("It is besieged. Nobody would call that a gift.");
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
export const raising = (c: Campaign, b: BuildingId) => { const l = BUILDINGS[b].opens.map((t) => unitOf(t, c.you).name); return [BUILDINGS[b].text, l.length && `Raises ${l.join(" and ")}.`].filter(Boolean).join(" "); };
const a = (b: BuildingId) => `${/^[aeiou]/i.test(BUILDINGS[b].name) ? "an" : "a"} ${BUILDINGS[b].name.toLowerCase()}`;
const pay = (d: Campaign, r: RealmId, n: number) => { if (n > d.silver[r]) no("Not enough silver."); d.silver[r] -= n; };
export function raise(d: Campaign, r: RealmId, id: number, type: TypeId) {
  const a = own(d, r, id), x = home(d, a);
  if (!raises(d, a.at).includes(type)) no("This city can't raise them.");
  if (a.companies.length >= MOST) no("Eight companies is a full army.");
  if (x.raised >= MAX_RAISE) no("Two companies a turn is all a city will give.");
  if (x.pop < 8) no("There aren't enough people left to take.");
  pay(d, r, unitOf(type, r).price); x.raised++; x.pop -= 1; a.companies.push(fresh(d, type, RAISE_MEN));
}
/** Cattle make fresh men cheaper to bring in. */
export const refillPrice = (c: Campaign, r: RealmId, u: Company, silver = Infinity) => refillCost(u, silver, has(c, r, "alba") ? 1 - GOODS.alba.by : 1);
export function refillOne(d: Campaign, r: RealmId, id: number, company: number) {
  const a = own(d, r, id); const at = home(d, a); if (at.siege) no("They're shut in, and nobody can reach them."); if (a.spent) no("They've only just stopped fighting. Refill them next turn.");
  const u = a.companies.find((k) => k.id === company) ?? no("No such company."), { men, cost } = refillPrice(d, r, u, d.silver[r]);
  if (men <= 0) no(u.men >= FULL ? "They're at full strength." : "Not enough silver.");
  pay(d, r, cost); u.men += men;
}
const ARMS = 1.5;
export const equipCost = (c: Campaign, r: RealmId, u: Company, kit: Kit) => cheaper(c, r, "severn", (kit === "arms" ? ARMS : 2) * KIT_COST[u[kit]] || 0) || null;
export function equip(d: Campaign, r: RealmId, id: number, company: number, kit: Kit) {
  const a = own(d, r, id), x = home(d, a), u = a.companies.find((k) => k.id === company) ?? no("No such company."), cost = equipCost(d, r, u, kit) ?? no("That can't be made any better.");
  if (!x.buildings.includes("smithy")) no("You need a smithy here.");
  if (u[kit] >= 1 && !knows(d, r, "mail")) no("Your smiths don't know how. Study master smiths first.");
  pay(d, r, cost); u[kit]++;
}
/** Moves a company to another of your armies in the same place. */
export function transfer(d: Campaign, r: RealmId, from: number, company: number, to: number) {
  const a = own(d, r, from), b = own(d, r, to), i = a.companies.findIndex((k) => k.id === company);
  if (i < 0 || a === b || a.at !== b.at) no("They aren't in the same place.");
  if (b.companies.length >= MOST) no("Eight companies is a full army.");
  const u = a.companies[i];
  if (isHouse(u.type) && generals(b.companies).length >= 2) no("Two generals at most.");
  if (isHouse(u.type) && generals(a.companies).length === 1 && a.companies.length > 1) no("Somebody has to lead the others. Move them first.");
  a.companies.splice(i, 1); b.companies.push(u);
  if (a.acted) b.acted = true;
  // Nobody gets round a rule by changing captains: they bring their hunger, their tiredness and their defeat along.
  if (a.spent) b.spent = true;
  if (a.beat === d.turn) b.beat = a.beat;
  if (shutIn(d, a) > shutIn(d, b)) b.came = a.came;
  if (!a.companies.length) { d.armies = d.armies.filter((x) => x !== a); lift(d); }
}
export function dismiss(d: Campaign, r: RealmId, id: number, company: number) {
  const a = own(d, r, id), u = a.companies.find((k) => k.id === company) ?? no("No such company.");
  if (isHouse(u.type)) no("A general can't be sent home.");
  a.companies = a.companies.filter((k) => k !== u);
}
/** A general at court takes the field again. */
export function callUp(d: Campaign, r: RealmId, h: House, p: ProvinceId) {
  const l = d.lords[h]; mine(d, r, p);
  if (l.owner !== r || l.state !== "court") no("They aren't at your court.");
  pay(d, r, UNITS[h].price); l.state = "army";
  d.armies.push({ id: d.nextId++, owner: r, at: p, acted: false, companies: [fresh(d, h, GENERAL_MEN)] });
}

// ---- Truces and captives ----
export const pair = (a: RealmId, b: RealmId) => [a, b].sort().join("+");
export const truceLeft = (c: Campaign, a: Owner, b: Owner) => (a === "free" || b === "free" || a === b ? 0 : Math.max(0, (c.truce[pair(a, b)] ?? 0) - c.turn));
export const might = (l: Company[]) => l.reduce((n, u) => n + (0.2 + 0.8 * u.men / FULL) * (UNITS[u.type].attack + 1.2 * UNITS[u.type].armour) * (1 + 0.2 * u.arms + 0.2 * u.armour), 0);
export const realmMight = (c: Campaign, r: RealmId) => c.armies.filter((a) => a.owner === r).reduce((n, a) => n + might(a.companies), 0);
/** R-231: peace costs the rich more. */
export const trucePrice = (c: Campaign, r: RealmId, other: RealmId) => 5 * Math.round(Math.max(TRUCE, citiesOf(c, r).reduce((n, p) => n + income(c, p) * (c.cities[p].siege ? 4 / 3 : 1), 0) * 0.5) * 1.5 ** (c.deals[pair(r, other)] ?? 0) * (camped(c, r, other) ? 2 : 1) / 5);
/** R-328: buying off an army that is already at the gates costs double. */
export const camped = (c: Campaign, r: RealmId, by: RealmId) => { const p = siegeBetween(c, r, by); return p && c.cities[p].owner === r ? p : null; };
/** R-231, R-328: why they won't sell a truce, or null. */
export const truceBar = (c: Campaign, r: RealmId, other: RealmId): string | null => truceLeft(c, r, other) ? "There is a truce already." : nearlyKing(c, r) ? "You're a step from ruling them all. Nobody will sell you peace now."
  : c.league === r ? "They have sworn to fight you." : brokeUntil(c, r) ? `Your word is worth nothing until ${whenOf(c, c.turn + brokeUntil(c, r))}.` : realmMight(c, other) > 1.6 * realmMight(c, r) ? "They think they can win." : null;
/** What the last feast does to the price of the next. */
const FED = 1.5;
/** R-213: silver spent on a city that is close to boiling over. */
export const feastCost = (c: Campaign, p: ProvinceId) => 5 * Math.round(c.cities[p].pop * 0.8 * FED ** (c.cities[p].fed ?? 0) * (has(c, c.cities[p].owner, "london") ? 1 - GOODS.london.by : 1));
export function feast(d: Campaign, r: RealmId, p: ProvinceId) {
  const x = mine(d, r, p);
  if (x.feast) no("One feast a turn is enough for anybody.");
  if (x.unrest <= 0) no("They have nothing to complain about.");
  pay(d, r, feastCost(d, p)); x.feast = true; x.fed = (x.fed ?? 0) + 1; x.unrest = Math.max(0, x.unrest - (r === d.you ? feastCalm(d) : FEAST));
}
/** R-269: whoever holds enough to win has run out of friends. */
/** Cities of yours at the end of their patience, with no army inside: lost when this turn ends. */
export const leaving = (c: Campaign) => citiesOf(c, c.you).filter((p) => c.cities[p].unrest + unrestChange(c, p) >= 100 && !armiesAt(c, p, c.you).length);
export const nearlyKing = (c: Campaign, r: RealmId) => citiesOf(c, r).length >= TO_WIN;
export function buyTruce(d: Campaign, r: RealmId, other: RealmId) {
  const bar = truceBar(d, r, other); if (bar) no(bar);
  const price = trucePrice(d, r, other); pay(d, r, price); d.silver[other] += price; d.truce[pair(r, other)] = d.turn + TRUCE_TURNS; d.deals[pair(r, other)] = (d.deals[pair(r, other)] ?? 0) + 1; lift(d);
}
export const oathChance = (c: Campaign, h: House, r: RealmId) => Math.min(0.95, 0.35 + 0.15 * c.lords[h].asked + (PROVINCE_IDS.some((p) => PROVINCES[p].home === h && c.cities[p].owner === r) ? 0.3 : 0));
export function askOath(d: Campaign, r: RealmId, h: House): boolean {
  const l = d.lords[h];
  if (l.state !== "captive" || l.holder !== r) no("They aren't your prisoner.");
  if (l.askedOn === d.turn) no("Ask again next turn.");
  const yes = random(d) < oathChance(d, h, r);
  l.askedOn = d.turn; l.asked++;
  if (yes) Object.assign(l, { owner: r, state: "court", holder: undefined, asked: 0 });
  return yes;
}
export function ransom(d: Campaign, h: House) {
  const l = d.lords[h], to = l.owner, by = l.holder;
  if (l.state !== "captive" || !by || to === "free" || !citiesOf(d, to).length) return no("Nobody will pay for them.");
  if (d.silver[to] < RANSOM) no(to === d.you ? "Not enough silver." : "They can't pay yet.");
  d.silver[to] -= RANSOM; d.silver[by] += RANSOM; Object.assign(l, { state: "court", holder: undefined, asked: 0 });
}
const capture = (d: Campaign, h: House, by: RealmId) => { Object.assign(d.lords[h], { state: "captive", holder: by, asked: 0, askedOn: -1, since: d.turn }); };

// ---- Marching and fighting ----
/** A siege lasts only while its army is next door, at war, and able to hold it. */
function lift(d: Campaign) {
  for (const p of PROVINCE_IDS) { const x = d.cities[p], s = x.siege, by = s && armyOf(d, s.army); if (s && (!by || by.owner === x.owner || !PROVINCES[p].near.includes(by.at) || peace(d, by.owner, x.owner))) { if (x.owner === d.you || by?.owner === d.you) tell(d, `The siege of ${PROVINCES[p].city} is lifted`, x.owner === d.you ? "They have packed up their tents and gone." : "Your army is no longer camped there.", { at: p }); x.siege = null; } }
}
/** R-276: whoever is concerned hears of it, unless it was the player's own order. */
const breakCamp = (d: Campaign, id: number, but?: ProvinceId) => { const by = armyOf(d, id); for (const p of PROVINCE_IDS) { const x = d.cities[p]; if (p === but || x.siege?.army !== id) continue; x.siege = null;
  if (x.owner === d.you) tell(d, `The siege of ${PROVINCES[p].city} is lifted`, "They have packed up their tents and gone.", { at: p }); else if (by?.owner === d.you && d.todo.length) tell(d, `The siege of ${PROVINCES[p].city} is given up`, `Your army was needed at ${PROVINCES[by.at].city}.`, { at: p }); } };
export function besiege(d: Campaign, r: RealmId, id: number, to: ProvinceId) {
  const a = ready(d, r, id, to), x = d.cities[to];
  if (!defenders(d, to).length) no("Nobody is defending it. March in.");
  if (x.siege && x.siege.army !== id) no("Another army is already camped there.");
  if ((x.siege?.turns ?? 0) >= 3) no("They have nothing left to starve. Storm it.");
  if (d.cities[a.at].siege) no("They're shut in themselves. Attack the army outside first.");
  if (a.companies.length < RING) no(`It takes ${RING} companies to surround a city.`);
  // Reckoned before the camp is pitched, as the attack page does: a siege can cut off the besiegers' own goods.
  const lost = siegeLoss(d, a);
  breakCamp(d, id, to); betray(d, r, x.owner);
  x.siege = { army: id, turns: (x.siege?.turns ?? 0) + 1, on: d.turn };
  for (const u of a.companies) u.men = Math.max(5, Math.round(u.men * (1 - lost)));
  a.acted = a.spent = true;
}
function ready(d: Campaign, r: Owner, id: number, to: ProvinceId): Army {
  const a = armyOf(d, id);
  if (!a || a.owner !== r) return no("That army isn't yours.");
  if (a.acted) no("They have marched already this turn.");
  if (!PROVINCES[a.at].near.includes(to)) no("Too far for one turn.");
  if (!generals(a.companies).length) no("An army needs a general.");
  if (a.beat === d.turn && d.cities[to].owner !== r) no("They've just been driven out of their camp.");
  if (peace(d, r, d.cities[to].owner)) no(truceLeft(d, r, d.cities[to].owner) ? "There is a truce." : "You are sworn to the same league.");
  return a;
}
/** R-290: turns of hunger the defenders are feeling. A camp pitched this turn hasn't starved anybody yet. */
export const hunger = (c: Campaign, x: City) => Math.max(x.siege ? x.siege.turns - +(x.siege.on === c.turn) : 0, x.weary ?? 0);
/** R-279: how much weaker an army is for being shut in. Those who came later have gone without for less. */
export const shutIn = (c: Campaign, a: Army) => { const x = c.cities[a.at], s = x.siege; return 0.15 * Math.min(hunger(c, x), Math.max(0, (s?.on ?? x.camped ?? c.turn) - (a.came ?? -99))); };
/** R-280: the share of men lost getting out past a camp: a tenth, or more once they have starved a while. */
export const slip = (c: Campaign, a: Army) => (c.cities[a.at].siege ? Math.max(0.1, shutIn(c, a) / 2) : 0);
/** R-217: steps of armour the walls still give. A breach, each turn of siege and cannon take one away. */
export const walls = (c: Campaign, p: ProvinceId, guns = false) => { const x = c.cities[p]; return Math.max(0, +(x.fort >= 1) + +(x.fort >= 3) - +x.breach - hunger(c, x) - +guns); };
/** Townsfolk who turn out for their own walls. They aren't anybody's army. */
/** R-262: a realm with no general at large. Its cities look after themselves. */
export const leaderless = (c: Campaign, r: Owner) => r !== "free" && r !== c.you && !c.armies.some((a) => a.owner === r);
export function militia(c: Campaign, p: ProvinceId): Company[] {
  // Townsfolk who have just been beaten turn out at half strength for their new ruler, through one turn of everybody else's.
  const beaten = c.cities[p].held < (c.cities[p].owner === c.you ? 1 : 2) && c.cities[p].owner !== "free";
  const x = c.cities[p], n = MILITIA + (leaderless(c, x.owner) ? 2 : 0) + (c.league && x.owner !== "free" && x.owner !== c.league ? LEAGUE.help : 0) + +(x.dev >= 3) + +(x.fort >= 2) + +(x.fort >= 4);
  return Array.from({ length: n }, (_, i) => ({ id: -1 - i, type: (i % 2 ? "archers" : "spearmen") as TypeId, men: Math.round(Math.min(100, MILITIA_MEN + x.pop) * (beaten ? 0.5 : 1) * (1 - (x.worn ?? 0))), arms: 0, armour: 0 }));
}
/** R-256: cities of yours that will riot when this turn ends, if nothing is done. */
export const brewing = (c: Campaign) => citiesOf(c, c.you).filter((p) => c.cities[p].unrest < RIOT && c.cities[p].unrest + unrestChange(c, p) >= RIOT);
/** R-250: your cities with no army in them, and an enemy army next door. */
export const exposed = (c: Campaign) => citiesOf(c, c.you).filter((p) => !armiesAt(c, p, c.you).length && c.armies.some((a) => a.owner !== c.you && a.owner !== "free" && PROVINCES[p].near.includes(a.at) && !peace(c, c.you, a.owner)));
/** Everybody who would defend a province: at most eight, and two generals. */
export function defenders(c: Campaign, p: ProvinceId, guns = false): Company[] {
  const x = c.cities[p], wear = 1 - 0.15 * hunger(c, x), up = walls(c, p, guns);
  let led = 0;
  // R-281: soldiers before townsfolk, unless there is hardly anything left of them.
  const fit = (u: Company) => +(u.id >= 0 && u.men >= 40);
  const all = [...armiesAt(c, p, x.owner).flatMap((a) => a.companies.map((u) => ({ u, by: 1 - shutIn(c, a) }))), ...militia(c, p).map((u) => ({ u, by: wear }))].filter(({ u }) => !isHouse(u.type) || ++led <= 2)
    .sort(({ u: a }, { u: b }) => +isHouse(b.type) - +isHouse(a.type) || fit(b) - fit(a) || might([b]) - might([a])).slice(0, MOST);
  return all.map(({ u, by }) => ({ ...u, men: Math.max(5, Math.round(u.men * by)), armour: Math.min(2, u.armour + up) }));
}
/** R-203, R-204: marches in, or starts a fight. */
export function march(d: Campaign, r: Owner, id: number, to: ProvinceId) {
  const a = ready(d, r, id, to), x = d.cities[to], from = a.at;
  const out = slip(d, a);
  a.acted = true; breakCamp(d, id, to);
  if (out) for (const u of a.companies) u.men = Math.max(Math.min(u.men, 5), Math.round(u.men * (1 - out)));
  if (x.owner === r) { a.at = to; a.came = d.turn; return; }
  a.spent = true; betray(d, r, x.owner);
  const cold = marchLoss(d, a);
  if (cold) for (const u of a.companies) u.men = Math.max(Math.min(u.men, 10), Math.round(u.men * (1 - cold)));
  d.fight = { at: to, from, army: id, side: r === d.you ? "att" : x.owner === d.you ? "def" : null, seed: Math.floor(random(d) * 2 ** 31), rain: random(d) < (isWinter(d) ? 0.45 : 0.15) };
}
/** R-334: the army camped outside one of this realm's cities, if it is there to be attacked. */
export const campAt = (c: Campaign, r: Owner, p: ProvinceId) => (c.cities[p].owner === r && c.cities[p].siege ? armyOf(c, c.cities[p].siege!.army) : undefined);
/** Armies that could attack that camp now: from inside the city, or from next door. */
export const relievers = (c: Campaign, r: Owner, p: ProvinceId) => (campAt(c, r, p) ? c.armies.filter((a) => a.owner === r && !a.acted && a.beat !== c.turn && generals(a.companies).length && (a.at === p || PROVINCES[p].near.includes(a.at)) && (a.at === p || !c.cities[a.at].siege)) : []);
/** R-334: attacks the besiegers in the open. A win ends the siege. */
export function relieve(d: Campaign, r: Owner, id: number, p: ProvinceId) {
  const camp = campAt(d, r, p) ?? no("Nobody is camped there."), a = armyOf(d, id);
  if (!a || a.owner !== r) return no("That army isn't yours.");
  if (!relievers(d, r, p).includes(a)) no(a.acted ? "They have marched already this turn." : a.beat === d.turn ? "They've just been driven out of their camp." : a.at !== p && d.cities[a.at].siege ? "They're shut in themselves." : "They can't reach the camp this turn.");
  a.acted = a.spent = true; breakCamp(d, id);
  const cold = a.at === p ? 0 : marchLoss(d, a);
  if (cold) for (const u of a.companies) u.men = Math.max(Math.min(u.men, 10), Math.round(u.men * (1 - cold)));
  d.fight = { at: p, from: a.at, army: id, side: r === d.you ? "att" : camp.owner === d.you ? "def" : null, seed: Math.floor(random(d) * 2 ** 31), rain: random(d) < (isWinter(d) ? 0.45 : 0.15), camp: camp.id };
}
export const fordAt = (f: Fight) => f.camp === undefined && FORDS.some(([a, b]) => (a === f.from && b === f.at) || (b === f.from && a === f.at));
const folk = (d: Campaign, f: Fight) => ({ player: armyOf(d, f.army)!.owner, enemy: holder(d, f) });
/** Whose men are being attacked: the city's, or the besiegers' in their camp. */
const holder = (c: Campaign, f: Fight): Owner => (f.camp === undefined ? c.cities[f.at].owner : armyOf(c, f.camp)!.owner);
/** Those who come out of a besieged city fight as hungry as they are. */
export const attackers = (c: Campaign, f: Fight): Company[] => { const a = armyOf(c, f.army)!, by = f.camp !== undefined && a.at === f.at ? 1 - shutIn(c, a) : 1; return by === 1 ? a.companies : a.companies.map((u) => ({ ...u, men: Math.max(5, Math.round(u.men * by)) })); };
/** Everybody they will meet there. A camp has tents, and neither walls nor townsfolk. */
export const facing = (c: Campaign, f: Fight): Company[] => (f.camp === undefined ? defenders(c, f.at, engines(c, armyOf(c, f.army)!.owner)) : armyOf(c, f.camp)!.companies);
const line = (l: Company[]): Placement[] => arrange(l).map((p) => { const u = l.find((k) => k.id === p.id)!; return { ...p, troops: u.men, arms: u.arms, armour: u.armour }; });

/** The player's battle, for the battle screen. */
/** Said by whoever holds the city, and at a wall that is broken or starved. */
const ANSWERS = ["That's close enough. These walls are taken.", "We've eaten worse than this and held.", "The gate's shut. It'll stay shut.", "You'll want to turn round. The road's better that way.", "Come on, then. We've been bored."];
const GAPS = ["Their walls won't help them now. In through the gap, and stay together.", "There's a hole in that wall you could drive a cart through. So we will.", "Those walls are for show. Mind the loose stones.", "They've mended it with doors and barrels. I almost feel sorry for them."];
/** What an attacker shouts from outside your walls. */
const DEMANDS = ["Open the gates, and nobody needs to be hurt. Much.", "We've marched a long way. It would be a shame to waste it.", "You have until I finish my breakfast.", "I'd sooner have your city whole. It's up to you.", "Send out whoever is in charge. We'll wait. Not long."];
/** Said by besiegers whose camp is attacked. */
const TENTS = ["You came out? We were about to come in.", "Somebody wake the cooks. We've got company.", "We've been sat in this mud for weeks. A fight will do us good."];
const OPEN = ["No walls worth the name. It'll be settled in the open.", "They've come out to meet us. That's either brave or badly advised.", "A ditch and a fence. My mother's hens have better.", "Nothing between us but grass. Keep together.", "No walls. So it's us and them, and whoever stays longest."];
export function fightJourney(c: Campaign): Journey {
  const f = c.fight!, att = attackers(c, f), def = facing(c, f), you = f.side === "att" ? att : def, them = f.side === "att" ? def : att;
  const foe = f.side === "att" ? holder(c, f) : armyOf(c, f.army)!.owner, x = c.cities[f.at], who = generals(you)[0], against = generals(them)[0];
  const w = walls(c, f.at, engines(c, armyOf(c, f.army)!.owner));
  const city = PROVINCES[f.at].city, tents = f.camp !== undefined, sally = armyOf(c, f.army)!.at === f.at;
  return { version: 5, seed: f.seed, stage: "muster", index: 0, tries: 0, flags: [], battle: null, auto: false, ratings: [], past: [], silver: 0, forHire: [],
    army: structuredClone(you), line: arrange(you),
    custom: { name: tents ? `The camp outside ${city}` : `${f.side === "att" ? "The storming of" : "The defence of"} ${city}`, place: `${PROVINCES[f.at].name}, ${whenOf(c)}${f.side === "def" ? ` · ${foe === "anjou" ? "The Angevins attack" : `${ownerName(foe)} attacks`}${tents ? " your camp" : who ? "" : ", and only the townsfolk are here"}` : ""}`, prize: 0, wits: 0.8, late: false, attacking: f.side === "att", leaderless: !who, sides: [c.you, foe], ...(tents ? { camp: true } : {}), cornered: !tents && PROVINCES[f.at].near.every((p) => c.cities[p].owner !== c.cities[f.at].owner),
      field: { ford: f.side === "att" && fordAt(f), rain: f.rain, snow: isWinter(c), folk: { player: c.you, enemy: foe } }, enemy: line(them), narrow: [], forHire: [],
      intro: tents ? [...(against ? [{ who: against as TypeId, text: f.side === "att" ? TENTS[f.seed % TENTS.length] : "You've sat outside our walls long enough. Pack up, or be packed up." }] : []), ...(who ? [{ who: who as TypeId, text: f.side === "att" ? `They've no walls out here, only tents. ${sally ? "Open the gate, and all of us at once." : `Beat them, and ${city} can breathe again.`}` : `They've come to break the siege${sally ? " from inside the walls" : ""}. Hold the camp, and the siege goes on.` }] : [])] : [...(against ? [{ who: against as TypeId, text: f.side === "att" ? ANSWERS[(f.seed >> 3) % ANSWERS.length] : DEMANDS[f.seed % DEMANDS.length] }] : []),
        ...(who ? [{ who: who as TypeId, text: f.side === "att" ? (fordAt(f) && !w ? "There's a river to cross, and they're on the dry side of it. Keep the front row together." : w ? `They have walls, so every company of theirs is better protected${w >= 2 ? ". Much better" : ""}.` : x.fort > 1 ? GAPS[f.seed % GAPS.length] : OPEN[f.seed % OPEN.length]) : `${foe === "free" ? "They've" : `${REALMS[foe].name} ${foe === "anjou" ? "have" : "has"}`} come for ${PROVINCES[f.at].city}. ${walls(c, f.at) ? "We have the walls." : x.fort ? "The walls are broken. We'll have to do." : "We have no walls. We'll have to do."}` }] : [])] } };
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
/** What is left of an army after a battle. Generals the winners caught are added to `taken`. */
function survivors(b: Battle, l: Placement[], side: "p" | "e", armies: Army[], won: boolean, taken: House[]) {
  for (const army of armies) army.companies = army.companies.filter((u) => {
    const i = l.findIndex((p) => p.id === u.id);
    if (i < 0) return true;
    const t = b.units.find((k) => k.id === `${side}${i + 1}`)!, lord = isHouse(u.type);
    if (t.gone === "captured" && lord && !won) { taken.push(u.type as House); return false; }
    if (t.gone === "fallen" && !lord) return false;
    // Those too hungry to fight stayed out of it, and are still there.
    const idle = Math.max(0, u.men - t.max);
    const men = idle + t.troops + Math.floor((Math.max(t.max, t.troops) - t.troops) / (won ? 3 : 5));
    u.men = Math.min(FULL, Math.max(lord ? 35 : 1, men));
    return u.men >= 8;
  });
}
/** R-334: the end of a fight over a camp. A camp given up without a blow counts as broken. */
function settleCamp(d: Campaign, b: Battle | null, lines: { att: Placement[]; def: Placement[] }, attackerIs: "player" | "enemy") {
  const f = d.fight!, a = armyOf(d, f.army)!, k = armyOf(d, f.camp!)!, x = d.cities[f.at], city = PROVINCES[f.at].city, you = d.you, broken = !b || (b.outcome === "win") === (attackerIs === "player"), taken: House[] = [], by = a.owner, them = k.owner;
  if (b) { survivors(b, lines.att, attackerIs === "player" ? "p" : "e", [a], broken, taken); survivors(b, lines.def, attackerIs === "player" ? "e" : "p", [k], !broken, taken); }
  for (const h of taken) capture(d, h, (broken ? by : them) as RealmId);
  d.fight = null;
  // They are as hungry as they were until the season is out, though nobody is keeping the bread away.
  if (broken) { x.weary = hunger(d, x); x.camped = x.siege!.on; x.siege = null; if (!b) for (const u of k.companies) u.men = Math.max(Math.min(u.men, 8), Math.round(u.men * (1 - CHASED))); k.beat = d.turn; k.spent = true; if (a.at !== f.at) { a.at = f.at; a.came = d.turn; } }
  disband(d, a); disband(d, k);
  if (b && (by === you || them === you)) (by === you) === broken ? d.won++ : d.lost++;
  if (by === you || them === you) tell(d, broken ? `The siege of ${city} is broken` : `The siege of ${city} goes on`, `${broken ? by === you ? "Their camp is yours, and they have gone home. The builders can start again." : b ? "Your camp is lost, and your army has gone home." : `Your army got away, and lost ${Math.round(CHASED * 100)}% of its men on the run.` : by === you ? "They held their camp, and your army has fallen back." : "Your army held its camp."}${taken.length ? ` ${taken.map((h) => lordName(d, h)).join(" and ")} ${taken.length > 1 ? "are" : "is"} taken prisoner.` : ""}`, { at: f.at, big: true, who: taken[0] });
  lift(d);
}
function settle(d: Campaign, b: Battle | null, lines: { att: Placement[]; def: Placement[] }, attackerIs: "player" | "enemy") {
  if (d.fight!.camp !== undefined) return settleCamp(d, b, lines, attackerIs);
  const f = d.fight!, a = armyOf(d, f.army)!, x = d.cities[f.at], loser = x.owner, stormed = !b || (b.outcome === "win") === (attackerIs === "player");
  const by = a.owner, defending = armiesAt(d, f.at, loser), taken: House[] = [];
  if (b) { survivors(b, lines.att, attackerIs === "player" ? "p" : "e", [a], stormed, taken); survivors(b, lines.def, attackerIs === "player" ? "e" : "p", defending, !stormed, taken); }
  if (!stormed) { x.weary = hunger(d, x); x.camped = x.siege?.on; }
  if (x.siege?.army === a.id) x.siege = null;
  d.fight = null; breakCamp(d, a.id); for (const k of defending) breakCamp(d, k.id);
  const you = d.you, yours = by === you || loser === you;
  if (yours && b) (by === you) === stormed ? d.won++ : d.lost++;
  const city = PROVINCES[f.at].city;
  const named = (h: House, what: "took" | "kept") => { const l = d.lords[h], before = fame(d, h).length; if (what === "took") { l.stormed = (l.stormed ?? 0) + 1; if (l.stormed <= 2) { l.took = f.at; l.tookBy = l.gen; } } else if (!l.kept) { l.kept = f.at; l.keptBy = l.gen; }
    if (fame(d, h).length > before && l.owner === you) tell(d, `${UNITS[h].name}, ${fame(d, h).at(what === "took" ? 0 : -1)}`, what === "took" ? "That's what the men call them now. Their army loses nobody to the winter march, and half as many to sieges." : "That's what the city calls them. Wherever they stay, unrest falls by 5 more a turn.", { who: h, big: true }); };
  const siegeWas = x.siege && armyOf(d, x.siege.army)?.owner === you && by !== you;
  if (!stormed) {
    if (b) { const folk = lines.def.map((p, i) => ({ p, u: b.units.find((k) => k.id === `${attackerIs === "player" ? "e" : "p"}${i + 1}`)! })).filter(({ p }) => p.id! < 0), was = folk.reduce((n, { u }) => n + u.max, 0); if (was) x.worn = 1 - (1 - (x.worn ?? 0)) * (1 - 0.8 * folk.reduce((n, { u }) => n + Math.max(0, u.max - u.troops), 0) / was); }
    for (const k of defending) for (const h of generals(k.companies)) if (!taken.includes(h)) named(h, "kept");
    for (const h of taken) if (loser !== "free") capture(d, h, loser); else d.lords[h].state = "court";
    disband(d, a);
    if (yours) tell(d, by === you ? `${city} holds out` : `${city} is saved`, by === you ? "Your army falls back to where it started." : `${ownerName(by)} ${by === "anjou" ? "fall" : "falls"} back.`, { at: f.at, big: true, who: taken[0] });
    return;
  }
  // The beaten fall back to a friendly city. With none in reach, their generals are taken.
  const refuge = loser === "free" ? undefined : PROVINCES[f.at].near.filter((p) => d.cities[p].owner === loser).sort((p, q) => d.cities[q].fort - d.cities[p].fort)[0];
  for (const k of defending) if (refuge && generals(k.companies).length) { k.at = refuge; k.acted = true; } else { taken.push(...generals(k.companies)); d.armies = d.armies.filter((z) => z !== k); }
  for (const k of defending) disband(d, k);
  for (const h of taken) capture(d, h, by as RealmId);
  a.at = f.at; if (b) for (const h of generals(a.companies)) named(h, "took");
  if (loser !== "free" && x.held >= 8) x.knew = [...new Set([...(x.knew ?? []), loser])];
  Object.assign(x, { owner: by, held: 0, worn: 0, unrest: Math.min(70, Math.max(35, x.unrest + 15)), pop: Math.max(5, Math.round(x.pop * 0.92)), breach: x.fort > 0, work: null, tax: 1, raised: 0, siege: null });
  tell(d, `${city} falls to ${by === you ? "you" : ownerName(by)}`, `${taken.length ? `${taken.map((h) => lordName(d, h)).join(" and ")} ${taken.length > 1 ? "are" : "is"} taken prisoner${by === you ? ". Your realm page says what can be done about it" : ""}. ` : ""}${loser === you ? "You have lost the city." : by === you ? "The city is yours, and not happy about it." : siegeWas ? "Your siege had weakened it, and they got there first." : ""}`.trim(), { at: f.at, big: yours, who: taken[0] });
  // R-326: a city taken is a quarrel. They won't trade for a while.
  if (loser !== "free" && by !== "free") d.dealt[pair(loser, by)] = d.turn;
  if (loser !== "free" && !citiesOf(d, loser).length) { fallen(d, loser, by as RealmId); review(d); }
  lift(d); verdict(d);
}
/** An army with nobody left to lead it goes home. */
function disband(d: Campaign, a: Army) { if (!generals(a.companies).length || !a.companies.length) d.armies = d.armies.filter((x) => x !== a); }
function fallen(d: Campaign, r: RealmId, by: RealmId) {
  d.armies = d.armies.filter((a) => a.owner !== r);
  // Somebody else's prisoner stays theirs.
  for (const h of HOUSE_IDS) { const l = d.lords[h]; if (l.owner === r && !(l.state === "captive" && l.holder && l.holder !== r)) capture(d, h, by); }
  for (const h of HOUSE_IDS) if (d.lords[h].holder === r) Object.assign(d.lords[h], { state: d.lords[h].owner === "free" ? "captive" : "court", holder: d.lords[h].owner === "free" ? by : undefined });
  const many = r === "anjou", yours = HOUSE_IDS.filter((h) => d.lords[h].owner === r && d.lords[h].state === "captive" && d.lords[h].holder === d.you);
  tell(d, `${REALMS[r].name} ${many ? "are" : "is"} finished`, `${REALMS[r].name} ${many ? "have" : "has"} no city left.${yours.length ? ` You hold ${yours.map((h) => lordName(d, h)).join(" and ")}.` : ""}`, { big: true });
}
export function tell(d: Campaign, title: string, text: string, more: Partial<News> = {}) { d.news.push({ title, text, ...Object.fromEntries(Object.entries(more).filter(([, v]) => v !== undefined)) }); }

// ---- The turn ----
export function endTurn(d: Campaign) {
  if (d.over) no("The campaign is over.");
  if (d.fight) no("There is a battle to fight first.");
  d.news = []; d.offers = []; d.had = holdings(d);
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
  const f = d.fight!, att = line(attackers(d, f)), def = line(facing(d, f));
  settle(d, autoResolve(createBattle(att, def, { ford: fordAt(f), rain: f.rain, folk: folk(d, f) }, f.seed), 0.8, 0.8), { att, def }, "player");
}
/** R-261: how often the captains win this storm, out of a few tries. The dice of the real battle aren't touched. */
export const chances = (c: Campaign, id: number, to: ProvinceId, tries = 20) => prospects(c, id, to, tries).odds;
/** R-283: the same tries also tell what a win would cost, in men who won't be back. */
export function prospects(c: Campaign, id: number, to: ProvinceId, tries = 20): { odds: number; cost: number } {
  const d = structuredClone(c), r = armyOf(d, id)!.owner; (campAt(d, r, to) ? relieve : march)(d, r, id, to);
  const f = d.fight!, att = line(attackers(d, f)), def = line(facing(d, f)), wet = tries * (isWinter(d) ? 0.45 : 0.15);
  let won = 0, lost = 0;
  const all = (n: number) => ({ odds: won / n, cost: won ? Math.round(lost / won) : 0 });
  for (let i = 0; i < tries; i++) {
    // Most storms are plain from the start: when the first eight agree, that settles it.
    if (i === 8 && (!won || won === 8)) return all(8);
    const b = autoResolve(createBattle(att, def, { ford: fordAt(f), rain: (i * 7) % tries < wet, folk: folk(d, f) }, 7919 * (i + 1)), 0.8, 0.8);
    if (b.outcome === "win") { won++; for (const u of b.units) if (u.side === "player") lost += u.gone === "fallen" ? u.max : Math.ceil(Math.max(0, u.max - u.troops) * 2 / 3); }
  }
  return all(tries);
}
/** R-272: how often the captains would hold a city that is under attack now. */
export function holding(c: Campaign, tries = 12): number {
  const f = c.fight!, att = line(attackers(c, f)), def = line(facing(c, f)); let held = 0;
  for (let i = 0; i < tries; i++) { if (i === 8 && (!held || held === 8)) return held / 8; if (autoResolve(createBattle(att, def, { ford: fordAt(f), rain: f.rain, folk: folk(c, f) }, 7919 * (i + 1)), 0.8, 0.8).outcome !== "win") held++; }
  return held / tries;
}
/** How many of these companies find a place in the line. */
export const placed = (l: Company[]) => arrange(l).length;
/** After winning, the story can go on to its last year. */
export function playOn(d: Campaign) { if (d.over !== "win") no("It is over."); d.over = null; d.crowned = true; d.news = []; }
function verdict(d: Campaign, end = false) {
  const n = (r: RealmId) => citiesOf(d, r).length, best = [...REALM_IDS].sort((a, b) => n(b) - n(a) || citiesOf(d, b).reduce((s, p) => s + d.cities[p].pop, 0) - citiesOf(d, a).reduce((s, p) => s + d.cities[p].pop, 0))[0];
  if (!n(d.you)) d.over = "loss"; else if (d.hold >= HOLD && !d.crowned) d.over = "win";
  else if (end) d.over = best === d.you ? "judged-win" : "judged-loss";
  if (d.over) d.todo = [];
}
function close(d: Campaign) {
  const you = d.you;
  // A camp left empty this season is gone before anybody counts silver or unrest.
  for (const p of PROVINCE_IDS) { const x = d.cities[p]; if (!x.siege || x.siege.on >= d.turn) continue; const yours = armyOf(d, x.siege.army)?.owner === you; x.siege = null; if (x.owner === you) tell(d, `The siege of ${PROVINCES[p].city} is lifted`, "They have packed up their tents and gone.", { at: p }); else if (yours) tell(d, `The siege of ${PROVINCES[p].city} is over`, "Your army didn't go back to its camp, and the gates are open again.", { at: p }); }
  for (const p of citiesOf(d, you)) { const s = d.cities[p].siege, by = s && s.on === d.turn && armyOf(d, s.army); if (!by) continue; const saved = d.news.find((n) => n.title === `${PROVINCES[p].city} is saved`);
    if (saved) { saved.title += ", but still besieged"; continue; }
    tell(d, `${PROVINCES[p].city} is besieged`, `${ownerName(by.owner)} ${by.owner === "anjou" ? "are" : "is"} camped outside. Each season unrest grows faster, the defenders weaken, nothing gets built and the city pays a quarter less. Attack the camp with an army inside the city or next door, or buy a truce.`, { at: p, big: true }); }
  const riots: ProvinceId[] = [];
  // Goods that count for the whole turn are settled before any city changes.
  const fish = Object.fromEntries(REALM_IDS.map((r) => [r, has(d, r, "lothian")])) as Record<RealmId, boolean>, toll = Object.fromEntries(REALM_IDS.map((r) => [r, tolls(d, r)])) as Record<RealmId, number>;
  const pays = Object.fromEntries(PROVINCE_IDS.map((p) => [p, income(d, p)])), moves = Object.fromEntries(PROVINCE_IDS.map((p) => [p, unrestChange(d, p)]));
  for (const p of PROVINCE_IDS) {
    const x = d.cities[p], r = x.owner, change = moves[p], before = x.unrest;
    x.weary = 0; delete x.camped;
    if (r !== "free") d.silver[r] += Math.round(pays[p] * (d.hard && r !== you ? HARD.income : 1));
    x.unrest = Math.max(0, Math.min(100, x.unrest + change)); x.held++; x.raised = 0; x.worn = (x.worn ?? 0) > 0.1 ? x.worn! * 0.4 : 0; if (!x.feast) x.fed = Math.max(0, (x.fed ?? 0) - 0.25); x.feast = false;
    const grow = x.pop * 0.09 * (r !== "free" && fish[r] ? 1 + GOODS.lothian.by : 1) * (1 - x.pop / room(x)) * (x.unrest >= 50 ? 0.4 : 1) + (x.pop < 6 ? 0.5 : 0);
    x.pop = Math.max(4, Math.round((x.pop + grow) * 10) / 10);
    if (r !== "free" && x.unrest >= 100) {
      if (armiesAt(d, p, r).length) x.unrest = 95;
      else { Object.assign(x, { owner: "free", unrest: 30, held: 0, work: null, siege: null }); tell(d, `${PROVINCES[p].city} throws you out`.replace("you", r === you ? "you" : ownerName(r)), "No army was there to stop it.", { at: p, big: r === you }); if (!citiesOf(d, r).length) for (const h of HOUSE_IDS) if (d.lords[h].owner === r) d.lords[h].state = "court"; continue; }
    } else if (r === you && x.unrest >= 50 && x.unrest < RIOT && before < 50) tell(d, `${PROVINCES[p].city} is defiant`, `Unrest is ${Math.round(x.unrest)}${unrestChange(d, p) > 0 ? " and still rising" : ", but settling"}. At ${RIOT} the city riots, and stops paying.`, { at: p });
    else if (r === you && x.unrest >= RIOT) riots.push(p);
    // R-332: nothing gets built while there is an army outside.
    if (x.work && r !== "free" && !x.siege && --x.work.left <= 0) { finishWork(d, r, p, x.work); x.work = null; }
  }
  if (riots.length) { const one = riots.length === 1, names = riots.map((p) => PROVINCES[p].city), last = names.pop();
    tell(d, `Riots in ${names.length ? `${names.join(", ")} and ` : ""}${last}`, `${one ? "The city pays" : "They pay"} nothing until ${one ? "it calms" : "they calm"}. At 100 a city throws you out, unless an army is there. ${strain(citiesOf(d, you).length) > strain(citiesOf(d, you).length - 1) + 1 ? `You hold too many to watch. ${CAP(calmers(d, riots))} will calm one city, an abbey calms it for good, and letting one go calms them all.` : `${CAP(calmers(d, riots))} will help. An abbey calms a city for good, and prisoners who swear to you can lead an army to watch it.`}`, { at: riots[0], big: true }); }
  for (const r of REALM_IDS) {
    d.silver[r] += toll[r] - wagesOf(d, r);
    if (d.silver[r] < 0) { d.silver[r] = 0; for (const a of d.armies) if (a.owner === r) for (const u of a.companies) if (!isHouse(u.type)) u.men = Math.max(10, u.men - 12); if (r === you) tell(d, "The army goes unpaid", "There wasn't silver for the wages, and men are walking home.", { big: true }); }
  }
  d.turn++; review(d); if (d.had) missing(d, d.had); delete d.had;
  for (const a of d.armies) { a.acted = false; a.spent = false; }
  for (const h of HOUSE_IDS) grow(d, h);
  for (const e of HAPPENINGS) if (turnAt(...e.when) === d.turn && (!e.realm || citiesOf(d, e.realm).length)) {
    for (const p of PROVINCE_IDS) { const x = d.cities[p]; if ((e.at && e.at !== p) || (e.realm && e.realm !== x.owner)) continue; if (e.pop) x.pop = Math.max(4, Math.round(x.pop * (1 + e.pop))); if (e.unrest && x.owner !== "free") x.unrest = Math.max(0, Math.min(95, x.unrest + e.unrest)); }
    // Told as game news: what changed, and why. The story behind it is the chronicle's.
    const free = !!e.at && d.cities[e.at].owner === "free", felt = [e.pop ? `people −${Math.round(-e.pop * 100)}%` : "", e.unrest && !free ? `unrest ${e.unrest > 0 ? "+" : "−"}${Math.abs(e.unrest)}` : ""].filter(Boolean).join(", ");
    if (felt) tell(d, `${e.at ? PROVINCES[e.at].city : e.realm ? `Every city of ${REALMS[e.realm].name.replace("The", "the")}` : "Every city"}: ${felt}`, `Real history ${(e.unrest ?? 0) < 0 ? "calms things" : "stirs things up"}: see “${e.title}”.`, { big: true, at: e.at });
  }
  // The year's events can stir a city after its unrest was reported, so the report is brought up to date.
  for (const p of citiesOf(d, you)) { const x = d.cities[p], city = PROVINCES[p].city, n = d.news.find((k) => k.title === `${city} is defiant`); if (n && x.unrest < 50) d.news = d.news.filter((k) => k !== n); else if (n) Object.assign(n, x.unrest >= RIOT ? { title: `${city} is in riot`, text: `Unrest is ${Math.round(x.unrest)}. It pays nothing until it is calm again.`, big: true } : { text: n.text.replace(/^Unrest is \d+/, `Unrest is ${Math.round(x.unrest)}`) }); }
  // R-288: a truce doesn't run out behind anybody's back.
  for (const r of REALM_IDS) if (r !== you && d.truce[pair(you, r)] === d.turn && citiesOf(d, r).length) { const open1 = exposed(d)[0], open = exposed(d).map((p) => PROVINCES[p].city), parted = d.news.find((n) => /ends? the trade$/.test(n.title) && n.title.startsWith(REALMS[r].name));
    // A trade that has just ended says it all in one piece of news.
    if (parted) { if (open.length) parted.at = open1; if (open.length) parted.text += ` ${open.join(" and ")} ${open.length > 1 ? "have" : "has"} no army.`; } else tell(d, `Your truce with ${REALMS[r].name.replace("The", "the")} is over`, `They can attack again from this turn.${open.length ? ` ${open.join(" and ")} ${open.length > 1 ? "have" : "has"} no army.` : ""}`, { big: true }); }
  // R-289: the middle of the war is where realms come apart, so it is said once, in time.
  if (citiesOf(d, you).length >= 6 && !d.warned) { d.warned = true; tell(d, "Six cities, and all of them watching you", "From here every new city stirs up the rest. Stop a while: build abbeys, keep an army where it's angry, and put silver by for feasts.", { big: true }); }
  const held = citiesOf(d, you), angry = held.filter((p) => d.cities[p].unrest >= RIOT).map((p) => PROVINCES[p].city), was = d.hold;
  d.hold = held.length < TO_WIN || angry.length ? 0 : was + 1;
  if (!d.crowned && !d.hold && was) tell(d, "The count is broken", held.length < TO_WIN ? `You hold ${held.length} provinces, and need ${TO_WIN}.` : `${angry.join(" and ")} ${angry.length > 1 ? "are" : "is"} in riot. Calm them, and the count begins again.`, { big: true });
  else if (!d.crowned && d.hold && d.hold < HOLD) tell(d, "The island is nearly yours", `Hold ${TO_WIN} provinces with none in riot for ${seasons(HOLD - d.hold).replace(" ", " more ")}.`, { big: true });
  for (const a of d.armies) if (a.owner === you && a.companies.reduce((n, u) => n + u.men, 0) < 50 * a.companies.length) tell(d, `${UNITS[generals(a.companies)[0]].name}'s army is thin`, `Fewer than half its men are left. Refill it in one of your own cities.`, { at: a.at, who: generals(a.companies)[0] });
  for (const p of PROVINCE_IDS) { const s = d.cities[p].siege, a = s && armyOf(d, s.army); if (a?.owner === you) tell(d, `You are besieging ${PROVINCES[p].city}`, `${seasons(s!.turns)} so far. ${s!.turns < 3 ? "Besiege it again or storm it this season, or they'll recover." : "They have nothing left to starve. Storm it, or they'll recover."}`, { at: p }); }
  verdict(d, d.turn >= END_TURN);
}
function finishWork(d: Campaign, r: RealmId, p: ProvinceId, w: Work) {
  const x = d.cities[p], city = PROVINCES[p].city, say = (t: string, s: string, more: Partial<News> = {}) => { if (r === d.you) tell(d, t, s, { at: p, ...more }); };
  if (w.kind === "develop") { x.dev++; say(`${city} grows`, `Development ${x.dev}: more people, more silver and room for another building.`); }
  if (w.kind === "fortify" && x.breach) { x.breach = false; say(`${city} is whole again`, "The breach in the walls is closed."); }
  else if (w.kind === "fortify") { x.fort++; say(`New walls at ${city}`, "Its defenders are better protected."); }
  if (w.kind === "build") { x.buildings.push(w.what as BuildingId); say(`${city} has ${a(w.what as BuildingId)}`, raising(d, w.what as BuildingId)); }
  if (w.kind === "study") {
    const k = w.what as CraftId;
    if (!d.crafts[r].includes(k)) d.crafts[r].push(k);
    say(`${CRAFTS[k].name}: learned`, CRAFTS[k].text, { big: true });
  }
}
/** R-220: a season passes for a general. */
function grow(d: Campaign, h: House) {
  const l = d.lords[h]; if (l.state === "away") return;
  l.age += 0.5;
  if (l.age < 55 || random(d) >= (l.age - 50) * 0.006) return;
  const old = lordName(d, h);
  l.gen++; l.age = 20 + Math.floor(random(d) * 10); l.asked = 0;
  const a = d.armies.find((k) => k.companies.some((u) => u.type === h)), u = a?.companies.find((k) => k.type === h);
  if (u) u.men = Math.min(u.men, 65);
  if (l.owner === d.you || l.holder === d.you) tell(d, `${old} is dead`, `${lordName(d, h)} takes over: “${HOUSES[h].heir[(l.gen - 2) % HOUSES[h].heir.length]}”`, { who: h, big: true });
}
