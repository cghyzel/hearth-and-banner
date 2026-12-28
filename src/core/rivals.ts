import { BIG, folkIn, HOUSE_IDS, PROVINCES, REALM_IDS, type ProvinceId, type RealmId } from "../data/realm";
import { UNITS, unitOf, type TypeId } from "../data/units";
import {
  FULL, MOST, MAX_RAISE, WAGES, armiesAt, askOath, balance, besiege, callUp, court, citiesOf, defenders, garrison, equip, equipCost,
  feast, generals, hunger, jobs, march, might, relieve, relievers, shutIn, armyOf, raise, raises, muster, campAt, penned, RING,
  ringers, LULL, reinforce, reinforceBar, join, joinBar, breakers, random, ransom, loyal, refillOne,
  setTax,
  startWork, transfer, unrestChange, watch, tell, lordName, isWinter, type Army, type Campaign
} from "./campaign";
import { deal, giveNotice, peace, trading, wares } from "./trade";

/** How keen the computer is: it attacks when it looks this much stronger. */
const BOLD = 1;
/** And when it settles in to starve them out. */
const SIEGE = 0.65;
const SURE = 1.4;
/** How much stronger it wants to be before it goes for a camp outside its walls. */
const RELIEF = 1.4, /** And once the city has starved for two seasons. */ DESPERATE = 1.1;
/** R-377: several armies shut in together come out sooner, one after another. */
const TOGETHER = 0.25;
/** How much more it wants before leaving a threatened city empty, and before marching in winter. */
const RISK = 1.5, SNOW = 0.15;
/** How much surer it wants to be before it ends a trade, for each good the partner sends. */
const WORD = 0.03;
/** How much readier it is to go for the realm its league is sworn against. */
const OATH = 0.35, FOE = 0.6;
/** R-329: how much surer it wants to be before it goes for a realm that is nearly gone. A weak neighbour is worth more than a strong one. */
const SPARE = 0.6, FEW = 2;
/** How often it puts its cities before its armies. */
const THRIFT = 0.8;
/** R-343: how an army without a general counts, when it weighs up a fight. */
const UNLED = 0.8;
/** R-342: silver a rival keeps by before it puts guards in an empty city. */
const GUARDS = 260;
/** R-404: silver kept by to make good the next losses. */
const REFILLS = 60;
/** R-353: how much surer it wants to be to go for a camp outside somebody else's city. */
const ABROAD = 0.4;
/** R-425: how much less it asks for when nobody has attacked a city for a year, and of the risk to its own. Each quiet season after that adds as much again, up to a point. */
const RESTLESS = 0.2, DARE = 0.3, BOLDEST = 3;
/** R-435: seasons a player can sit and build before rivals look their way, how much each season after that adds, and the most it can. */
const SETTLED = 4, TEMPTED = 0.15, KEENEST = 5;
const attempt = (f: () => void) => { try { f(); return true; } catch { return false; } };
const foes = (d: Campaign, r: RealmId, p: ProvinceId) => PROVINCES[p].near.filter((q) => d.cities[q].owner !== r
  && !peace(d, r, d.cities[q].owner));
/** The strongest army next door that could march in. */
/** R-362: what a city can put up, counting its reserve for less, since it comes in late. */
const holds = (d: Campaign, p: ProvinceId, guns = 0) => {
  const l = garrison(d, p, guns);
  return might(l.slice(0, MOST)) + 0.5 * might(l.slice(MOST));
};
const danger = (d: Campaign, r: RealmId, p: ProvinceId) => Math.max(0, ...foes(d, r, p).flatMap((q) => d.armies.filter((a) => (a.at === q
  || a.at === p)
  && a.owner !== r
  && a.owner !== "free"
  && !penned(d, a)).map((a) => might(a.companies))));

/** R-230: one step of a rival's turn: its cities first, then an army at a time. False when there is nothing left to do. */
export function rival(d: Campaign, r: RealmId): boolean {
  // R-404: once a season, whatever befell its armies since the last. A beaten army that got away has already marched.
  if (d.minded?.[r] !== d.turn) { (d.minded ??= {})[r] = d.turn; manage(d, r); }
  const a = d.armies.filter((x) => x.owner === r && !x.acted).sort((x, y) => might(y.companies) - might(x.companies))[0];
  // R-401: new companies can't march, so they are raised once everybody has.
  if (!a) { if (!d.over) { levies(d, r); works(d, r); } return false; }
  command(d, r, a); a.acted = true;
  return true;
}

