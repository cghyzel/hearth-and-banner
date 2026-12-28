import { goodIcon } from "../art/goods";
import { map } from "../art/map";
import { company, portrait, setColours, setEra } from "../art/figures";
import { DRILL, STAR } from "../core/battle";
import { RELEASES } from "../changes";
import { canInstall, install, installed, listen, pack, steps, unpack } from "./install";
import { camping, campLoss, draws, fleeTo, inTheWay, REAL, newIn, putAway, journalOf, write, yearOf, NOTE, type Entry, appoint, recall, decide, governorOf, governors, governing, wage, armyName, court, joined, joining, keeperIn, garrison, loyal, offerOf, supplies, refund, stopWork, sendHome, upkeep, watch, breakers, drilled, hire, join, joinBar, LEARNT, muster, raisePrice, rank, rest, shortName, split, toNextStar, campAt, relieve, relievers, CHASED, RING, WHOLE, ringers, siegeUnrest, hunger, starved, together, tooFew, reinforce, reinforceBar, pair, prospects, penned, leaving, shutIn, holding, placed, raising, FULL, MOST, armiesAt, armyOf, askOath, balance, besiege, buyTruce, callOff, callUp, citiesOf, dismiss, endTurn, equip, equipCost, feast, feastCost, fightJourney, fordAt, finish, generals, income, jobs, lordName, march,
  mood, newCampaign, oathChance, order, playOn, raise, raises, ransom, realmMight, refillOne, refillPrice, setTax, startWork, transfer, truceLeft, unrestCauses, unrestChange, wagesOf, walls, whenOf, isWinter, engines, marchLoss, siegeLoss, fame, yieldCity, letGo, exposed, brewing, militia, strain, MAX_RAISE, RAISE_MEN, GENERAL_MEN, RANSOM, feastCalm, RIOT, TRUCE_TURNS, trucePrice, truceBar, camped, keepOf,
  type Army, type Campaign, type Job, type News } from "../core/campaign";
import { numbers, type Company, type Journey, type Kit } from "../core/journey";
import { ANGER, ANSWERS, BIG, FIRST_MAP, MAP, MAPS, folkIn, many, useMap, type GoodKind, DILEMMAS, GOVERNOR, BUILDINGS, type AnswerId, DEVELOP, COMING, TALENTS, TOLL_OF_WAR, CRAFTS, ENVOYS, FAITHLESS, GOODS, LEAGUE, TOLL, START_YEAR, END_YEAR, chronicle, realRulers, FORTS, HOLD, PARTED, HOUSES, KEPT, HOUSE_IDS, PROVINCES, PROVINCE_IDS, REALMS, REALM_IDS, TAXES, TO_WIN, seasons, type BuildingId, type CraftId, type House, type Owner, type ProvinceId, type RealmId } from "../data/realm";
import { KIT, UNITS, WAYS, rename, unitOf, folkOf, type TypeId } from "../data/units";
import { big as huge, cutBy, endTrade, shunBy, shunned, stakes, gain, goodsOf, leagueBar, peace, sign as shake, source, swear, sworn, worth, tolls, tradeBar, trading, wares } from "../core/trade";
import { loadCampaign, loadPrefs, saveCampaign, savePrefs, type Store } from "../storage";
import { REALM_CLIPS, player, type Clip } from "./sounds";
import { mount } from "./app";

type View = { at: "realm" } | { at: "journal" } | { at: "talk"; with: RealmId } | { at: "news" } | { at: "city"; tab: "city" | "work" | "muster" | "govern"; /** R-379: the army that was chosen when this city was tapped. */ march?: number } | { at: "army"; id: number; tab: "army" | "raise" | "split"; company?: number } | { at: "target"; id: number; to: ProvinceId };
const kind = (t: TypeId, o?: string | null) => unitOf(t, o && folkIn(o));
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const newSeed = () => Math.floor(Math.random() * 2 ** 31);
const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`.replace("-", "−"));
const and = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} and ${l.at(-1)}` : l.join(""));

