import { portrait } from "../../art/figures";
import { goodIcon } from "../../art/goods";
import {
  balance, camped, citiesOf, draws, fame, GENERAL_MEN, generals, governorOf, governors, income, jobs, joining, lordName, loyal, MOST,
  oathChance, pair, rank, RANSOM, realmMight, TRUCE_TURNS, truceBar, truceLeft, trucePrice, wagesOf, whenOf
} from "../../core/campaign";
import { big as huge, cutBy, goodsOf, leagueBar, shunBy, shunned, sworn, tolls, tradeBar, trading, wares } from "../../core/trade";
import {
  BIG, ENVOYS, FAITHLESS, GOODS, GOVERNOR, type House, HOUSE_IDS, HOUSES, KEPT, LEAGUE, many, PARTED, PROVINCE_IDS, type ProvinceId,
  PROVINCES, REALM_IDS, type RealmId, REALMS, seasons, TOLL
} from "../../data/realm";
import { type TypeId, UNITS } from "../../data/units";
import { campOf } from "./army";
import { asks, callers, foeOf, the } from "./news";
import {
  alarm, ask, back, cap, cost, flag, fold, goal, good, HOW, lack, leaders, LEGEND, owner, part, seated, stars, tiles
} from "./pieces";
import { esc, game, signed, you } from "./shared";
import { noise } from "./sound";

export function realm(): string {
  const d = game.campaign!,
    mine = citiesOf(d, you()),
    idle = mine.filter((p) => !d.cities[p].work && !d.cities[p].siege && jobs(d, p).length),
    inc = mine.reduce((n, p) => n + income(d, p), 0);
  const court = HOUSE_IDS.filter((h) => d.lords[h].state === "court" && d.lords[h].owner === you()),
    held = HOUSE_IDS.filter((h) => d.lords[h].state === "captive" && d.lords[h].holder === you()),
    lost = HOUSE_IDS.filter((h) => d.lords[h].state === "captive" && d.lords[h].owner === you() && d.lords[h].holder !== you());
  const lord = (h: House, text: string, buttons: string) => `<div class="item">${portrait(h as TypeId)}<div><b>${esc(lordName(d, h))}</b>${stars(rank(d, h))}<p>${text}</p><p>${good(h)}</p><div class="orders">${buttons}</div></div></div>`;
  const jail = part("Prisoners", held.map((h) => {
    const o = d.lords[h].owner;
    return lord(h, `Served ${o === "free" ? HOUSES[h].serves ?? "nobody" : REALMS[o].name}. ${oathChance(d, h, you()) ? `About ${Math.round(oathChance(d, h, you()) * 100)} in 100 to swear to you. You can ask once.` : loyal(d, h, you()) ?? "They refused you, and won't be asked again."}`, `${oathChance(d, h, you()) ? `<button data-oath="${h}">Ask for an oath</button>` : ""}${o !== "free" && o !== you() && citiesOf(d, o).length ? `<button data-ransom="${h}" ${d.silver[o] < RANSOM || d.lords[h].askedOn === d.turn ? "disabled" : ""}>Ransom<small>${d.lords[h].askedOn === d.turn ? "next turn: you asked for an oath" : d.silver[o] < RANSOM ? "they can't pay" : `+${RANSOM} silver`}</small></button>` : ""}`);
  }).join(""));
  return `<h2>${flag(you())}${REALMS[you()].name}</h2>
    ${tiles([["Cities pay", `+${inc}`], ...(tolls(d, you()) ? [["Goods bring", `+${tolls(d, you())}`] as [string, string]] : []), ["Armies cost", `−${wagesOf(d, you()) - GOVERNOR.wage * governors(d, you())}`], ...(governors(d, you()) ? [["Governors cost", `−${GOVERNOR.wage * governors(d, you())}`] as [string, string]] : []), ["Silver a turn", signed(balance(d, you()))]])}${alarm()}${shunned(d, you()) ? `<p class="alarm"><b>${d.league === you() ? "A league against you." : `${mine.length} provinces.`}</b> Your cities pay ${Math.round(shunBy(d, you()) * 100)}% less.</p>` : ""}
    ${idle.length ? part("Idle cities", `<div class="chips">${idle.map((p) => `<button data-at="${p}" data-tab="work">${PROVINCES[p].city}</button>`).join("")}</div>`) : ""}
    ${part("Armies", `<div class="chips">${d.armies.filter((a) => a.owner === you()).map((a) => `<button data-army="${a.id}">${esc(leaders(a))}${stars(Math.max(0, ...generals(a.companies).map((h) => rank(d, h))))}<small>${PROVINCES[a.at].city} · ${a.companies.length} of ${MOST} · −${draws(d, a)} silver${campOf(a) ? `<br>besieging ${PROVINCES[campOf(a)!].city}` : ""}${[...new Set(generals(a.companies).flatMap((h) => fame(d, h)))].map((n) => `<br>${n}`).join("")}</small></button>`).join("") || "<p>You have no army. Any of your cities can raise one.</p>"}</div>`)}
    ${jail}${part("Waiting for your answer", asks())}
    ${part("Offering to serve", callers(true))}
    ${part("Your court", court.map((h) => lord(h, d.lords[h].governs && governorOf(d, d.lords[h].governs!) === h ? `Governs ${PROVINCES[d.lords[h].governs!].city}, for ${GOVERNOR.wage} silver a turn.` : "At rest, unpaid. Can govern a city.", `<button data-call="${h}" ${d.silver[you()] < UNITS[h].price || d.lords[h].rested === d.turn ? "disabled" : ""}>Send into the field ${cost(UNITS[h].price)}${lack(UNITS[h].price)}<small>${d.lords[h].rested === d.turn ? "next season" : `${seated() ? `at ${PROVINCES[seated()!].city} · ` : ""}${GENERAL_MEN} men · −${joining(d, you(), h)} a turn`}</small></button>`)).join(""))}
    ${part("Held by others", lost.map((h) => lord(h, `Prisoner of ${REALMS[d.lords[h].holder!].name}.`, `<button data-ransom="${h}" ${d.silver[you()] < RANSOM ? "disabled" : ""}>Buy them back ${cost(RANSOM)}${lack(RANSOM)}</button>`)).join(""))}
    ${part("The others", REALM_IDS.filter((r) => r !== you()).map((r) => {
    const n = citiesOf(d, r).length, asks = d.offers.find((o) => o.from === r);
    return `<div class="rival"><div><b>${owner(r)}</b><p>${n ? `${size(r)}<br>${terms(r)}` : "Gone from the map."}</p></div>${n ? `<button data-with="${r}"${asks ? ` class="on"` : ""}>Talk${asks ? `<small>${asks.kind === "league" ? "they offer a league" : "they want to trade"}</small>` : ""}</button>` : ""}</div>`;
  }).join(""))}
    ${goods()}
    ${fold("help", "How to play", "", HOW + goal() + LEGEND)}
    <div class="orders">${back("News", "news")}<button data-go="journal">Journal</button><button data-do="title">Title page</button>${noise().replace("<button", `<button class="hush"`)}</div>`;
}