function manage(d: Campaign, r: RealmId) {
  deal(d, r, () => random(d));
  const none = !d.armies.some((a) => a.owner === r && generals(a.companies).length)
    && !HOUSE_IDS.some((h) => d.lords[h].owner === r && d.lords[h].state === "court");
  for (const h of HOUSE_IDS) {
    const l = d.lords[h];
    // R-262: a realm with nobody left to lead buys its own back, or bribes their gaoler.
    if (none && l.state === "captive" && l.owner === r && l.holder && l.holder !== r) {
      if (l.holder !== d.you) attempt(() => ransom(d, h));
      else if (d.turn - (l.since ?? 0) >= 4
        && random(d) < 0.3) {
        Object.assign(l, { state: "court", holder: undefined, refused: undefined });
        tell(d, `${lordName(d, h)} is gone`, "The cell is empty and so is the gaoler's house. Prisoners kept long enough find a way home.", { who: h, big: true });
      }
    }
    if (l.state === "captive"
      && l.holder === r) {
      if (l.refused
        || loyal(d, h, r)) { if (l.owner !== r && l.owner !== d.you) attempt(() => ransom(d, h)); } else attempt(() => askOath(d, r, h));
    }
    if (l.state === "court"
      && l.owner === r
      && d.silver[r] > UNITS[h].price + 45
      && balance(d, r) > UNITS[h].general!.wage!) {
      const at = court(d, r);
      if (at && l.rested !== d.turn) attempt(() => callUp(d, r, h, at));
    }
  }
  for (const p of citiesOf(d, r)) {
    const n = d.cities[p].unrest;
    if (n > 60 && d.silver[r] > 200) attempt(() => feast(d, r, p));
    setTax(d, r, p, n > 45 ? 0 : n < 12 ? 2 : 1);
  }
  // Unless somebody dangerous is next door, some turns the cities get the silver first.
  refills(d, r);
  const worst = Math.max(0, ...citiesOf(d, r).map((p) => danger(d, r, p) - holds(d, p)));
  if (worst <= 0 && random(d) < THRIFT) works(d, r);
  troops(d, r);
}

/** R-404: losses are made good before anything else is paid for, in the city most in danger first. */
function refills(d: Campaign, r: RealmId) {
  for (const a of atHome(d, r)) {
    // R-429: a beaten army gets half of what it is short of in the first season, and the rest in the next.
    const half = a.mend === 2; if (a.mend && !a.spent && !d.cities[a.at].siege) { if (half) a.mend = 1; else delete a.mend; }
    for (const u of [...a.companies].sort((x, y) => x.men - y.men)) if (u.men < FULL)
      attempt(() => refillOne(d, r, a.id, u.id, half ? u.men + Math.ceil((FULL - u.men) / 2) : FULL));
  }
}

function troops(d: Campaign, r: RealmId) {
  // R-342: soldiers without a general go to one, and generals without soldiers go to them.
  for (const a of d.armies.filter((x) => x.owner === r)) {
    const b = armiesAt(d, a.at, r).find((x) => x !== a
      && !joinBar(a, x)
      && (!generals(a.companies).length || !generals(x.companies).length));
    if (b
      && d.armies.includes(a)) {
      const [from, to] = a.companies.length < b.companies.length ? [a, b] : [b, a];
      attempt(() => join(d, r, from.id, to.id));
    }
  }
  for (const a of atHome(d, r)) {
    // Small armies in the same place become one, as long as two are left.
    for (const b of armiesAt(d, a.at, r)) if (b !== a
      && d.armies.includes(a)
      && d.armies.filter((x) => x.owner === r).length > 2
      && b.companies.length + a.companies.length <= MOST)
      for (const u of [...b.companies].sort((x, y) => generals([x]).length - generals([y]).length)) attempt(() => transfer(d, r, b.id, u.id, a.id));
    if (!d.armies.includes(a)) continue;
    if (d.cities[a.at].buildings.includes("smithy"))
      for (const u of a.companies) for (const k of ["armour", "arms"] as const) {
        const n = equipCost(d, r, u, k);
        if (n && balance(d, r) > 20 && d.silver[r] > n + (u[k] ? 500 : 160)) attempt(() => equip(d, r, a.id, u.id, k));
      }
  }
}

/** Its armies in its own cities, those in most danger first. */
const atHome = (d: Campaign, r: RealmId) => d.armies.filter((x) => x.owner === r
  && d.cities[x.at].owner === r).sort((x, y) => danger(d, r, y.at) - danger(d, r, x.at) || y.companies.length - x.companies.length);
