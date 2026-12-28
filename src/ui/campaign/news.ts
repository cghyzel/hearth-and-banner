import { portrait } from "../../art/figures";
import {
  armyOf, citiesOf, court, type Entry, FULL, isWinter, joining, journalOf, keepOf, lordName, type News, NOTE, offerOf, shortName,
  wage, whenOf, yearOf
} from "../../core/campaign";
import { wares } from "../../core/trade";
import {
  ANSWERS, BIG, chronicle, COMING, DILEMMAS, GOODS, many, PROVINCE_IDS, PROVINCES, REALM_IDS, type RealmId, REALMS, realRulers,
  seasons, START_YEAR, TOLL
} from "../../data/realm";
import { type TypeId, UNITS } from "../../data/units";
import { alarm, back, cap, cost, flag, fold, goal, good, HOW, lack, LEGEND, part } from "./pieces";
import { and, esc, game, kind, you } from "./shared";

/** R-318: what the others are asking. */
export const offers = () => game.campaign!.offers.map((o) => {
  const sent = (to: RealmId, from: RealmId) => wares(game.campaign!, to, from).filter((w) => w.road).map((w) => GOODS[w.p].name.toLowerCase()),
    n = sent(you(), o.from),
    theirs = sent(o.from, you());
  return `<div class="item main"><div><b>${o.kind === "league" ? `${REALMS[o.from].name} ${many(o.from) ? "offer" : "offers"} a league` : `${REALMS[o.from].name} ${many(o.from) ? "want" : "wants"} to trade`}</b><p>${o.kind === "league" ? `Together against ${the(foeOf(o.from))}, until they hold fewer than ${BIG} provinces.` : `You get ${n.length ? `${and(n)}, +${n.length * TOLL} silver` : "nothing: no road is open"}. They get ${theirs.length ? `${and(theirs)}, +${theirs.length * TOLL} silver` : "nothing"}.`}</p><div class="orders"><button data-accept="${o.from}">Agree</button><button data-with="${o.from}">Details</button></div></div></div>`;
}).join("");
export const the = (r: RealmId) => REALMS[r].name.replace(/^The /, "the ");
export const foeOf = (r: RealmId) => REALM_IDS.find((x) => x !== r && x !== you())!;
/** R-331: what really happened, on a page of its own, so that nobody takes it for news of this game. */
export const history = () => `<section class="chronicle"><h3>Meanwhile, in real history</h3>${chronicle(game.campaign!.turn).map((x) => `<p><time>${esc(x.date)}</time><b>${esc(x.title)}</b> ${esc(x.text)}</p>`).join("")}<p class="kings">${realRulers(game.campaign!.turn).map((x) => `<span><b>${x.land}</b> ${esc(x.who)}</span>`).join("")}</p></section>`;
/** R-344: generals waiting for an answer. */
export const callers = (brief = false) => game.campaign!.callers.map(({ who, until }) => {
  const price = UNITS[who].price, left = until - game.campaign!.turn;
  return `<div class="item main">${portrait(who as TypeId)}<div><b>${esc(lordName(game.campaign!, who))} offers to serve you</b>${brief ? "" : `<p>${esc(offerOf(game.campaign!, who))}</p>`}<p>${good(who)}</p><div class="orders"><button data-hire="${who}" ${game.campaign!.silver[you()] < price ? "disabled" : ""}>Take on ${esc(shortName(game.campaign!, who))} ${cost(price)}${lack(price)}<small>${court(game.campaign!, you()) ? `at ${PROVINCES[court(game.campaign!, you())!].city} · ` : ""}−${joining(game.campaign!, you(), who)} silver a turn · ${left > 99 ? "will wait" : left > 1 ? `waits ${seasons(left)}` : "leaves after this season"}</small></button></div></div></div>`;
}).join("");
/** R-390: real events waiting for an answer. */
export const asks = () => (game.campaign!.asks ?? []).map(({ id, until }) => {
  const e = DILEMMAS.find((k) => k.id === id)!, at = court(game.campaign!, you()), left = until - game.campaign!.turn;
  const served = `${kind("knights", you()).name} with better arms join you${at ? ` at ${PROVINCES[at].city}` : ""}, for ${wage({ id: 0, type: "knights", men: FULL, arms: 1, armour: 0 }, keepOf(game.campaign!, you()))} silver a turn`;
  return `<div class="item main dilemma"><div><b>${esc(e.title)}</b><p><em>In real history:</em> ${esc(e.real)}</p>${e.asks ? `<p>${esc(e.asks)}</p>` : ""}<div class="orders">${e.answers.map((o) => `<button data-decide="${id}" data-answer="${o.id}" ${(ANSWERS[o.id].cost ?? 0) > game.campaign!.silver[you()] || (o.id === "served" && (!at || game.campaign!.cities[at].siege)) ? "disabled" : ""}>${o.name} ${ANSWERS[o.id].cost ? cost(ANSWERS[o.id].cost!) : ""}<small>${o.id === "served" ? served : ANSWERS[o.id].text}</small></button>`).join("")}</div><p class="key">${left > 1 ? `They will wait ${seasons(left)}.` : "This is the last season they will wait."}</p></div></div>`;
}).join("");
/** R-396: the campaign so far, a year at a time. */
export function pages(newest: boolean): string {
  const all = journalOf(game.campaign!),
    years = [...new Set(all.map((e) => yearOf(game.campaign!, e.turn)))].sort((a, b) => (newest ? b - a : a - b)),
    born = Math.min(...Object.keys(game.campaign!.held ?? {}).map(Number), game.campaign!.turn);
  const line = (e: Entry) => e.by === "pen"
    ? `<li class="pen">${esc(e.title)}</li>`
    : `<li${e.by ? ` class="did"` : ""}>${e.who ? portrait(e.who as TypeId) : ""}<div><b>${esc(e.title)}</b>${e.text ? ` ${esc(e.text)}` : ""}</div></li>`;
  const now = () => Object.fromEntries(REALM_IDS.map((r) => [r, citiesOf(game.campaign!, r).length]));
  /** R-421: as the year ended, or as things stand. */
  const held = (y: number) => {
    const t = Math.max(...Object.keys(game.campaign!.held ?? {}).map(Number).filter((k) => yearOf(game.campaign!, k) === y)),
      h = y === yearOf(game.campaign!) ? now() : game.campaign!.held?.[(y - START_YEAR) * 2 + 2] ?? game.campaign!.held?.[t];
    return h
      ? `<span class="tally" role="img" aria-label="${REALM_IDS.map((r) => `${REALMS[r].name} ${h[r]}`).join(", ")} provinces">${REALM_IDS.map((r) => `<span>${flag(r)}${h[r]}</span>`).join("")}</span>`
      : "";
  };
  const real = (y: number) => {
    const l = [0, 1].flatMap((k) => chronicle((y - START_YEAR) * 2 + k).filter(() => (y - START_YEAR) * 2 + k <= game.campaign!.turn));
    return l.length
      ? fold(`real ${y}`, "In real history", "", `<section class="chronicle">${l.map((x) => `<p><time>${esc(x.date)}</time><b>${esc(x.title)}</b> ${esc(x.text)}</p>`).join("")}</section>`)
      : "";
  };
  return `${born > 0 ? `<p class="key">This journal was begun in ${whenOf(game.campaign!, born)}.</p>` : ""}${years.map((y, i) => { const story = [0, 1].map((k) => { const l = all.filter((e) => yearOf(game.campaign!, e.turn) === y && e.turn % 2 === k); return l.length ? `<h4>${k ? "Winter" : "Summer"}</h4><ul class="diary">${l.map(line).join("")}</ul>` : ""; }).join("") + (newest ? real(y) : ""); const next = years[i + (newest ? 1 : -1)], from = Math.min(y, next ?? y) + 1, to = Math.max(y, next ?? y) - 1, quiet = next !== undefined && to >= from ? `<p class="key">${from === to ? from : `${from} to ${to}`}: quiet.</p>` : ""; return newest ? fold(`year ${y}`, String(y), held(y), story, !i) + quiet : quiet + `<section class="year"><h3>${y}${held(y)}</h3>${story}</section>`; }).join("")}${newest ? "" : fold("real all", "In real history", "", `<section class="chronicle">${Array.from({ length: game.campaign!.turn + 1 }, (_, k) => chronicle(k)).flat().map((x) => `<p><time>${esc(x.date)}</time><b>${esc(x.title)}</b> ${esc(x.text)}</p>`).join("")}</section>`)}`;
}

