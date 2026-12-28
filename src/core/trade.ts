import {
  ANGER, BIG, LEAGUE, FAITHLESS, GOODS, many, makers, type GoodKind, KEPT, PARTED, PROVINCES, PROVINCE_IDS, REALMS, REALM_IDS, TOLL,
  type Owner, type ProvinceId, type RealmId
} from "../data/realm";
import { RIOT, armyOf, strays, citiesOf, income, jot, pair, seat, tell, truceLeft, whenOf, type Campaign } from "./campaign";

/** Where a good comes from: a city of theirs, an independent neighbour, or a trade partner. */
export type Source = "own" | "near" | RealmId;
const no = (why: string): never => { throw new Error(why); };
/** A city sends nothing out while it is besieged or in riot. */
const open = (c: Campaign, p: ProvinceId) => !c.cities[p].siege && (c.cities[p].owner === "free" || c.cities[p].unrest < RIOT);
const third = (a: RealmId, b: RealmId) => REALM_IDS.find((r) => r !== a && r !== b)!;
const the = (r: RealmId) => REALMS[r].name.replace(/^The /, "the ");
const The = (r: RealmId) => REALMS[r].name;
export const big = (c: Campaign, r: RealmId) => citiesOf(c, r).length >= BIG;
/** R-325: merchants stay away from a big realm for as long as it has a rival left, league or no league. */
export const shunned = (c: Campaign, r: Owner) => r !== "free" && big(c, r) && REALM_IDS.some((o) => o !== r && citiesOf(c, o).length);
/** R-325: how much less the cities of a big realm pay: more with each province. */
export const shunBy = (c: Campaign, r: Owner) => (shunned(c, r)
  ? LEAGUE.embargo[Math.min(LEAGUE.embargo.length, citiesOf(c, r).length - BIG + 1) - 1]
  : 0);
/** R-326: who a realm trades with. One at a time. */
export const partnerOf = (c: Campaign, r: RealmId) => REALM_IDS.find((o) => o !== r && c.trade.includes(pair(r, o)));
/** A city of one of these two that the other is camped outside. */
export const siegeBetween = (c: Campaign, a: RealmId, b: RealmId) => PROVINCE_IDS.find((p) => {
  const x = c.cities[p], by = x.siege && armyOf(c, x.siege.army)?.owner;
  return (by === a && x.owner === b) || (by === b && x.owner === a);
});

// ---- Who has agreed to what ----
export const sworn = (c: Campaign, a: Owner, b: Owner) => !!c.league
  && a !== b
  && a !== "free"
  && b !== "free"
  && a !== c.league
  && b !== c.league;
export const trading = (c: Campaign, a: Owner, b: Owner) => a !== "free"
  && b !== "free"
  && a !== b
  && (sworn(c, a, b) || c.trade.includes(pair(a, b)));
/** Neither may attack the other: a truce, or a league. */
export const peace = (c: Campaign, a: Owner, b: Owner) => truceLeft(c, a, b) > 0 || sworn(c, a, b);

// ---- Goods and the roads they travel ----
/** R-313: the way from a city to a realm's capital through the lands of these two and of nobody, or null. */
export function road(c: Campaign, from: ProvinceId, to: RealmId, by: RealmId): ProvinceId[] | null {
  const end = seat(c, to); if (!end || !open(c, from)) return null;
  const came = new Map<ProvinceId, ProvinceId | null>([[from, null]]), ring = [from];
  for (const p of ring) {
    if (p === end) { const l: ProvinceId[] = []; for (let q: ProvinceId | null = p; q; q = came.get(q) ?? null) l.unshift(q); return l; }
    for (const q of PROVINCES[p].near) if (!came.has(q)
      && ["free", to, by].includes(c.cities[q].owner)
      && open(c, q)) { came.set(q, p); ring.push(q); }
  }
  return null;
}