/** The title page, the map, and the way in and out of battles. */
export function play(root: HTMLElement, store: Store | null): void {
  const saved = loadCampaign(store);
  let c: Campaign | null = saved?.campaign ?? null, battle: Journey | null = saved?.battle ?? null;
  let page: "title" | "changes" | "install" | "story" | "pick" | "map" | "battle" = "title", view: View = { at: "news" }, spot: ProvinceId | null = null, note = "", stop: (() => void) | null = null, sure: string | null = null, copied = "";
  /** Earlier states this turn, for Undo. A battle or a promise can't be undone. */
  let past: Campaign[] = [], /** How things stood before the attack now being mustered, so that turning back costs nothing. Saved too: a tablet may reload the page at any time. */ before: Campaign | null = saved?.before ?? null;
  const you = () => c!.you, keep = () => saveCampaign(store, c && { campaign: c, battle, ...(before && c.fight ? { before } : {}) });

  // ---- Sound (R-371) ----
  const audio = player(REALM_CLIPS), noise = () => { const on = loadPrefs(store).sound; return `<button data-do="sound" aria-pressed="${on}">Sound: ${on ? "on" : "off"}</button>`; };
  const ring = (clip: Clip) => void audio.wake().then(() => { if (loadPrefs(store).sound) audio.play([{ clip, at: 0 }]); });
  /** The battle screen has the same button, so the choice is read afresh each time. */
  function hear() {
    const p = loadPrefs(store); p.sound = !p.sound; savePrefs(store, p);
    root.querySelectorAll("[data-do=sound]").forEach((e) => { e.outerHTML = noise(); }); root.querySelector<HTMLElement>("[data-do=sound]")?.focus();
    if (p.sound) ring("turn"); else audio.hush();
  }
  /** What an order sounds like, from what it changed. Undo and refusals change nothing worth hearing. */
  function heard(was: Campaign | null, d: DOMStringMap): Clip | null {
    if (!was || !c || c === was || d.side || d.do === "undo") return null;
    if (d.do === "end") return "turn";
    if ((c.fight && !was.fight) || c.armies.some((a) => { const b = was.armies.find((k) => k.id === a.id); return a.owner === you() && b && (b.at !== a.at || b.base !== a.base); })) return "march";
    return PROVINCE_IDS.some((p) => { const w = c!.cities[p].work; return w && w.kind !== "study" && !was.cities[p].work; }) ? "build" : null;
  }
  function press(d: DOMStringMap) {
    if (d.do === "sound") return hear();
    if (loadPrefs(store).sound) void audio.wake();
    const was = c; tap(d); const clip = heard(was, d); if (clip && loadPrefs(store).sound) ring(clip);
  }

  // ---- Small pieces ----
  /** A price, with the good that has brought it down. */
  const cost = (n: number, by?: GoodKind) => `<span class="cost">${n} silver${by && worth(c!, you(), by) ? goodIcon(by) : ""}</span>`;
  const MAKES: Partial<Record<Job["kind"], GoodKind>> = { fortify: "lead", build: "oak", study: "tin" };
  const part = (name: string, body: string, cls = "") => (body ? `<section class="part ${cls}"><h3>${name}</h3>${body}</section>` : "");
  /** R-300: detail one tap away. What was opened stays open. */
  const folds = new Map<string, boolean>();
  const fold = (key: string, name: string, hint: string, body: string, open = false) => `<details class="fold" data-fold="${key}"${folds.get(key) ?? open ? " open" : ""}><summary><b>${name}</b>${hint ? `<span>${hint}</span>` : ""}</summary><div>${body}</div></details>`;
  /** Numbers to compare at a glance: the figure, then what it is. */
  const tiles = (l: [what: string, value: string | number][]) => `<dl class="tiles">${l.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>`;
  const flag = (o: Owner) => `<i class="flag-of" style="--o:${o === "free" ? "#8c7a4d" : REALMS[o].colour}"></i>`;
  const owner = (o: Owner) => `${flag(o)}${o === "free" ? "Independent" : REALMS[o].name}`;
  const name = (u: Company, of: Owner = you()) => (UNITS[u.type].general && u.type in c!.lords ? lordName(c!, u.type as House) : kind(u.type, folkOf(u, folkIn(of))).name);
  /** R-267: what sets a people's troops apart. */
  const wayOf = (o: Owner) => `<p class="way" style="--o:${o === "free" ? "#8c7a4d" : REALMS[o].colour}"><b>${WAYS[folkIn(o)].name}</b> Their companies ${WAYS[folkIn(o)].side}.</p>`;
  const figures = (u: Pick<Company, "type" | "arms" | "armour">) => { const n = numbers(u, folkIn(you())); return `attack ${n.attack} · armour ${n.armour} · speed ${n.speed}`; };
  const stats = (u: Company) => `<p class="key">${figures(u).replace("a", "A")}</p>`;
  /** R-342 */
  const leaders = (a: Army) => armyName(c!, a).name, the1 = (a: Army) => armyName(c!, a).the;
  const stars = (n: number) => (n ? ` <em class="stars" aria-label="${n} star${n > 1 ? "s" : ""}">${"★".repeat(n)}</em>` : ""), starsOf = (u: Company) => (u.type in c!.lords ? rank(c!, u.type as House) : drilled(u));
  /** R-344: what a general costs, and what they are good for. */
  const pays = (h: House) => `${UNITS[h].general!.wage} a turn`, good = (h: House) => `<b>${TALENTS[HOUSES[h].talent].name}.</b> ${TALENTS[HOUSES[h].talent].text}`;
  const hireCards = (attr: string, p: ProvinceId, a?: Army) => { const x = c!.cities[p], silver = c!.silver[you()], full = !!a && a.companies.length >= MOST, given = x.raised >= MAX_RAISE;
    // R-380: what one more company really does to the silver: its wages, a new army's supplies, and people who no longer pay.
    const more = order(c!, (d) => { d.cities[p].pop--; const u = { id: -1, type: "spearmen" as TypeId, men: RAISE_MEN, arms: 0 as const, armour: 0 as const }; if (a) armyOf(d, a.id)!.companies.push(u); else d.armies.push({ id: -1, owner: you(), at: p, acted: false, companies: [u] }); }), need = x.dev < 5 ? DEVELOP.people[x.dev] : 0, stunts = Math.round(x.pop) >= need && Math.round(x.pop - 1) < need;
    return `${full ? "<p class=\"prompt\">Eight companies is a full army.</p>" : given ? `<p class="prompt">${PROVINCES[p].city} has no more to give until next turn.</p>` : tiles([["Men each", RAISE_MEN], ["Left this season", MAX_RAISE - x.raised], ["Silver a turn", signed(balance(more, you()) - balance(c!, you()))], ["Unrest here", "+3"]])}${a ? a.acted || newIn(c!, a).length ? "" : "<p class=\"key\">Raise here, and this army can't march until next season.</p>" : "<p class=\"key\">They can march next season.</p>"}${need && stunts ? `<p class="key">Each takes 10,000 people. ${PROVINCES[p].city} can't develop with fewer than ${need}0,000.</p>` : ""}
        ${raises(c!, p).map((t) => { const k = kind(t, you()), price = raisePrice(you(), t, a); return `<button class="hire" data-${attr}="${t}" ${full || given || price > silver ? "disabled" : ""}>${(setColours(folkIn(you())), company(t, "player", 100, 100, false))}<span><b>${k.name}</b> ${cost(price)}${lack(price)}<small class="figures">${`${UNITS[t].reach === "ranged" || t === "chaplain" ? "Back row" : "Front row"} · ${figures({ type: t, arms: 0, armour: 0 })}`.split(" · ").map((f) => `<span>${f}</span>`).join(" · ")}</small><small>${k.job}</small></span></button>`; }).join("")}
        ${fold("way", WAYS[folkIn(you())].name, "how your troops fight", `<p>Your companies ${WAYS[folkIn(you())].side}.</p>`)}`; };
  const seated = () => court(c!, you());
  /** R-410: why a price can't be paid. */
  const lack = (price: number) => (price > c!.silver[you()] ? ` <b class="lack">${price - c!.silver[you()]} short</b>` : "");
  const kitWords = (u: Company) => [u.arms && `${KIT[u.arms]} arms`, u.armour && `${KIT[u.armour]} armour`].filter(Boolean).join(", ");
  const meter = (n: number, cls = "") => `<i class="meter ${cls}" style="--v:${Math.min(100, Math.max(0, n))}%"></i>`;
  const roster = (l: Company[], tap = false, on?: number[], of: Owner = you()) => (setColours(folkIn(of)), `<ul class="roster" data-us="${folkIn(of)}">${l.map((u) => { const inner = `${company(u.type, "player", u.men, 100, !!UNITS[u.type].general, u.men, folkOf(u, folkIn(of)))}<b>${esc(UNITS[u.type].general ? shortName(c!, u.type as House) : kind(u.type, folkOf(u, folkIn(of))).name.replace(/^(Cross|Long)bowmen/, "$1bows"))}</b><span>${u.men}${kitWords(u) ? ` <em>${"◆".repeat(u.arms)}${"◈".repeat(u.armour)}</em>` : ""}${u.id >= 0 ? stars(starsOf(u)) : ""}</span>`; return tap ? `<li><button data-company="${u.id}" class="${on?.includes(u.id) ? "aim" : ""}" ${on ? `aria-pressed="${on.includes(u.id)}"` : ""} aria-label="${esc(`${name(u, of)}, ${u.men} men${kitWords(u) ? `, ${kitWords(u)}` : ""}${starsOf(u) ? `, ${starsOf(u)} stars` : ""}`)}">${inner}</button></li>` : `<li>${inner}</li>`; }).join("")}</ul>`);
  const men = (l: Company[]) => l.reduce((n, u) => n + u.men, 0);
  const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
  /** How far off winning is. */
  const progress = () => { const mine = citiesOf(c!, you()), angry = inTheWay(c!).map((p) => PROVINCES[p].city);
    return mine.length < TO_WIN || c!.crowned ? `${mine.length} province${mine.length > 1 ? "s" : ""}${c!.crowned ? "" : ` of ${TO_WIN}`}` : `${mine.length} provinces, ${angry.length ? `but ${and(angry)} ${angry.length > 1 ? "riot" : "riots"}` : `held ${c!.hold} of ${seasons(HOLD)}`}`; };
  const key = (l: Company[]) => { const k = [l.some((u) => u.arms) && "◆ better arms", l.some((u) => u.armour) && "◈ better armour", l.some((u) => u.id >= 0 && starsOf(u)) && "★ experience"].filter(Boolean); return k.length ? `<p class="key">${k.join(" · ")}</p>` : ""; };
  /** R-274: what the numbers on the map stand for. */
  const sign = (d: string, fill: string) => `<svg viewBox="-18 -21 36 44" aria-hidden="true"><path d="${d}" fill="${fill}" stroke="#17141f" stroke-width="3" stroke-linejoin="round"/></svg>`;
  const LEGEND = `<ul class="legend"><li>${sign("M-16-19h32v18q0 13-16 21q-16-8-16-21z", "#6b7280")}Companies in an army</li><li>${sign("M-14 16v-19l14-13l14 13v19z", "#fff6df")}Companies of townsfolk who'd fight</li><li><i>▲ ▼</i>Unrest rising, falling</li><li>${goodIcon("wool")}A province's good: bright when you have it</li></ul>`;
  const HOW = `<ol class="steps"><li>Tap a city to give it work.</li><li>Tap an army, then a lit province to march.</li><li>In your own city, an army can raise companies. New ones march next season.</li><li>A siege takes a general and ${RING} companies. A second army next door can join it. Soldiers fight worse without a general.</li><li>Tap Realm, then Talk, to trade goods.</li><li>End the turn.</li></ol><p>Marching in winter costs men.</p>`;
  const goal = () => `<p>For ${seasons(HOLD)}, hold <b>${TO_WIN} of ${PROVINCE_IDS.length} provinces</b> with none in riot, or all ${PROVINCE_IDS.length}. Or hold the most when ${END_YEAR} ends.</p>`;
  /** Your cities that are calm enough today, and won't be in two turns. */
  const climbing = () => citiesOf(c!, you()).filter((p) => { const x = c!.cities[p], n = unrestChange(c!, p); return n > 0 && x.unrest < RIOT && x.unrest + n < RIOT && x.unrest + 2 * n >= RIOT; });
  /** R-250, R-256, R-284: said wherever a turn might be ended. */
  const alarm = (/** Already in the news on this page. */ told = "") => { const named = (l: ProvinceId[]) => and(l.map((p) => PROVINCES[p].city)), gone = leaving(c!), soon = brewing(c!), up = climbing().filter((p) => !told.includes(`${PROVINCES[p].city} is defiant`)), bare = exposed(c!).filter((p) => !told.split("\n").some((l) => l.includes(PROVINCES[p].city) && /ha(s|ve) no army\.$/.test(l))), say = (what: string, who: string) => `<p class="alarm"><b>${what}</b> ${who}</p>`;
    return (gone.length ? say("Will throw you out this turn:", `${named(gone)}, unless you calm it or send an army.`) : "") + (soon.length ? say("Riot this turn:", named(soon)) : "") + (up.length ? say(`Close to a riot, at ${RIOT}:`, and(up.map((p) => `${PROVINCES[p].city} is at ${Math.round(c!.cities[p].unrest)}, ${signed(unrestChange(c!, p))} a turn`))) : "") + (bare.length ? say("No army, enemy next door:", named(bare)) : ""); };
  const fort = (x: Campaign["cities"][ProvinceId]) => FORTS[x.fort] + (x.breach ? ", breached" : "");
  const back = (text: string, to: string) => `<button class="back" data-go="${to}">${text}</button>`;
  const ask = (key: string, label: string, small: string, yes: string, cls = "") => (sure === key ? `<button data-do="stay">No, leave it</button><button data-do="${key}" class="grave">${yes}</button>` : `<button data-sure="${key}"${cls && ` class="${cls}"`}>${label}<small>${small}</small></button>`);

  // ---- The side panel ----
  /** R-318: what the others are asking. */
  const offers = () => c!.offers.map((o) => { const sent = (to: RealmId, from: RealmId) => wares(c!, to, from).filter((w) => w.road).map((w) => GOODS[w.p].name.toLowerCase()), n = sent(you(), o.from), theirs = sent(o.from, you());
    return `<div class="item main"><div><b>${o.kind === "league" ? `${REALMS[o.from].name} ${many(o.from) ? "offer" : "offers"} a league` : `${REALMS[o.from].name} ${many(o.from) ? "want" : "wants"} to trade`}</b><p>${o.kind === "league" ? `Together against ${the(foeOf(o.from))}, until they hold fewer than ${BIG} provinces.` : `You get ${n.length ? `${and(n)}, +${n.length * TOLL} silver` : "nothing: no road is open"}. They get ${theirs.length ? `${and(theirs)}, +${theirs.length * TOLL} silver` : "nothing"}.`}</p><div class="orders"><button data-accept="${o.from}">Agree</button><button data-with="${o.from}">Details</button></div></div></div>`; }).join("");
  const the = (r: RealmId) => REALMS[r].name.replace(/^The /, "the "), foeOf = (r: RealmId) => REALM_IDS.find((x) => x !== r && x !== you())!;
  /** R-331: what really happened, on a page of its own, so that nobody takes it for news of this game. */
  const history = () => `<section class="chronicle"><h3>Meanwhile, in real history</h3>${chronicle(c!.turn).map((x) => `<p><time>${esc(x.date)}</time><b>${esc(x.title)}</b> ${esc(x.text)}</p>`).join("")}<p class="kings">${realRulers(c!.turn).map((x) => `<span><b>${x.land}</b> ${esc(x.who)}</span>`).join("")}</p></section>`;
  /** R-344: generals waiting for an answer. */
  const callers = (brief = false) => c!.callers.map(({ who, until }) => { const price = UNITS[who].price, left = until - c!.turn;
    return `<div class="item main">${portrait(who as TypeId)}<div><b>${esc(lordName(c!, who))} offers to serve you</b>${brief ? "" : `<p>${esc(offerOf(c!, who))}</p>`}<p>${good(who)}</p><div class="orders"><button data-hire="${who}" ${c!.silver[you()] < price ? "disabled" : ""}>Take on ${esc(shortName(c!, who))} ${cost(price)}${lack(price)}<small>${court(c!, you()) ? `at ${PROVINCES[court(c!, you())!].city} · ` : ""}−${joining(c!, you(), who)} silver a turn · ${left > 99 ? "will wait" : left > 1 ? `waits ${seasons(left)}` : "leaves after this season"}</small></button></div></div></div>`; }).join("");
  /** R-390: real events waiting for an answer. */
  const asks = () => (c!.asks ?? []).map(({ id, until }) => { const e = DILEMMAS.find((k) => k.id === id)!, at = court(c!, you()), left = until - c!.turn;
    const served = `${kind("knights", you()).name} with better arms join you${at ? ` at ${PROVINCES[at].city}` : ""}, for ${wage({ id: 0, type: "knights", men: FULL, arms: 1, armour: 0 }, keepOf(c!, you()))} silver a turn`;
    return `<div class="item main dilemma"><div><b>${esc(e.title)}</b><p><em>In real history:</em> ${esc(e.real)}</p>${e.asks ? `<p>${esc(e.asks)}</p>` : ""}<div class="orders">${e.answers.map((o) => `<button data-decide="${id}" data-answer="${o.id}" ${(ANSWERS[o.id].cost ?? 0) > c!.silver[you()] || (o.id === "served" && (!at || c!.cities[at].siege)) ? "disabled" : ""}>${o.name} ${ANSWERS[o.id].cost ? cost(ANSWERS[o.id].cost!) : ""}<small>${o.id === "served" ? served : ANSWERS[o.id].text}</small></button>`).join("")}</div><p class="key">${left > 1 ? `They will wait ${seasons(left)}.` : "This is the last season they will wait."}</p></div></div>`; }).join("");
  /** R-397: what is being written, kept while the page is drawn again. */
  /** Where the player has just fought, until the turn ends. */ let fought: ProvinceId | null = null;
  /** An order taken back leaves the panel where it was. */ let still = false;
  let wrote = false, draft = "", /** The journal, open over the last page. */ reading = false;
  /** R-396: the campaign so far, a year at a time. */
  function pages(newest: boolean): string {
    const all = journalOf(c!), years = [...new Set(all.map((e) => yearOf(c!, e.turn)))].sort((a, b) => (newest ? b - a : a - b)), born = Math.min(...Object.keys(c!.held ?? {}).map(Number), c!.turn);
    const line = (e: Entry) => e.by === "pen" ? `<li class="pen">${esc(e.title)}</li>` : `<li${e.by ? ` class="did"` : ""}>${e.who ? portrait(e.who as TypeId) : ""}<div><b>${esc(e.title)}</b>${e.text ? ` ${esc(e.text)}` : ""}</div></li>`;
    const now = () => Object.fromEntries(REALM_IDS.map((r) => [r, citiesOf(c!, r).length]));
    /** R-421: as the year ended, or as things stand. */
    const held = (y: number) => { const t = Math.max(...Object.keys(c!.held ?? {}).map(Number).filter((k) => yearOf(c!, k) === y)), h = y === yearOf(c!) ? now() : c!.held?.[(y - START_YEAR) * 2 + 2] ?? c!.held?.[t]; return h ? `<span class="tally" role="img" aria-label="${REALM_IDS.map((r) => `${REALMS[r].name} ${h[r]}`).join(", ")} provinces">${REALM_IDS.map((r) => `<span>${flag(r)}${h[r]}</span>`).join("")}</span>` : ""; };
    const real = (y: number) => { const l = [0, 1].flatMap((k) => chronicle((y - START_YEAR) * 2 + k).filter(() => (y - START_YEAR) * 2 + k <= c!.turn)); return l.length ? fold(`real ${y}`, "In real history", "", `<section class="chronicle">${l.map((x) => `<p><time>${esc(x.date)}</time><b>${esc(x.title)}</b> ${esc(x.text)}</p>`).join("")}</section>`) : ""; };
    return `${born > 0 ? `<p class="key">This journal was begun in ${whenOf(c!, born)}.</p>` : ""}${years.map((y, i) => { const story = [0, 1].map((k) => { const l = all.filter((e) => yearOf(c!, e.turn) === y && e.turn % 2 === k); return l.length ? `<h4>${k ? "Winter" : "Summer"}</h4><ul class="diary">${l.map(line).join("")}</ul>` : ""; }).join("") + (newest ? real(y) : ""); const next = years[i + (newest ? 1 : -1)], from = Math.min(y, next ?? y) + 1, to = Math.max(y, next ?? y) - 1, quiet = next !== undefined && to >= from ? `<p class="key">${from === to ? from : `${from} to ${to}`}: quiet.</p>` : ""; return newest ? fold(`year ${y}`, String(y), held(y), story, !i) + quiet : quiet + `<section class="year"><h3>${y}${held(y)}</h3>${story}</section>`; }).join("")}${newest ? "" : fold("real all", "In real history", "", `<section class="chronicle">${Array.from({ length: c!.turn + 1 }, (_, k) => chronicle(k)).flat().map((x) => `<p><time>${esc(x.date)}</time><b>${esc(x.title)}</b> ${esc(x.text)}</p>`).join("")}</section>`)}`;
  }
  const journal = () => `<h2>Your journal</h2>${fold("write", "Write a line of your own", "", `<div class="write"><textarea data-draft enterkeyhint="done" aria-label="Your own words" maxlength="${NOTE}" rows="3">${esc(draft)}</textarea><button data-do="write">Add to the journal</button></div>`)}${pages(true)}<div class="stay">${back("Back to the news", "news")}</div>`;
  /** A city the player has just lost, to an enemy or to its own people. */ const gone = (n: News) => /throws you out$/.test(n.title) || /You have lost the city/.test(n.text);
  /** The city the news begins with, for the map to show. */ const scene = () => fought ?? c!.news.find(gone)?.at ?? null;
  function news(): string {
    const l = c!.news.filter((n) => !c!.callers.some((k) => k.who === n.who && COMING.some((e) => e.title === n.title))), big = l.filter((n) => n.big), rest = l.filter((n) => !n.big), urgent = big.filter((n) => /^Riots in|^Your generals/.test(n.title) || gone(n)).sort((m, n) => +gone(n) - +gone(m));
    // What the player has just fought for comes before anything else.
    if (fought) urgent.sort((a, b) => +(b.at === fought) - +(a.at === fought)), urgent.unshift(...l.filter((n) => n.at === fought && !urgent.includes(n)));
    // Long advice folds away behind its first sentence.
    const told = (n: News) => { const [, first, rest] = /^(.*?[.!?]) (.*)$/s.exec(n.text) ?? [, n.text, ""]; return !n.text ? "" : rest!.split(" ").length < 20 ? `<p>${esc(n.text)}</p>` : `<p>${esc(first!)}</p>${fold(`news ${n.title}`, "What to do", "", `<p>${esc(rest!)}</p>`)}`; };
    /** R-381: bad news looks like bad news. */ const ill = (n: News) => /You have lost the city|You need a|Somebody else/.test(n.text) || /throws you out|^Riots in|is defiant|is in riot|^Your governors? come|is besieged$|still besieged$|goes unpaid|league against you$|has left you|want their pay|count is broken|changes everything$|everybody has noticed$|breaks? the trade|thin$/.test(n.title) || (!!n.big && /: .*(people −|unrest \+)/.test(n.title));
    const item = (n: News) => `<div class="item${n.big ? " main" : ""}${ill(n) ? " ill" : ""}">${n.who ? portrait(n.who as TypeId) : ""}<div><b>${esc(n.title)}</b>${n.points ? `<ul class="effects">${n.points.map(([k, v]) => `<li class="bad"><b>${esc(k)}</b> ${esc(v)}</li>`).join("")}</ul><p>${esc(n.text)}</p>` : told(n)}</div>${n.who && c!.lords[n.who]?.state === "captive" && c!.lords[n.who].holder === you() ? `<button data-go="realm">Prisoners</button>` : n.at ? `<button data-at="${n.at}" aria-label="Show ${PROVINCES[n.at].city}">Go</button>` : n.with && citiesOf(c!, n.with).length ? `<button data-with="${n.with}">Talk</button>` : ""}</div>`;
    if (!c!.turn && !l.length && !c!.callers.length) return `<h2>${REALMS[you()].ruler}, ${whenOf(c!)}</h2>
      ${part("How to play", HOW)}${part("How to win", goal())}${history()}${part("On the map", LEGEND)}`;
    return `<h2>${cap(whenOf(c!))}: the news</h2>${urgent.map(item).join("")}${asks()}${offers()}${callers()}${[...big.filter((n) => !urgent.includes(n)), ...rest.filter((n) => !urgent.includes(n))].map(item).join("") || (urgent.length || c!.asks?.length || c!.callers.length || c!.offers.length) && " " || `<p>${citiesOf(c!, you()).some((p) => c!.cities[p].unrest >= 50) ? "No news, but not every city is calm. Look at the map." : PROVINCE_IDS.some((p) => { const x = c!.cities[p]; return x.owner === you() && (!!x.siege || (c!.turn > 0 && x.held === 1)); }) ? "Nothing else to tell. That was enough for one season." : isWinter(c!) ? "A quiet summer. They happen." : PROVINCE_IDS.some((p) => c!.cities[p].siege && armyOf(c!, c!.cities[p].siege!.army)?.owner === you()) ? "A quiet winter, except outside the walls." : "A quiet winter. Everybody stayed by the fire."}</p>`}${alarm(c!.news.map((n) => `${n.title} ${n.text}`).join("\n"))}${history()}<button data-go="journal">Your journal</button>`;
  }
  function realm(): string {
    const d = c!, mine = citiesOf(d, you()), idle = mine.filter((p) => !d.cities[p].work && !d.cities[p].siege && jobs(d, p).length), inc = mine.reduce((n, p) => n + income(d, p), 0);
    const court = HOUSE_IDS.filter((h) => d.lords[h].state === "court" && d.lords[h].owner === you()), held = HOUSE_IDS.filter((h) => d.lords[h].state === "captive" && d.lords[h].holder === you()), lost = HOUSE_IDS.filter((h) => d.lords[h].state === "captive" && d.lords[h].owner === you() && d.lords[h].holder !== you());
    const lord = (h: House, text: string, buttons: string) => `<div class="item">${portrait(h as TypeId)}<div><b>${esc(lordName(d, h))}</b>${stars(rank(d, h))}<p>${text}</p><p>${good(h)}</p><div class="orders">${buttons}</div></div></div>`;
    const jail = part("Prisoners", held.map((h) => { const o = d.lords[h].owner; return lord(h, `Served ${o === "free" ? HOUSES[h].serves ?? "nobody" : REALMS[o].name}. ${oathChance(d, h, you()) ? `About ${Math.round(oathChance(d, h, you()) * 100)} in 100 to swear to you. You can ask once.` : loyal(d, h, you()) ?? "They refused you, and won't be asked again."}`, `${oathChance(d, h, you()) ? `<button data-oath="${h}">Ask for an oath</button>` : ""}${o !== "free" && o !== you() && citiesOf(d, o).length ? `<button data-ransom="${h}" ${d.silver[o] < RANSOM || d.lords[h].askedOn === d.turn ? "disabled" : ""}>Ransom<small>${d.lords[h].askedOn === d.turn ? "next turn: you asked for an oath" : d.silver[o] < RANSOM ? "they can't pay" : `+${RANSOM} silver`}</small></button>` : ""}`); }).join(""));
    return `<h2>${flag(you())}${REALMS[you()].name}</h2>
      ${tiles([["Cities pay", `+${inc}`], ...(tolls(d, you()) ? [["Goods bring", `+${tolls(d, you())}`] as [string, string]] : []), ["Armies cost", `−${wagesOf(d, you()) - GOVERNOR.wage * governors(d, you())}`], ...(governors(d, you()) ? [["Governors cost", `−${GOVERNOR.wage * governors(d, you())}`] as [string, string]] : []), ["Silver a turn", signed(balance(d, you()))]])}${alarm()}${shunned(d, you()) ? `<p class="alarm"><b>${d.league === you() ? "A league against you." : `${mine.length} provinces.`}</b> Your cities pay ${Math.round(shunBy(d, you()) * 100)}% less.</p>` : ""}
      ${idle.length ? part("Idle cities", `<div class="chips">${idle.map((p) => `<button data-at="${p}" data-tab="work">${PROVINCES[p].city}</button>`).join("")}</div>`) : ""}
      ${part("Armies", `<div class="chips">${d.armies.filter((a) => a.owner === you()).map((a) => `<button data-army="${a.id}">${esc(leaders(a))}${stars(Math.max(0, ...generals(a.companies).map((h) => rank(d, h))))}<small>${PROVINCES[a.at].city} · ${a.companies.length} of ${MOST} · −${draws(d, a)} silver${campOf(a) ? `<br>besieging ${PROVINCES[campOf(a)!].city}` : ""}${[...new Set(generals(a.companies).flatMap((h) => fame(d, h)))].map((n) => `<br>${n}`).join("")}</small></button>`).join("") || "<p>You have no army. Any of your cities can raise one.</p>"}</div>`)}
      ${jail}${part("Waiting for your answer", asks())}
      ${part("Offering to serve", callers(true))}
      ${part("Your court", court.map((h) => lord(h, d.lords[h].governs && governorOf(d, d.lords[h].governs!) === h ? `Governs ${PROVINCES[d.lords[h].governs!].city}, for ${GOVERNOR.wage} silver a turn.` : "At rest, unpaid. Can govern a city.", `<button data-call="${h}" ${d.silver[you()] < UNITS[h].price || d.lords[h].rested === d.turn ? "disabled" : ""}>Send into the field ${cost(UNITS[h].price)}${lack(UNITS[h].price)}<small>${d.lords[h].rested === d.turn ? "next season" : `${seated() ? `at ${PROVINCES[seated()!].city} · ` : ""}${GENERAL_MEN} men · −${joining(d, you(), h)} a turn`}</small></button>`)).join(""))}
      ${part("Held by others", lost.map((h) => lord(h, `Prisoner of ${REALMS[d.lords[h].holder!].name}.`, `<button data-ransom="${h}" ${d.silver[you()] < RANSOM ? "disabled" : ""}>Buy them back ${cost(RANSOM)}${lack(RANSOM)}</button>`)).join(""))}
      ${part("The others", REALM_IDS.filter((r) => r !== you()).map((r) => { const n = citiesOf(d, r).length, asks = d.offers.find((o) => o.from === r);
        return `<div class="rival"><div><b>${owner(r)}</b><p>${n ? `${size(r)}<br>${terms(r)}` : "Gone from the map."}</p></div>${n ? `<button data-with="${r}"${asks ? ` class="on"` : ""}>Talk${asks ? `<small>${asks.kind === "league" ? "they offer a league" : "they want to trade"}</small>` : ""}</button>` : ""}</div>`; }).join(""))}
      ${goods()}
      ${fold("help", "How to play", "", HOW + goal() + LEGEND)}
      <div class="orders">${back("News", "news")}<button data-go="journal">Journal</button><button data-do="title">Title page</button>${noise().replace("<button", `<button class="hush"`)}</div>`;
  }
  const size = (r: RealmId) => { const n = citiesOf(c!, r).length, m = realmMight(c!, r) / Math.max(1, realmMight(c!, you())); return `${n} province${n > 1 ? "s" : ""} · ${m > 1.25 ? "stronger than you" : m < 0.8 ? "weaker than you" : "as strong as you"}`; };
  /** How things stand with a rival, in a few words. */
  const terms = (r: RealmId) => { const t = truceLeft(c!, you(), r); return sworn(c!, you(), r) ? `Sworn with you against ${the(c!.league!)}` : [trading(c!, you(), r) && "You trade", t && `Truce until ${whenOf(c!, c!.turn + t)}`].filter(Boolean).join(" · ") || "No agreement"; };
  const ware = (p: ProvinceId, small: string, cls = "") => `<li class="${cls}">${goodIcon(GOODS[p].kind)}<div><b>${GOODS[p].name}</b> ${GOODS[p].text}${small ? `<small>${small}</small>` : ""}</div></li>`;
  /** R-319: what the realm has, and where the rest is. */
  function goods(): string {
    const d = c!, have = goodsOf(d, you()), got = (p: ProvinceId) => have.find((g) => g.p === p)?.from, lack = PROVINCE_IDS.filter((p) => !got(p));
    return fold("goods", "Goods", `${have.length} of ${PROVINCE_IDS.length}`, `<ul class="wares">${have.map(({ p, from }) => ware(p, from === "own" ? PROVINCES[p].city : from === "near" ? `from ${PROVINCES[p].city}` : `from ${the(from)}`)).join("")}${lack.map((p) => { const o = d.cities[p].owner; return ware(p, `${PROVINCES[p].city}, ${o === "free" ? "independent" : o === you() ? "yours, but shut off" : REALMS[o].name}${o !== "free" && o !== you() && trading(d, you(), o) ? `: ${cutBy(d, p, you(), o)}` : ""}`, "cut"); }).join("")}</ul>`);
  }
  /** R-319, R-320: one rival, what trade would bring to both, and what can be agreed. The likeliest choice is along the bottom (R-299). */
  function talk(r: RealmId): string {
    const d = c!, on = trading(d, you(), r), pact = sworn(d, you(), r), bar = tradeBar(d, you(), r), foe = foeOf(r), price = trucePrice(d, you(), r), no = truceBar(d, you(), r), camp = camped(d, you(), r), short = price - d.silver[you()], join = !leagueBar(d, you(), r), would = on ? "" : "'d";
    const list = (to: RealmId, from: RealmId) => { const l = wares(d, to, from), why = [...new Set(l.filter((w) => !w.road).map((w) => cutBy(d, w.p, to, from)))], one = why.length === 1 && l.every((w) => !w.road);
      return `${one ? `<p class="alarm"><b>Nothing gets through:</b> ${why[0]}</p>` : ""}<ul class="wares">${l.map(({ p, road }) => ware(p, road || one ? "" : `Cut off: ${cutBy(d, p, to, from)}`, road ? "" : "cut")).join("")}</ul>`; };
    const open = (to: RealmId, from: RealmId) => { const n = wares(d, to, from).filter((w) => w.road).length; return n ? `+${n * TOLL} silver a turn` : "nothing gets through"; };
    const trade = `<button class="big" data-trade="${r}">Trade<small>free · one partner at a time</small></button>`, league = `<button class="big" data-league="${r}">League against ${the(foe)}<small>trade, peace, and both go for them</small></button>`;
    const truce = (cls = "") => `<button class="${cls}" data-truce="${r}" ${short > 0 ? "disabled" : ""}>Truce ${cost(price)}<small>${short > 0 ? `${short} silver short` : `${camp ? `they leave ${PROVINCES[camp].city}, and ` : ""}nobody attacks for ${seasons(TRUCE_TURNS)}`}</small></button>`;
    const main = pact || on ? "" : join ? league : !bar ? trade : no ? "" : truce("big"), line = (what: string, why: string) => `<p><b>${what}</b> ${why}</p>`, quiet = truceLeft(d, you(), r) > 0;
    const rest = pact ? `<p>The league holds until ${the(foe)} ${many(foe) ? "hold" : "holds"} fewer than ${BIG} provinces, or one of you is as big.</p>`
      : on ? ask("end-trade", "End the trade", `peace until next season · no trade for ${seasons(PARTED)}`, `Yes, end it with ${the(r)}`)
      : `${bar ? line("No trade.", bar) : join ? trade.replace(' class="big"', "") : ""}${quiet ? "" : no ? line("No truce.", no) : !bar || join ? truce() : ""}`;
    const envoy = ENVOYS[r][pact ? "sworn" : on ? "friend" : !bar || d.trade.includes(pair(you(), foe)) ? "open" : "cold"], goodsToo = on || !(huge(d, you()) || huge(d, r));
    return `<div class="top"><h2>${owner(r)}</h2></div><p>${size(r)}<br><b>${terms(r)}</b></p><p class="says">“${envoy}”</p>
      ${rest ? `<div class="deals">${rest}</div>` : ""}
      ${goodsToo ? `${part(`They${would} send you`, `${wares(d, you(), r).some((w) => w.road) ? `<p class="key">${cap(open(you(), r))}</p>` : ""}${list(you(), r)}`)}${fold("send", `They${would} get`, open(r, you()).replace(" a turn", ""), list(r, you()))}` : ""}
      ${fold("treaties", "How agreements work", "", `<p><b>Trade</b> goes by road: through your lands, theirs and independent ones. One partner at a time, for ${seasons(KEPT)} at least, with a season's warning before war. Attack a partner, and nobody trades with you or sells you a truce for ${seasons(FAITHLESS)}.</p><p><b>A truce</b> costs more each time, and double when they are at your gates.</p><p><b>${BIG} provinces</b> and nobody trades with you, and cities pay ${LEAGUE.embargo.map((n) => `${Math.round(n * 100)}%`).join(", then ")} less with each province. The other two can swear <b>a league</b>. Each of their cities turns out ${LEAGUE.help} more company of townsfolk, and they march at the end of the next season.</p>`)}
      <div class="stay">${main}${back("Back to your realm", "realm")}</div>`;
  }
  const title = (j: { kind: string; what?: string }, breach = false) => (j.kind === "develop" ? "Develop" : j.kind === "fortify" ? breach ? "Wall repairs" : "Fortify" : j.kind === "build" ? BUILDINGS[j.what as BuildingId].name : CRAFTS[j.what as CraftId].name);
  const wareHere = (p: ProvinceId) => { const o = c!.cities[p].owner, s = source(c!, you(), p);
    return `<ul class="wares">${ware(p, s === "own" ? "" : s === "near" ? "you buy it" : s ? `you get it from ${the(s)}` : o === you() ? c!.cities[p].siege ? "shut off by the siege" : "shut off by the riot" : o === "free" ? "sold to whoever holds two provinces beside it" : trading(c!, you(), o) ? cap(cutBy(c!, p, you(), o)) : "you don't have it", s ? "" : "cut")}</ul>`; };
  function city(tab: "city" | "work" | "muster" | "govern"): string {
    const p = spot!, x = c!.cities[p], P = PROVINCES[p], own = x.owner === you(), here = armiesAt(c!, p, x.owner), change = unrestChange(c!, p);
    const head = `<div class="top"><h2>${P.city} <small>${P.name}</small></h2><p class="whose">${owner(x.owner)}</p></div>`;
    if (own && tab === "work") {
      const gain = (f: (k: Campaign["cities"][ProvinceId]) => void) => `+${income(order(c!, (d) => f(d.cities[p])), p) - income(c!, p)} silver a turn`;
      const brings = (j: Pick<Job, "kind" | "what">) => j.kind === "develop" ? `${gain((k) => { k.dev++; })}, more people, room for ${x.dev + 2} buildings` : j.kind === "fortify" ? x.breach ? "The walls protect fully again" : `${FORTS[x.fort + 1]}: ${["defenders' armour +1 step", "+1 company of townsfolk", "defenders' armour +1 step", "+1 company of townsfolk"][x.fort]}` : j.kind === "build" ? j.what === "market" ? gain((k) => { k.buildings.push("market"); }) : raising(c!, j.what as BuildingId) : CRAFTS[j.what as CraftId].text;
      const job = (j: Job) => { const text = brings(j);
        const locked = !!j.why && !/^You have/.test(j.why);
        return `<button class="job" data-job="${j.kind}" data-what="${j.what ?? ""}" ${j.why || x.work || x.siege ? "disabled" : ""}><b>${j.kind === "fortify" && x.breach ? "Repair the walls" : x.burned?.includes(j.what as BuildingId) ? `Repair the ${title(j).toLowerCase()}` : title(j)}</b>${locked ? `<span class="locked">${j.why}</span>` : `<span>${cost(j.cost, j.kind === "fortify" && x.breach ? undefined : MAKES[j.kind])} · ${seasons(j.turns)}</span>`}<small>${locked ? `${j.cost} silver, ${seasons(j.turns)}. ` : j.why ? `<b>${j.cost - c!.silver[you()]} silver short.</b> ` : ""}${text}</small></button>`; };
      const l = x.work ? [] : jobs(c!, p), crafts = l.filter((j) => j.kind === "study"), ready = crafts.some((j) => !j.why || /^You have/.test(j.why)), some = (k: Job["kind"]) => l.filter((j) => (k === "develop" ? ["develop", "fortify"].includes(j.kind) : j.kind === k)).map(job).join("");
      const built = x.buildings.length ? part("Built", `<p>${x.buildings.map((b) => `<b>${BUILDINGS[b].name}</b>`).join(", ")}</p>`) : "";
      const doing = x.work && !x.siege ? `<p>${brings(x.work)}</p>${built}` : "";
      return `${head}${x.siege ? `<p class="prompt">Besieged: ${x.work ? `${title(x.work, x.breach)} ${x.breach && x.work.kind === "fortify" ? "have" : "has"} stopped, with ${seasons(x.work.left)} left` : "nothing new can be started"}.</p>` : x.work ? `<p class="prompt">Busy: ${title(x.work, x.breach)}, ${seasons(x.work.left)} left.</p>${doing}` : ""}${x.work ? "" : part("The city", some("develop"))}${part("Buildings", some("build"))}${crafts.length ? fold("crafts", "Crafts", ready ? "" : and([...new Set(crafts.map((j) => j.why!.replace(/^Needs/, "needs")))]).replace(/ and needs/, " or"), some("study"), ready) : ""}<div class="stay">${x.work ? ask("stopwork", "Stop the work", `${refund(c!, p)} silver back`, "Yes, stop it", "risk") : ""}${back("Back to the city", "city")}</div>`;
    }
    if (own && tab === "muster") return `${head}<h3>A new army</h3><p>With no general, it can't besiege.</p>${hireCards("muster", p)}<div class="stay">${back("Back to the city", "city")}</div>`;
    if (own && tab === "govern") { const l = HOUSE_IDS.filter((h) => c!.lords[h].owner === you() && c!.lords[h].state === "court"), full = governors(c!, you()) >= GOVERNOR.most;
      return `${head}<h3>A governor</h3><p>${GOVERNOR.wage} silver a turn. If the city falls, they are captured with it.</p>${l.map((h) => { const at = c!.lords[h].governs; return `<div class="item">${portrait(h as TypeId)}<div><b>${esc(lordName(c!, h))}</b>${stars(rank(c!, h))}<p>${governing(h)}${c!.lords[h].kept ? ", and 5 more for having held a city" : ""}.</p><div class="orders"><button data-govern="${h}" ${(full && !at) || (at && c!.cities[at].siege) ? "disabled" : ""}>Appoint ${esc(shortName(c!, h))}${at ? `<small>leaves ${PROVINCES[at].city}</small>` : full ? `<small>${GOVERNOR.most} governors at most</small>` : ""}</button></div></div></div>`; }).join("")}<div class="stay">${back("Back to the city", "city")}</div>`; }
    /* The army with most men fit to fight there is offered first. */ const fit = (m: Army) => men(m.companies) * (1 - (m.at === p ? shutIn(c!, m) : marchLoss(c!, m)));
    const helpers = own ? [] : c!.armies.filter((k) => !reinforceBar(c!, you(), k.id, p));
    const able = own ? relievers(c!, you(), p).sort((m, n) => fit(n) - fit(m)) : [];
    const def = garrison(c!, p), camp = x.siege && armyOf(c!, x.siege.army), siege = camp ? `<p class="note siege">Besieged by ${esc(leaders(camp))} of ${REALMS[camp.owner as RealmId].name.replace(/^The /, "the ")} ${since(x.siege!)}.${own ? ` No building, a quarter less silver, and unrest +${siegeUnrest(x)}.${able.length ? "" : c!.armies.some((a) => a.owner === you() && a.acted && (a.at === p || P.near.includes(a.at))) ? " Your army there has marched already. It can break the siege next turn." : " To break the siege, bring an army here or next door."}` : ""}</p>${own && camp.owner !== "free" && !truceBar(c!, you(), camp.owner) ? `<button data-with="${camp.owner}">Talk to ${the(camp.owner)}<small>a truce ends the siege: ${trucePrice(c!, you(), camp.owner)} silver</small></button>` : ""}` : "";
    const moving = view.at === "city" && view.march !== undefined ? armyOf(c!, view.march) : undefined, comes = own && moving && !moving.acted && reach(moving).includes(p) ? moving : undefined;
    const all = citiesOf(c!, you()).length, eased = strain(all) - strain(all - 1), bare = own && exposed(c!).includes(p);
    // R-382: in a city close to riot, whatever calms it comes first.
    const hot = own && (x.unrest >= 50 || brewing(c!).includes(p));
    const anger = x.owner === "free" ? "" : part("Unrest", `<p><b>${mood(x.unrest)}</b> · ${Math.round(x.unrest)} of 100${own ? ` · ${change > 0 ? "▲ " : change < 0 ? "▼ " : ""}${change ? signed(change) : "steady,"} a turn`.replace("steady, a turn", "steady") : ""}</p><div>${meter(x.unrest, mood(x.unrest).toLowerCase())}<p class="marks"><span>defiant</span><span>riot</span><span>revolt</span></p></div>${own ? fold("why", "Why", "", `<ul class="effects causes">${unrestCauses(c!, p).sort((m, n) => n[1] - m[1]).map(([why, n]) => `<li class="${n > 0 ? "bad" : "good"}"><b>${signed(n)}</b> ${why}</li>`).join("")}</ul><p class="key">At ${RIOT} it riots and pays nothing. At 100 it throws you out.</p>`, x.unrest >= 50 || (change > 0 && x.unrest + 2 * change >= 50)) : ""}`);
    const levies = own ? part("Taxes", `<div class="three taxes">${TAXES.map((t, i) => `<button data-tax="${i}" aria-pressed="${x.tax === i}">${t.name}<small>+${income({ ...c!, cities: { ...c!.cities, [p]: { ...x, tax: i } } } as Campaign, p)} silver<br>unrest ${signed(t.unrest).replace("+0", "±0")}</small></button>`).join("")}</div>${x.unrest >= 25 ? `<button data-do="feast" ${x.feast || c!.silver[you()] < feastCost(c!, p) ? "disabled" : ""}>Hold a feast ${cost(feastCost(c!, p), "wine")}<small>${x.feast ? "they've just had one" : feastCost(c!, p) > c!.silver[you()] ? `${feastCost(c!, p) - c!.silver[you()]} silver short` : `unrest −${feastCalm(c!)}, once a turn · the next, ${feastCost(order(c!, (d) => { d.cities[p].fed = (d.cities[p].fed ?? 0) + 1; }), p)}`}</small></button>` : ""}`) : "", free = own && all > 1 && !here.length && !x.siege && p !== REALMS[you()].capital ? ask("let-go", "Let this city go", eased > 0 ? `it rules itself · unrest −${eased} a turn in the others` : "it rules itself, and pays you nothing", `Yes, let ${P.city} go`) : "";
    return `${head}${hot ? `${siege}${levies}${anger}${free}` : siege || `<p class="about"><em>${esc(P.note)}</em></p>`}
      ${tiles([["People", `${Math.round(x.pop)}0,000`], ...(own ? [[`Silver a turn${x.unrest >= 25 && x.unrest < RIOT ? `, ${Math.round(x.unrest / 1.5)}% lost to unrest` : ""}`, `+${income(c!, p)}`] as [string, string]] : []), ["Development", `${x.dev} of 5`], ["Fortress", fort(x)], ...(own || x.buildings.length ? [["Buildings", `${own ? `${x.buildings.length} of ${x.dev + 1}` : ""}${x.buildings.length ? `${own ? ": " : ""}${x.buildings.map((b) => BUILDINGS[b].name).join(", ")}` : ""}`] as [string, string]] : [])])}${!own && camp?.owner === you() ? `<div class="chips"><button data-army="${camp.id}">${cap(esc(the1(camp)))}<small>${camp.companies.length} of ${MOST} companies</small></button></div>` : ""}
      ${wareHere(p)}
      ${hot ? "" : `${anger}${levies}`}
      ${own && here.length ? `<div class="chips">${here.map((a) => `<button data-army="${a.id}">${cap(esc(the1(a)))}<small>${a.companies.length} of ${MOST} companies</small></button>`).join("")}</div>` : ""}${own ? `<button data-go="muster">Raise a new army</button>` : ""}${governor(p)}
      ${fold("defend", "Defenders", `${here.length || !own ? `${def.length} companies` : "townsfolk only"}, ${men(def)} men`, roster(def, false, undefined, x.owner) + key(def) + spareIn(p, def), !own || bare)}
      ${own ? "" : `<p>${x.owner !== "free" && peace(c!, you(), x.owner) ? (sworn(c!, you(), x.owner) ? "You are sworn to the same league." : `Truce until ${whenOf(c!, c!.turn + truceLeft(c!, you(), x.owner))}.`) : camp?.owner === you() ? "" : camp ? `To attack the camp, tap your army next door, then this city.` : "To attack, tap your army next door, then this city."}</p>`}${hot ? "" : free}${helpers.length ? `<div class="stay"><button class="big" data-relieve="${helpers[0].id}">Join the siege<small>with ${esc(the1(helpers[0]))} from ${PROVINCES[helpers[0].at].city}</small></button></div>` : ""}
      ${own ? `<div class="stay">${comes ? `<button class="big" data-do="march-here">March ${esc(the1(comes))} here${armiesAt(c!, comes.at, you()).length > 1 ? "" : `<small>leaves ${PROVINCES[comes.at].city} with no army</small>`}</button>` : ""}${able.length ? `<button class="big" data-relieve="${able[0].id}">Break the siege<small>with ${esc(the1(able[0]))}${able[0].at === p ? "" : ` from ${PROVINCES[able[0].at].city}`}</small></button>` : ""}${!x.work && !x.siege && !jobs(c!, p).length ? "" : `<button class="${able.length || comes || hot || x.work ? "" : "big"}" data-go="work" ${x.siege && !x.work ? "disabled" : ""}>${x.siege ? (x.work ? `${title(x.work, x.breach)}: stopped by the siege, ${seasons(x.work.left)} left` : "No work during a siege") : x.work ? `${title(x.work, x.breach)}: ${seasons(x.work.left)} left` : "Give the city work"}</button>`}</div>` : ""}`;
  }
  /** R-388: who looks after a city, or the way to somebody who could. */
  function governor(p: ProvinceId): string {
    const d = c!, g = d.cities[p].owner === you() ? governorOf(d, p) : undefined;
    if (g) return `<div class="item">${portrait(g as TypeId)}<div><b>${esc(lordName(d, g))} governs here</b><p>${governing(g)}, for ${GOVERNOR.wage} silver.</p>${d.cities[p].siege ? "" : `<div class="orders"><button data-do="recall">Back to court</button></div>`}</div></div>`;
    const idle = d.cities[p].owner === you() && !d.cities[p].siege && HOUSE_IDS.some((h) => d.lords[h].owner === you() && d.lords[h].state === "court" && !d.lords[h].governs);
    const full = governors(d, you()) >= GOVERNOR.most;
    return idle ? `<button data-go="govern"${full ? " disabled" : ""}>Appoint a governor<small>${full ? `you have ${GOVERNOR.most}, the most there can be` : `a general from your court · ${GOVERNOR.wage} silver a turn`}</small></button>` : "";
  }
  function army(v: View & { at: "army" }): string {
    const a = armyOf(c!, v.id)!, x = c!.cities[a.at], silver = c!.silver[you()], home = x.owner === you(), u = a.companies.find((k) => k.id === v.company), others = armiesAt(c!, a.at, you()).filter((k) => k !== a);
    const names = generals(a.companies).flatMap((h) => fame(c!, h).map((n) => `${shortName(c!, h)}, ${n}`)), wear = Math.round(100 * shutIn(c!, a));
    const head = `<h2>${cap(esc(the1(a)))} <small>${a.base ? "outside " : ""}${PROVINCES[a.at].city}</small></h2>${generals(a.companies).length ? `<ul class="effects lords">${generals(a.companies).map((h) => `<li class="good"><b>${esc(shortName(c!, h))}${stars(rank(c!, h))}</b> ${TALENTS[HOUSES[h].talent].name}: ${TALENTS[HOUSES[h].talent].text}</li>`).join("")}</ul>` : `<ul class="effects"><li class="bad"><b>No general</b> they can't besiege, hit 10% less hard and lose 25% more morale</li></ul>`}${v.tab === "army" && !u ? tiles([["Upkeep a turn", `−${draws(c!, a)}`], ...(home ? [[`Unrest in ${PROVINCES[a.at].city}`, `−${watch(c!, a.at)}`] as [string, string]] : []), ["Men", men(a.companies)]]) : ""}${names.length ? `<p class="key">${esc(names.join(" · "))}</p>` : ""}${home && x.siege ? `<p class="note siege">Shut in. ${wear ? `They fight with ${wear}% fewer men until the siege ends.` : ""}</p>` : ""}${(() => { const p = campOf(a), s = p && c!.cities[p].siege!; return p && s ? `<p class="note siege">Besieging ${PROVINCES[p].city}, ${since(s)}.${tooFew(c!, a) ? ` <b>${ringers(a.companies, c!.cities[p].siege)} ${ofForty(p)}: the siege ends this season. It takes ${tooFew(c!, a)}.</b>` : a.acted ? "" : ` This season costs ${Math.round(siegeLoss(c!, a) * 100)}% of your men.`}</p>` : ""; })()}`;
    if (v.tab === "raise") {
      return `${head}${hireCards("raise", a.at, a)}<div class="stay">${back("Back to the army", "army")}</div>`;
    }
    if (v.tab === "split") {
      const go = a.companies.filter((k) => parting.includes(k.id)), stay = a.companies.filter((k) => !parting.includes(k.id)), ok = go.length && stay.length;
      const who = (l: Company[]) => `${l.length} ${l.length === 1 ? "company" : "companies"}, ${generals(l).length ? `led by ${and(generals(l).map((h) => shortName(c!, h)))}` : "no general"}`;
      return `<h2>Split ${esc(the1(a))}</h2><p class="prompt">Tap the companies that will leave.</p>${roster(a.companies, true, parting)}${key(a.companies)}
        <dl class="facts"><dt>Leaving</dt><dd>${go.length ? esc(who(go)) : "nobody yet"}</dd><dt>Staying</dt><dd>${stay.length ? esc(who(stay)) : "somebody has to stay"}</dd></dl>
        <div class="stay pair"><button class="big" data-do="split" ${ok ? "" : "disabled"}>Split the army<small>${ok ? `−${supplies(order(c!, (d) => split(d, you(), a.id, parting)), you()) - supplies(c!, you())} silver a turn more` : ""}</small></button>${back("Back to the army", "army")}</div>`;
    }
    if (u) {
      const g = !!UNITS[u.type].general, h = u.type as House, n1 = starsOf(u), more = g ? toNextStar(c!, h) : n1 < 3 ? Math.ceil(LEARNT[n1 + 1] - (u.xp ?? 0)) : 0, kit = (k: Kit) => { const n = equipCost(c!, you(), u, k); return `<button data-kit="${k}" ${!home || n === null || n > silver || !x.buildings.includes("smithy") ? "disabled" : ""}>${n === null ? `Best ${k}` : `${KIT[u[k] + 1]} ${k} ${cost(n, "iron")}`}<small>${n === null ? "no better exists" : !home ? "only in your own city" : !x.buildings.includes("smithy") ? "no smithy here" : n > silver ? `${n - silver} silver short` : k === "arms" ? `25% more damage · +${keepOf(c!, you())} wages` : `+12 armour · +${keepOf(c!, you())} wages`}</small></button>`; };
      const all = refillPrice(c!, you(), u), fill = refillPrice(c!, you(), u, silver);
      return `<div class="who">${g ? portrait(u.type) : ""}<div><h2>${esc(name(u))}</h2><p>${u.men} of ${FULL} men${kitWords(u) ? ` · ${kitWords(u)}` : ""}${g ? ` · aged ${Math.floor(c!.lords[u.type as House].age)}` : ""}</p></div></div>
        <p>${stars(n1) || (more ? "" : "No stars yet")}${g ? `${n1 ? `: their side hits ${Math.round(n1 * STAR * 100)}% harder` : ""}${more ? `${n1 ? ". " : ""}Next ★ in ${more} win${more > 1 ? "s" : ""}` : ""}` : `${n1 ? `: hits ${Math.round(n1 * DRILL.hits * 100)}% harder, loses ${Math.round(n1 * DRILL.morale * 100)}% less morale` : ""}${more ? `${n1 ? ". " : ""}Next ★ in ${more} point${more > 1 ? "s" : ""}: battle +1, company beaten +1` : ""}`}.</p>${g ? `<p>${good(h)} Wages ${pays(h)}.</p>` : ""}
        <p>${kind(u.type, you()).job}. ${esc(kind(u.type, you()).note)}${g ? ` ${esc(UNITS[u.type].general!.trait)}` : ""}</p>${stats(u)}
        <div class="orders">${kit("arms")}${kit("armour")}${u.men < FULL ? `<button data-do="refill" ${home && !x.siege && !a.spent && fill.men > 0 ? "" : "disabled"}>Refill ${cost(all.cost, "cattle")}<small>${home && x.siege ? "not while they're shut in" : a.spent ? "next turn: they've just fought" : home ? `${fill.men} men${fading([u], fill.men) ? ` · new men: loses ${fading([u], fill.men)} star${fading([u], fill.men) > 1 ? "s" : ""}` : u.xp ? " · new men, less experience" : ""}` : "in your own city"}</small></button>` : ""}
        ${others.filter((o) => o.companies.length < MOST && !(g && generals(o.companies).length > 1)).map((o) => `<button data-to="${o.id}">Send to ${esc(leaders(o))}<small>${o.companies.length} of ${MOST}${(a.acted || newIn(c!, a).includes(u)) && !o.acted && !newIn(c!, o).length ? " · then they can't march this turn" : ""}${shutIn(c!, a) > shutIn(c!, o) ? " · then the siege weakens them too" : ""}</small></button>`).join("")}${g ? `<button data-do="rest" ${penned(c!, a) ? "disabled" : ""}>Send to court<small>${penned(c!, a) ? "not past the siege" : `no wages, can govern a city · ${UNITS[h].price} silver to return`}</small></button>` : ""}</div>${g ? "" : ask("dismiss", "Send them home", "they'll be gone for good", "Yes, send them home")}${g ? fold("story", "Story", "", `<p><em>${esc(UNITS[u.type].general!.bio)}</em></p>`) : ""}<div class="stay">${back("Back to the army", "army")}</div>`;
    }
    const hurt = a.companies.filter((k) => k.men < FULL), need = hurt.reduce((n, k) => n + refillPrice(c!, you(), k).cost, 0);
    return `${head}${roster(a.companies, true)}${key(a.companies)}<p class="prompt">${a.acted ? `They've ${campOf(a) ? "pitched camp" : "marched"}, and will be ready next turn.` : penned(c!, a) ? "They can't leave until the siege is broken." : newIn(c!, a).length ? "New companies can't march until next season." : reach(a).length === 1 && a.base ? `The siege goes on until you storm the city or march away. ${PROVINCES[a.at].near.some((p) => c!.cities[p].owner === you()) ? "" : "There is no road home from here."}` : "Tap a lit province to march there. Tap a company to improve it."}</p>${a.acted ? alarm() : ""}
      <div class="orders">${!a.acted && !penned(c!, a) && newIn(c!, a).length && newIn(c!, a).length < a.companies.length ? `<button data-do="unburden">March without them<small>the new companies stay in ${PROVINCES[a.at].city}</small></button>` : ""}${home ? `<button data-go="raise" ${a.companies.length >= MOST ? "disabled" : ""}>Raise companies<small>${a.companies.length} of ${MOST}</small></button>${hurt.length ? `<button data-do="refill-all" ${silver > 0 && !x.siege && !a.spent ? "" : "disabled"}>Refill all ${cost(need, "cattle")}${x.siege ? "<small>not while they're shut in</small>" : a.spent ? "<small>next turn: they've just fought</small>" : fading(hurt) ? `<small>new men: ${fading(hurt)} star${fading(hurt) > 1 ? "s" : ""} lost</small>` : ""}</button>` : ""}` : ""}${others.length ? others.map((o) => `${joinBar(a, o) ? `<button disabled>Join with ${esc(the1(o))}<small>${esc(joinBar(a, o)!)}</small></button>` : `<button data-join="${o.id}">Join with ${esc(the1(o))}<small>${joined(c!, a, o) > 0 ? `saves ${joined(c!, a, o)} silver a turn` : `${a.companies.length + o.companies.length} companies in one army`}${(a.acted || newIn(c!, a).length > 0) !== (o.acted || newIn(c!, o).length > 0) ? ` · no more marching this turn` : ""}</small></button>`}`).join("") : ""}</div>
      ${a.base ? a.acted ? "" : `<div class="stay"><button class="big" data-at="${a.at}">Storm ${PROVINCES[a.at].city}</button></div>` : `<button data-at="${a.at}">Look at ${PROVINCES[a.at].city}</button>`}${penned(c!, a) && a.companies.length < 2 ? "" : fold("more", "Split or disband", "", `<div class="orders">${a.companies.length > 1 && !a.base ? `<button data-go="split">Split this army</button>` : ""}${penned(c!, a) ? "" : ask("disband", "Disband this army", [`saves ${upkeep(c!, a)} silver a turn`, campOf(a) && `ends the siege of ${PROVINCES[campOf(a)!].city}`, generals(a.companies).length ? `generals go to court, ${generals(a.companies).reduce((n, h) => n + UNITS[h].price, 0)} silver to call back` : "they go home for good"].filter(Boolean).join(" · "), "Yes, send them all home", "risk")}</div>`, sure === "disband")}${relievers(c!, you(), a.at).includes(a) ? `<div class="stay"><button class="big" data-relieve="${a.id}">Break the siege</button></div>` : ""}`;
  }
  /** R-383: stars lost when fresh men fill these companies up. */
  const fading = (l: Company[], men = FULL) => l.reduce((n, k) => { const come = Math.min(FULL - k.men, men); return n + (UNITS[k.type].general || come <= 0 ? 0 : drilled(k) - drilled({ xp: Math.round(10 * (k.xp ?? 0) * k.men / (k.men + come)) / 10 })); }, 0);
  /** R-372: soldiers in the city beyond those who find a place. */
  const spareIn = (p: ProvinceId, def: Company[]) => { const n = armiesAt(c!, p, c!.cities[p].owner).reduce((k, a) => k + a.companies.length, 0) - def.filter((u) => u.id >= 0).length; return n > 0 ? `<p class="key">${n} more ${n > 1 ? "companies are" : "company is"} inside, and won't fight in this battle.</p>` : ""; };
  /** R-359: the companies picked to leave. */
  let parting: number[] = [];
  /** The city this army is camped outside. */
  /** R-433: which companies count. */
  const ofForty = (p?: ProvinceId) => (p && !c!.cities[p].siege?.ring ? "companies" : `companies of ${WHOLE} men or more`);
  /** R-414: a siege begun this season has lasted none yet. */
  const since = (s: { on: number; turns: number; all?: number }) => { const n = camping(s as never) - +(s.on === c!.turn); return n ? `for ${seasons(n)}` : "just begun"; };
  const campOf = (a: Army) => PROVINCE_IDS.find((p) => c!.cities[p].siege?.army === a.id);
  const reach = (a: Army) => (a.acted || penned(c!, a) || newIn(c!, a).length ? [] : [...(a.base ? [a.at] : []), ...PROVINCES[a.at].near].filter((p) => !(a.base && p !== a.at && c!.cities[p].owner !== you()) && !peace(c!, you(), campAt(c!, you(), p)?.owner ?? c!.cities[p].owner)));
  /** The captains' reckoning for the last campaign and attack asked about: it takes a moment to work out. */
  let hard = false, /** R-393: the map a new campaign will be played on. */ on = saved?.campaign.map ?? FIRST_MAP;
  let asked: { c: Campaign; key: string; n: ReturnType<typeof prospects> } | null = null;
  const chance = (id: number, p: ProvinceId) => { const key = `${id} ${p}`; if (asked?.c !== c || asked!.key !== key) asked = { c: c!, key, n: prospects(c!, id, p) }; return asked!.n; };
  /** R-263: everybody's next step of arms or armour. */
  const verdictOf = (odds: number) => (odds >= 0.9 ? "You look much stronger" : odds >= 0.7 ? "You look stronger" : odds >= 0.55 ? "Slightly in your favour" : odds >= 0.45 ? "It looks even" : odds >= 0.3 ? "Slightly against you" : odds >= 0.1 ? "They look stronger" : "They look much stronger");
  const guess = (odds: number) => (odds < 0.1 ? "Your captains see no way to win." : `Your captains win about ${Math.min(9, Math.round(odds * 10))} in 10.${odds < 0.3 ? "" : ""}`);
  /** R-334: the page for attacking a camp outside one of the player's own cities. */
  function tents(v: View & { at: "target" }): string {
    const a = armyOf(c!, v.id)!, p = v.to, k = campAt(c!, you(), p)!, inside = a.at === p, ours = c!.cities[p].owner === you(), thin = inside ? shutIn(c!, a) : marchLoss(c!, a), city = PROVINCES[p].city, { odds, cost: price } = chance(a.id, p);
    return `<div class="top"><h2>${ours ? `Break the siege of ${city}?` : `Attack the camp outside ${city}?`}</h2><p class="whose">${owner(k.owner)}</p></div>
      <div class="odds ${odds >= 0.65 ? "good" : odds <= 0.35 ? "bad" : ""}"><b>${verdictOf(odds)}</b><table class="versus"><tr><td></td><th>You</th><th>They</th></tr><tr><th>Companies</th><td>${placed(a.companies)}</td><td>${placed(k.companies)}</td></tr><tr><th>Men</th><td>${Math.round(men(a.companies) * (1 - thin))}</td><td>${men(k.companies)}</td></tr></table>${odds >= 0.3 ? `<p>A win costs about <b>${Math.max(10, Math.round(price / 10) * 10)} men</b> for good.</p>` : ""}<small>${guess(odds)}</small></div>
      <ul class="effects">${trading(c!, you(), k.owner as RealmId) ? `<li class="bad"><b>Breaks your trade</b> No trade or truces for ${seasons(FAITHLESS)}, and unrest +${ANGER} in your cities</li>` : ""}${generals(a.companies).length ? "" : `<li class="bad"><b>No general</b> your men hit 10% less hard, and lose 25% more morale. <b>If beaten, the army is gone</b></li>`}<li class="good"><b>In the open</b> no walls and no townsfolk on either side</li><li class="good"><b>If you win</b> the siege is over${inside ? "" : ours ? `, and your army moves into ${city}` : ``}</li>${thin ? `<li class="bad"><b>${inside ? "Shut in" : "Winter"}</b> ${Math.round(thin * 100)}% ${inside ? "fewer of your men are fit to fight" : "of your men lost on the way"}</li>` : ""}</ul>
      ${part("Their camp", roster(k.companies, false, undefined, k.owner) + key(k.companies) + wayOf(k.owner))}
      <div class="stay pair"><button class="${odds < 0.3 ? "" : "big"}" data-do="relieve">Attack the camp</button>${inside || !ours ? "" : `<button data-do="march-in">March into ${city}<small>leave the camp alone</small></button>`}${back("Not now", "army")}</div>`;
  }
  function target(v: View & { at: "target" }): string {
    if (campAt(c!, you(), v.to)) return tents(v);
    const a = armyOf(c!, v.id)!, p = v.to, x = c!.cities[p], engine = engines(c!, you()), guns = breakers(c!, a), led = generals(a.companies).length > 0, cold = a.at === p ? 0 : marchLoss(c!, a), def = garrison(c!, p, guns), { odds, cost: price } = chance(a.id, p), w = walls(c!, p, guns), done = x.siege?.turns ?? 0, other = !!x.siege && x.siege.army !== a.id, shut = a.at !== p && !!c!.cities[a.at].siege, held = citiesOf(c!, you()).length, more = strain(held + 1) - strain(held);
    const risk = stakes(c!, you(), p), camp = stakes(c!, you(), p, true), partner = x.owner !== "free" && trading(c!, you(), x.owner), less = (s: typeof risk) => [and(s.lost.map((g) => GOODS[g].name.toLowerCase())), s.silver && `${s.silver} silver a turn`].filter(Boolean).join(", and ");
    const own = x.siege && armyOf(c!, x.siege.army), camped = own && own !== a && own.owner === you() ? own : undefined, full = camped ? reinforceBar(c!, you(), a.id, p) : null;
    // R-416: how the city would take it, and who could come for it.
    const won = order(c!, (d) => { Object.assign(d.cities[p], { owner: you(), held: 0, worn: 0, unrest: Math.min(70, Math.max(35, x.unrest + 15)), tax: 1, raised: 0, siege: null }); d.armies = d.armies.filter((k) => k.at !== p || k.id === a.id); Object.assign(armyOf(d, a.id)!, { at: p, base: undefined }); }), rise = Math.round(unrestChange(won, p)), beside = c!.armies.filter((k) => k.owner !== you() && k.owner !== "free" && k.at !== p && PROVINCES[p].near.includes(k.at));
    const after = `<li class="bad"><b>Unrest there</b> starts at ${Math.round(won.cities[p].unrest)}, ${rise ? `${signed(rise)} a turn with your army inside` : "steady with your army inside"}</li>${beside.length ? `<li class="bad"><b>Next door</b> ${and(beside.map((k) => `${k.companies.length} at ${PROVINCES[k.at].city}`))}</li>` : ""}${x.owner !== "free" && !partner ? `<li class="bad"><b>No trade</b> with ${the(x.owner)} for ${seasons(PARTED)}</li>` : ""}`;
    const pays = camped ? together(c!, a.id, p) : a, now = Math.round(siegeLoss(c!, pays) * 100), next = Math.round(campLoss(c!, pays, p) * 100), wear = `you ${now}%${next !== now ? ` this season and ${next}% next` : ""}`;
    const ford = fordAt({ at: p, from: a.at, army: a.id, side: "att", seed: 0, rain: false });
    return `<div class="top"><h2>Attack ${PROVINCES[p].city}?</h2><p class="whose">${owner(x.owner)}</p></div>
      <div class="odds ${odds >= 0.65 ? "good" : odds <= 0.35 ? "bad" : ""}"><b>${verdictOf(odds)}</b><table class="versus"><tr><td></td><th>You</th><th>They</th></tr><tr><th>Companies</th><td>${a.companies.length}</td><td>${def.length}</td></tr><tr><th>Men</th><td>${Math.round(men(a.companies) * (1 - cold))}</td><td>${men(def)}</td></tr></table>${odds >= 0.3 ? `<p>A win costs about <b>${Math.max(10, Math.round(price / 10) * 10)} men</b> for good.</p>` : ""}<small>${guess(odds)}</small></div>
      <ul class="effects">${partner ? `<li class="bad"><b>Breaks your trade</b> ${less(camp) ? `you lose ${less(camp)}. ` : ""}No trade or truces for ${seasons(FAITHLESS)}, and unrest +${ANGER} in your cities</li>` : less(risk) ? `<li class="bad"><b>Ends your trade</b> you lose ${less(risk)}</li>` : ""}${risk.shun ? `<li class="bad"><b>${held + 1} provinces</b> your cities pay ${Math.round(100 * shunBy(order(c!, (d) => { d.cities[p].owner = you(); }), you()))}% less (−${risk.shun} silver)${more ? `, unrest +${more} a turn in all` : ""}${held + 1 === BIG ? `, ${REALM_IDS.every((r) => r === you() || citiesOf(c!, r).some((q) => q !== p)) ? `${less(risk) ? "" : "nobody trades with you, "}and the others may unite` : less(risk) ? "" : "and nobody trades with you"}` : ""}</li>` : ""}${w ? `<li class="bad"><b>${fort(x)}</b> their armour +${w * 12}${a.companies.some((u) => UNITS[u.type].mounted) ? ", and your riders can't get round them" : ""}</li>` : ""}${ford ? `<li class="bad"><b>A river</b> charges 30% weaker at the ford</li>` : ""}${guns && x.fort ? `<li class="good"><b>${[engine && "Siege engines", guns > +engine && "Castle-breaker"].filter(Boolean).join(" and ")}</b> their walls −${guns} step${guns > 1 ? "s" : ""}</li>` : ""}${def.length > MOST ? `<li class="bad"><b>Reserve</b> ${def.length - MOST} of theirs wait, and come in as others fall</li>` : ""}${keeperIn(c!, p) ? `<li class="bad"><b>${esc(shortName(c!, keeperIn(c!, p)!))} is inside:</b> hunger weakens them half as much</li>` : ""}${led ? "" : `<li class="bad"><b>No general</b> your men hit 10% less hard, and lose 25% more morale. <b>If beaten, the army is gone</b></li>`}${def.some((u) => u.id >= 0) && !generals(def).length ? `<li class="good"><b>Their soldiers have no general</b> they hit 10% less hard</li>` : ""}${hunger(c!, x) ? `<li class="good"><b>Besieged ${seasons(starved(c!, x))}</b> fewer men${Math.floor(hunger(c!, x)) ? ", weaker walls" : ""}</li>` : ""}${cold ? `<li class="bad"><b>Winter</b> ${Math.round(cold * 100)}% of your men lost on the way.</li>` : ""}</ul>${fold("after", "What it wins and costs", "", `<ul class="effects">${gain(c!, you(), p) ? `<li class="good"><b>Wins you ${GOODS[p].name.toLowerCase()}</b> ${GOODS[p].text}</li>` : ""}${more && !risk.shun ? `<li class="bad"><b>One more city to watch</b> unrest +${more} a turn in all</li>` : ""}<li class="bad"><b>Storming</b> its people −${TOLL_OF_WAR.storm * 100}%${x.buildings.length ? `, and the ${BUILDINGS[x.buildings.at(-1)!].name.toLowerCase()} ${/s$/.test(BUILDINGS[x.buildings.at(-1)!].name) ? "burn" : "burns"}` : ""}</li>${after}<li class="bad"><b>Besieging</b> its people −${TOLL_OF_WAR.siege * 100}% a season${!partner && less(camp) ? `, and cuts off ${less(camp)}` : ""}</li></ul>`)}
      ${part("Defenders", roster(def, false, undefined, x.owner) + key(def) + spareIn(p, def) + wayOf(x.owner))}
      <div class="stay pair"><button class="${odds < 0.3 ? "" : "big"}" data-do="attack">Attack</button>
      ${campOf(a) === p ? "" : camped ? `<button data-do="reinforce" ${full ? "disabled" : ""}>Join the siege<small>${full ?? `${a.companies.length + camped.companies.length} companies in one camp, ${men(pays.companies)} men, ${wear}${camped.acted ? "" : " · no storming until next turn"}`}</small></button>` : `<button data-do="besiege" ${done >= 3 || other || shut || !led || ringers(a.companies) < RING ? "disabled" : ""}>Besiege<small>${shut ? "your own army is shut in" : !led ? "only a general can besiege" : ringers(a.companies) < RING ? `it takes ${RING} ${ofForty()}` : other ? "another army is camped there" : done >= 3 ? "they have nothing left to starve" : `each season they lose ${keeperIn(c!, p) ? 8 : 15}%${walls(c!, p) ? " and their walls weaken" : ""}, ${wear}`}</small></button>`}${back("Not now", "army")}</div>`;
  }
  const panel = () => (view.at === "news" ? news() : view.at === "journal" ? journal() : view.at === "realm" ? realm() : view.at === "talk" ? talk(view.with) : view.at === "city" && spot ? city(view.tab) : view.at === "army" && armyOf(c!, view.id) ? army(view) : view.at === "target" && armyOf(c!, view.id) ? target(view) : realm());

  // ---- Pages ----
  function over(): string {
    if (reading) return `<main class="page read"><h1>${REALMS[you()].name}, ${START_YEAR} to ${yearOf(c!)}</h1><div class="story">${pages(false)}</div><div class="stay"><button data-do="close-journal">Back</button></div></main>`;
    const [h, t] = MAP.words.ends[c!.over!], who = HOUSE_IDS.filter((x) => c!.lords[x].owner === you() && c!.lords[x].state !== "away");
    return `<main class="page${/win/.test(c!.over!) ? " won" : ""}"><h1>${h}</h1><p>${t}</p><div class="heads">${who.map((x) => portrait(x as TypeId)).join("")}</div>
      <p>${REALMS[you()].name}, ${whenOf(c!)}: ${citiesOf(c!, you()).length} province${citiesOf(c!, you()).length === 1 ? "" : "s"}, battles won ${c!.won}, lost ${c!.lost}.${who.length ? ` At your side at the end: ${esc(and(who.map((x) => lordName(c!, x))))}.` : ""}</p>
      ${part("Who holds what", REALM_IDS.map((r) => `<p>${owner(r)}: ${citiesOf(c!, r).map((p) => PROVINCES[p].city).join(", ") || "nothing"}</p>`).join(""))}${c!.over === "win" ? `<button class="big" data-do="play-on">Play on to ${END_YEAR}<small>Your win stands.</small></button>` : ""}<button data-do="open-journal">Read your journal</button><button class="${c!.over === "win" ? "" : "big"}" data-do="pick">Play another campaign</button><button data-do="title">Title page</button></main>`;
  }
  function screen(): string {
    const d = c!, a = view.at === "army" || view.at === "target" ? armyOf(d, view.id) : view.at === "city" && view.march !== undefined ? armyOf(d, view.march) : undefined, mine = d.armies.filter((x) => x.owner === you());
    return `<main class="realm"><header><div><h1>${cap(whenOf(d))}</h1><span>${REALMS[you()].name}${d.hard ? " (Hard)" : ""} · ${progress()}</span></div>
        <nav><span class="purse">${d.silver[you()]} silver <small>${signed(balance(d, you()))}</small></span><button class="tomap" data-do="slide">Map</button>${past.length ? `<button data-do="undo">Undo</button>` : ""}${noise()}<button data-go="realm">Realm</button><button class="end" data-do="end">End turn</button></nav></header>
      <section class="island">${map({ cities: Object.fromEntries(PROVINCE_IDS.map((p) => { const x = d.cities[p]; return [p, { owner: x.owner, fort: x.fort, mood: mood(x.unrest), trend: x.owner === you() ? Math.sign(unrestChange(d, p)) : 0, siege: x.siege ? armyOf(d, x.siege.army)?.owner ?? null : null, folk: x.owner === you() ? 0 : militia(d, p).length }]; })) as never, winter: isWinter(d), goods: goodsOf(d, you()).map((g) => g.p), trade: REALM_IDS.filter((r) => trading(d, you(), r)).flatMap((r) => [...wares(d, you(), r), ...wares(d, r, you())].flatMap((w) => (w.road && w.road.length > 1 ? [w.road] : []))), chosen: view.at === "target" ? view.to : view.at === "city" ? spot : null, army: a?.id ?? null, reach: a && (view.at === "army" || view.at === "city") ? reach(a) : [],
        tokens: d.armies.map((x) => ({ id: x.id, owner: x.owner, at: x.at, size: x.companies.length, spent: x.owner === you() && x.acted, mine: x.owner === you(), camped: d.cities[x.at].siege?.army === x.id })) })}</section>
      <aside aria-live="polite"><button class="grip" data-do="slide" aria-label="Show or hide the map"></button>${note ? `<p class="note" role="status">${esc(note)}</p>` : ""}${sure === "end" ? `<h2>End the turn?</h2>${worst()}${loose(mine)}${exposed(c!).length && !/>No army in /.test(loose(mine)) ? `<p class="alarm"><b>No army, enemy next door:</b> ${and(exposed(c!).map((p) => PROVINCES[p].city))}</p>` : ""}<div class="stay"><button class="big" data-do="end">End the turn</button><button data-do="stay">Not yet</button></div>` : `<div class="flow">${panel()}</div>`}</aside></main>`;
  }
  /** What is still undone this turn, each with the way to see to it. Empty when nothing is. */
  /** R-447: before a turn ends, the worst first: cities besieged, and cities in riot. */
  const worst = () => { const l = citiesOf(c!, you()), line = (what: string, on: ProvinceId[]) => (on.length ? `<p class="alarm"><b>${what}:</b> ${and(on.map((p) => PROVINCES[p].city))}</p>` : ""); return line("Besieged", l.filter((p) => c!.cities[p].siege)) + line("Riot", l.filter((p) => c!.cities[p].unrest >= RIOT)); };
  function loose(mine = c!.armies.filter((x) => x.owner === you())): string {
    const idle = citiesOf(c!, you()).filter((p) => !c!.cities[p].work && !c!.cities[p].siege && jobs(c!, p).some((j) => !j.why && (j.kind !== "fortify" || c!.cities[p].breach))), poor = c!.silver[you()] + balance(c!, you()) < 0;
    const angry = brewing(c!), n = citiesOf(c!, you()).length;
    // Only what would still help, and hasn't been done.
    const cure = (p: ProvinceId) => {
      const x = c!.cities[p], over = x.unrest + unrestChange(c!, p) - RIOT;
      const all: [string, number][] = ([["a feast", !x.feast && c!.silver[you()] >= feastCost(c!, p) ? feastCalm(c!) : 0], ["low taxes", TAXES[x.tax].unrest - TAXES[0].unrest], ...mine.filter((m) => !m.acted && m.at !== p && !x.siege && !c!.cities[m.at].siege && !newIn(c!, m).length && PROVINCES[m.at].near.includes(p)).map((m) => [`${the1(m)} from ${PROVINCES[m.at].city}`, unrestChange(c!, p) - unrestChange(order(c!, (d) => march(d, you(), m.id, p)), p)] as [string, number]), ["letting another city go", n > 1 ? strain(n) - strain(n - 1) : 0]] as [string, number][]).filter(([, by]) => by > 0);
      const enough = all.filter(([, by]) => by > over).map(([w]) => w);
      return enough.length ? `${cap(enough.length > 1 ? `${enough.slice(0, -1).join(", ")} or ${enough.at(-1)}` : enough[0])} would stop it.` : all.reduce((k, [, by]) => k + by, 0) > over ? `It would take ${and(all.map(([w]) => w))} together.` : "Nothing will stop it now.";
    };
    const ended = REALM_IDS.filter((r) => r !== you() && c!.turn > 0 && c!.truce[pair(r, you())] === c!.turn && !trading(c!, you(), r)), bare = ended.length ? exposed(c!) : [];
    const todo = (what: string, text: string, p?: ProvinceId) => `<div class="item"><div><b>${esc(what)}</b><p>${esc(text)}</p></div>${p ? `<button data-at="${p}" aria-label="Show ${PROVINCES[p].city}">Go</button>` : ""}</div>`;
    return (c!.asks ?? []).filter((k) => k.until - c!.turn <= 1).map((k) => `<div class="item"><div><b>${esc(DILEMMAS.find((e) => e.id === k.id)!.title)}</b><p>They won't wait longer for your answer.</p></div><button data-go="news">Go</button></div>`).join("") + c!.callers.filter((k) => k.until - c!.turn <= 1 && c!.silver[you()] >= UNITS[k.who].price).map((k) => `<div class="item"><div><b>${esc(shortName(c!, k.who))} won't wait longer</b></div><button data-go="realm">Go</button></div>`).join("") + leaving(c!).map((p) => todo(`${PROVINCES[p].city} will throw you out`, "Send an army there, or calm it.", p)).join("") + angry.map((p) => todo(`${PROVINCES[p].city} will riot`, `${cure(p)}${c!.hold && !c!.crowned ? " A riot breaks your count." : ""}`, p)).join("")
      + (bare.length ? todo(`No army in ${and(bare.map((p) => PROVINCES[p].city))}`, `Your truce with ${and(ended.map(the))} is over.`) : "") + mine.filter((m) => tooFew(c!, m)).map((m) => todo(`The siege of ${PROVINCES[m.at].city} will end`, `It takes ${tooFew(c!, m)} ${ofForty(m.at)}, and ${ringers(m.companies, c!.cities[m.at].siege)} are left.`, m.at)).join("") + (poor ? todo("You can't pay the army", "Men will leave. Send a company home, or raise taxes.") : "") + (mine.length ? "" : todo("You have no army", "Any of your cities can raise one."))
      + (idle.length ? part("Idle cities", `<div class="chips">${idle.map((p) => `<button data-at="${p}" data-tab="work">${PROVINCES[p].city}</button>`).join("")}</div>`) : "");
  }
  const front = () => `<main class="page title"><h1>Hearth & Banner</h1><div class="heads">${MAP.art.heads.map((h) => portrait(h)).join("")}</div><p>${MAP.words.intro}</p>${note ? `<p class="note" role="status">${esc(note)}</p>` : ""}
    ${c ? `<button class="${!c.over || c.over === "win" ? "big" : ""}" data-do="resume">${!c.over ? "Continue" : c.over === "win" ? "Back to your victory" : "How it ended"}: ${REALMS[you()].name}, ${whenOf(c)}</button>` : installed() ? `<button data-do="unpack">Bring your campaign<small>Copied from Safari</small></button>` : ""}<button class="${c && (!c.over || c.over === "win") ? "" : "big"}" data-do="${MAPS[on].story ? "story" : "pick"}">New campaign<small>${MAP.words.span}</small></button><button data-do="single">Single battles<small>Five set battles, from 1138 to 1464</small></button>${canInstall() ? `<button data-do="install">Install<small>Put the game on your Home Screen</small></button>` : ""}<button data-do="changes">What's new<small>${esc(RELEASES[0].name)}</small></button><a class="maker" href="https://cghyzel.github.io/" target="_blank" rel="noopener author">More by Chris Ghyzel</a></main>`;
  /** R-437: what changed, version by version. */
  const changes = () => `<main class="page title changes"><section class="chronicle"><h1>What's new</h1>${RELEASES.map((r) => `<h3>${esc(r.name)}</h3>${r.intro ? `<p>${esc(r.intro)}</p>` : ""}<ul>${r.changes.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`).join("")}</section><div class="stay"><button data-do="title">Back</button></div></main>`;
  /** R-408: how it began. */
  const story = () => { const m = MAPS[on], s = m.story!; return `<main class="page title story"><section class="chronicle"><h1>${s.title}</h1><div class="past">${s.past.map((x) => `<p><time>${esc(x.date)}</time><b>${esc(x.title)}</b> ${esc(x.text)}</p>`).join("")}</div><h3>${m.years[0]}: the three sides</h3><div class="sides">${Object.entries(s.sides).map(([r, x]) => `<p style="--o:${m.realms[r].colour}"><b>${esc(x.who)}</b> ${esc(x.text)}</p>`).join("")}</div></section><div class="foot"><button class="big" data-do="pick">Choose your kingdom</button><button data-do="title">Back</button></div></main>`; };
  const WHO: Record<string, string> = { england: "Foot knights hold the line, and companies side by side are hard to hurt.", scotland: "The first blow hits hardest. Galwegians charge without armour.", anjou: "Special moves are ready sooner. Gwent bows pick off one company at a time." };
  /** "the summer of 1143", by the years of the campaign's own map. */
  const seasonOn = (k: Campaign) => `the ${k.turn % 2 ? "winter" : "summer"} of ${MAPS[k.map].years[0] + Math.floor(k.turn / 2)}`;
  const pick = () => sure?.startsWith("side ") && c ? `<main class="page title"><h1>Start again?</h1><p>This ends your campaign as ${MAPS[c.map].realms[you()].name.replace(/^The /, "the ")} in ${seasonOn(c)}.</p><button class="big" data-do="title">Keep playing it</button><button class="risk" data-side="${sure.slice(5)}">Start again as ${REALMS[sure.slice(5) as RealmId].name}</button></main>` : `<main class="page title pick">${Object.keys(MAPS).length > 1 ? `<div class="three two" role="group" aria-label="Map">${Object.values(MAPS).map((m) => `<button data-map="${m.id}" aria-pressed="${on === m.id}">${m.name}<small>${m.years.join(" to ")}</small></button>`).join("")}</div>` : ""}<div class="choose"><h1>Who are you?</h1><div class="three two" role="group" aria-label="Difficulty"><button data-do="normal" aria-pressed="${!hard}">Normal</button><button data-do="hard" aria-pressed="${hard}">Hard</button></div></div>${hard ? `<p>The other realms earn a quarter more than you would. Your armies and feasts calm a city less.</p>` : `<p>The other realms earn 15% less than you would.</p>`}${c && !c.over ? `<p>Starting again ends your campaign as ${MAPS[c.map].realms[you()].name} in ${seasonOn(c)}.</p>` : ""}${REALM_IDS.map((r) => { const l = HOUSE_IDS.filter((h) => HOUSES[h].realm === r); return `<button class="side" data-side="${r}" style="--o:${REALMS[r].colour}"><span class="heads">${l.map((h) => portrait(h as TypeId)).join("")}</span><span><b>${REALMS[r].name}</b>${REALMS[r].harder ? ` <em class="harder">Harder start</em>` : ""}<small>${REALMS[r].pitch}</small><small><b class="fights">${WAYS[folkIn(r)].name}.</b> ${WHO[folkIn(r)]}</small><small>${and(l.map((h) => UNITS[h].name))} · ${PROVINCE_IDS.filter((p) => PROVINCES[p].owner === r).map((p) => PROVINCES[p].city).join(", ")}</small></span></button>`; }).join("")}<button data-do="title">Back</button></main>`;

  /** R-344: battles and pages call each house by whoever leads it now. */
  const names = () => { if (c) rename(Object.fromEntries(HOUSE_IDS.map((h) => [h, [lordName(c!, h), shortName(c!, h)]]))); };
  function draw() {
    if (stop) { stop(); stop = null; }
    if (page === "battle") return;
    useMap(c?.map); setEra(0); names();
    // The choosing screen shows people as they are when a campaign begins.
    if (page === "pick") { useMap(on); rename(Object.fromEntries(HOUSE_IDS.map((h) => [h, [REAL[h], HOUSES[h].short]]))); }
    const old = root.querySelector("aside"), top = old?.scrollTop ?? 0, was = old?.dataset.view, now = JSON.stringify([view, spot, c?.turn]), slid = root.querySelector(".realm")?.scrollTop ?? 0, north = root.querySelector(".island")?.scrollTop;
    root.innerHTML = page === "title" ? front() : page === "changes" ? changes() : page === "install" ? steps(!!c && !c.over, copied) : page === "story" ? story() : page === "pick" ? pick() : c!.over ? over() : screen();
    if (page === "map") for (const e of root.querySelectorAll(".hire small, .flow p")) e.innerHTML = e.innerHTML.replace("axes and bills", "axes");
    const side = root.querySelector("aside"); if (side) { /* R-299: the choices sit under everything else, whichever way up. */ const stay = side.querySelector(".flow > .stay"); if (stay) side.append(stay); side.dataset.view = now; if (was === now) side.scrollTop = top;
slide(slid, was, now); look(north, was === now); }
    if (wrote) { wrote = false; [...root.querySelectorAll(".pen")].filter((e) => e.textContent === (c!.journal ?? []).filter((k) => k.by === "pen").at(-1)?.title).at(-1)?.scrollIntoView?.({ block: "center" }); }
  }
  /** How far down the map to look, from 0 to 1: at a city, or with the news, at the player's own land. */
  function toward(city: ProvinceId | null): number | null {
    const l = city ? [city] : view.at === "news" ? citiesOf(c!, you()) : []; if (!l.length) return null;
    const [, top, , tall] = MAP.art.view.split(" ").map(Number); return (l.reduce((n, p) => n + MAP.art.at[p][1], 0) / l.length - top) / tall;
  }
  /** R-439: on a phone the panel slides up over the map. Pages to read open in full, a city opens beside its place on the map, and choosing an army brings the whole map back. */
  function slide(slid: number, was: string | undefined, now: string) {
    const all = root.querySelector<HTMLElement>(".realm")!, full = all.querySelector("aside")!.offsetTop - all.querySelector("header")!.offsetHeight; if (all.scrollHeight <= all.clientHeight || full <= 0) return;
    const old = was ? (JSON.parse(was) as [View])[0] : null, part = Math.min(full, 200), city = view.at === "city" && view.tab === "city" ? spot : view.at === "news" ? scene() : null;
    const y = toward(city); if (y !== null) { const box = all.querySelector(".map")!.getBoundingClientRect(); all.style.setProperty("--shift", `${Math.round(Math.max(0, Math.min(part, y * box.height - (all.clientHeight - (all.querySelector("header")!.offsetHeight)) * 0.3)))}px`); }
    const up = () => all.classList.toggle("up", all.scrollTop > 8);
    all.scrollTop = still ? Math.min(slid, full) : sure === "end" ? part : was === now ? (note ? Math.min(slid, full) : slid) : view.at === "army" && view.tab === "army" && !view.company ? (old?.at === "army" && old.id === view.id ? Math.min(slid, full) : 0) : view.at === "news" ? part : city ? Math.max(part, Math.min(slid, full)) : full;
    still = false; all.onscroll = up; up();
  }
  /** R-440: on a phone held sideways the map is taller than the screen. It stays where it was, and moves to a city opened out of sight. */
  function look(north: number | undefined, same: boolean) {
    const isle = root.querySelector<HTMLElement>(".island")!; if (isle.scrollHeight <= isle.clientHeight + 4) return;
    if (north !== undefined) isle.scrollTop = north;
    const at = view.at === "city" ? spot : view.at === "army" ? armyOf(c!, view.id)?.at : view.at === "news" ? scene() : null, far = toward(at ?? null); if (far === null || same) return;
    const y = far * isle.scrollHeight;
    if (y < isle.scrollTop + 30 || y > isle.scrollTop + isle.clientHeight - 40) isle.scrollTop = y - isle.clientHeight / 2;
  }
  /** Hands the screen to the battle, and takes it back after. */
  function fight() {
    page = "battle"; past = []; useMap(c!.map); names();
    const host = () => { const el = document.createElement("div"); el.className = "host"; root.replaceChildren(el); return el; };
    const leave = c!.fight!.side === "att" ? () => { const free = before; before = null; c = free ?? order(c!, callOff); battle = null; settled(free ? "They come back without a fight, and can still march." : "They come back without a fight, and are done for this turn."); } : () => { c = order(c!, yieldCity); battle = null; settled(""); };
    const done = (j: Journey) => { before = null; const at = c!.fight!.at; c = order(c!, (d) => finish(d, j)); battle = null; settled("", at); };
    const go = (j: Journey) => { battle = j; keep(); stop?.(); stop = mount(host(), store, { battle: j, keep: (n) => { battle = n; keep(); }, done, leave, leaving: c!.fight!.side === "att" ? "Turn back" : c!.fight!.camp !== undefined ? "Lift the siege" : "Yield the city", sure: c!.fight!.side === "att" ? undefined : c!.fight!.camp !== undefined ? `Your army loses ${Math.round(CHASED * 100)}% of its men getting away, and the siege of ${PROVINCES[c!.fight!.at].city} is over.` : `${PROVINCES[c!.fight!.at].city} will be theirs, with its ${income(c!, c!.fight!.at)} silver a turn. Nothing burns.${governorOf(c!, c!.fight!.at) ? ` ${shortName(c!, governorOf(c!, c!.fight!.at)!)}, who governs it, will be captured.` : ""}${armiesAt(c!, c!.fight!.at, you()).map((k) => { const to = fleeTo(c!, c!.fight!.at, you()); return ` ${generals(k.companies).length && to ? `${cap(the1(k))} escapes to ${PROVINCES[to].city}.` : `${cap(the1(k))} ${armyName(c!, k).led ? "is" : "are"} lost.`}`; }).join("")} This can't be undone.` }); };
    const muster = () => { const j = fightJourney(c!); if (c!.fight!.side === "def") j.custom!.hope = holding(c!); return j; };
    try { go(battle ?? muster()); } catch { go(muster()); }
  }
  function settled(text: string, at: ProvinceId | null = null) {
    note = text; fought = at; view = { at: text ? "realm" : "news" }; spot = null; page = "map"; keep();
    if (c!.fight) return fight();
    draw();
  }
  function single() { page = "battle"; const el = document.createElement("div"); el.className = "host"; root.replaceChildren(el); stop = mount(el, store, { leave: () => { page = "title"; draw(); } }); }

  /** One order. A refusal is shown, and changes nothing. */
  function give(f: (d: Campaign) => void, undo = true) {
    try { const next = order(c!, f); /* An order that changes nothing leaves nothing to undo. */ past = !undo ? [] : JSON.stringify(next) === JSON.stringify(c) ? past : [...past, c!].slice(-20); c = next; keep(); } catch (e) { note = (e as Error).message; }
  }
  function tap(d: DOMStringMap) {
    if (d.go === "split") parting = [];
    note = ""; const wanted = sure; sure = null; const r = c?.you as RealmId, sel = view.at === "army" || view.at === "target" ? view.id : view.at === "city" ? view.march ?? null : null;
    if (d.side && c && !c.over && c.turn && wanted !== `side ${d.side}`) sure = `side ${d.side}`;
    else if (d.side) { draft = ""; reading = false; c = newCampaign(newSeed(), d.side, hard, on); battle = null; past = []; page = "map"; view = { at: "news" }; spot = null; keep(); }
    else if (d.map) on = d.map;
    else if (d.sure) sure = d.sure;
    else if (d.relieve) { const id = Number(d.relieve); view = { at: "target", id, to: view.at === "city" ? spot! : armyOf(c!, id)!.at }; }
    else if (d.army) { const id = Number(d.army); view = view.at === "army" && view.id === id && !view.company && view.tab === "army" ? (still = true, { at: "realm" }) : { at: "army", id, tab: "army" }; spot = null; }
    else if (d.at) {
      const p = d.at as ProvinceId, a = sel === null ? undefined : armyOf(c!, sel);
      if (a && (p !== a.at || a.base) && !d.tab && reach(a).includes(p)) {
        // R-379: a tap on a city of your own only looks. The button there, or a second tap, marches.
        const again = view.at === "city" && spot === p;
        if (relievers(c!, r, p).includes(a)) view = { at: "target", id: a.id, to: p };
        else if (c!.cities[p].owner === r && !again) { spot = p; view = { at: "city", tab: "city", march: a.id }; }
        else if (c!.cities[p].owner === r) { give((x) => march(x, r, a.id, p)); view = { at: "army", id: a.id, tab: "army" }; }
        else view = { at: "target", id: a.id, to: p };
      } else { if (a && !a.acted && a.owner === r && newIn(c!, a).length && !d.tab && PROVINCES[a.at].near.includes(p) && !penned(c!, a)) note = "New companies can't march until next season."; spot = p; view = { at: "city", tab: d.tab === "work" ? "work" : "city" }; }
    } else if (d.go) view = d.go === "city" || d.go === "work" || d.go === "muster" || d.go === "govern" ? { at: "city", tab: d.go } : d.go === "army" || d.go === "raise" || d.go === "split" ? { at: "army", id: sel!, tab: d.go } : { at: d.go as "realm" };
    else if (d.tax) give((x) => setTax(x, r, spot!, Number(d.tax) as 0));
    else if (d.job) { give((x) => startWork(x, r, spot!, d.job as Job["kind"], (d.what || undefined) as Job["what"])); if (!note) view = { at: "city", tab: "city" }; }
    else if (d.company && view.at === "army" && view.tab === "split") { const id = Number(d.company); parting = parting.includes(id) ? parting.filter((k) => k !== id) : [...parting, id]; }
    else if (d.company) { const id = Number(d.company); view = { at: "army", id: sel!, tab: "army", company: id }; }
    else if (d.raise) give((x) => raise(x, r, sel!, d.raise as TypeId));
    else if (d.muster) { give((x) => muster(x, r, spot!, d.muster as TypeId)); if (!note) { view = { at: "army", id: c!.armies.at(-1)!.id, tab: "army" }; spot = null; } }
    else if (d.hire) { give((x) => hire(x, r, d.hire as House, court(x, r)!)); if (!note) { note = `“${HOUSES[d.hire as House].oath}”`; view = { at: "army", id: c!.armies.at(-1)!.id, tab: "army" }; } }
    else if (d.join) { const to = Number(d.join); give((x) => join(x, r, to, sel!)); }
    else if (d.kit) give((x) => equip(x, r, sel!, (view as { company: number }).company, d.kit as Kit));
    else if (d.to) { const id = (view as { company: number }).company; give((x) => transfer(x, r, sel!, id, Number(d.to))); if (!note) view = armyOf(c!, sel!) ? { at: "army", id: sel!, tab: "army" } : { at: "army", id: Number(d.to), tab: "army" }; }
    else if (d.govern) { give((x) => appoint(x, r, d.govern as House, spot!)); if (!note) view = { at: "city", tab: "city" }; }
    else if (d.decide) { const o = DILEMMAS.find((k) => k.id === d.decide)!.answers.find((k) => k.id === d.answer)!; give((x) => decide(x, d.decide!, d.answer as AnswerId)); if (!note) note = `${o.name}: it is done.`; }
    else if (d.call) { give((x) => callUp(x, r, d.call as House, court(x, r)!)); if (!note) view = { at: "army", id: c!.armies.at(-1)!.id, tab: "army" }; }
    else if (d.oath) { let yes = false; give((x) => { yes = askOath(x, r, d.oath as House); }, false); note = yes ? `${lordName(c!, d.oath as House)} swears to you: “${c!.lords[d.oath as House].gen > 1 ? "What my house swore, I swear." : HOUSES[d.oath as House].oath}”` : "“No,” they say. “And don't ask me twice.”"; }
    else if (d.ransom) give((x) => ransom(x, d.ransom as House));
    else if (d.with) view = { at: "talk", with: d.with as RealmId };
    else if (d.trade) { const o = d.trade as RealmId; give((x) => shake(x, r, o)); if (!note) note = `You trade with ${the(o)} now.`; }
    else if (d.league) { const o = d.league as RealmId; give((x) => swear(x, r, o)); if (!note) note = `You and ${the(o)} are sworn against ${the(foeOf(o))}.`; }
    else if (d.accept) { const o = d.accept as RealmId, kind = c!.offers.find((k) => k.from === o)?.kind; give((x) => (kind === "league" ? swear : shake)(x, r, o)); if (!note) note = kind === "league" ? `You and ${the(o)} are sworn against ${the(foeOf(o))}.` : `You trade with ${the(o)} now.`; }
    else if (d.truce) give((x) => buyTruce(x, r, d.truce as RealmId));
    else switch (d.do) {
      case "title": page = "title"; reading = false; break;
      case "open-journal": reading = true; break;
      case "close-journal": reading = false; break;
      case "write": give((x) => write(x, draft)); if (!note) { draft = ""; folds.set("write", false); folds.set(`year ${yearOf(c!)}`, true); wrote = true; } break;
      case "story": page = "story"; break;
      case "changes": page = "changes"; break;
      case "install": copied = ""; if (install()) return; page = "install"; break;
      case "pack": { const said = (t: string) => { copied = t; if (page === "install") draw(); }; if (!navigator.clipboard) return said("Can't copy"); navigator.clipboard.writeText(pack(store)).then(() => said("Copied"), () => said("Can't copy")); return; }
      case "unpack": {
        const none = () => { note = "No campaign to bring. In Safari, tap Install, then Copy."; if (page === "title") draw(); note = ""; };
        if (!navigator.clipboard?.readText) return none();
        navigator.clipboard.readText().then((t) => { if (c || page !== "title") return; if (!unpack(store, t)) return none(); const s = loadCampaign(store)!; c = s.campaign; battle = s.battle; before = s.before ?? null; past = []; draw(); }, none); return;
      }
      case "pick": page = "pick"; break;
      case "normal": hard = false; break;
      case "hard": hard = true; break;
      case "single": return single();
      case "resume": page = "map"; view = { at: "news" }; if (c!.fight && !c!.over) return fight(); break;
      case "undo": { still = true; const pen = c!.journal?.at(-1), was = sel === null ? null : armyOf(c!, sel)?.at; c = past.at(-1)!; past = past.slice(0, -1); keep(); if (pen?.by === "pen" && !c.journal?.some((k) => k.by === "pen" && k.title === pen.title && k.turn === pen.turn) && !draft) draft = pen.title; if (sel !== null && !armyOf(c, sel)) view = { at: "realm" }; if (view.at === "army") view = { at: "army", id: view.id, tab: view.tab }; else if (view.at === "target") view = { at: "army", id: view.id, tab: "army" }; /* A march taken back leaves nobody chosen, or the next tap would march them again. */ if (sel !== null && armyOf(c, sel)?.at !== was) view = { at: "realm" }; break; }
      case "stay": break;
      case "end-trade": { const o = (view as { with: RealmId }).with; give((x) => endTrade(x, r, o)); if (!note) note = "The trade is over."; break; }
      case "recall": give((x) => recall(x, r, spot!)); break;
      case "feast": give((x) => feast(x, r, spot!)); break;
      case "play-on": c = order(c!, playOn); past = []; view = { at: "realm" }; keep(); break;
      case "refill": give((x) => refillOne(x, r, sel!, (view as { company: number }).company)); break;
      case "refill-all": give((x) => { for (const u of [...armyOf(x, sel!)!.companies].sort((m, n) => m.men - n.men)) if (u.men < FULL && refillPrice(x, r, u, x.silver[r]).men > 0) refillOne(x, r, sel!, u.id); }); break;
      case "let-go": { const p = spot!; give((x) => letGo(x, r, p)); if (c!.cities[p].owner === "free") note = `${PROVINCES[p].city} looks after itself now.`; break; }
      case "unburden": give((x) => split(x, r, sel!, newIn(x, armyOf(x, sel!)!).map((u) => u.id))); break;
      case "split": { give((x) => split(x, r, sel!, parting)); if (!note) view = { at: "army", id: c!.armies.at(-1)!.id, tab: "army" }; break; }
      case "rest": { const id = (view as { company: number }).company, h = armyOf(c!, sel!)!.companies.find((u) => u.id === id)!.type as House; give((x) => rest(x, r, sel!, h)); view = armyOf(c!, sel!) ? { at: "army", id: sel!, tab: "army" } : { at: "realm" }; break; }
      case "stopwork": give((x) => stopWork(x, r, spot!)); break;
      case "disband": give((x) => sendHome(x, r, sel!)); if (!note) note = "They have gone home."; view = { at: "realm" }; break;
      case "dismiss": give((x) => dismiss(x, r, sel!, (view as { company: number }).company)); view = armyOf(c!, sel!) ? { at: "army", id: sel!, tab: "army" } : { at: "realm" }; break;
      case "attack": { const to = (view as { to: ProvinceId }).to; before = c; give((x) => { putAway(x); march(x, r, sel!, to); }, false); if (c!.fight) return fight(); break; }
      case "relieve": { const to = (view as { to: ProvinceId }).to; before = c; give((x) => { putAway(x); relieve(x, r, sel!, to); }, false); if (c!.fight) return fight(); break; }
      case "march-here": { const id = sel!, to = spot!; give((x) => march(x, r, id, to)); if (!note) { view = { at: "army", id, tab: "army" }; spot = null; } break; }
      case "march-in": { const to = (view as { to: ProvinceId }).to; give((x) => march(x, r, sel!, to)); view = { at: "army", id: sel!, tab: "army" }; break; }
      case "reinforce": { const to = (view as { to: ProvinceId }).to, id = c!.cities[to].siege!.army; give((x) => reinforce(x, r, sel!, to)); if (!note) view = { at: "army", id, tab: "army" }; break; }
      case "besiege": { const to = (view as { to: ProvinceId }).to; give((x) => besiege(x, r, sel!, to)); if (!note) { note = `The siege of ${PROVINCES[to].city} begins. It goes on until you storm the city or march away.`; view = { at: "army", id: sel!, tab: "army" }; } break; }
      case "end": fought = null;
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
    // R-439: a tap on the sea lowers the panel.
    if (!el && (e.target as Element).closest(".island")) root.querySelector(".realm")!.scrollTo?.({ top: 0, behavior: "smooth" });
    if (el?.dataset.do === "slide") { if (el.matches(".tomap") && !root.querySelector(".realm.up")) return; const all = root.querySelector<HTMLElement>(".realm")!; all.scrollTo({ top: all.scrollTop > 8 ? 0 : all.scrollHeight - all.clientHeight > 0 ? all.querySelector("aside")!.offsetTop - all.querySelector("header")!.offsetHeight : 0, behavior: "smooth" }); return; }
    if (el && !(el as HTMLButtonElement).disabled) press(el.dataset);
  });
  root.addEventListener("input", (e) => { const el = e.target as HTMLTextAreaElement; if (el.dataset.draft !== undefined) draft = el.value; });
  root.addEventListener("keydown", (e) => {
    const el = e.target as HTMLElement;
    // R-397: one line at a time, so Return adds it.
    if (el.dataset.draft !== undefined) { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); press({ do: "write" }); } return; }
    if (page !== "battle" && ["Enter", " "].includes(e.key) && el.getAttribute("role") === "button") { e.preventDefault(); press(el.dataset); }
  });
  listen(() => { if (page === "title") draw(); });
  try { draw(); } catch { c = null; battle = null; page = "title"; draw(); }
}