export const journal = () => `<h2>Your journal</h2>${fold("write", "Write a line of your own", "", `<div class="write"><textarea data-draft enterkeyhint="done" aria-label="Your own words" maxlength="${NOTE}" rows="3">${esc(game.draft)}</textarea><button data-do="write">Add to the journal</button></div>`)}${pages(true)}<div class="stay">${back("Back to the news", "news")}</div>`;
/** A city the player has just lost, to an enemy or to its own people. */
export const gone = (n: News) => /throws you out$/.test(n.title) || /You have lost the city/.test(n.text);
/** The city the news begins with, for the map to show. */
export const scene = () => game.fought ?? game.campaign!.news.find(gone)?.at ?? null;
export function news(): string {
  const l = game.campaign!.news.filter((n) => !game.campaign!.callers.some((k) => k.who === n.who
    && COMING.some((e) => e.title === n.title))),
    big = l.filter((n) => n.big),
    rest = l.filter((n) => !n.big),
    urgent = big.filter((n) => /^Riots in|^Your generals/.test(n.title) || gone(n)).sort((m, n) => +gone(n) - +gone(m));
  // What the player has just fought for comes before anything else.
  if (game.fought)
    urgent.sort((a, b) => +(b.at === game.fought) - +(a.at === game.fought)), urgent.unshift(...l.filter((n) => n.at === game.fought
      && !urgent.includes(n)));
  // Long advice folds away behind its first sentence.
  const told = (n: News) => {
    const [, first, rest] = /^(.*?[.!?]) (.*)$/s.exec(n.text) ?? [, n.text, ""];
    return !n.text
      ? ""
      : rest!.split(" ").length < 20
        ? `<p>${esc(n.text)}</p>`
        : `<p>${esc(first!)}</p>${fold(`news ${n.title}`, "What to do", "", `<p>${esc(rest!)}</p>`)}`;
  };
  /** R-381: bad news looks like bad news. */
  const ill = (n: News) => /You have lost the city|You need a|Somebody else/.test(n.text)
    || /throws you out|^Riots in|is defiant|is in riot|^Your governors? come|is besieged$|still besieged$|goes unpaid|league against you$|has left you|want their pay|count is broken|changes everything$|everybody has noticed$|breaks? the trade|thin$/.test(n.title)
    || (!!n.big && /: .*(people −|unrest \+)/.test(n.title));
  const item = (n: News) => `<div class="item${n.big ? " main" : ""}${ill(n) ? " ill" : ""}">${n.who ? portrait(n.who as TypeId) : ""}<div><b>${esc(n.title)}</b>${n.points ? `<ul class="effects">${n.points.map(([k, v]) => `<li class="bad"><b>${esc(k)}</b> ${esc(v)}</li>`).join("")}</ul><p>${esc(n.text)}</p>` : told(n)}</div>${n.who && game.campaign!.lords[n.who]?.state === "captive" && game.campaign!.lords[n.who].holder === you() ? `<button data-go="realm">Prisoners</button>` : n.at ? `<button data-at="${n.at}" aria-label="Show ${PROVINCES[n.at].city}">Go</button>` : n.with && citiesOf(game.campaign!, n.with).length ? `<button data-with="${n.with}">Talk</button>` : ""}</div>`;
  if (!game.campaign!.turn && !l.length && !game.campaign!.callers.length)
    return `<h2>${REALMS[you()].ruler}, ${whenOf(game.campaign!)}</h2>
    ${part("How to play", HOW)}${part("How to win", goal())}${history()}${part("On the map", LEGEND)}`;
  return `<h2>${cap(whenOf(game.campaign!))}: the news</h2>${urgent.map(item).join("")}${asks()}${offers()}${callers()}${[...big.filter((n) => !urgent.includes(n)), ...rest.filter((n) => !urgent.includes(n))].map(item).join("") || (urgent.length || game.campaign!.asks?.length || game.campaign!.callers.length || game.campaign!.offers.length) && " " || `<p>${citiesOf(game.campaign!, you()).some((p) => game.campaign!.cities[p].unrest >= 50) ? "No news, but not every city is calm. Look at the map." : PROVINCE_IDS.some((p) => { const x = game.campaign!.cities[p]; return x.owner === you() && (!!x.siege || (game.campaign!.turn > 0 && x.held === 1)); }) ? "Nothing else to tell. That was enough for one season." : isWinter(game.campaign!) ? "A quiet summer. They happen." : PROVINCE_IDS.some((p) => game.campaign!.cities[p].siege && armyOf(game.campaign!, game.campaign!.cities[p].siege!.army)?.owner === you()) ? "A quiet winter, except outside the walls." : "A quiet winter. Everybody stayed by the fire."}</p>`}${alarm(game.campaign!.news.map((n) => `${n.title} ${n.text}`).join("\n"))}${history()}<button data-go="journal">Your journal</button>`;
}