/** Where a realm gets this good, if it does. Its own first, then a free city's with two provinces of the realm beside it, then a partner's. */
export function source(c: Campaign, r: Owner, p: ProvinceId): Source | null {
  if (r === "free" || !open(c, p)) return null;
  const o = c.cities[p].owner;
  if (o === r) return "own";
  if (o === "free") return PROVINCES[p].near.filter((q) => c.cities[q].owner === r).length >= 2 ? "near" : null;
  return trading(c, r, o) && road(c, p, r, o) ? o : null;
}

export const has = (c: Campaign, r: Owner, p: ProvinceId) => source(c, r, p) !== null;
/** How much of this good's help a realm has: 0 without it, and never twice. */
export const worth = (c: Campaign, r: Owner, k: GoodKind) => makers(k).reduce((n, p) => Math.max(n, has(c, r, p) ? GOODS[p].by : 0), 0);
export const goodsOf = (c: Campaign, r: RealmId) => PROVINCE_IDS.flatMap((p) => {
  const from = source(c, r, p);
  return from ? [{ p, from }] : [];
});
/** R-320: what stops a good on its way, in a few words. */
export function cutBy(c: Campaign, from: ProvinceId, a: RealmId, b: RealmId): string {
  const x = c.cities[from], o = third(a, b);
  if (x.siege) return `${PROVINCES[from].city} is besieged`;
  if (!open(c, from)) return `${PROVINCES[from].city} is in riot`;
  // The shortest way there if every gate were open, and the first shut gate on it.
  const came = new Map<ProvinceId, ProvinceId | null>([[from, null]]), ring = [from], end = seat(c, a);
  for (const p of ring) for (const q of PROVINCES[p].near) if (!came.has(q) && c.cities[q].owner !== o) { came.set(q, p); ring.push(q); }
  let shut: ProvinceId | null = null;
  if (end && came.has(end)) for (let q: ProvinceId | null = end; q; q = came.get(q) ?? null) if (!open(c, q)) shut = q;
  return shut
    ? `${PROVINCES[shut].city} is ${c.cities[shut].siege ? "besieged" : "in riot"}`
    : `${The(o)} ${many(o) ? "hold" : "holds"} the road`;
}

/** What would come from a realm if they traded: each of its goods, and the road it would take. */
export const wares = (c: Campaign, r: RealmId, from: RealmId) => citiesOf(c, from).map((p) => ({ p, road: road(c, p, r, from) }));
/** Silver a turn from goods: a toll on what partners send, the mines, and tin. */
export const tolls = (c: Campaign, r: RealmId) => REALM_IDS.reduce((n, o) => n
  + (trading(c, r, o) ? TOLL * wares(c, r, o).filter((w) => w.road).length : 0), 0)
  + worth(c, r, "ore")
  + PROVINCE_IDS.reduce((n, p) => n + (GOODS[p].pays && has(c, r, p) ? GOODS[p].pays : 0), 0);
/** What a price comes to with a good that makes it cheaper. */
export const cheaper = (c: Campaign, r: Owner, k: GoodKind, cost: number, step = 5) => {
  const by = worth(c, r, k);
  return by ? step * Math.round((cost * (1 - by)) / step) : cost;
};

// ---- Agreements ----
export const brokeUntil = (c: Campaign, r: RealmId) => Math.max(0, (c.broke[r] ?? 0) - c.turn);
/** Seasons left before two who parted openly will trade again. */
export const partedFor = (c: Campaign, a: RealmId, b: RealmId) => (c.trade.includes(pair(a, b))
  ? 0
  : Math.max(0, (c.dealt[pair(a, b)] ?? -PARTED) + PARTED - c.turn));
