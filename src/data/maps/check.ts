import { ANSWERS, GOOD_KINDS, TALENTS, type World } from "../realm";
import { UNITS } from "../units";

/** R-395: everything wrong with a map, in plain words. An empty list means it can be played. */
export function checkMap(m: World): string[] {
  const bad: string[] = [], say = (ok: unknown, what: string) => { if (!ok) bad.push(what); };
  const P = Object.keys(m.provinces), R = Object.keys(m.realms), H = Object.keys(m.houses), [first, last] = m.years, folks = ["england", "scotland", "anjou"];
  const dated = (y: number, what: string) => say(y >= first && y <= last, `${what} is outside the years of the map`);
  const id = (x: string) => say(/^[a-z][a-z0-9-]*$/.test(x) && !(x in {}) && !["close", "free"].includes(x), `${x}: an id has small letters, numbers and dashes only, and can't be close, free or constructor`);
  for (const x of [m.id, ...R, ...P]) id(x);
  const list = (x: unknown, what: string) => say(Array.isArray(x), `${what}: has to be a list, even an empty one`);
  for (const k of ["west", "ships", "seas", "waves", "heads"] as const) list(m.art[k], `art ${k}`);
  if (m.story) say(m.story.past.length > 0 && Object.keys(m.realms).every((r) => m.story!.sides[r]?.text), "the story of how it began needs a beginning, and a word on every realm");
  say(m.hold >= 1, "a win has to be held for a turn or more"); say(["win", "loss", "judged-win", "judged-loss"].every((k) => m.words.ends[k as "win"]?.length === 2), "every ending needs a title and words");
  say(R.length === 3, "a map needs exactly three realms");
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
    say(x.owner === "free" || R.includes(x.owner), `${p}: nobody called ${x.owner}`); say(m.goods[p], `${p}: no good`); if (m.goods[p]) { say(GOOD_KINDS.includes(m.goods[p].kind), `${p}: no such good as ${m.goods[p].kind}`); say(Number.isFinite(m.goods[p].by), `${p}: how strong is its good?`); } say([x.pop, x.dev, x.fort, x.unrest].every(Number.isFinite), `${p}: people, growth, walls and unrest have to be numbers`); say(m.art.land[p]?.length > 2, `${p}: no coast to draw`); say(m.art.at[p], `${p}: nowhere to draw the city`);
    say(x.near.length, `${p}: no roads`); for (const q of x.near) say(m.provinces[q]?.near.includes(p), `${p}: the road to ${q} doesn't come back`); say(!x.home || m.houses[x.home], `${p}: home of somebody who isn't here`);
  }
  for (const k of m.art.isles ?? []) say(!k.of || P.includes(k.of), `an island belongs to ${k.of}, which isn't here`); for (const k of Object.keys(m.art.bends ?? {})) { const [a, b] = k.split("-"); say(a < b && m.provinces[a]?.near.includes(b), `${k}: no such road to bend`); }
  const seen = new Set(P.slice(0, 1)); for (const p of seen) for (const q of m.provinces[p].near) if (m.provinces[q]) seen.add(q); say(seen.size === P.length, "some provinces can't be reached");
  for (const [a, b] of m.fords) say(m.provinces[a]?.near.includes(b), `no road where the ford is, from ${a} to ${b}`);
  for (const h of H) { const x = m.houses[h as keyof typeof m.houses]!; say(UNITS[h as keyof typeof UNITS]?.general, `${h}: not one of the game's generals`); say(x.realm === null || x.realm === "free" || R.includes(x.realm), `${h}: serves nobody on this map`); say(x.realm === null ? m.coming.some((e) => e.who === h) : m.start.armies.some(([k]) => k === h), `${h}: never appears`); say(Object.hasOwn(TALENTS, x.talent), `${h}: no such talent as ${x.talent}`); list(x.heirs, `${h}, heirs`); say(Number.isFinite(x.age), `${h}: how old?`); }
  for (const [h, at, ...rest] of m.start.armies) { for (const t of rest) say(Object.hasOwn(UNITS, t) && !UNITS[t].general, `${h}: no such company as ${t}`); say(m.houses[h]?.realm && m.houses[h]!.realm === m.provinces[at]?.owner, `${h}: starts in a city that isn't theirs`); }
  for (const e of m.coming) { dated(e.when[1], e.title); say(m.houses[e.who], `${e.title}: brings somebody who isn't here`); say(e.to === "smallest" || R.includes(e.to) || P.includes(e.to), `${e.title}: comes to nowhere`); }
  for (const e of m.happenings) { dated(e.when[1], e.title); say(m.chronicle.some((k) => k.title === e.title), `${e.title}: has no story in the chronicle`); say((!e.at || P.includes(e.at)) && (!e.realm || R.includes(e.realm)), `${e.title}: happens nowhere`); }
  for (const e of m.dilemmas) { dated(e.when[1], e.title); for (const a of e.answers) say(Object.hasOwn(ANSWERS, a.id), `${e.title}: no such answer as ${a.id}`); }
  for (const [land, l] of Object.entries(m.reigns)) say(l.length && (l[0][1] < first || (l[0][1] === first && l[0][0] === "summer")), `${land}: nobody rules it when the map begins`);
  for (const e of m.chronicle) dated(e.when[1], e.title);
  for (const h of m.art.heads) say(UNITS[h]?.general, `${h}: no face for the title page`);
  return bad;
}
