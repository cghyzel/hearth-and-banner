import { goodIcon } from "../art/goods";
import { map } from "../art/map";
import { company, portrait, setColours, setEra } from "../art/figures";
import { campAt, relieve, relievers, CHASED, RING, siegeUnrest, hunger, pair, prospects, slip, leaving, shutIn, holding, placed, raising, FULL, MOST, WAGES, armiesAt, armyOf, askOath, balance, besiege, buyTruce, callOff, callUp, citiesOf, defenders, dismiss, endTurn, equip, equipCost, feast, feastCost, fightJourney, fordAt, finish, generals, income, jobs, lordName, march,
  mood, newCampaign, oathChance, order, playOn, raise, raises, ransom, realmMight, refillOne, refillPrice, seat, setTax, startWork, transfer, truceLeft, unrestCauses, unrestChange, wagesOf, walls, whenOf, isWinter, engines, marchLoss, siegeLoss, fame, yieldCity, letGo, exposed, brewing, militia, strain, MAX_RAISE, RAISE_MEN, RANSOM, feastCalm, RIOT, TRUCE_TURNS, trucePrice, truceBar, camped, keepOf,
  type Army, type Campaign, type Job, type News } from "../core/campaign";
import { numbers, type Company, type Journey, type Kit } from "../core/journey";
import { ANGER, BIG, BUILDINGS, CRAFTS, ENVOYS, FAITHLESS, GOODS, LEAGUE, TOLL, END_YEAR, chronicle, realRulers, remote, FORTS, HOLD, PARTED, HOUSES, KEPT, HOUSE_IDS, PROVINCES, PROVINCE_IDS, REALMS, REALM_IDS, TAXES, TO_WIN, seasons, type BuildingId, type CraftId, type House, type Owner, type ProvinceId, type RealmId } from "../data/realm";
import { KIT, UNITS, WAYS, unitOf, folkOf, type TypeId } from "../data/units";
import { big as huge, cutBy, endTrade, shunned, stakes, gain, goodsOf, leagueBar, peace, sign as shake, source, swear, sworn, tolls, tradeBar, trading, wares } from "../core/trade";
import { loadCampaign, saveCampaign, type Store } from "../storage";
import { mount } from "./app";

type View = { at: "realm" } | { at: "talk"; with: RealmId } | { at: "news" } | { at: "city"; tab: "city" | "work" } | { at: "army"; id: number; tab: "army" | "raise"; company?: number } | { at: "target"; id: number; to: ProvinceId };
const HOUSE_START = Object.fromEntries(HOUSE_IDS.map((h) => [h, HOUSES[h].realm])) as Record<House, Owner>, OATH = Object.fromEntries(HOUSE_IDS.map((h) => [h, HOUSES[h].oath])) as Record<House, string>;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const newSeed = () => Math.floor(Math.random() * 2 ** 31);
const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`.replace("-", "−"));
const and = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} and ${l.at(-1)}` : l.join(""));