/** R-315, R-316: why these two can't trade, as `a` would be told, or null. */
export function tradeBar(c: Campaign, a: RealmId, b: RealmId): string | null {
  if (!citiesOf(c, a).length || !citiesOf(c, b).length) return "There is nobody to trade with.";
  if (trading(c, a, b)) return "You trade already.";
  if (big(c, a)) return `Nobody trades with a realm that holds ${BIG} provinces.`;
  if (big(c, b)) return `They hold ${BIG} provinces or more, and don't need you.`;
  if (brokeUntil(c, a)) return `Not until ${whenOf(c, c.turn + brokeUntil(c, a))}: you attacked a partner.`;
  if (brokeUntil(c, b)) return "They attacked a partner. Nobody trades with them.";
  const camp = siegeBetween(c, a, b); if (camp) return `Not during the siege of ${PROVINCES[camp].city}.`;
  const mine = partnerOf(c, a), theirs = partnerOf(c, b);
  if (mine) return `You trade with ${the(mine)}. One partner at a time.`;
  if (theirs) return `They trade with ${the(theirs)}. One partner at a time.`;
  if (partedFor(c, a, b)) return `Not until ${whenOf(c, c.turn + partedFor(c, a, b))}: too much bad blood.`;
  const ways = [...wares(c, a, b).map((w) => ({ ...w, to: a, from: b })), ...wares(c, b, a).map((w) => ({ ...w, to: b, from: a }))];
  if (!ways.some((w) => w.road)) return `No open road: ${cutBy(c, ways[0].p, ways[0].to, ways[0].from)}.`;
  return null;
}

const forget = (d: Campaign, a: RealmId, b: RealmId) => { d.offers = d.offers.filter((o) => pair(o.from, d.you) !== pair(a, b)); };
export function sign(d: Campaign, a: RealmId, b: RealmId) {
  const bar = tradeBar(d, a, b); if (bar) no(bar);
  d.trade.push(pair(a, b)); d.dealt[pair(a, b)] = d.turn; forget(d, a, b); if (a === d.you) jot(d, `You trade with ${the(b)}`);
}

/** Ended openly: no harm done, and nobody can attack before the next season. */
export function endTrade(d: Campaign, a: RealmId, b: RealmId) {
  if (sworn(d, a, b)) no("The league holds you both to it.");
  if (!d.trade.includes(pair(a, b))) no("You don't trade with them.");
  d.trade = d.trade.filter((k) => k !== pair(a, b));
  d.dealt[pair(a, b)] = d.turn;
  calm(d, a, b, 1);
  if (a === d.you) jot(d, `You end the trade with ${the(b)}`);
}

/** R-318: a rival that wants a partner's city says so first, and marches a season later. */
export function giveNotice(d: Campaign, r: RealmId, o: RealmId): boolean {
  if (!d.trade.includes(pair(r, o)) || d.turn - (d.dealt[pair(r, o)] ?? 0) < KEPT) return false;
  endTrade(d, r, o);
  if (o === d.you)
    tell(d, `${The(r)} ${many(r) ? "end" : "ends"} the trade`, "They can attack as soon as you end this turn.", { big: true, with: r });
  return true;
}

const calm = (d: Campaign, a: RealmId, b: RealmId, turns: number) => {
  d.truce[pair(a, b)] = Math.max(d.truce[pair(a, b)] ?? 0, d.turn + turns);
};
/** R-316: whoever attacks a partner loses the agreement, and everybody's trust. */
export function betray(d: Campaign, by: Owner, on: Owner) {
  if (by === "free" || on === "free" || by === on || !d.trade.includes(pair(by, on))) return;
  d.trade = d.trade.filter((k) => !k.split("+").includes(by)); d.broke[by] = d.turn + FAITHLESS; delete d.dealt[pair(by, on)];
  for (const p of citiesOf(d, by)) d.cities[p].unrest = Math.min(95, d.cities[p].unrest + ANGER);
  if (on === d.you)
    tell(d, `${The(by)} ${many(by) ? "break" : "breaks"} the trade agreement`, `Nobody will trade with them for ${FAITHLESS / 2} years.`, { big: true });
}

const SWORN = "They have sworn a league against you";
/** R-317 */
export function leagueBar(c: Campaign, a: RealmId, b: RealmId): string | null {
  const x = third(a, b);
  if (c.league) return "There is a league already.";
  if (!citiesOf(c, a).length || !citiesOf(c, b).length) return "There is nobody to swear it with.";
  if (!big(c, x)) return `Only against a realm that holds ${BIG} provinces.`;
  if (big(c, a) || big(c, b)) return "One of you is as big as they are.";
  return null;
}

