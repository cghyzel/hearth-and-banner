import { CRAFTS, HOUSE_IDS, PROVINCES, REALM_IDS, type ProvinceId, type RealmId } from "../data/realm";
import { UNITS, type TypeId } from "../data/units";
import { FULL, MOST, MAX_RAISE, WAGES, armiesAt, askOath, balance, besiege, callUp, citiesOf, defenders, equip, equipCost, feast, generals, jobs, march, might, raise, raises, random, ransom, refillOne, seat, setTax,
  startWork, transfer, truceLeft, unrestChange, yearOf, type Army, type Campaign } from "./campaign";

/** How keen the computer is: it attacks when it looks this much stronger. */
const BOLD = 1;
/** And when it settles in to starve them out. */
const SIEGE = 0.65;
const SURE = 1.4;
const G = { LEAD: 40, RISK: 1.5 };
/** How often it puts its cities before its armies. */
const THRIFT = 0.8;
const attempt = (f: () => void) => { try { f(); return true; } catch { return false; } };
const foes = (d: Campaign, r: RealmId, p: ProvinceId) => PROVINCES[p].near.filter((q) => d.cities[q].owner !== r && !truceLeft(d, r, d.cities[q].owner));
/** The strongest army next door that could march in. */
const danger = (d: Campaign, r: RealmId, p: ProvinceId) => Math.max(0, ...foes(d, r, p).flatMap((q) => d.armies.filter((a) => a.at === q && a.owner !== r && a.owner !== "free").map((a) => might(a.companies))));

/** R-230: one step of a rival's turn: its cities first, then an army at a time. False when there is nothing left to do. */
export function rival(d: Campaign, r: RealmId): boolean {
  const armies = d.armies.filter((a) => a.owner === r);
  if (!armies.some((a) => a.acted)) manage(d, r);
  const a = d.armies.filter((x) => x.owner === r && !x.acted).sort((x, y) => might(y.companies) - might(x.companies))[0];
  if (!a) return false;
  command(d, r, a); a.acted = true;
  return true;
}

function manage(d: Campaign, r: RealmId) {
  for (const h of HOUSE_IDS) {
    const l = d.lords[h];
    if (l.state === "captive" && l.holder === r) { if (l.asked >= 2 && l.owner !== r && attempt(() => ransom(d, h))) continue; attempt(() => askOath(d, r, h)); }
    if (l.state === "court" && l.owner === r && d.silver[r] > 130) { const at = seat(d, r); if (at) attempt(() => callUp(d, r, h, at)); }
  }
  for (const p of citiesOf(d, r)) { const n = d.cities[p].unrest; if (n > 60 && d.silver[r] > 200) attempt(() => feast(d, r, p)); setTax(d, r, p, n > 45 ? 0 : n < 12 ? 2 : 1); }
  // Unless somebody dangerous is next door, some turns the cities get the silver first.
  const worst = Math.max(0, ...citiesOf(d, r).map((p) => danger(d, r, p) - might(defenders(d, p))));
  if (worst <= 0 && random(d) < THRIFT) { works(d, r); troops(d, r); } else { troops(d, r); works(d, r); }
}
function troops(d: Campaign, r: RealmId) {
  for (const a of d.armies.filter((x) => x.owner === r && d.cities[x.at].owner === r).sort((x, y) => danger(d, r, y.at) - danger(d, r, x.at) || y.companies.length - x.companies.length)) {
    // Small armies in the same place become one, as long as two are left.
    for (const b of armiesAt(d, a.at, r)) if (b !== a && d.armies.includes(a) && d.armies.filter((x) => x.owner === r).length > 2 && b.companies.length + a.companies.length <= MOST) for (const u of [...b.companies].sort((x, y) => generals([x]).length - generals([y]).length)) attempt(() => transfer(d, r, b.id, u.id, a.id));
    if (!d.armies.includes(a)) continue;
    for (const u of [...a.companies].sort((x, y) => x.men - y.men)) if (u.men < FULL) attempt(() => refillOne(d, r, a.id, u.id));
    for (let n = 0; n < MAX_RAISE && a.companies.length < MOST; n++) {
      if (d.silver[r] < 90 || balance(d, r) < WAGES + 4) break;
      const have = (f: (t: TypeId) => boolean) => a.companies.filter((u) => f(u.type)).length, front = have((t) => UNITS[t].reach !== "ranged" && t !== "chaplain");
      const list = raises(d, a.at).filter((t) => UNITS[t].price <= d.silver[r] && (front < 4 ? UNITS[t].reach !== "ranged" && t !== "chaplain" : UNITS[t].reach === "ranged" || (t === "chaplain" && !have((k) => k === t))));
      const pick = list.sort((x, y) => have((t) => t === x) - have((t) => t === y) || UNITS[y].price - UNITS[x].price)[0];
      if (!pick || !attempt(() => raise(d, r, a.id, pick))) break;
    }
    if (d.cities[a.at].buildings.includes("smithy")) for (const u of a.companies) for (const k of ["armour", "arms"] as const) { const n = equipCost(d, u, k); if (n && balance(d, r) > 20 && d.silver[r] > n + (u[k] ? 500 : 160)) attempt(() => equip(d, r, a.id, u.id, k)); }
  }
}
function works(d: Campaign, r: RealmId) {
  // R-252: with guns coming, one city is brought on until it can make them, and silver is kept for learning.
  const known = d.crafts[r], next = !known.includes("powder") ? CRAFTS.powder : !known.includes("handgun") ? CRAFTS.handgun : null, near = !!next && yearOf(d) >= next.year - G.LEAD;
  const forge = near ? citiesOf(d, r).sort((x, y) => +d.cities[y].buildings.includes("smithy") * 2 + d.cities[y].dev - +d.cities[x].buildings.includes("smithy") * 2 - d.cities[x].dev || d.cities[y].pop - d.cities[x].pop)[0] : null;
  const ready = !!forge && yearOf(d) >= next!.year && d.cities[forge].buildings.includes("smithy") && d.cities[forge].dev >= next!.dev && !citiesOf(d, r).some((p) => d.cities[p].work?.kind === "study"), keep = ready && d.silver[r] < next!.cost + 30;
  for (const p of citiesOf(d, r).sort((x, y) => d.cities[y].pop - d.cities[x].pop)) {
    const x = d.cities[p]; if (x.work) continue;
    if (keep && d.silver[r] > next!.cost * 0.3 && !x.breach) continue;
    const open = jobs(d, p).filter((j) => !j.why && j.cost + 30 <= d.silver[r]);
    const worth = (j: (typeof open)[number]) => random(d) * 2 + (p === forge && (j.what === "smithy" || (j.kind === "develop" && x.dev < next!.dev)) ? 5 : 0) + (j.kind === "fortify" && x.breach ? 4 : j.kind === "study" ? 6 : j.kind === "develop" ? 4.5 - 0.5 * x.dev : j.kind === "fortify" ? (foes(d, r, p).length ? 3 - x.fort * 0.8 : 0) : j.what === "market" ? 4 : j.what === "church" ? (x.unrest > 20 ? 5 : 2) : j.what === "smithy" ? 3 : 2.8);
    const best = open.map((j) => [worth(j), j] as const).sort((m, n) => n[0] - m[0])[0]?.[1];
    if (best) attempt(() => startWork(d, r, p, best.kind, best.what));
  }
}