export const size = (r: RealmId) => {
  const n = citiesOf(game.campaign!, r).length, m = realmMight(game.campaign!, r) / Math.max(1, realmMight(game.campaign!, you()));
  return `${n} province${n > 1 ? "s" : ""} · ${m > 1.25 ? "stronger than you" : m < 0.8 ? "weaker than you" : "as strong as you"}`;
};
/** How things stand with a rival, in a few words. */
export const terms = (r: RealmId) => {
  const t = truceLeft(game.campaign!, you(), r);
  return sworn(game.campaign!, you(), r)
    ? `Sworn with you against ${the(game.campaign!.league!)}`
    : [trading(game.campaign!, you(), r)
      && "You trade", t && `Truce until ${whenOf(game.campaign!, game.campaign!.turn + t)}`].filter(Boolean).join(" · ")
    || "No agreement";
};
export const ware = (p: ProvinceId, small: string, cls = "") => `<li class="${cls}">${goodIcon(GOODS[p].kind)}<div><b>${GOODS[p].name}</b> ${GOODS[p].text}${small ? `<small>${small}</small>` : ""}</div></li>`;
/** R-319: what the realm has, and where the rest is. */
export function goods(): string {
  const d = game.campaign!,
    have = goodsOf(d, you()),
    got = (p: ProvinceId) => have.find((g) => g.p === p)?.from,
    lack = PROVINCE_IDS.filter((p) => !got(p));
  return fold("goods", "Goods", `${have.length} of ${PROVINCE_IDS.length}`, `<ul class="wares">${have.map(({ p, from }) => ware(p, from === "own" ? PROVINCES[p].city : from === "near" ? `from ${PROVINCES[p].city}` : `from ${the(from)}`)).join("")}${lack.map((p) => { const o = d.cities[p].owner; return ware(p, `${PROVINCES[p].city}, ${o === "free" ? "independent" : o === you() ? "yours, but shut off" : REALMS[o].name}${o !== "free" && o !== you() && trading(d, you(), o) ? `: ${cutBy(d, p, you(), o)}` : ""}`, "cut"); }).join("")}</ul>`);
}