export function swear(d: Campaign, a: RealmId, b: RealmId) {
  const bar = leagueBar(d, a, b); if (bar) no(bar);
  d.league = third(a, b);
  d.swore = d.turn;
  forget(d, a, b);
  if (a === d.you) jot(d, `You and ${the(b)} swear a league against ${the(d.league)}`);
  lift(d, a, b);
  // Whoever has sold the player a truce keeps it.
  if (d.league === d.you) {
    const free = [a, b].filter((r) => !truceLeft(d, r, d.you));
    tell(d, SWORN, `${free.length === 2 ? "Both can come for you as soon as you end this turn." : free.length ? `${The(free[0])} can come for you as soon as you end this turn, and the other when your truce ends.` : "They will come for you when your truces end."}`, { big: true });
  }
}

const lift = (d: Campaign, a: RealmId, b: RealmId) => {
  for (const p of PROVINCE_IDS) {
    const x = d.cities[p], by = x.siege && d.armies.find((k) => k.id === x.siege!.army);
    if (by
      && [a, b].includes(by.owner as RealmId)
      && [a, b].includes(x.owner as RealmId)) {
      x.siege = null;
      if ([a, b].includes(d.you))
        tell(d, `The siege of ${PROVINCES[p].city} is lifted`, "Friends now, for as long as it lasts.", { at: p });
    }
  }
  strays(d);
};

/** R-318: what a rival does about it each turn. With the player it only ever asks. */
export function deal(d: Campaign, r: RealmId, chance: () => number) {
  for (const o of REALM_IDS) if (o !== r) {
    const kind = !leagueBar(d, r, o) ? "league" : !tradeBar(d, r, o) ? "trade" : null;
    if (!kind) continue;
    if (o !== d.you) { if (chance() < (kind === "league" ? 0.9 : 0.25)) (kind === "league" ? swear : sign)(d, r, o); }
    else if (!d.offers.some((k) => k.from === r && k.kind === kind)
      && d.turn - (d.askedYou[r] ?? -9) >= 4
      && chance() < (kind === "league"
        ? 0.8
        : 0.35)) { d.offers = [...d.offers.filter((k) => k.from !== r), { from: r, kind }]; d.askedYou[r] = d.turn; }
  }
}

/** At the end of a turn: agreements that can't stand any longer. */
export function review(d: Campaign) {
  if (d.league) {
    const x = d.league, [a, b] = REALM_IDS.filter((r) => r !== x);
    if (!big(d, x) || big(d, a) || big(d, b) || !citiesOf(d, a).length || !citiesOf(d, b).length) {
      d.league = null;
      const left = [a, b].filter((r) => citiesOf(d, r).length);
      d.news = d.news.filter((n) => n.title !== SWORN);
      if (citiesOf(d, a).length && citiesOf(d, b).length) calm(d, a, b, 2);
      tell(d, x === d.you
        ? "The league against you is over"
        : `The league against ${the(x)} is over`, x === d.you
        ? left.length < 2
          ? `${left.length ? `${The(left[0])} ${many(left[0]) ? "stand" : "stands"} alone now. ` : ""}${shunned(d, x) ? `Merchants still stay away while you hold ${BIG} provinces.` : ""}`.trim()
          : `You hold fewer than ${BIG} provinces.`
        : [a, b].includes(d.you)
          ? `Your truce with ${the(a === d.you ? b : a)} lasts two more seasons.`
          : "They have gone back to watching each other.", { big: true });
    }
  }
  for (const k of [...d.trade]) {
    const [a, b] = k.split("+") as RealmId[], grown = [a, b].find((r) => big(d, r)), dead = [a, b].some((r) => !citiesOf(d, r).length);
    if (!grown && !dead) continue;
    d.trade = d.trade.filter((x) => x !== k); delete d.dealt[k];
    if (grown && !dead && [a, b].includes(d.you)) {
      const o = a === d.you ? b : a;
      tell(d, `Trade with ${the(o)} ends`, grown === d.you
        ? `You hold ${citiesOf(d, d.you).length} provinces. Nobody trades with a realm that big.`
        : `${The(o)} ${many(o) ? "hold" : "holds"} ${citiesOf(d, o).length} provinces now.`, { big: true });
    }
  }
  d.offers = d.offers.filter((o) => !(o.kind === "league" ? leagueBar : tradeBar)(d, d.you, o.from));
}