function command(d: Campaign, r: RealmId, a: Army) {
  const near = PROVINCES[a.at].near, mine = might(a.companies), guns = a.companies.some((u) => u.type === "cannon"), here = d.cities[a.at];
  // Somebody has to stay while a new city is still angry.
  const alone = armiesAt(d, a.at, r).length === 1;
  if (alone && here.owner === r && here.unrest + unrestChange(d, a.at) + 9 >= 85) return;
  // Against a realm that is running away with it, the others leave each other alone.
  const giant = REALM_IDS.find((q) => q !== r && citiesOf(d, q).length >= 5), pact = (p: ProvinceId) => !!giant && !["free", giant].includes(d.cities[p].owner);
  const targets = near.filter((p) => d.cities[p].owner !== r && !pact(p) && !truceLeft(d, r, d.cities[p].owner)).map((p) => {
    const x = d.cities[p], against = might(defenders(d, p, guns)), leader = REALM_IDS.reduce((m, q) => Math.max(m, q === r ? 0 : citiesOf(d, q).length), 0);
    return { p, odds: mine / Math.max(1, against), value: x.pop / 20 + (x.owner === "free" ? 0.35 : 0) + (x.owner !== "free" && citiesOf(d, x.owner).length === leader && leader >= 5 ? 0.6 : 0) };
  });
  const risky = alone && danger(d, r, a.at) > 0.9 * might(defenders(d, a.at).filter((u) => !a.companies.some((k) => k.id === u.id)));
  // Some commanders gamble, so a storm isn't always settled before it starts.
  const sure = SURE - BOLD * random(d);
  const best = targets.filter((t) => t.odds > sure + (risky ? G.RISK : 0)).sort((x, y) => y.odds * 0.5 + y.value - (x.odds * 0.5 + x.value))[0];
  if (best && a.companies.length >= 3) { attempt(() => march(d, r, a.id, best.p)); return; }
  const siege = targets.filter((t) => t.odds > SIEGE && (d.cities[t.p].siege?.turns ?? 0) < 3).sort((x, y) => y.odds - x.odds)[0];
  if (siege && a.companies.length >= 5 && attempt(() => besiege(d, r, a.id, siege.p))) return;
  // Otherwise go where it is needed: a threatened or angry city, or the front.
  const need = (p: ProvinceId) => (armiesAt(d, p, r).filter((x) => x !== a).length ? -60 : 0) + danger(d, r, p) * 0.5 + (d.cities[p].unrest > 55 ? 60 : 0) + (foes(d, r, p).length ? 25 : 0) + d.cities[p].pop * 0.5;
  const go = near.filter((p) => d.cities[p].owner === r).sort((x, y) => need(y) - need(x))[0];
  if (go && need(go) > need(a.at) + 12) attempt(() => march(d, r, a.id, go));
}