/** R-319, R-320: one rival, what trade would bring to both, and what can be agreed. The likeliest choice is along the bottom (R-299). */
export function talk(r: RealmId): string {
  const d = game.campaign!,
    on = trading(d, you(), r),
    pact = sworn(d, you(), r),
    bar = tradeBar(d, you(), r),
    foe = foeOf(r),
    price = trucePrice(d, you(), r),
    no = truceBar(d, you(), r),
    camp = camped(d, you(), r),
    short = price - d.silver[you()],
    join = !leagueBar(d, you(), r),
    would = on ? "" : "'d";
  const list = (to: RealmId, from: RealmId) => {
    const l = wares(d, to, from),
      why = [...new Set(l.filter((w) => !w.road).map((w) => cutBy(d, w.p, to, from)))],
      one = why.length === 1 && l.every((w) => !w.road);
    return `${one ? `<p class="alarm"><b>Nothing gets through:</b> ${why[0]}</p>` : ""}<ul class="wares">${l.map(({ p, road }) => ware(p, road || one ? "" : `Cut off: ${cutBy(d, p, to, from)}`, road ? "" : "cut")).join("")}</ul>`;
  };
  const open = (to: RealmId, from: RealmId) => {
    const n = wares(d, to, from).filter((w) => w.road).length;
    return n ? `+${n * TOLL} silver a turn` : "nothing gets through";
  };
  const trade = `<button class="big" data-trade="${r}">Trade<small>free · one partner at a time</small></button>`,
    league = `<button class="big" data-league="${r}">League against ${the(foe)}<small>trade, peace, and both go for them</small></button>`;
  const truce = (cls = "") => `<button class="${cls}" data-truce="${r}" ${short > 0 ? "disabled" : ""}>Truce ${cost(price)}<small>${short > 0 ? `${short} silver short` : `${camp ? `they leave ${PROVINCES[camp].city}, and ` : ""}nobody attacks for ${seasons(TRUCE_TURNS)}`}</small></button>`;
  const main = pact || on ? "" : join ? league : !bar ? trade : no ? "" : truce("big"),
    line = (what: string, why: string) => `<p><b>${what}</b> ${why}</p>`,
    quiet = truceLeft(d, you(), r) > 0;
  const rest = pact
    ? `<p>The league holds until ${the(foe)} ${many(foe) ? "hold" : "holds"} fewer than ${BIG} provinces, or one of you is as big.</p>`
    : on ? ask("end-trade", "End the trade", `peace until next season · no trade for ${seasons(PARTED)}`, `Yes, end it with ${the(r)}`)
      : `${bar ? line("No trade.", bar) : join ? trade.replace(' class="big"', "") : ""}${quiet ? "" : no ? line("No truce.", no) : !bar || join ? truce() : ""}`;
  const envoy = ENVOYS[r][pact ? "sworn" : on ? "friend" : !bar || d.trade.includes(pair(you(), foe)) ? "open" : "cold"],
    goodsToo = on || !(huge(d, you()) || huge(d, r));
  return `<div class="top"><h2>${owner(r)}</h2></div><p>${size(r)}<br><b>${terms(r)}</b></p><p class="says">“${envoy}”</p>
    ${rest ? `<div class="deals">${rest}</div>` : ""}
    ${goodsToo ? `${part(`They${would} send you`, `${wares(d, you(), r).some((w) => w.road) ? `<p class="key">${cap(open(you(), r))}</p>` : ""}${list(you(), r)}`)}${fold("send", `They${would} get`, open(r, you()).replace(" a turn", ""), list(r, you()))}` : ""}
    ${fold("treaties", "How agreements work", "", `<p><b>Trade</b> goes by road: through your lands, theirs and independent ones. One partner at a time, for ${seasons(KEPT)} at least, with a season's warning before war. Attack a partner, and nobody trades with you or sells you a truce for ${seasons(FAITHLESS)}.</p><p><b>A truce</b> costs more each time, and double when they are at your gates.</p><p><b>${BIG} provinces</b> and nobody trades with you, and cities pay ${LEAGUE.embargo.map((n) => `${Math.round(n * 100)}%`).join(", then ")} less with each province. The other two can swear <b>a league</b>. Each of their cities turns out ${LEAGUE.help} more company of townsfolk, and they march at the end of the next season.</p>`)}
    <div class="stay">${main}${back("Back to your realm", "realm")}</div>`;
}