function levies(d: Campaign, r: RealmId) {
  for (const p of citiesOf(d, r)) if (!armiesAt(d, p, r).length && danger(d, r, p) && d.silver[r] > GUARDS && balance(d, r) > 3 * WAGES)
    attempt(() => muster(d, r, p, "spearmen"));
  for (const a of atHome(d, r)) {
    for (let n = 0; n < MAX_RAISE && a.companies.length < MOST; n++) {
      if (d.silver[r] < 60 + REFILLS || balance(d, r) < WAGES + 4) break;
      const have = (f: (t: TypeId) => boolean) => a.companies.filter((u) => f(u.type)).length,
        front = have((t) => UNITS[t].reach !== "ranged" && t !== "chaplain");
      const list = raises(d, a.at).filter((t) => unitOf(t, folkIn(r)).price + REFILLS <= d.silver[r]
        && (front < 4
          ? UNITS[t].reach !== "ranged" && t !== "chaplain"
          : UNITS[t].reach === "ranged" || (t === "chaplain" && !have((k) => k === t))));
      const pick = list.sort((x, y) => have((t) => t === x) - have((t) => t === y) || UNITS[y].price - UNITS[x].price)[0];
      if (!pick || !attempt(() => raise(d, r, a.id, pick))) break;
    }
  }
}

function works(d: Campaign, r: RealmId) {
  for (const p of citiesOf(d, r).sort((x, y) => d.cities[y].pop - d.cities[x].pop)) {
    const x = d.cities[p]; if (x.work || x.siege) continue;
    const open = jobs(d, p).filter((j) => !j.why && j.cost + REFILLS <= d.silver[r]);
    const worth = (j: (typeof open)[number]) => random(d) * 2
      + (j.kind === "fortify" && x.breach
        ? 4
        : j.kind === "study"
          ? 6
          : j.kind === "develop"
            ? 4.5 - 0.5 * x.dev
            : j.kind === "fortify"
              ? (foes(d, r, p).length ? 3 - x.fort * 0.8 : 0)
              : j.what === "market"
                ? 4
                : j.what === "church"
                  ? (x.unrest > 20 ? 5 : 2)
                  : j.what === "smithy"
                    ? 3
                    : 2.8);
    const best = open.map((j) => [worth(j), j] as const).sort((m, n) => n[0] - m[0])[0]?.[1];
    if (best) attempt(() => startWork(d, r, p, best.kind, best.what));
  }
}