/** R-321: a good the realm lacks, and would win with this city. */
export const gain = (c: Campaign, r: RealmId, p: ProvinceId) => (source(c, r, p) ? null : GOODS[p]);

// ---- What a move would cost, and what a turn has cost ----
export type Stakes = { lost: ProvinceId[]; silver: number; /** Silver a turn that merchants staying away would cost. */ shun: number };
/** R-327: goods and silver a realm would lose by storming this city, or by camping outside it. */
export function stakes(c: Campaign, r: RealmId, p: ProvinceId, camp = false): Stakes {
  const d = structuredClone(c), x = d.cities[p], o = x.owner;
  if (o !== "free" && d.trade.includes(pair(r, o))) d.trade = [];
  if (camp) x.siege = { army: -1, turns: 1, on: d.turn }; else Object.assign(x, { owner: r, siege: null, unrest: Math.min(70, x.unrest) });
  if (big(d, r)) d.trade = d.trade.filter((k) => !k.split("+").includes(r));
  const pays = (k: Campaign) => citiesOf(c, r).reduce((n, q) => n + income(k, q), 0);
  return {
    lost: goodsOf(c, r).map((g) => g.p).filter((q) => !has(d, r, q)),
    silver: Math.max(0, tolls(c, r) - tolls(d, r)),
    shun: Math.max(0, shunBy(d, r) > shunBy(c, r) ? pays(c) - pays(d) : 0)
  };
}

/** R-320: what the player had before the others moved, told as news if it no longer comes, and why. */
export const holdings = (c: Campaign) => ({ goods: goodsOf(c, c.you).map((g) => g.p), silver: tolls(c, c.you) });
export function missing(d: Campaign, was: ReturnType<typeof holdings>) {
  const now = holdings(d),
    you = d.you,
    gone = was.goods.filter((p) => !now.goods.includes(p)),
    won = now.goods.filter((p) => !was.goods.includes(p)),
    names = (l: ProvinceId[]) => and(l.map((p) => GOODS[p].name.toLowerCase()));
  // A besieged city of the player's own is news already, so its good goes in the same piece.
  const lost = gone.filter((p) => {
    const n = d.cities[p].owner === you && d.news.find((k) => k.title === `${PROVINCES[p].city} is besieged`);
    if (n) n.text = n.text.replace(/\.(?= |$)/, `, so no ${GOODS[p].name.toLowerCase()} gets out.`);
    return !n;
  });
  const why = (p: ProvinceId) => {
    const x = d.cities[p], o = x.owner, city = PROVINCES[p].city;
    return x.siege
      ? `${city} is besieged`
      : o === you
        ? `${city} is in riot`
        : o === "free"
          ? `you need two provinces next to ${city} to buy there`
          : trading(d, you, o)
            ? cutBy(d, p, you, o)
            : "";
  };
  // One realm is named once, with all it holds.
  const whys = [...new Set(lost.map(why).filter(Boolean)), ...REALM_IDS.flatMap((o) => {
    const l = lost.filter((p) => !why(p) && d.cities[p].owner === o).map((p) => PROVINCES[p].city);
    return l.length ? [`${the(o)} ${many(o) ? "hold" : "holds"} ${and(l)}`] : [];
  })];
  const less = was.silver - now.silver, back = won.length ? ` ${cap(names(won))} ${won.length > 1 ? "reach" : "reaches"} you now.` : "";
  if (lost.length)
    tell(d, `No more ${names(lost)}`, `${cap(and(whys))}.${less > 0 ? ` −${less} silver a turn.` : ""}${back}`, { big: true });
  else if (won.length)
    tell(d, `${cap(names(won))} ${won.length > 1 ? "reach" : "reaches"} you now`, less < 0 ? `+${-less} silver a turn.` : "");
}

const cap = (s: string) => s[0].toUpperCase() + s.slice(1),
  and = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} and ${l.at(-1)}` : l.join(""));
