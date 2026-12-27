import { type World } from "../realm";
import { UNITS } from "../units";

/** R-395: everything wrong with a map, in plain words. An empty list means it can be played. */
export function checkMap(m: World): string[] {
  const bad: string[] = [], say = (ok: unknown, what: string) => { if (!ok) bad.push(what); };
  const P = Object.keys(m.provinces), R = Object.keys(m.realms), H = Object.keys(m.houses), [first, last] = m.years, folks = ["england", "scotland", "anjou"];
  const dated = (y: number, what: string) => say(y >= first && y <= last, `${what} is outside the years of the map`);
  say(R.length === 3, "a map needs exactly three realms"); say(!R.includes("free"), "no realm can be called free");
  say(new Set(R.map((r) => m.realms[r].folk)).size === R.length, "two realms have the same people, and would look alike");
  say(last > first, "the years run backwards"); say(m.toWin <= P.length && m.big < m.toWin, "the size that wins has to fit the map, and be more than the size nobody trades with");
  for (const r of R) {
    const x = m.realms[r];
    say(folks.includes(x.folk), `${r}: no such people as ${x.folk}`); say(!folks.includes(r) || x.folk === r, `${r}: a realm can't take another people's name`);
    say(m.provinces[x.capital]?.owner === r, `${r}: the capital isn't its own`); say(/^#[0-9a-f]{6}$/i.test(x.colour), `${r}: the colour has to be written like #c8382c`);
    say(m.envoys[r], `${r}: no envoy`); say(Number.isFinite(m.start.silver[r]), `${r}: no silver to start with`); say(m.start.armies.some(([h]) => m.houses[h]?.realm === r), `${r}: no army to start with`);
  }
  for (const p of P) {
    const x = m.provinces[p];
    say(x.owner === "free" || R.includes(x.owner), `${p}: nobody called ${x.owner}`); say(m.goods[p], `${p}: no good`); say(m.art.land[p]?.length > 2, `${p}: no coast to draw`); say(m.art.at[p], `${p}: nowhere to draw the city`);
    say(x.near.length, `${p}: no roads`); for (const q of x.near) say(m.provinces[q]?.near.includes(p), `${p}: the road to ${q} doesn't come back`); say(!x.home || m.houses[x.home], `${p}: home of somebody who isn't here`);
  }
  const seen = new Set(P.slice(0, 1)); for (const p of seen) for (const q of m.provinces[p].near) if (m.provinces[q]) seen.add(q); say(seen.size === P.length, "some provinces can't be reached");
  for (const [a, b] of m.fords) say(m.provinces[a]?.near.includes(b), `no road where the ford is, from ${a} to ${b}`);
  for (const h of H) { const x = m.houses[h as keyof typeof m.houses]!; say(UNITS[h as keyof typeof UNITS]?.general, `${h}: not one of the game's generals`); say(x.realm === null || x.realm === "free" || R.includes(x.realm), `${h}: serves nobody on this map`); say(x.realm === null ? m.coming.some((e) => e.who === h) : m.start.armies.some(([k]) => k === h), `${h}: never appears`); }
  for (const [h, at] of m.start.armies) { say(m.houses[h]?.realm && m.houses[h]!.realm === m.provinces[at]?.owner, `${h}: starts in a city that isn't theirs`); }
  for (const e of m.coming) { dated(e.when[1], e.title); say(m.houses[e.who], `${e.title}: brings somebody who isn't here`); say(e.to === "smallest" || R.includes(e.to) || P.includes(e.to), `${e.title}: comes to nowhere`); }
  for (const e of m.happenings) { dated(e.when[1], e.title); say(m.chronicle.some((k) => k.title === e.title), `${e.title}: has no story in the chronicle`); say((!e.at || P.includes(e.at)) && (!e.realm || R.includes(e.realm)), `${e.title}: happens nowhere`); }
  for (const e of m.dilemmas) dated(e.when[1], e.title);
  for (const e of m.chronicle) dated(e.when[1], e.title);
  for (const h of m.art.heads) say(UNITS[h]?.general, `${h}: no face for the title page`);
  return bad;
}