/** The title page, the map, and the way in and out of battles. */
export function play(root: HTMLElement, store: Store | null): void {
  const saved = loadCampaign(store);
  let c: Campaign | null = saved?.campaign ?? null, battle: Journey | null = saved?.battle ?? null;
  let page: "title" | "pick" | "map" | "battle" = "title", view: View = { at: "news" }, spot: ProvinceId | null = null, note = "", stop: (() => void) | null = null, sure: string | null = null;
  /** Earlier states this turn, for Undo. A battle or a promise can't be undone. */
  let past: Campaign[] = [], /** How things stood before the attack now being mustered, so that turning back costs nothing. Saved too: a tablet may reload the page at any time. */ before: Campaign | null = saved?.before ?? null;
  const you = () => c!.you, keep = () => saveCampaign(store, c && { campaign: c, battle, ...(before && c.fight ? { before } : {}) });

  // ---- Small pieces ----
  /** A price, with the good that has brought it down. */
  const cost = (n: number, by?: ProvinceId) => `<span class="cost">${n} silver${by && source(c!, you(), by) ? goodIcon(by) : ""}</span>`;
  const MAKES: Partial<Record<Job["kind"], ProvinceId>> = { fortify: "northumbria", build: "gwynedd", study: "devon" };
  const part = (name: string, body: string, cls = "") => (body ? `<section class="part ${cls}"><h3>${name}</h3>${body}</section>` : "");
  /** R-300: detail one tap away. What was opened stays open. */
  const folds = new Map<string, boolean>();
  const fold = (key: string, name: string, hint: string, body: string, open = false) => `<details class="fold" data-fold="${key}"${folds.get(key) ?? open ? " open" : ""}><summary><b>${name}</b>${hint ? `<span>${hint}</span>` : ""}</summary><div>${body}</div></details>`;
  /** Numbers to compare at a glance: the figure, then what it is. */
  const tiles = (l: [what: string, value: string | number][]) => `<dl class="tiles">${l.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>`;
  const flag = (o: Owner) => `<i class="flag-of" style="--o:${o === "free" ? "#8c7a4d" : REALMS[o].colour}"></i>`;
  const owner = (o: Owner) => `${flag(o)}${o === "free" ? "Independent" : REALMS[o].name}`;
  const name = (u: Company, of: Owner = you()) => (UNITS[u.type].general && u.type in c!.lords ? lordName(c!, u.type as House) : unitOf(u.type, folkOf(u, of)).name);
  /** R-267: what sets a people's troops apart. */
  const wayOf = (o: Owner) => `<p class="way" style="--o:${o === "free" ? "#8c7a4d" : REALMS[o].colour}"><b>${WAYS[o].name}</b> ${WAYS[o].text}</p>`;
  const figures = (u: Pick<Company, "type" | "arms" | "armour">) => { const n = numbers(u, you()); return `attack ${n.attack} · armour ${n.armour} · speed ${n.speed}`; };
  const stats = (u: Company) => `<p class="key">${figures(u).replace("a", "A")}</p>`;
  const leaders = (a: Army) => and(generals(a.companies).map((h) => UNITS[h].name.replace("Sir ", "").split(" ")[0]));
  const kitWords = (u: Company) => [u.arms && `${KIT[u.arms]} arms`, u.armour && `${KIT[u.armour]} armour`].filter(Boolean).join(", ");
  const meter = (n: number, cls = "") => `<i class="meter ${cls}" style="--v:${Math.min(100, Math.max(0, n))}%"></i>`;
  const roster = (l: Company[], tap = false, on?: number, of: Owner = you()) => (setColours(of), `<ul class="roster" data-us="${of}">${l.map((u) => { const inner = `${company(u.type, "player", u.men, 100, !!UNITS[u.type].general, u.men, folkOf(u, of))}<b>${esc(UNITS[u.type].general ? name(u, of).replace("Sir ", "").replace(/^(\S+)(.*?)(?: (?:the )?([IVX]+|younger))?$/, (_, a, __, n) => (n === "younger" ? `Young ${a}` : a + (n ? ` ${n}` : ""))) : unitOf(u.type, folkOf(u, of)).name.replace(/^(Cross|Long)bowmen/, "$1bows"))}</b><span>${u.men}${kitWords(u) ? ` <em>${"◆".repeat(u.arms)}${"◈".repeat(u.armour)}</em>` : ""}</span>`; return tap ? `<li><button data-company="${u.id}" class="${on === u.id ? "aim" : ""}" aria-label="${esc(`${name(u, of)}, ${u.men} men${kitWords(u) ? `, ${kitWords(u)}` : ""}`)}">${inner}</button></li>` : `<li>${inner}</li>`; }).join("")}</ul>`);
  const men = (l: Company[]) => l.reduce((n, u) => n + u.men, 0);
  const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
  /** How far off winning is. */
  const progress = () => { const mine = citiesOf(c!, you()), angry = mine.filter((p) => c!.cities[p].unrest >= RIOT).map((p) => PROVINCES[p].city);
    return mine.length < TO_WIN || c!.crowned ? `${mine.length} province${mine.length > 1 ? "s" : ""}${c!.crowned ? "" : ` of ${TO_WIN}`}` : `${mine.length} provinces, ${angry.length ? `but ${and(angry)} ${angry.length > 1 ? "riot" : "riots"}` : `held ${c!.hold} of ${seasons(HOLD)}`}`; };
  /** What the marks beside a company mean. */
  const KEY = `<p class="key">◆ better arms · ◈ better armour</p>`;
  /** R-274: what the numbers on the map stand for. */
  const sign = (d: string, fill: string) => `<svg viewBox="-18 -21 36 44" aria-hidden="true"><path d="${d}" fill="${fill}" stroke="#17141f" stroke-width="3" stroke-linejoin="round"/></svg>`;
  const LEGEND = `<ul class="legend"><li>${sign("M-16-19h32v18q0 13-16 21q-16-8-16-21z", "#6b7280")}Companies in an army</li><li>${sign("M-14 16v-19l14-13l14 13v19z", "#fff6df")}Companies of townsfolk who'd fight</li><li><i>▲ ▼</i>Unrest rising, falling</li><li>${goodIcon("york")}A province's good: bright when you have it</li></ul>`;
  const HOW = `<ol class="steps"><li>Tap a city to give it work.</li><li>Tap an army to raise companies, then a lit province to march.</li><li>Tap Realm, then Talk, to trade goods. You can have one partner at a time.</li><li>End the turn. Silver comes in, and the others move.</li></ol><p>March in summer. Winter costs an army men.</p>`;
  const GOAL = `<p>Hold <b>${TO_WIN} of 11 provinces</b> for ${seasons(HOLD)}, none in riot. Or hold the most when ${END_YEAR} ends.</p>`;
  /** Your cities that are calm enough today, and won't be in two turns. */
  const climbing = () => citiesOf(c!, you()).filter((p) => { const x = c!.cities[p], n = unrestChange(c!, p); return n > 0 && x.unrest < RIOT && x.unrest + n < RIOT && x.unrest + 2 * n >= RIOT; });
  /** R-250, R-256, R-284: said wherever a turn might be ended. */
  const alarm = () => { const named = (l: ProvinceId[]) => and(l.map((p) => PROVINCES[p].city)), gone = leaving(c!), soon = brewing(c!), up = climbing(), bare = exposed(c!), say = (what: string, who: string) => `<p class="alarm"><b>${what}</b> ${who}</p>`;
    return (gone.length ? say("Will throw you out this turn:", `${named(gone)}, unless you calm it or send an army.`) : "") + (soon.length ? say("Riot this turn:", named(soon)) : "") + (up.length ? say("Riot in two turns:", and(up.map((p) => `${PROVINCES[p].city} (${signed(unrestChange(c!, p))} a turn)`))) : "") + (bare.length ? say("No army, enemy next door:", named(bare)) : ""); };
  const fort = (x: Campaign["cities"][ProvinceId]) => FORTS[x.fort] + (x.breach ? ", breached" : "");
  const back = (text: string, to: string) => `<button class="back" data-go="${to}">${text}</button>`;
  const ask = (key: string, label: string, small: string, yes: string) => (sure === key ? `<button data-do="stay">No, leave it</button><button data-do="${key}" class="grave">${yes}</button>` : `<button data-sure="${key}">${label}<small>${small}</small></button>`);

  // ---- The side panel ----
  /** R-318: what the others are asking. */
  const offers = () => c!.offers.map((o) => { const sent = (to: RealmId, from: RealmId) => wares(c!, to, from).filter((w) => w.road).map((w) => GOODS[w.p].name.toLowerCase()), n = sent(you(), o.from), theirs = sent(o.from, you());
    return `<div class="item main"><div><b>${o.kind === "league" ? `${REALMS[o.from].name} ${o.from === "anjou" ? "offer" : "offers"} a league` : `${REALMS[o.from].name} ${o.from === "anjou" ? "want" : "wants"} to trade`}</b><p>${o.kind === "league" ? `Together against ${the(foeOf(o.from))}, until they hold fewer than ${BIG} provinces.` : `You get ${n.length ? `${and(n)}, +${n.length * TOLL} silver` : "nothing: no road is open"}. They get ${theirs.length ? `${and(theirs)}, +${theirs.length * TOLL} silver` : "nothing"}.`}</p><div class="orders"><button data-accept="${o.from}">Agree</button><button data-with="${o.from}">Details</button></div></div></div>`; }).join("");
  const the = (r: RealmId) => REALMS[r].name.replace("The", "the"), foeOf = (r: RealmId) => REALM_IDS.find((x) => x !== r && x !== you())!;
  /** R-331: what really happened, on a page of its own, so that nobody takes it for news of this game. */
  const history = () => `<section class="chronicle"><h3>Meanwhile, in real history</h3>${chronicle(c!.turn).map((x) => `<p><time>${esc(x.date)}</time><b>${esc(x.title)}</b> ${esc(x.text)}</p>`).join("")}<p class="kings">${realRulers(c!.turn).map((x) => `<span><b>${x.land}</b> ${esc(x.who)}</span>`).join("")}</p></section>`;
  function news(): string {
    const l = c!.news, big = l.filter((n) => n.big), rest = l.filter((n) => !n.big);
    // Long advice folds away behind its first sentence.
    const told = (n: News) => { const [, first, rest] = /^(.*?[.!?]) (.*)$/s.exec(n.text) ?? [, n.text, ""]; return rest!.split(" ").length < 20 ? `<p>${esc(n.text)}</p>` : `<p>${esc(first!)}</p>${fold(`news ${n.title}`, "What to do", "", `<p>${esc(rest!)}</p>`)}`; };
    const item = (n: News) => `<div class="item${n.big ? " main" : ""}">${n.who ? portrait(n.who as TypeId) : ""}<div><b>${esc(n.title)}</b>${told(n)}</div>${n.at ? `<button data-at="${n.at}" aria-label="Show ${PROVINCES[n.at].city}">Go</button>` : n.with && citiesOf(c!, n.with).length ? `<button data-with="${n.with}">Talk</button>` : ""}</div>`;
    if (!c!.turn && !l.length) return `<h2>${REALMS[you()].ruler}, ${whenOf(c!)}</h2><p>${esc(REALMS[you()].pitch)}</p>
      ${part("How to play", HOW)}${part("How to win", GOAL)}${history()}${part("On the map", LEGEND)}`;
    return `<h2>${cap(whenOf(c!))}: the news</h2>${offers()}${[...big, ...rest].map(item).join("") || `<p>${citiesOf(c!, you()).some((p) => c!.cities[p].unrest >= 50) ? "No news, but not every city is calm. Look at the map." : PROVINCE_IDS.some((p) => { const x = c!.cities[p]; return x.owner === you() && (!!x.siege || (c!.turn > 0 && x.held === 1)); }) ? "Nothing else to tell. That was enough for one season." : isWinter(c!) ? "A quiet summer. They happen." : PROVINCE_IDS.some((p) => c!.cities[p].siege && armyOf(c!, c!.cities[p].siege!.army)?.owner === you()) ? "A quiet winter, except outside the walls." : "A quiet winter. Everybody stayed by the fire."}</p>`}${alarm()}${history()}`;
  }
  function realm(): string {
    const d = c!, mine = citiesOf(d, you()), idle = mine.filter((p) => !d.cities[p].work && !d.cities[p].siege), inc = mine.reduce((n, p) => n + income(d, p), 0);
    const court = HOUSE_IDS.filter((h) => d.lords[h].state === "court" && d.lords[h].owner === you()), held = HOUSE_IDS.filter((h) => d.lords[h].state === "captive" && d.lords[h].holder === you()), lost = HOUSE_IDS.filter((h) => d.lords[h].state === "captive" && d.lords[h].owner === you() && d.lords[h].holder !== you());
    const lord = (h: House, text: string, buttons: string) => `<div class="item">${portrait(h as TypeId)}<div><b>${esc(lordName(d, h))}</b><p>${text}</p><div class="orders">${buttons}</div></div></div>`;
    return `<h2>${flag(you())}${REALMS[you()].name}</h2>
      ${tiles([["Cities pay", `+${inc}`], ...(tolls(d, you()) ? [["Goods bring", `+${tolls(d, you())}`] as [string, string]] : []), ["Wages", `−${wagesOf(d, you())}`], ["Silver a turn", signed(balance(d, you()))]])}${alarm()}${shunned(d, you()) ? `<p class="alarm"><b>${d.league === you() ? "A league against you." : `${BIG} provinces or more.`}</b> Your cities pay a third less.</p>` : ""}
      ${idle.length ? part("Idle cities", `<div class="chips">${idle.map((p) => `<button data-at="${p}" data-tab="work">${PROVINCES[p].city}</button>`).join("")}</div>`) : ""}
      ${part("Armies", `<div class="chips">${d.armies.filter((a) => a.owner === you()).map((a) => `<button data-army="${a.id}">${esc(leaders(a))}<small>${PROVINCES[a.at].city} · ${a.companies.length} of ${MOST}${campOf(a) ? `<br>besieging ${PROVINCES[campOf(a)!].city}` : ""}${generals(a.companies).flatMap((h) => fame(d, h)).map((n) => `<br>${n}`).join("")}</small></button>`).join("") || "<p>You have no army.</p>"}</div>`)}
      ${part("Your court", court.map((h) => lord(h, "Waiting for a command.", `<button data-call="${h}" ${d.silver[you()] < UNITS[h].price ? "disabled" : ""}>Give an army ${cost(UNITS[h].price)}</button>`)).join(""))}
      ${part("Prisoners", held.map((h) => { const o = d.lords[h].owner; return lord(h, `${o === "free" ? "Served nobody" : `Served ${REALMS[o].name}`}. About ${Math.round(oathChance(d, h, you()) * 100)} in 100 to swear to you.`, `<button data-oath="${h}" ${d.lords[h].askedOn === d.turn ? "disabled" : ""}>Ask for an oath${d.lords[h].askedOn === d.turn ? "<small>next turn</small>" : ""}</button>${o !== "free" && o !== you() && citiesOf(d, o).length ? `<button data-ransom="${h}" ${d.silver[o] < RANSOM ? "disabled" : ""}>Ransom<small>${d.silver[o] < RANSOM ? "they can't pay" : `+${RANSOM} silver`}</small></button>` : ""}`); }).join(""))}
      ${part("Held by others", lost.map((h) => lord(h, `Prisoner of ${REALMS[d.lords[h].holder!].name}.`, `<button data-ransom="${h}" ${d.silver[you()] < RANSOM ? "disabled" : ""}>Buy them back ${cost(RANSOM)}</button>`)).join(""))}
      ${part("The others", REALM_IDS.filter((r) => r !== you()).map((r) => { const n = citiesOf(d, r).length, asks = d.offers.find((o) => o.from === r);
        return `<div class="rival"><div><b>${owner(r)}</b><p>${n ? `${size(r)}<br>${terms(r)}` : "Gone from the map."}</p></div>${n ? `<button data-with="${r}"${asks ? ` class="on"` : ""}>Talk${asks ? `<small>${asks.kind === "league" ? "they offer a league" : "they want to trade"}</small>` : ""}</button>` : ""}</div>`; }).join(""))}
      ${goods()}
      ${fold("help", "How to play", "", HOW + GOAL + LEGEND)}
      <div class="orders">${back("News", "news")}<button data-do="title">Title page</button></div>`;
  }
  const size = (r: RealmId) => { const n = citiesOf(c!, r).length, m = realmMight(c!, r) / Math.max(1, realmMight(c!, you())); return `${n} province${n > 1 ? "s" : ""} · ${m > 1.25 ? "stronger than you" : m < 0.8 ? "weaker than you" : "as strong as you"}`; };
  /** How things stand with a rival, in a few words. */
  const terms = (r: RealmId) => { const t = truceLeft(c!, you(), r); return sworn(c!, you(), r) ? `Sworn with you against ${the(c!.league!)}` : [trading(c!, you(), r) && "You trade", t && `Truce until ${whenOf(c!, c!.turn + t)}`].filter(Boolean).join(" · ") || "No agreement"; };
  const ware = (p: ProvinceId, small: string, cls = "") => `<li class="${cls}">${goodIcon(p)}<div><b>${GOODS[p].name}</b> ${GOODS[p].text}${small || remote(p) ? `<small>${[small, remote(p) && `<em class="far">Remote: ${remote(p) === 2 ? "strongest" : "stronger"}</em>`].filter(Boolean).join(" · ")}</small>` : ""}</div></li>`;
  /** R-319: what the realm has, and where the rest is. */
  function goods(): string {
    const d = c!, have = goodsOf(d, you()), got = (p: ProvinceId) => have.find((g) => g.p === p)?.from, lack = PROVINCE_IDS.filter((p) => !got(p));
    return fold("goods", "Goods", `${have.length} of ${PROVINCE_IDS.length}`, `<p class="key">The harder a province is to reach, the stronger its good. That's our rule, not history's.</p><ul class="wares">${have.map(({ p, from }) => ware(p, from === "own" ? PROVINCES[p].city : from === "near" ? `from ${PROVINCES[p].city}, next door` : `from ${the(from)}, by road`)).join("")}${lack.map((p) => { const o = d.cities[p].owner; return ware(p, `${PROVINCES[p].city}, ${o === "free" ? "independent" : o === you() ? "yours, but shut off" : REALMS[o].name}${o !== "free" && o !== you() && trading(d, you(), o) ? `: ${cutBy(d, p, you(), o)}` : ""}`, "cut"); }).join("")}</ul>`);
  }
  /** R-319, R-320: one rival, what trade would bring to both, and what can be agreed. The likeliest choice is along the bottom (R-299). */
  function talk(r: RealmId): string {
    const d = c!, on = trading(d, you(), r), pact = sworn(d, you(), r), bar = tradeBar(d, you(), r), foe = foeOf(r), price = trucePrice(d, you(), r), no = truceBar(d, you(), r), camp = camped(d, you(), r), short = price - d.silver[you()], join = !leagueBar(d, you(), r), would = on ? "" : "'d";
    const list = (to: RealmId, from: RealmId) => { const l = wares(d, to, from), why = [...new Set(l.filter((w) => !w.road).map((w) => cutBy(d, w.p, to, from)))], one = why.length === 1 && l.every((w) => !w.road);
      return `${one ? `<p class="alarm"><b>Nothing gets through:</b> ${why[0]}</p>` : ""}<ul class="wares">${l.map(({ p, road }) => ware(p, road || one ? "" : `Cut off: ${cutBy(d, p, to, from)}`, road ? "" : "cut")).join("")}</ul>`; };
    const open = (to: RealmId, from: RealmId) => { const n = wares(d, to, from).filter((w) => w.road).length; return n ? `${n} good${n > 1 ? "s" : ""}, +${n * TOLL} silver a turn in tolls` : "nothing gets through"; };
    const trade = `<button class="big" data-trade="${r}">Trade<small>free · they won't attack without a season's warning</small></button>`, league = `<button class="big" data-league="${r}">League against ${the(foe)}<small>trade, peace, and both go for them</small></button>`;
    const truce = (cls = "") => `<button class="${cls}" data-truce="${r}" ${short > 0 ? "disabled" : ""}>Truce ${cost(price)}<small>${short > 0 ? `${short} silver short` : `${camp ? `they leave ${PROVINCES[camp].city}, and ` : ""}nobody attacks for ${seasons(TRUCE_TURNS)}`}</small></button>`;
    const main = pact || on ? "" : join ? league : !bar ? trade : no ? "" : truce("big"), line = (what: string, why: string) => `<p><b>${what}</b> ${why}</p>`, quiet = truceLeft(d, you(), r) > 0;
    const rest = pact ? `<p>The league holds until ${the(foe)} ${foe === "anjou" ? "hold" : "holds"} fewer than ${BIG} provinces, or one of you is as big.</p>`
      : on ? ask("end-trade", "End the trade", `peace until next season · no trade for ${seasons(PARTED)}`, `Yes, end it with ${the(r)}`)
      : `${bar ? line("No trade.", bar) : join ? trade.replace(' class="big"', "") : ""}${quiet ? "" : no ? line("No truce.", no) : !bar || join ? truce() : ""}`;
    const envoy = ENVOYS[r][pact ? "sworn" : on ? "friend" : !bar || d.trade.includes(pair(you(), foe)) ? "open" : "cold"], goodsToo = on || !(huge(d, you()) || huge(d, r));
    return `<div class="top"><h2>${owner(r)}</h2></div><p>${size(r)}<br><b>${terms(r)}</b></p><p class="says">“${envoy}”</p>
      ${rest ? `<div class="deals">${rest}</div>` : ""}
      ${goodsToo ? `${part(`They${would} send you`, `${wares(d, you(), r).some((w) => w.road) ? `<p class="key">${cap(open(you(), r))}</p>` : ""}${list(you(), r)}`)}${fold("send", `They${would} get`, open(r, you()).replace(" a turn in tolls", ""), list(r, you()))}` : ""}
      ${fold("treaties", "How agreements work", "", `<p><b>Trade</b> goes by road: through your lands, theirs and independent ones. A siege, a riot or somebody else's land cuts it. Each realm has one partner at a time, and keeps to it for ${seasons(KEPT)} at least. A rival who wants out says so a season before it marches. Attack a partner yourself, and nobody trades with you or sells you a truce for ${seasons(FAITHLESS)}.</p><p><b>A truce</b> costs about half what your cities pay in a turn, more each time, and double when they are at your gates.</p><p><b>${BIG} provinces</b> and merchants stay away: no trade, and cities pay a third less. The other two can swear <b>a league</b>. Each of their cities turns out ${LEAGUE.help} more company of townsfolk, and they march from the next season.</p><p class="key">The goods are real, or close. The league is ours.</p>`)}
      <div class="stay">${main}${back("Back to your realm", "realm")}</div>`;
  }
  const title = (j: { kind: string; what?: string }) => (j.kind === "develop" ? "Develop" : j.kind === "fortify" ? "Fortify" : j.kind === "build" ? BUILDINGS[j.what as BuildingId].name : CRAFTS[j.what as CraftId].name);
  const wareHere = (p: ProvinceId) => { const o = c!.cities[p].owner, s = source(c!, you(), p);
    return `<ul class="wares">${ware(p, s === "own" ? "" : s === "near" ? "you buy it, with two provinces beside it" : s ? `you get it from ${the(s)}` : o === you() ? "shut off by the siege or the riot" : o === "free" ? "sold to whoever holds two provinces beside it" : trading(c!, you(), o) ? cap(cutBy(c!, p, you(), o)) : "you don't have it", s ? "" : "cut")}</ul>`; };
  function city(tab: "city" | "work"): string {
    const p = spot!, x = c!.cities[p], P = PROVINCES[p], own = x.owner === you(), here = armiesAt(c!, p), change = unrestChange(c!, p);
    const head = `<div class="top"><h2>${P.city} <small>${P.name}</small></h2><p class="whose">${owner(x.owner)}</p></div>`;
    if (own && tab === "work") {
      const gain = (f: (k: Campaign["cities"][ProvinceId]) => void) => `+${income(order(c!, (d) => f(d.cities[p])), p) - income(c!, p)} silver a turn`;
      const job = (j: Job) => { const text = j.kind === "develop" ? `${gain((k) => { k.dev++; })}, more people, room for ${x.dev + 2} buildings` : j.kind === "fortify" ? x.breach ? "The walls protect fully again" : `${FORTS[x.fort + 1]}: ${["defenders' armour +1 step", "+1 company of townsfolk", "defenders' armour +1 step", "+1 company of townsfolk"][x.fort]}` : j.kind === "build" ? j.what === "market" ? gain((k) => { k.buildings.push("market"); }) : raising(c!, j.what as BuildingId) : CRAFTS[j.what as CraftId].text;
        const locked = !!j.why && !/^You have/.test(j.why);
        return `<button class="job" data-job="${j.kind}" data-what="${j.what ?? ""}" ${j.why || x.work || x.siege ? "disabled" : ""}><b>${j.kind === "fortify" && x.breach ? "Repair the walls" : title(j)}</b>${locked ? `<span class="locked">${j.why}</span>` : `<span>${cost(j.cost, j.kind === "fortify" && x.breach ? undefined : MAKES[j.kind])} · ${seasons(j.turns)}</span>`}<small>${locked ? `${j.cost} silver, ${seasons(j.turns)}. ` : j.why ? `<b>${j.cost - c!.silver[you()]} silver short.</b> ` : ""}${text}</small></button>`; };
      const l = jobs(c!, p), crafts = l.filter((j) => j.kind === "study"), ready = crafts.some((j) => !j.why || /^You have/.test(j.why)), some = (k: Job["kind"]) => l.filter((j) => (k === "develop" ? ["develop", "fortify"].includes(j.kind) : j.kind === k)).map(job).join("");
      return `${head}${x.siege ? `<p class="prompt">Besieged: ${x.work ? `${title(x.work)} has stopped, with ${seasons(x.work.left)} left` : "nothing new can be started"}.</p>` : x.work ? `<p class="prompt">Busy: ${title(x.work)}, ${seasons(x.work.left)} left.</p>` : ""}${part("The city", some("develop"))}${part("Buildings", some("build"))}${crafts.length ? fold("crafts", "Crafts", ready ? "" : and([...new Set(crafts.map((j) => j.why!.replace(/^Needs/, "needs")))]).replace(/ and needs/, " or"), some("study"), ready) : ""}<div class="stay">${back("Back to the city", "city")}</div>`;
    }
    /* The army with most men fit to fight there is offered first. */ const fit = (m: Army) => men(m.companies) * (1 - (m.at === p ? shutIn(c!, m) : marchLoss(c!, m)));
    const able = own ? relievers(c!, you(), p).sort((m, n) => fit(n) - fit(m)) : [];
    const def = defenders(c!, p), camp = x.siege && armyOf(c!, x.siege.army), siege = camp ? `<p class="note siege">Besieged by ${esc(leaders(camp))} of ${REALMS[camp.owner as RealmId].name.replace("The", "the")} for ${seasons(x.siege!.turns)}.${own ? ` No building, a quarter less silver, and unrest +${siegeUnrest(x)}.${able.length ? "" : c!.armies.some((a) => a.owner === you() && a.acted && (a.at === p || P.near.includes(a.at))) ? " Your army there has marched already. It can break the siege next turn." : " To break the siege, bring an army here or next door."}` : ""}</p>${own && camp.owner !== "free" && !truceBar(c!, you(), camp.owner) ? `<button data-with="${camp.owner}">Talk to ${the(camp.owner)}<small>a truce ends the siege: ${trucePrice(c!, you(), camp.owner)} silver</small></button>` : ""}` : "";
    const all = citiesOf(c!, you()).length, eased = strain(all) - strain(all - 1), bare = own && exposed(c!).includes(p);
    return `${head}<p class="about"><em>${esc(P.note)}</em></p>
      ${tiles([["People", `${Math.round(x.pop)}0,000`], ...(own ? [["Silver a turn", `+${income(c!, p)}`] as [string, string]] : []), ["Development", `${x.dev} of 5`], ["Fortress", fort(x)], ...(own || x.buildings.length ? [["Buildings", `${own ? `${x.buildings.length} of ${x.dev + 1}` : ""}${x.buildings.length ? `${own ? ": " : ""}${x.buildings.map((b) => BUILDINGS[b].name).join(", ")}` : ""}`] as [string, string]] : [])])}${siege}
      ${wareHere(p)}
      ${x.owner === "free" ? "" : part("Unrest", `<p><b>${mood(x.unrest)}</b> · ${Math.round(x.unrest)} of 100${own ? ` · ${change > 0 ? "▲ " : change < 0 ? "▼ " : ""}${change ? signed(change) : "steady,"} a turn`.replace("steady, a turn", "steady") : ""}</p><div>${meter(x.unrest, mood(x.unrest).toLowerCase())}<p class="marks"><span>defiant</span><span>riot</span><span>revolt</span></p></div>${own ? fold("why", "Why", "", `<ul class="effects causes">${unrestCauses(c!, p).sort((m, n) => n[1] - m[1]).map(([why, n]) => `<li class="${n > 0 ? "bad" : "good"}"><b>${signed(n)}</b> ${why}</li>`).join("")}</ul><p class="key">At ${RIOT} it riots and pays nothing. At 100 it throws you out.</p>`, x.unrest >= 50 || (change > 0 && x.unrest + 2 * change >= 50)) : ""}`)}
      ${own ? part("Taxes", `<div class="three">${TAXES.map((t, i) => `<button data-tax="${i}" aria-pressed="${x.tax === i}">${t.name}</button>`).join("")}</div>${x.unrest >= 25 ? `<button data-do="feast" ${x.feast || c!.silver[you()] < feastCost(c!, p) ? "disabled" : ""}>Hold a feast ${cost(feastCost(c!, p), "london")}<small>${x.feast ? "they've just had one" : `unrest −${feastCalm(c!)}, once a turn`}</small></button>` : ""}`) : ""}
      ${own && here.length ? `<div class="chips">${here.map((a) => `<button data-army="${a.id}">${esc(leaders(a))}'s army<small>${a.companies.length} of ${MOST} companies</small></button>`).join("")}</div>` : ""}
      ${fold("defend", "Defenders", `${here.length || !own ? `${def.length} companies` : "townsfolk only"}, ${men(def)} men`, roster(def, false, undefined, x.owner) + (def.some((u) => u.arms || u.armour) ? KEY : ""), !own || bare)}
      ${own ? "" : `<p>${x.owner !== "free" && peace(c!, you(), x.owner) ? (sworn(c!, you(), x.owner) ? "You are sworn to the same league." : `Truce until ${whenOf(c!, c!.turn + truceLeft(c!, you(), x.owner))}.`) : camp?.owner === you() ? camp.acted ? "Your army is camped outside. Next turn, besiege it again or storm it." : "Your army is camped outside. Tap it, then this city, to besiege again or storm." : "To attack, tap your army next door, then this city."}</p>`}${own && all > 1 && !here.length && !x.siege && p !== REALMS[you()].capital ? ask("let-go", "Let this city go", eased > 0 ? `it rules itself · unrest −${eased} a turn in the others` : "it rules itself, and pays you nothing", `Yes, let ${P.city} go`) : ""}
      ${own ? `<div class="stay">${able.length ? `<button class="big" data-relieve="${able[0].id}">Break the siege<small>with ${esc(leaders(able[0]))}'s army${able[0].at === p ? "" : ` from ${PROVINCES[able[0].at].city}`}</small></button>` : ""}<button class="${able.length ? "" : "big"}" data-go="work" ${x.siege ? "disabled" : ""}>${x.siege ? (x.work ? `${title(x.work)}: stopped by the siege, ${seasons(x.work.left)} left` : "No work during a siege") : x.work ? `${title(x.work)}: ${seasons(x.work.left)} left` : "Give the city work"}</button></div>` : ""}`;
  }
  function army(v: View & { at: "army" }): string {
    const a = armyOf(c!, v.id)!, x = c!.cities[a.at], silver = c!.silver[you()], home = x.owner === you(), u = a.companies.find((k) => k.id === v.company), others = armiesAt(c!, a.at, you()).filter((k) => k !== a);
    const names = generals(a.companies).flatMap((h) => fame(c!, h).map((n) => `${UNITS[h].name.replace("Sir ", "").split(" ")[0]}, ${n}`)), wear = Math.round(100 * shutIn(c!, a));
    const head = `<h2>${esc(leaders(a))}'s army <small>${PROVINCES[a.at].city}</small></h2>${names.length ? `<p class="key">${esc(names.join(" · "))}</p>` : ""}${home && x.siege ? `<p class="note siege">Shut in. ${wear ? `They fight with ${wear}% fewer men until the siege ends.` : "At full strength for now."} Slipping away costs ${Math.round(100 * slip(c!, a))}% of their men.</p>` : ""}${(() => { const p = campOf(a), s = p && c!.cities[p].siege!; return p && s ? `<p class="note siege">Besieging ${PROVINCES[p].city}, ${seasons(s.turns)} so far.${s.on === c!.turn ? "" : ` ${s.turns < 3 ? "Besiege it again or storm it" : "Storm it"} this season, or they'll recover.`}</p>` : ""; })()}`;
    if (v.tab === "raise") {
      const l = raises(c!, a.at), full = a.companies.length >= MOST, given = x.raised >= MAX_RAISE;
      return `${head}${full ? "<p class=\"prompt\">Eight companies is a full army.</p>" : given ? `<p class="prompt">${PROVINCES[a.at].city} has no more to give until next turn.</p>` : tiles([["Men each", RAISE_MEN], ["Wages a turn", WAGES], ["Unrest here", "+3"]])}
        ${l.map((t) => { const k = unitOf(t, you()); return `<button class="hire" data-raise="${t}" ${full || given || k.price > silver ? "disabled" : ""}>${(setColours(you()), company(t, "player", 100, 100, false))}<span><b>${k.name}</b> ${cost(k.price)}<small class="figures">${`${UNITS[t].reach === "ranged" || t === "chaplain" ? "Back row" : "Front row"} · ${figures({ type: t, arms: 0, armour: 0 })}`.split(" · ").map((f) => `<span>${f}</span>`).join(" · ")}</small><small>${k.job}</small></span></button>`; }).join("")}
        ${fold("way", WAYS[you()].name, "how your troops fight", `<p>${WAYS[you()].text}</p>`)}${(["barracks", "yard", "stables", "church"] as const).every((b) => x.buildings.includes(b)) ? "" : "<p class=\"key\">Garrisons, archery yards, stables and abbeys add more kinds.</p>"}<div class="stay">${back("Back to the army", "army")}</div>`;
    }
    if (u) {
      const g = !!UNITS[u.type].general, kit = (k: Kit) => { const n = equipCost(c!, you(), u, k); return `<button data-kit="${k}" ${!home || n === null || n > silver || !x.buildings.includes("smithy") ? "disabled" : ""}>${n === null ? `Best ${k}` : `${KIT[u[k] + 1]} ${k} ${cost(n, "severn")}`}<small>${n === null ? "no better exists" : !home || !x.buildings.includes("smithy") ? "needs a smithy" : k === "arms" ? `hits harder, +${keepOf(c!, you())} wages` : `loses fewer men, +${keepOf(c!, you())} wages`}</small></button>`; };
      const all = refillPrice(c!, you(), u), fill = refillPrice(c!, you(), u, silver);
      return `<div class="who">${g ? portrait(u.type) : ""}<div><h2>${esc(name(u))}</h2><p>${u.men} of ${FULL} men${kitWords(u) ? ` · ${kitWords(u)}` : ""}${g ? ` · aged ${Math.floor(c!.lords[u.type as House].age)}` : ""}</p></div></div>
        <p>${unitOf(u.type, you()).job}. ${esc(unitOf(u.type, you()).note)}${g ? ` ${esc(UNITS[u.type].general!.trait)}` : ""}</p>${stats(u)}
        <div class="orders">${kit("arms")}${kit("armour")}${u.men < FULL ? `<button data-do="refill" ${home && !x.siege && !a.spent && fill.men > 0 ? "" : "disabled"}>Refill ${cost(all.cost, "alba")}<small>${home && x.siege ? "not while they're shut in" : a.spent ? "next turn: they've just fought" : home ? `${fill.men} men` : "in your own city"}</small></button>` : ""}
        ${others.map((o) => `<button data-to="${o.id}">Send to ${esc(leaders(o))}<small>${o.companies.length} of ${MOST}${a.acted && !o.acted ? " · then they can't march this turn" : ""}${shutIn(c!, a) > shutIn(c!, o) ? " · then they're as hungry as these" : ""}</small></button>`).join("")}</div>${g ? "" : ask("dismiss", "Send them home", "they'll be gone for good", "Yes, send them home")}${g ? fold("story", "Story", "", `<p><em>${esc(UNITS[u.type].general!.bio)}</em></p>`) : ""}<div class="stay">${back("Back to the army", "army")}</div>`;
    }
    const forge = home && x.buildings.includes("smithy") ? (["armour", "arms"] as const).map((k) => { const l = kitAll(a, k), n = l.reduce((s, i) => s + i.n!, 0); return l.length > 1 ? `<button data-all="${k}" ${n > silver ? "disabled" : ""}>Better ${k} for ${l.length} ${cost(n, "severn")}<small>+${keepOf(c!, you()) * l.filter((i) => !UNITS[i.u.type].general).length} wages</small></button>` : ""; }).join("") : "";
    const hurt = a.companies.filter((k) => k.men < FULL), need = hurt.reduce((n, k) => n + refillPrice(c!, you(), k).cost, 0);
    return `${head}${roster(a.companies, true)}${a.companies.some((k) => k.arms || k.armour) ? KEY : ""}<p class="prompt">${a.acted ? `They've ${campOf(a) ? "pitched camp" : "marched"}, and will be ready next turn.` : "Tap a lit province to march there. Tap a company to improve it."}</p>${a.acted ? alarm() : ""}
      <div class="orders">${home ? `<button data-go="raise">Raise companies<small>${a.companies.length} of ${MOST}</small></button>${hurt.length ? `<button data-do="refill-all" ${silver > 0 && !x.siege && !a.spent ? "" : "disabled"}>Refill all ${cost(need, "alba")}${x.siege ? "<small>not while they're shut in</small>" : a.spent ? "<small>next turn: they've just fought</small>" : ""}</button>` : ""}${forge}` : ""}${others.length ? others.map((o) => `<button data-army="${o.id}">${esc(leaders(o))}'s army<small>also here</small></button>`).join("") : ""}</div>
      <button data-at="${a.at}">Look at ${PROVINCES[a.at].city}</button>${relievers(c!, you(), a.at).includes(a) ? `<div class="stay"><button class="big" data-relieve="${a.id}">Break the siege</button></div>` : ""}`;
  }
  /** The city this army is camped outside. */
  const campOf = (a: Army) => PROVINCE_IDS.find((p) => c!.cities[p].siege?.army === a.id);
  const reach = (a: Army) => (a.acted ? [] : PROVINCES[a.at].near.filter((p) => !peace(c!, you(), c!.cities[p].owner)));
  /** The captains' reckoning for the last campaign and attack asked about: it takes a moment to work out. */
  let hard = false;
  let asked: { c: Campaign; key: string; n: ReturnType<typeof prospects> } | null = null;
  const chance = (id: number, p: ProvinceId) => { const key = `${id} ${p}`; if (asked?.c !== c || asked!.key !== key) asked = { c: c!, key, n: prospects(c!, id, p) }; return asked!.n; };
  /** R-263: everybody's next step of arms or armour. */
  const kitAll = (a: Army, k: Kit) => a.companies.map((u) => ({ u, n: equipCost(c!, you(), u, k) })).filter(({ u, n }) => n !== null && u[k] < (c!.crafts[you()].includes("mail") ? 2 : 1));
  const verdictOf = (odds: number) => (odds >= 0.9 ? "You look much stronger" : odds >= 0.7 ? "You look stronger" : odds >= 0.55 ? "Slightly in your favour" : odds >= 0.45 ? "It looks even" : odds >= 0.3 ? "Slightly against you" : odds >= 0.1 ? "They look stronger" : "They look much stronger");
  /** R-334: the page for attacking a camp outside one of the player's own cities. */
  function tents(v: View & { at: "target" }): string {
    const a = armyOf(c!, v.id)!, p = v.to, k = campAt(c!, you(), p)!, inside = a.at === p, thin = inside ? shutIn(c!, a) : marchLoss(c!, a), city = PROVINCES[p].city, { odds, cost: price } = chance(a.id, p);
    return `<div class="top"><h2>Break the siege of ${city}?</h2><p class="whose">${owner(k.owner)}</p></div>
      <div class="odds ${odds >= 0.65 ? "good" : odds <= 0.35 ? "bad" : ""}"><b>${verdictOf(odds)}</b><table class="versus"><tr><td></td><th>You</th><th>They</th></tr><tr><th>Companies</th><td>${placed(a.companies)}</td><td>${placed(k.companies)}</td></tr><tr><th>Men</th><td>${Math.round(men(a.companies) * (1 - thin))}</td><td>${men(k.companies)}</td></tr></table>${odds >= 0.3 ? `<p>A win costs about <b>${Math.max(10, Math.round(price / 10) * 10)} men</b> for good.</p>` : ""}<small>Captains' guess.</small></div>
      <ul class="effects"><li class="good"><b>In the open</b> no walls and no townsfolk on either side</li><li class="good"><b>If you win</b> the siege is over${inside ? "" : `, and your army moves into ${city}`}</li><li class="bad"><b>If you lose</b> the siege goes on</li>${thin ? `<li class="bad"><b>${inside ? "Shut in" : "Winter"}</b> ${Math.round(thin * 100)}% ${inside ? "fewer of your men are fit to fight" : "of your men lost on the way"}</li>` : ""}</ul>
      ${part("Their camp", roster(k.companies, false, undefined, k.owner) + (k.companies.some((u) => u.arms || u.armour) ? KEY : "") + wayOf(k.owner))}
      <div class="stay pair"><button class="${odds < 0.3 ? "" : "big"}" data-do="relieve">Attack the camp</button>${inside ? "" : `<button data-do="march-in">March into ${city}<small>help hold it, and leave the camp alone</small></button>`}${back("Not now", "army")}</div>`;
  }
  function target(v: View & { at: "target" }): string {
    if (campAt(c!, you(), v.to)) return tents(v);
    const a = armyOf(c!, v.id)!, p = v.to, x = c!.cities[p], guns = engines(c!, you()), cold = marchLoss(c!, a), def = defenders(c!, p, guns), { odds, cost: price } = chance(a.id, p), w = walls(c!, p, guns), done = x.siege?.turns ?? 0, other = !!x.siege && x.siege.army !== a.id, shut = !!c!.cities[a.at].siege, held = citiesOf(c!, you()).length, more = strain(held + 1) - strain(held);
    const risk = stakes(c!, you(), p), camp = stakes(c!, you(), p, true), partner = x.owner !== "free" && trading(c!, you(), x.owner), less = (s: typeof risk) => [and(s.lost.map((g) => GOODS[g].name.toLowerCase())), s.silver && `${s.silver} silver a turn`].filter(Boolean).join(", and ");
    const out = slip(c!, a), ford = fordAt({ at: p, from: a.at, army: a.id, side: "att", seed: 0, rain: false });
    return `<div class="top"><h2>Attack ${PROVINCES[p].city}?</h2><p class="whose">${owner(x.owner)}</p></div>
      <div class="odds ${odds >= 0.65 ? "good" : odds <= 0.35 ? "bad" : ""}"><b>${verdictOf(odds)}</b><table class="versus"><tr><td></td><th>You</th><th>They</th></tr><tr><th>Companies</th><td>${placed(a.companies)}</td><td>${placed(def)}</td></tr><tr><th>Men</th><td>${Math.round(men(a.companies) * (1 - cold) * (1 - out))}</td><td>${men(def)}</td></tr></table>${odds >= 0.3 ? `<p>A win costs about <b>${Math.max(10, Math.round(price / 10) * 10)} men</b> for good.</p>` : ""}<small>Captains' guess, with walls and ground.</small></div>
      <ul class="effects">${partner ? `<li class="bad"><b>Breaks your trade</b> ${less(camp) ? `you lose ${less(camp)}. ` : ""}No trade or truces for ${seasons(FAITHLESS)}, and unrest +${ANGER} in your cities</li>` : less(risk) ? `<li class="bad"><b>Ends your trade</b> you lose ${less(risk)}</li>` : ""}${held + 1 === BIG ? `<li class="bad"><b>${BIG} provinces</b> your cities pay a third less${risk.shun ? ` (−${risk.shun} silver)` : ""}, nobody trades with you, and the others may unite</li>` : ""}${!partner && less(camp) ? `<li class="bad"><b>Besieging it</b> cuts off ${less(camp)}</li>` : ""}${w ? `<li class="bad"><b>${fort(x)}</b> their armour +${w > 1 ? "2 steps" : "1 step"}</li>` : ""}${ford ? `<li class="bad"><b>A river</b> charges 30% weaker at the ford</li>` : ""}${guns && x.fort ? `<li class="good"><b>Siege engines</b> their walls −1 step</li>` : ""}${hunger(c!, x) ? `<li class="good"><b>Besieged ${seasons(hunger(c!, x))}</b> fewer men, weaker walls</li>` : ""}${out ? `<li class="bad"><b>Breaking out</b> ${Math.round(out * 100)}% of your men lost getting past the camp</li>` : ""}${cold ? `<li class="bad"><b>Winter</b> ${Math.round(cold * 100)}% of your men lost on the way. Rain is likelier, and weakens bows</li>` : ""}${more ? `<li class="bad"><b>One more city to watch</b> unrest +${more} a turn in all</li>` : ""}${gain(c!, you(), p) ? `<li class="good"><b>Wins you ${GOODS[p].name.toLowerCase()}</b> ${GOODS[p].text}</li>` : ""}</ul>
      ${part("Defenders", roster(def, false, undefined, x.owner) + (def.some((u) => u.arms || u.armour) ? KEY : "") + wayOf(x.owner))}
      <div class="stay pair"><button class="${odds < 0.3 ? "" : "big"}" data-do="attack">Attack</button>
      <button data-do="besiege" ${done >= 3 || other || shut || a.companies.length < RING ? "disabled" : ""}>Besiege for a season<small>${shut ? "your own army is shut in" : a.companies.length < RING ? `it takes ${RING} companies` : other ? "another army is camped there" : done >= 3 ? "they have nothing left to starve" : `they lose 15%${walls(c!, p) ? " and a step of wall" : ""}, you ${Math.round(siegeLoss(c!, a) * 100)}%`}</small></button>${back("Not now", "army")}</div>`;
  }
  const panel = () => (view.at === "news" ? news() : view.at === "realm" ? realm() : view.at === "talk" ? talk(view.with) : view.at === "city" && spot ? city(view.tab) : view.at === "army" && armyOf(c!, view.id) ? army(view) : view.at === "target" && armyOf(c!, view.id) ? target(view) : realm());

  // ---- Pages ----
  const BECKET = `On 29 December ${END_YEAR} four knights kill Archbishop Becket in his own cathedral. The kings of Europe talk of nothing else, and this story stops here.`;
  const ENDS = { win: ["The island is yours", "Your banner flies from one end of it to the other, and the rest have stopped arguing."], loss: ["The last gate opens", "You have no city left. Somebody else will finish the story."], "judged-win": ["They all come to your table", `${BECKET} Nobody holds more than you do, and everybody knows it.`], "judged-loss": ["Somebody else sits at the head", `${BECKET} Another realm holds more than yours. You still have your own hearth.`] };
  function over(): string {
    const [h, t] = ENDS[c!.over!], who = HOUSE_IDS.filter((x) => c!.lords[x].owner === you() && c!.lords[x].state !== "away");
    return `<main class="page${/win/.test(c!.over!) ? " won" : ""}"><h1>${h}</h1><p>${t}</p><div class="heads">${who.map((x) => portrait(x as TypeId)).join("")}</div>
      <p>${REALMS[you()].name}, ${whenOf(c!)}: ${citiesOf(c!, you()).length} province${citiesOf(c!, you()).length === 1 ? "" : "s"}, battles won ${c!.won}, lost ${c!.lost}.${who.length ? ` At your side at the end: ${esc(and(who.map((x) => lordName(c!, x))))}.` : ""}</p>
      ${part("Who holds what", REALM_IDS.map((r) => `<p>${owner(r)}: ${citiesOf(c!, r).map((p) => PROVINCES[p].city).join(", ") || "nothing"}</p>`).join(""))}${c!.over === "win" ? `<button class="big" data-do="play-on">Play on to ${END_YEAR}<small>Your win stands.</small></button>` : ""}<button class="${c!.over === "win" ? "" : "big"}" data-do="pick">Play another campaign</button><button data-do="title">Title page</button></main>`;
  }
  function screen(): string {
    const d = c!, a = view.at === "army" || view.at === "target" ? armyOf(d, view.id) : undefined, mine = d.armies.filter((x) => x.owner === you());
    return `<main class="realm"><header><div><h1>${cap(whenOf(d))}</h1><span>${REALMS[you()].name}${d.hard ? " (Hard)" : ""} · ${progress()}</span></div>
        <nav><span class="purse">${d.silver[you()]} silver <small>${signed(balance(d, you()))}</small></span>${past.length ? `<button data-do="undo">Undo</button>` : ""}<button data-go="realm">Realm</button><button class="end" data-do="end">End turn</button></nav></header>
      <section class="island">${map({ cities: Object.fromEntries(PROVINCE_IDS.map((p) => { const x = d.cities[p]; return [p, { owner: x.owner, fort: x.fort, mood: mood(x.unrest), trend: x.owner === you() ? Math.sign(unrestChange(d, p)) : 0, siege: x.siege ? armyOf(d, x.siege.army)?.owner ?? null : null, folk: x.owner === you() ? 0 : militia(d, p).length }]; })) as never, winter: isWinter(d), goods: goodsOf(d, you()).map((g) => g.p), trade: REALM_IDS.filter((r) => trading(d, you(), r)).flatMap((r) => [...wares(d, you(), r), ...wares(d, r, you())].flatMap((w) => (w.road && w.road.length > 1 ? [w.road] : []))), chosen: view.at === "target" ? view.to : view.at === "city" ? spot : null, army: a?.id ?? null, reach: a && view.at === "army" ? reach(a) : [],
        tokens: d.armies.map((x) => ({ id: x.id, owner: x.owner, at: x.at, size: x.companies.length, spent: x.owner === you() && x.acted, mine: x.owner === you() })) })}</section>
      <aside aria-live="polite">${note ? `<p class="note" role="status">${esc(note)}</p>` : ""}${sure === "end" ? `<h2>End the turn?</h2>${loose(mine)}<div class="stay"><button class="big" data-do="end">End the turn</button><button data-do="stay">Not yet</button></div>` : `<div class="flow">${panel()}</div>`}</aside></main>`;
  }
  /** What is still undone this turn, each with the way to see to it. Empty when nothing is. */
  function loose(mine = c!.armies.filter((x) => x.owner === you())): string {
    const idle = citiesOf(c!, you()).filter((p) => !c!.cities[p].work && !c!.cities[p].siege && jobs(c!, p).some((j) => !j.why && (j.kind !== "fortify" || c!.cities[p].breach))), poor = c!.silver[you()] + balance(c!, you()) < 0;
    const angry = brewing(c!), n = citiesOf(c!, you()).length;
    // Only what would still help, and hasn't been done.
    const cure = (p: ProvinceId) => {
      const x = c!.cities[p], over = x.unrest + unrestChange(c!, p) - RIOT;
      const all: [string, number][] = ([["a feast", !x.feast && c!.silver[you()] >= feastCost(c!, p) ? feastCalm(c!) : 0], ["low taxes", TAXES[x.tax].unrest - TAXES[0].unrest], ...mine.filter((m) => !m.acted && m.at !== p && !x.siege && !c!.cities[m.at].siege && PROVINCES[m.at].near.includes(p) && generals(m.companies).length).map((m) => [`${leaders(m)}'s army from ${PROVINCES[m.at].city}`, unrestChange(c!, p) - unrestChange(order(c!, (d) => march(d, you(), m.id, p)), p)] as [string, number]), ["letting another city go", n > 1 ? strain(n) - strain(n - 1) : 0]] as [string, number][]).filter(([, by]) => by > 0);
      const enough = all.filter(([, by]) => by > over).map(([w]) => w);
      return enough.length ? `${cap(enough.length > 1 ? `${enough.slice(0, -1).join(", ")} or ${enough.at(-1)}` : enough[0])} would stop it.` : all.reduce((k, [, by]) => k + by, 0) > over ? `It would take ${and(all.map(([w]) => w))} together.` : "Nothing will stop it now.";
    };
    const bare = REALM_IDS.some((r) => r !== you() && c!.turn > 0 && c!.truce[pair(r, you())] === c!.turn) ? exposed(c!) : [];
    const todo = (what: string, text: string, p?: ProvinceId) => `<div class="item"><div><b>${esc(what)}</b><p>${esc(text)}</p></div>${p ? `<button data-at="${p}" aria-label="Show ${PROVINCES[p].city}">Go</button>` : ""}</div>`;
    return leaving(c!).map((p) => todo(`${PROVINCES[p].city} will throw you out`, "Send an army there, or calm it.", p)).join("") + angry.map((p) => todo(`${PROVINCES[p].city} will riot`, `${cure(p)}${c!.hold && !c!.crowned ? " A riot breaks your count." : ""}`, p)).join("")
      + (bare.length ? todo(`No army in ${and(bare.map((p) => PROVINCES[p].city))}`, "Your truce is over.") : "") + (poor ? todo("You can't pay the army", "Men will leave. Send a company home, or raise taxes.") : "") + (mine.length ? "" : todo("You have no army", "Give one to a general at your court."))
      + (idle.length ? part("Idle cities", `<div class="chips">${idle.map((p) => `<button data-at="${p}" data-tab="work">${PROVINCES[p].city}</button>`).join("")}</div>`) : "");
  }
  const front = () => `<main class="page title"><h1>Hearth & Banner</h1><div class="heads">${(["aldith", "wymond", "hild", "duncan", "mabel", "cadell"] as TypeId[]).map(portrait).join("")}</div><p>Britain, 1138 to ${END_YEAR}. Three crowns, one island, and nobody willing to share it.</p>
    ${c && (!c.over || c.over === "win") ? `<button class="big" data-do="resume">${c.over ? "Back to your victory" : "Continue"}: ${REALMS[you()].name}, ${whenOf(c)}</button>` : ""}<button class="${c && (!c.over || c.over === "win") ? "" : "big"}" data-do="pick">New campaign<small>Cities, armies and thirty-two years of trouble</small></button><button data-do="single">Single battles<small>Five set battles, from 1138 to 1464</small></button></main>`;
  const WHO: Record<RealmId, string> = { england: "Foot knights hold the line, and companies side by side are hard to hurt.", scotland: "The first blow hits hardest. Galwegians charge without armour.", anjou: "Special moves are ready sooner. Gwent bows pick off one company at a time." };
  const pick = () => `<main class="page title pick"><div class="choose"><h1>Who are you?</h1><div class="three two" role="group" aria-label="Difficulty"><button data-do="normal" aria-pressed="${!hard}">Normal</button><button data-do="hard" aria-pressed="${hard}">Hard</button></div></div>${hard ? `<p>Your armies and feasts calm a city less, and the other realms earn a quarter more.</p>` : ""}${c && !c.over ? `<p>Starting again ends your campaign as ${REALMS[you()].name} in the ${whenOf(c).replace(" ", " of ")}.</p>` : ""}${REALM_IDS.map((r) => { const l = HOUSE_IDS.filter((h) => HOUSE_START[h] === r); return `<button class="side" data-side="${r}" style="--o:${REALMS[r].colour}"><span class="heads">${l.map((h) => portrait(h as TypeId)).join("")}</span><span><b>${REALMS[r].name}</b><small>${REALMS[r].pitch}</small><small><b class="fights">${WAYS[r].name}.</b> ${WHO[r]}</small><small>${and(l.map((h) => UNITS[h].name))} · ${PROVINCE_IDS.filter((p) => PROVINCES[p].owner === r).map((p) => PROVINCES[p].city).join(", ")}</small></span></button>`; }).join("")}<button data-do="title">Back</button></main>`;

  function draw() {
    if (stop) { stop(); stop = null; }
    if (page === "battle") return;
    setEra(0);
    const old = root.querySelector("aside"), top = old?.scrollTop ?? 0, was = old?.dataset.view, now = JSON.stringify([view, spot]);
    root.innerHTML = page === "title" ? front() : page === "pick" ? pick() : c!.over ? over() : screen();
    if (page === "map") for (const e of root.querySelectorAll(".hire small, .flow p")) e.innerHTML = e.innerHTML.replace("axes and bills", "axes");
    const side = root.querySelector("aside"); if (side) { /* R-299: the choices sit under everything else, whichever way up. */ const stay = side.querySelector(".flow > .stay"); if (stay) side.append(stay); side.dataset.view = now; if (was === now) side.scrollTop = top; }
  }
  /** Hands the screen to the battle, and takes it back after. */
  function fight() {
    page = "battle"; past = [];
    const host = () => { const el = document.createElement("div"); el.className = "host"; root.replaceChildren(el); return el; };
    const leave = c!.fight!.side === "att" ? () => { const free = before; before = null; c = free ?? order(c!, callOff); battle = null; settled(free ? "They come back without a fight, and can still march." : "They come back without a fight, and are done for this turn."); } : () => { c = order(c!, yieldCity); battle = null; settled(""); };
    const done = (j: Journey) => { before = null; c = order(c!, (d) => finish(d, j)); battle = null; settled(""); };
    const go = (j: Journey) => { battle = j; keep(); stop?.(); stop = mount(host(), store, { battle: j, keep: (n) => { battle = n; keep(); }, done, leave, leaving: c!.fight!.side === "att" ? "Turn back" : c!.fight!.camp !== undefined ? "Lift the siege" : "Yield the city", sure: c!.fight!.side === "att" ? undefined : c!.fight!.camp !== undefined ? `Your army loses ${Math.round(CHASED * 100)}% of its men getting away, and the siege of ${PROVINCES[c!.fight!.at].city} is over.` : `${PROVINCES[c!.fight!.at].city} will be theirs. This can't be undone.${armiesAt(c!, c!.fight!.at, you()).length ? " The army inside gets away whole, if you have a city next door." : ""}` }); };
    const muster = () => { const j = fightJourney(c!); if (c!.fight!.side === "def") j.custom!.hope = holding(c!); return j; };
    try { go(battle ?? muster()); } catch { go(muster()); }
  }
  function settled(text: string) {
    note = text; view = { at: text ? "realm" : "news" }; spot = null; page = "map"; keep();
    if (c!.fight) return fight();
    draw();
  }
  function single() { page = "battle"; const el = document.createElement("div"); el.className = "host"; root.replaceChildren(el); stop = mount(el, store, { leave: () => { page = "title"; draw(); } }); }

  /** One order. A refusal is shown, and changes nothing. */
  function give(f: (d: Campaign) => void, undo = true) {
    try { const next = order(c!, f); past = undo ? [...past, c!].slice(-20) : []; c = next; keep(); } catch (e) { note = (e as Error).message; }
  }
  function tap(d: DOMStringMap) {
    note = ""; const wanted = sure; sure = null; const r = c?.you as RealmId, sel = view.at === "army" || view.at === "target" ? view.id : null;
    if (d.side) { c = newCampaign(newSeed(), d.side as RealmId, hard); battle = null; past = []; page = "map"; view = { at: "news" }; spot = null; keep(); }
    else if (d.sure) sure = d.sure;
    else if (d.relieve) { const id = Number(d.relieve); view = { at: "target", id, to: view.at === "city" ? spot! : armyOf(c!, id)!.at }; }
    else if (d.army) { const id = Number(d.army); view = view.at === "army" && view.id === id && !view.company && view.tab === "army" ? { at: "realm" } : { at: "army", id, tab: "army" }; spot = null; }
    else if (d.at) {
      const p = d.at as ProvinceId, a = sel === null ? undefined : armyOf(c!, sel);
      if (a && p !== a.at && !d.tab && reach(a).includes(p)) {
        if (relievers(c!, r, p).includes(a)) view = { at: "target", id: a.id, to: p };
        else if (c!.cities[p].owner === r) { give((x) => march(x, r, a.id, p)); view = { at: "army", id: a.id, tab: "army" }; }
        else view = { at: "target", id: a.id, to: p };
      } else { spot = p; view = { at: "city", tab: d.tab === "work" ? "work" : "city" }; }
    } else if (d.go) view = d.go === "city" || d.go === "work" ? { at: "city", tab: d.go } : d.go === "army" || d.go === "raise" ? { at: "army", id: sel!, tab: d.go } : { at: d.go as "realm" };
    else if (d.tax) give((x) => setTax(x, r, spot!, Number(d.tax) as 0));
    else if (d.job) { give((x) => startWork(x, r, spot!, d.job as Job["kind"], (d.what || undefined) as Job["what"])); if (!note) view = { at: "city", tab: "city" }; }
    else if (d.company) { const id = Number(d.company); view = { at: "army", id: sel!, tab: "army", company: id }; }
    else if (d.raise) give((x) => raise(x, r, sel!, d.raise as TypeId));
    else if (d.kit) give((x) => equip(x, r, sel!, (view as { company: number }).company, d.kit as Kit));
    else if (d.all) give((x) => { for (const { u } of kitAll(armyOf(c!, sel!)!, d.all as Kit)) equip(x, r, sel!, u.id, d.all as Kit); });
    else if (d.to) { const id = (view as { company: number }).company; give((x) => transfer(x, r, sel!, id, Number(d.to))); if (!note) view = armyOf(c!, sel!) ? { at: "army", id: sel!, tab: "army" } : { at: "army", id: Number(d.to), tab: "army" }; }
    else if (d.call) { give((x) => callUp(x, r, d.call as House, seat(x, r)!)); if (!note) view = { at: "army", id: c!.armies.at(-1)!.id, tab: "army" }; }
    else if (d.oath) { let yes = false; give((x) => { yes = askOath(x, r, d.oath as House); }, false); note = yes ? `${lordName(c!, d.oath as House)} swears to you: “${OATH[d.oath as House]}”` : "“No,” they say. “Ask me again next season.”"; }
    else if (d.ransom) give((x) => ransom(x, d.ransom as House));
    else if (d.with) view = { at: "talk", with: d.with as RealmId };
    else if (d.trade) { const o = d.trade as RealmId; give((x) => shake(x, r, o)); if (!note) note = `You trade with ${the(o)} now. They won't attack without a season's warning.`; }
    else if (d.league) { const o = d.league as RealmId; give((x) => swear(x, r, o)); if (!note) note = `You and ${the(o)} are sworn against ${the(foeOf(o))}.`; }
    else if (d.accept) { const o = d.accept as RealmId, kind = c!.offers.find((k) => k.from === o)?.kind; give((x) => (kind === "league" ? swear : shake)(x, r, o)); if (!note) note = kind === "league" ? `You and ${the(o)} are sworn against ${the(foeOf(o))}.` : `You trade with ${the(o)} now.`; }
    else if (d.truce) give((x) => buyTruce(x, r, d.truce as RealmId));
    else switch (d.do) {
      case "title": page = "title"; break;
      case "pick": page = "pick"; break;
      case "normal": hard = false; break;
      case "hard": hard = true; break;
      case "single": return single();
      case "resume": page = "map"; view = { at: "news" }; if (c!.fight && !c!.over) return fight(); break;
      case "undo": { const was = sel === null ? null : armyOf(c!, sel)?.at; c = past.at(-1)!; past = past.slice(0, -1); keep(); if (sel !== null && !armyOf(c, sel)) view = { at: "realm" }; if (view.at === "army") view = { at: "army", id: view.id, tab: view.tab }; else if (view.at === "target") view = { at: "army", id: view.id, tab: "army" }; /* A march taken back leaves nobody chosen, or the next tap would march them again. */ if (sel !== null && armyOf(c, sel)?.at !== was) view = { at: "realm" }; break; }
      case "stay": break;
      case "end-trade": { const o = (view as { with: RealmId }).with; give((x) => endTrade(x, r, o)); if (!note) note = "The trade is over, and nobody has been robbed."; break; }
      case "feast": give((x) => feast(x, r, spot!)); break;
      case "play-on": c = order(c!, playOn); past = []; view = { at: "realm" }; keep(); break;
      case "refill": give((x) => refillOne(x, r, sel!, (view as { company: number }).company)); break;
      case "refill-all": give((x) => { for (const u of [...armyOf(x, sel!)!.companies].sort((m, n) => m.men - n.men)) if (u.men < FULL && refillPrice(x, r, u, x.silver[r]).men > 0) refillOne(x, r, sel!, u.id); }); break;
      case "let-go": { const p = spot!; give((x) => letGo(x, r, p)); if (c!.cities[p].owner === "free") note = `${PROVINCES[p].city} looks after itself now.`; break; }
      case "dismiss": give((x) => dismiss(x, r, sel!, (view as { company: number }).company)); view = { at: "army", id: sel!, tab: "army" }; break;
      case "attack": { const to = (view as { to: ProvinceId }).to; before = c; give((x) => { x.news = []; march(x, r, sel!, to); }, false); if (c!.fight) return fight(); break; }
      case "relieve": { const to = (view as { to: ProvinceId }).to; before = c; give((x) => { x.news = []; relieve(x, r, sel!, to); }, false); if (c!.fight) return fight(); break; }
      case "march-in": { const to = (view as { to: ProvinceId }).to; give((x) => march(x, r, sel!, to)); view = { at: "army", id: sel!, tab: "army" }; break; }
      case "besiege": { const to = (view as { to: ProvinceId }).to; give((x) => besiege(x, r, sel!, to)); if (!note) { note = `The siege of ${PROVINCES[to].city} begins. Come back next turn, or they'll recover.`; view = { at: "army", id: sel!, tab: "army" }; } break; }
      case "end":
        if (wanted !== "end" && loose()) { sure = "end"; break; }
        give(endTurn, false); return settled("");
    }
    draw();
  }
  root.addEventListener("click", (e) => {
    // A tap that has already changed the page isn't a tap on the new one.
    if (page === "battle" || !root.contains(e.target as Node)) return;
    const sum = (e.target as Element).closest("summary"); if (sum) { const d = sum.parentElement as HTMLDetailsElement; folds.set(d.dataset.fold!, !d.open); return; }
    const el = (e.target as Element).closest<HTMLElement>("button, [data-army], [data-at]");
    if (el && !(el as HTMLButtonElement).disabled) tap(el.dataset);
  });
  root.addEventListener("keydown", (e) => {
    const el = e.target as HTMLElement;
    if (page !== "battle" && ["Enter", " "].includes(e.key) && el.getAttribute("role") === "button") { e.preventDefault(); tap(el.dataset); }
  });
  try { draw(); } catch { c = null; battle = null; page = "title"; draw(); }
}