function command(d: Campaign, r: RealmId, a: Army) {
  const near = PROVINCES[a.at].near,
    led = generals(a.companies).length > 0,
    mine = might(a.companies) * (led ? 1 : UNLED),
    guns = breakers(d, a),
    here = d.cities[a.at];
  // Somebody has to stay while a new city is still angry.
  const alone = armiesAt(d, a.at, r).length === 1;
  /* A city under siege is angry because of the siege: sitting still only feeds it. */
  if (alone && !here.siege && here.owner === r && here.unrest + unrestChange(d, a.at) + watch(d, a.at) >= 85) return;
  // Against a realm that is running away with it, the others leave each other alone.
  const giant = REALM_IDS.find((q) => q !== r && citiesOf(d, q).length >= BIG - 1),
    pact = (p: ProvinceId) => !!giant && !["free", giant].includes(d.cities[p].owner);
  // R-317: a league is sworn one season and marches the next. A camp already pitched may stay.
  const waits = (p: ProvinceId) => !!d.league && d.cities[p].owner === d.league && d.swore === d.turn && d.cities[p].siege?.army !== a.id;
  const all = (a.base
    ? [a.at]
    : near).filter((p) => !campAt(d, r, p)
      && d.cities[p].owner !== r
      && !waits(p)
      && !pact(p)
      && !peace(d, r, d.cities[p].owner)).map((p) => {
        const x = d.cities[p],
          against = holds(d, p, guns),
          leader = REALM_IDS.reduce((m, q) => Math.max(m, q === r ? 0 : citiesOf(d, q).length), 0);
        const o = x.owner,
          partner = o !== "free" && trading(d, r, o) ? o : null,
          loss = partner ? WORD * wares(d, r, partner).filter((w) => w.road).length : 0,
          foe = !!d.league && o === d.league && r !== o,
          few = o !== "free" && citiesOf(d, o).length <= FEW ? SPARE : 0;
        return {
          p,
          partner,
          bar: loss + few - (foe ? OATH : 0),
          odds: mine / Math.max(1, against),
          value: x.pop / 20
            + (x.owner === "free" ? 0.35 : 0)
            + (x.owner !== "free" && citiesOf(d, x.owner).length === leader && leader >= BIG - 1 ? 0.6 : 0)
            + (foe ? FOE : 0) - loss - few
        };
      });
  // R-435: a player who sits and builds is worth a visit.
  const rich = Math.min(KEENEST, Math.max(0, d.turn - (d.stirred ?? d.turn) - SETTLED + 1)),
    tempt = (p: ProvinceId) => (d.cities[p].owner === d.you ? rich * TEMPTED : 0);
  const targets = all.filter((t) => !t.partner);
  const risky = !a.base
    && alone
    && danger(d, r, a.at) > 0.9 * might(defenders(d, a.at).filter((u) => !a.companies.some((k) => k.id === u.id)));
  // R-425: a year without an attack makes somebody restless.
  const quiet = Math.min(BOLDEST, Math.max(0, d.turn - (d.struck ?? d.turn) - LULL + 1)),
    push = (p: ProvinceId) => Math.max(quiet * RESTLESS, tempt(p)),
    risk = (p: ProvinceId) => (risky ? RISK * Math.min(1 - quiet * DARE, d.cities[p].owner === d.you ? 1 - rich / KEENEST : 1) : 0);
  // R-334: a camp outside one of its own cities comes first, if it can be beaten. From next door, only when its own city is safe.
  const camp = [a.at, ...near].filter((p) => relievers(d, r, p).includes(a)
    && (d.cities[p].owner === r || !trading(d, r, campAt(d, r, p)!.owner as RealmId))
    && (p === a.at || !risky)
    && (d.cities[p].owner === r
      || !giant
      || campAt(d, r, p)!.owner === giant)).map((p) => ({
        p, odds: (mine * (p === a.at
          ? 1 - shutIn(d, a)
          : 1)) / Math.max(1, might(armyOf(d, d.cities[p].siege!.army)!.companies))
      })).filter((t) => t.odds > (d.cities[t.p].owner !== r
        ? RELIEF + ABROAD
        : (hunger(d, d.cities[t.p]) >= 2
          ? DESPERATE
          : RELIEF) - (t.p === a.at ? TOGETHER * Math.min(2, armiesAt(d, a.at, r).length - 1) : 0))).sort((x, y) => y.odds - x.odds)[0];
  if (camp && a.companies.length >= 3 && attempt(() => relieve(d, r, a.id, camp.p))) return;
  // R-282: nobody sits outside hungry walls for ever.
  if (penned(d, a)) return; // R-280: nobody marches out past a camp.
  const starved = (p: ProvinceId) => d.cities[p].siege?.army === a.id && d.cities[p].siege!.turns >= 3;
  // Some commanders gamble, so a storm isn't always settled before it starts.
  const sure = SURE + (isWinter(d) ? SNOW : 0) - BOLD * random(d);
  const best = targets.filter((t) => t.odds > sure - push(t.p)
    + t.bar
    + risk(t.p) - (starved(t.p) ? 0.3 : 0)).sort((x, y) => y.odds * 0.5 + y.value + tempt(y.p) - (x.odds * 0.5 + x.value + tempt(x.p)))[0];
  if (best && a.companies.length >= 3) { attempt(() => march(d, r, a.id, best.p)); return; }
  const siege = targets.filter((t) => t.odds > SIEGE - push(t.p) + t.bar + risk(t.p) + (isWinter(d) ? SNOW : 0)
    && (d.cities[t.p].siege?.turns ?? 0) < 3).sort((x, y) => y.odds + tempt(y.p) - x.odds - tempt(x.p))[0];
  if (siege && ringers(a.companies) >= RING && attempt(() => besiege(d, r, a.id, siege.p))) return;
  // R-428: a camp of its own next door that isn't strong enough yet.
  const help = risky || a.base
    ? undefined
    : near.find((p) => !reinforceBar(d, r, a.id, p) && might(armyOf(d, d.cities[p].siege!.army)!.companies) < SURE * holds(d, p));
  if (help && attempt(() => reinforce(d, r, a.id, help))) return;
  // R-318: with nobody else worth attacking, a partner's city may be. It says so, and marches next season.
  const prize = all.filter((t) => t.partner && t.odds > SIEGE - push(t.p) + t.bar + risk(t.p)).sort((x, y) => y.odds - x.odds)[0];
  if (prize && a.companies.length >= 3 && giveNotice(d, r, prize.partner!)) return;
  // Otherwise go where it is needed: a threatened or angry city, or the front.
  const need = (p: ProvinceId) => (armiesAt(d, p, r).filter((x) => x !== a).length ? -60 : 0)
    + danger(d, r, p) * 0.5
    + (d.cities[p].unrest > 55 ? 60 : 0)
    + (foes(d, r, p).length ? 25 : 0)
    + d.cities[p].pop * 0.5
    + (armiesAt(d, p, r).some((x) => x !== a && !joinBar(a, x) && generals(x.companies).length > 0 !== led) ? 75 : 0);
  const go = near.filter((p) => d.cities[p].owner === r).sort((x, y) => need(y) - need(x))[0];
  if (go && need(go) > need(a.at) + 12) attempt(() => march(d, r, a.id, go));
}
