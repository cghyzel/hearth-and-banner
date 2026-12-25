import { map } from "../art/map";
import { company, portrait, setColours, setEra } from "../art/figures";
import { hunger, pair, prospects, slip, leaving, shutIn, holding, placed, raising, FULL, MOST, WAGES, armiesAt, armyOf, askOath, balance, besiege, buyTruce, nearlyKing, callOff, callUp, citiesOf, defenders, dismiss, endTurn, equip, equipCost, feast, feastCost, fightJourney, fordAt, finish, generals, income, jobs, lordName, march,
  mood, newCampaign, oathChance, order, playOn, raise, raises, ransom, realmMight, refillOne, seat, setTax, startWork, transfer, truceLeft, unrestCauses, unrestChange, wagesOf, walls, whenOf, isWinter, engines, marchLoss, siegeLoss, fame, yieldCity, letGo, exposed, brewing, militia, strain, MAX_RAISE, RAISE_MEN, RANSOM, feastCalm, RIOT, TRUCE_TURNS, trucePrice,
  type Army, type Campaign, type Job, type News } from "../core/campaign";
import { refillCost, numbers, type Company, type Journey, type Kit } from "../core/journey";
import { BUILDINGS, CRAFTS, END_YEAR, realRulers, FORTS, HOLD, HOUSES, HOUSE_IDS, PROVINCES, PROVINCE_IDS, REALMS, REALM_IDS, TAXES, TO_WIN, seasons, type BuildingId, type CraftId, type House, type Owner, type ProvinceId, type RealmId } from "../data/realm";
import { KIT, UNITS, WAYS, unitOf, folkOf, type TypeId } from "../data/units";
import { loadCampaign, saveCampaign, type Store } from "../storage";
import { mount } from "./app";

type View = { at: "realm" } | { at: "news" } | { at: "city"; tab: "city" | "work" } | { at: "army"; id: number; tab: "army" | "raise"; company?: number } | { at: "target"; id: number; to: ProvinceId };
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
  let past: Campaign[] = [], /** How things stood before the attack now being mustered, so that turning back costs nothing. */ before: Campaign | null = null;
  const you = () => c!.you, keep = () => saveCampaign(store, c && { campaign: c, battle });

  // ---- Small pieces ----
  const cost = (n: number) => `<span class="cost">${n} silver</span>`;
  const part = (name: string, body: string, cls = "") => (body ? `<section class="part ${cls}"><h3>${name}</h3>${body}</section>` : "");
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
  /** R-250: said wherever a turn might be ended. */
  /** R-274: what the numbers on the map stand for. */
  const LEGEND = `<p class="key">On the map, a shield counts the companies in an army, and a white house counts the townsfolk who would turn out.</p>`;
  /** Your cities that are calm enough today, and won't be in two turns. */
  const climbing = () => citiesOf(c!, you()).filter((p) => { const x = c!.cities[p], n = unrestChange(c!, p); return n > 0 && x.unrest < RIOT && x.unrest + n < RIOT && x.unrest + 2 * n >= RIOT; });
  const alarm = () => { const gone = leaving(c!).map((p) => PROVINCES[p].city), l = exposed(c!).map((p) => PROVINCES[p].city), soon = brewing(c!).map((p) => PROVINCES[p].city); return (gone.length ? `<p class="alarm"><b>About to throw you out:</b> ${and(gone)}. Only an army or a calmer city will stop it.</p>` : "") + (soon.length ? `<p class="alarm"><b>Close to a riot:</b> ${and(soon)}, by the end of this turn.</p>` : "") + (climbing().length ? `<p class="alarm"><b>Rising fast:</b> ${and(climbing().map((p) => `${PROVINCES[p].city} (${signed(unrestChange(c!, p))} a turn)`))}. That is a riot in two turns.</p>` : "") + (l.length ? `<p class="alarm"><b>Only townsfolk:</b> ${and(l)} ${l.length > 1 ? "have" : "has"} no army, and an enemy is next door. Townsfolk alone rarely stop an army.</p>` : ""); };
  const fort = (x: Campaign["cities"][ProvinceId]) => FORTS[x.fort] + (x.breach ? ", breached" : "");
  const back = (text: string, to: string) => `<button class="back" data-go="${to}">${text}</button>`;
  const ask = (key: string, label: string, small: string, yes: string) => (sure === key ? `<button data-do="stay">No, leave it</button><button data-do="${key}" class="grave">${yes}</button>` : `<button data-sure="${key}">${label}<small>${small}</small></button>`);

  // ---- The side panel ----
  function news(): string {
    const l = c!.news, big = l.filter((n) => n.big), rest = l.filter((n) => !n.big);
    const item = (n: News) => `<div class="item${n.big ? " main" : ""}">${n.who ? portrait(n.who as TypeId) : ""}<div><b>${esc(n.title)}</b>${n.real ? `<em class="new">This really happened</em>` : ""}<p>${esc(n.text)}</p></div>${n.at ? `<button data-at="${n.at}" aria-label="Show ${PROVINCES[n.at].city}">Go</button>` : ""}</div>`;
    if (!c!.turn && !l.length) return `<h2>${REALMS[you()].ruler}, ${whenOf(c!)}</h2><p>${esc(REALMS[you()].pitch)}</p>
      ${part("How it goes", `<ol class="steps"><li>Tap one of your cities to set it to work: grow, build, fortify or study.</li><li>Tap an army to raise companies, then tap a lit province to march there.</li><li>End the turn. A season passes, silver comes in, and the others move.</li><li>Summer is for marching. In winter an army loses men on its way to an attack, and more outside a besieged city.</li></ol>`)}
      ${part("How to win", `<p>Hold ${TO_WIN} of the 11 provinces for ${seasons(HOLD)} with none in riot, or hold more than anybody else at the end of ${END_YEAR}.</p>`)}${LEGEND}${back("Your realm", "realm")}`;
    return `<h2>${cap(whenOf(c!))}: the news</h2><p class="key">${realRulers(c!.turn)}</p>${[...big, ...rest].map(item).join("") || `<p>${citiesOf(c!, you()).some((p) => c!.cities[p].unrest >= 50) ? "No news, but not every city is calm. Look at the map." : PROVINCE_IDS.some((p) => { const x = c!.cities[p]; return x.owner === you() && (!!x.siege || (c!.turn > 0 && x.held === 1)); }) ? "Nothing else to tell. That was enough for one season." : isWinter(c!) ? "A quiet summer. They happen." : PROVINCE_IDS.some((p) => c!.cities[p].siege && armyOf(c!, c!.cities[p].siege!.army)?.owner === you()) ? "A quiet winter, except outside the walls." : "A quiet winter. Everybody stayed by the fire."}</p>`}${alarm()}${back("Your realm", "realm")}`;
  }
  function realm(): string {
    const d = c!, mine = citiesOf(d, you()), idle = mine.filter((p) => !d.cities[p].work), inc = mine.reduce((n, p) => n + income(d, p), 0);
    const court = HOUSE_IDS.filter((h) => d.lords[h].state === "court" && d.lords[h].owner === you()), held = HOUSE_IDS.filter((h) => d.lords[h].state === "captive" && d.lords[h].holder === you()), lost = HOUSE_IDS.filter((h) => d.lords[h].state === "captive" && d.lords[h].owner === you() && d.lords[h].holder !== you());
    const lord = (h: House, text: string, buttons: string) => `<div class="item">${portrait(h as TypeId)}<div><b>${esc(lordName(d, h))}</b><p>${text}</p><div class="orders">${buttons}</div></div></div>`;
    return `<h2>${flag(you())}${REALMS[you()].name}</h2>
      <p>${progress()}. The cities pay ${inc}, and wages take ${wagesOf(d, you())}: <b>${signed(balance(d, you()))} silver a turn</b>.</p>${alarm()}
      ${idle.length ? part("Nothing to do", `<div class="chips">${idle.map((p) => `<button data-at="${p}" data-tab="work">${PROVINCES[p].city}</button>`).join("")}</div>`) : ""}
      ${LEGEND}${part("Armies", `<div class="chips">${d.armies.filter((a) => a.owner === you()).map((a) => `<button data-army="${a.id}">${esc(leaders(a))}<small>${PROVINCES[a.at].city} · ${a.companies.length} of ${MOST}${generals(a.companies).flatMap((h) => fame(d, h)).map((n) => `<br>${n}`).join("")}</small></button>`).join("") || "<p>You have no army.</p>"}</div>`)}
      ${part("Your court", court.map((h) => lord(h, "Waiting for a command.", `<button data-call="${h}" ${d.silver[you()] < UNITS[h].price ? "disabled" : ""}>Give an army ${cost(UNITS[h].price)}</button>`)).join(""))}
      ${part("Prisoners", held.map((h) => { const o = d.lords[h].owner; return lord(h, `${o === "free" ? "Served nobody" : `Served ${REALMS[o].name}`}. About ${Math.round(oathChance(d, h, you()) * 100)} in 100 to swear to you.`, `<button data-oath="${h}" ${d.lords[h].askedOn === d.turn ? "disabled" : ""}>Ask for an oath${d.lords[h].askedOn === d.turn ? "<small>next turn</small>" : ""}</button>${o !== "free" && o !== you() && citiesOf(d, o).length ? `<button data-ransom="${h}" ${d.silver[o] < RANSOM ? "disabled" : ""}>Ransom<small>${d.silver[o] < RANSOM ? "they can't pay" : `+${RANSOM} silver`}</small></button>` : ""}`); }).join(""))}
      ${part("Held by others", lost.map((h) => lord(h, `Prisoner of ${REALMS[d.lords[h].holder!].name}.`, `<button data-ransom="${h}" ${d.silver[you()] < RANSOM ? "disabled" : ""}>Buy them back ${cost(RANSOM)}</button>`)).join(""))}
      ${part("The others", REALM_IDS.filter((r) => r !== you()).map((r) => { const n = citiesOf(d, r).length, t = truceLeft(d, you(), r), m = realmMight(d, r) / Math.max(1, realmMight(d, you()));
        return `<div class="rival"><div><b>${owner(r)}</b><p>${n ? `${n} province${n > 1 ? "s" : ""}. Army ${m > 1.25 ? "stronger than yours" : m < 0.8 ? "weaker than yours" : "about like yours"}.` : "Gone from the map."}</p></div>${!n ? "" : t ? `<p>Truce until ${whenOf(d, d.turn + t)}</p>` : `<button data-truce="${r}" ${nearlyKing(d, you()) || m > 1.6 || d.silver[you()] < trucePrice(d, you(), r) ? "disabled" : ""}>Truce<small>${nearlyKing(d, you()) ? "not while you hold this much" : m > 1.6 ? "they think they can win" : `${trucePrice(d, you(), r)} silver`}</small></button>`}</div>`; }).join("") + `<p>A truce lasts ${seasons(TRUCE_TURNS)}, and binds you too. Each one costs half as much again as the last, and nobody much stronger than you will sell one. Hold eight provinces, and nobody will at all.</p>`)}
      <div class="orders">${back("News", "news")}<button data-do="title">Title page</button></div>`;
  }
  const title = (j: { kind: string; what?: string }) => (j.kind === "develop" ? "Develop" : j.kind === "fortify" ? "Fortify" : j.kind === "build" ? BUILDINGS[j.what as BuildingId].name : CRAFTS[j.what as CraftId].name);
  function city(tab: "city" | "work"): string {
    const p = spot!, x = c!.cities[p], P = PROVINCES[p], own = x.owner === you(), here = armiesAt(c!, p), change = unrestChange(c!, p);
    const head = `<h2>${P.city} <small>${P.name}</small></h2><p class="whose">${owner(x.owner)}</p>`;
    if (own && tab === "work") {
      const gain = (f: (k: Campaign["cities"][ProvinceId]) => void) => `+${income(order(c!, (d) => f(d.cities[p])), p) - income(c!, p)} silver a turn at once.`;
      const job = (j: Job) => { const text = j.kind === "develop" ? `Development ${x.dev + 1}: room for more people and ${x.dev + 2} buildings. ${gain((k) => { k.dev++; })}` : j.kind === "fortify" ? x.breach ? "Closes the breach, so the walls protect fully again." : `${FORTS[x.fort + 1]}. ${["Defenders get a step of armour.", "One more company of townsfolk turns out.", "Defenders get a second step of armour.", "One more company of townsfolk turns out."][x.fort]}` : j.kind === "build" ? raising(c!, j.what as BuildingId) + (j.what === "market" ? ` ${gain((k) => { k.buildings.push("market"); })}` : "") : CRAFTS[j.what as CraftId].text;
        const locked = !!j.why && !/^You have/.test(j.why);
        return `<button class="job" data-job="${j.kind}" data-what="${j.what ?? ""}" ${j.why || x.work ? "disabled" : ""}><b>${j.kind === "fortify" && x.breach ? "Repair the walls" : title(j)}</b>${locked ? `<span class="locked">${j.why}</span>` : `<span>${cost(j.cost)} · ${seasons(j.turns)}</span>`}<small>${locked ? `${j.cost} silver, ${seasons(j.turns)}. ` : j.why ? `<b>${j.cost - c!.silver[you()]} silver short.</b> ` : ""}${text}</small></button>`; };
      const l = jobs(c!, p), some = (k: Job["kind"]) => l.filter((j) => (k === "develop" ? ["develop", "fortify"].includes(j.kind) : j.kind === k)).map(job).join("");
      return `${head}${x.work ? `<p class="prompt">Busy: ${title(x.work)}, ${seasons(x.work.left)} left.</p>` : l.some((j) => /^You have/.test(j.why ?? "")) ? `<p class="key">You have ${c!.silver[you()]} silver, so some of this has to wait.</p>` : ""}${part("The city", some("develop"))}${part("Buildings", some("build"))}${part("Crafts to study", some("study"))}${back("Back to the city", "city")}`;
    }
    const def = defenders(c!, p), camp = x.siege && armyOf(c!, x.siege.army), siege = camp ? `<p class="note">Besieged by ${esc(leaders(camp))} of ${REALMS[camp.owner as RealmId].name.replace("The", "the")} for ${seasons(x.siege!.turns)}.</p>` : "";
    return `${head}<p class="about"><em>${esc(P.note)}</em></p>
      <dl class="facts"><dt>People</dt><dd>${Math.round(x.pop)}0,000, town and country</dd><dt>Development</dt><dd>${x.dev} of 5</dd><dt>Fortress</dt><dd>${fort(x)}</dd>${own ? `<dt>Pays</dt><dd>${income(c!, p)} silver a turn</dd>` : ""}${x.buildings.length || own ? `<dt>Buildings</dt><dd>${own ? `${x.buildings.length} of ${x.dev + 1}${x.buildings.length ? ": " : ""}` : ""}${x.buildings.map((b) => BUILDINGS[b].name).join(", ")}</dd>` : ""}</dl>${siege}
      ${x.owner === "free" ? "" : part("Unrest", `<p><b>${mood(x.unrest)}</b> ${Math.round(x.unrest)} of 100${own ? `, ${change > 0 ? "rising" : change < 0 ? "falling" : "steady"} (${signed(change)} a turn)` : ""}</p>${meter(x.unrest, mood(x.unrest).toLowerCase())}<p class="scale-note">50 defiant · ${RIOT} riot, no income · 100 revolt</p>${own ? `<ul class="effects causes">${unrestCauses(c!, p).sort((m, n) => n[1] - m[1]).map(([why, n]) => `<li class="${n > 0 ? "bad" : "good"}"><b>${signed(n)}</b> ${why}</li>`).join("")}</ul>` : ""}`)}
      ${own ? part("Taxes", `<div class="three">${TAXES.map((t, i) => `<button data-tax="${i}" aria-pressed="${x.tax === i}">${t.name}</button>`).join("")}</div>${x.unrest >= 25 ? `<button data-do="feast" ${x.feast || c!.silver[you()] < feastCost(c!, p) ? "disabled" : ""}>Hold a feast ${cost(feastCost(c!, p))}<small>${x.feast ? "they've just had one" : `unrest −${feastCalm(c!)}, once a turn`}</small></button>` : ""}`) : ""}
      ${own ? `<button class="big" data-go="work">${x.work ? `${title(x.work)}: ${seasons(x.work.left)} left` : "Give the city work"}</button>` : ""}
      ${own && here.length ? `<div class="chips">${here.map((a) => `<button data-army="${a.id}">${esc(leaders(a))}'s army<small>${a.companies.length} of ${MOST} companies</small></button>`).join("")}</div>` : ""}
      ${part("Who would defend it", roster(def, false, undefined, x.owner) + KEY + `<p>${walls(c!, p) ? "The walls give each of them better armour." : "No walls that matter."} ${own ? (here.length ? "" : "Only townsfolk, with no army here.") : x.owner !== "free" && truceLeft(c!, you(), x.owner) ? "There is a truce." : "To attack, choose an army next door."}</p>`)}${own && citiesOf(c!, you()).length > 1 && !here.length && !x.siege && p !== REALMS[you()].capital ? ask("let-go", "Let this city go", strain(citiesOf(c!, you()).length) > strain(citiesOf(c!, you()).length - 1) ? `it rules itself · unrest −${strain(citiesOf(c!, you()).length) - strain(citiesOf(c!, you()).length - 1)} a turn everywhere else` : "it rules itself, and pays you nothing", `Yes, let ${P.city} go`) : ""}`;
  }
  function army(v: View & { at: "army" }): string {
    const a = armyOf(c!, v.id)!, x = c!.cities[a.at], silver = c!.silver[you()], home = x.owner === you(), u = a.companies.find((k) => k.id === v.company), others = armiesAt(c!, a.at, you()).filter((k) => k !== a);
    const names = generals(a.companies).flatMap((h) => fame(c!, h).map((n) => `${UNITS[h].name.replace("Sir ", "").split(" ")[0]}, ${n}`)), wear = Math.round(100 * shutIn(c!, a));
    const head = `<h2>${esc(leaders(a))}'s army <small>${PROVINCES[a.at].city}</small></h2>${names.length ? `<p class="key">${esc(names.join(" · "))}</p>` : ""}${home && x.siege ? `<p class="note">Shut in. ${wear ? `If the city is stormed they fight with ${wear}% fewer men, and they recover when the siege ends.` : "They came in fresh, and fight at full strength for now."} Getting out past the camp costs ${Math.round(100 * slip(c!, a))}% of their men.</p>` : ""}`;
    if (v.tab === "raise") {
      const l = raises(c!, a.at), full = a.companies.length >= MOST, given = x.raised >= MAX_RAISE;
      return `${head}<p>${full ? "Eight companies is a full army." : given ? `${PROVINCES[a.at].city} has given ${MAX_RAISE} companies this turn, and that's all it will give.` : `${RAISE_MEN} men each. They draw ${WAGES} silver a turn, and each one adds 3 to unrest here this turn.`}</p>
        ${l.map((t) => { const k = unitOf(t, you()); return `<button class="hire" data-raise="${t}" ${full || given || k.price > silver ? "disabled" : ""}>${(setColours(you()), company(t, "player", 100, 100, false))}<span><b>${k.name}</b> ${cost(k.price)}<small class="figures">${`${UNITS[t].reach === "ranged" || t === "chaplain" ? "Back row" : "Front row"} · ${figures({ type: t, arms: 0, armour: 0 })}`.split(" · ").map((f) => `<span>${f}</span>`).join(" · ")}</small><small>${k.job}. ${k.note}</small></span></button>`; }).join("")}
        ${wayOf(you())}<p>Garrisons, archery yards, stables and abbeys raise other kinds.</p>${back("Back to the army", "army")}`;
    }
    if (u) {
      const g = !!UNITS[u.type].general, kit = (k: Kit) => { const n = equipCost(c!, u, k); return `<button data-kit="${k}" ${!home || n === null || n > silver || !x.buildings.includes("smithy") ? "disabled" : ""}>${n === null ? `Best ${k}` : `${KIT[u[k] + 1]} ${k} ${cost(n)}`}<small>${n === null ? "no better exists" : !home || !x.buildings.includes("smithy") ? "needs a smithy here" : k === "arms" ? "hits harder, +3 wages" : "loses fewer men, +3 wages"}</small></button>`; };
      const all = refillCost(u), fill = refillCost(u, silver);
      return `<div class="who">${g ? portrait(u.type) : ""}<div><h2>${esc(name(u))}</h2><p>${u.men} of ${FULL} men${kitWords(u) ? ` · ${kitWords(u)}` : ""}${g ? ` · aged ${Math.floor(c!.lords[u.type as House].age)}` : ""}</p></div></div>
        <p>${unitOf(u.type, you()).job}. ${esc(unitOf(u.type, you()).note)}${g ? ` ${esc(UNITS[u.type].general!.trait)}` : ""}</p>${stats(u)}${g ? `<p><em>${esc(UNITS[u.type].general!.bio)}</em></p>` : ""}
        <div class="orders">${kit("arms")}${kit("armour")}${u.men < FULL ? `<button data-do="refill" ${home && !x.siege && !a.spent && fill.men > 0 ? "" : "disabled"}>Refill ${cost(all.cost)}<small>${home && x.siege ? "not while they're shut in" : a.spent ? "next turn: they've just fought" : home ? `${fill.men} men` : "in your own city"}</small></button>` : ""}
        ${others.map((o) => `<button data-to="${o.id}">Send to ${esc(leaders(o))}<small>${o.companies.length} of ${MOST}${a.acted && !o.acted ? " · then they can't march this turn" : ""}</small></button>`).join("")}</div>${g ? "" : ask("dismiss", "Send them home", "they'll be gone for good", "Yes, send them home")}${back("Back to the army", "army")}`;
    }
    const forge = home && x.buildings.includes("smithy") ? (["armour", "arms"] as const).map((k) => { const l = kitAll(a, k), n = l.reduce((s, i) => s + i.n!, 0); return l.length > 1 ? `<button data-all="${k}" ${n > silver ? "disabled" : ""}>Better ${k} for ${l.length} ${cost(n)}<small>+${3 * l.length} wages</small></button>` : ""; }).join("") : "";
    const hurt = a.companies.filter((k) => k.men < FULL), need = hurt.reduce((n, k) => n + refillCost(k).cost, 0);
    return `${head}${roster(a.companies, true)}${a.companies.some((k) => k.arms || k.armour) ? KEY : ""}<p class="prompt">${a.acted ? "They've marched, and will be ready next turn." : "Tap a lit province to march there. Tap a company to improve it."}</p>${a.acted ? alarm() : ""}
      <div class="orders">${home ? `<button data-go="raise">Raise companies<small>${a.companies.length} of ${MOST}</small></button>${hurt.length ? `<button data-do="refill-all" ${silver > 0 && !x.siege && !a.spent ? "" : "disabled"}>Refill all ${cost(need)}${x.siege ? "<small>not while they're shut in</small>" : a.spent ? "<small>next turn: they've just fought</small>" : ""}</button>` : ""}${forge}` : ""}${others.length ? others.map((o) => `<button data-army="${o.id}">${esc(leaders(o))}'s army<small>also here</small></button>`).join("") : ""}</div>
      <button data-at="${a.at}">Look at ${PROVINCES[a.at].city}</button>`;
  }
  const reach = (a: Army) => (a.acted ? [] : PROVINCES[a.at].near.filter((p) => !truceLeft(c!, you(), c!.cities[p].owner)));
  /** The captains' reckoning for the last campaign and attack asked about: it takes a moment to work out. */
  let hard = false;
  let asked: { c: Campaign; key: string; n: ReturnType<typeof prospects> } | null = null;
  const chance = (id: number, p: ProvinceId) => { const key = `${id} ${p}`; if (asked?.c !== c || asked!.key !== key) asked = { c: c!, key, n: prospects(c!, id, p) }; return asked!.n; };
  /** R-263: everybody's next step of arms or armour. */
  const kitAll = (a: Army, k: Kit) => a.companies.map((u) => ({ u, n: equipCost(c!, u, k) })).filter(({ u, n }) => n !== null && u[k] < (c!.crafts[you()].includes("mail") ? 2 : 1));
  function target(v: View & { at: "target" }): string {
    const a = armyOf(c!, v.id)!, p = v.to, x = c!.cities[p], guns = engines(c!, you()), cold = marchLoss(c!, a), def = defenders(c!, p, guns), { odds, cost: price } = chance(a.id, p), w = walls(c!, p, guns), done = x.siege?.turns ?? 0, other = !!x.siege && x.siege.army !== a.id, shut = !!c!.cities[a.at].siege, held = citiesOf(c!, you()).length, more = strain(held + 1) - strain(held);
    const ford = fordAt({ at: p, from: a.at, army: a.id, side: "att", seed: 0, rain: false });
    return `<h2>Attack ${PROVINCES[p].city}?</h2><p class="whose">${owner(x.owner)}</p>
      <p class="odds ${odds >= 0.65 ? "good" : odds <= 0.35 ? "bad" : ""}"><b>${odds >= 0.9 ? "You look much stronger" : odds >= 0.7 ? "You look stronger" : odds >= 0.55 ? "Slightly in your favour" : odds >= 0.45 ? "It looks even" : odds >= 0.3 ? "Slightly against you" : odds >= 0.1 ? "They look stronger" : "They look much stronger"}</b> ${placed(a.companies)} companies against ${placed(def)} · ${Math.round(men(a.companies) * (1 - cold) * (1 - slip(c!, a)))} men${cold && !slip(c!, a) ? " after the march" : slip(c!, a) ? " once past the camp" : ""} against ${men(def)}${odds >= 0.3 ? `<br>If you win, expect to lose about ${Math.max(10, Math.round(price / 10) * 10)} men for good, once the wounded are back.` : ""}<small>Your captains have allowed for the walls, the ground and who is on each side.</small></p>
      <ul class="effects">${w ? `<li class="bad"><b>${fort(x)}</b> their armour is ${w > 1 ? "two steps" : "a step"} better</li>` : ""}${ford ? `<li class="bad"><b>A river</b> you fight your way across a ford: charges 30% weaker</li>` : ""}${guns && x.fort ? `<li class="good"><b>Siege engines</b> take a step off their walls</li>` : ""}${hunger(c!, x) ? `<li class="good"><b>Besieged ${seasons(hunger(c!, x))}</b> they have fewer men and weaker walls</li>` : ""}${cold ? `<li class="bad"><b>Winter</b> you lose ${Math.round(cold * 100)}% of your men on the way, and it may well rain, which weakens bows</li>` : ""}${more ? `<li class="bad"><b>One more city to watch</b> unrest +${more} a turn in all of them</li>` : ""}</ul>
      ${part("Who defends it", roster(def, false, undefined, x.owner) + KEY + wayOf(x.owner))}
      <div class="stay"><button class="big" data-do="attack">Attack</button>
      <button data-do="besiege" ${done >= 3 || other || shut ? "disabled" : ""}>Besiege for a season<small>${shut ? "your own army is shut in" : other ? "another army is camped there" : done >= 3 ? "they have nothing left to starve" : `by next turn, costs them 15% of their men${walls(c!, p) ? " and a step of wall" : ""}, and you ${Math.round(siegeLoss(c!, a) * 100)}%${cold ? ", in this cold" : ""}`}</small></button>${back("Not now", "army")}</div>`;
  }
  const panel = () => (view.at === "news" ? news() : view.at === "realm" ? realm() : view.at === "city" && spot ? city(view.tab) : view.at === "army" && armyOf(c!, view.id) ? army(view) : view.at === "target" && armyOf(c!, view.id) ? target(view) : realm());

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
      <section class="island">${map({ cities: Object.fromEntries(PROVINCE_IDS.map((p) => { const x = d.cities[p]; return [p, { owner: x.owner, fort: x.fort, mood: mood(x.unrest), trend: x.owner === you() ? Math.sign(unrestChange(d, p)) : 0, siege: !!x.siege, folk: x.owner === you() ? 0 : militia(d, p).length }]; })) as never, winter: isWinter(d), chosen: view.at === "target" ? view.to : view.at === "city" ? spot : null, army: a?.id ?? null, reach: a && view.at === "army" ? reach(a) : [],
        tokens: d.armies.map((x) => ({ id: x.id, owner: x.owner, at: x.at, size: x.companies.length, spent: x.owner === you() && x.acted, mine: x.owner === you() })) })}</section>
      <aside aria-live="polite">${note ? `<p class="note" role="status">${esc(note)}</p>` : ""}${sure === "end" ? `<h2>End the turn?</h2><p>${esc(loose(mine))}</p><button class="big" data-do="end">End the turn</button><button data-do="stay">Not yet</button>` : `<div class="flow">${panel()}</div>`}</aside></main>`;
  }
  /** What is still undone this turn, in words. Empty when nothing is. */
  function loose(mine = c!.armies.filter((x) => x.owner === you())): string {
    const idle = citiesOf(c!, you()).filter((p) => !c!.cities[p].work && jobs(c!, p).some((j) => !j.why && (j.kind !== "fortify" || c!.cities[p].breach))), poor = c!.silver[you()] + balance(c!, you()) < 0;
    const angry = brewing(c!), soon = angry.map((p) => PROVINCES[p].city), n = citiesOf(c!, you()).length;
    // Only what would still help, and hasn't been done.
    const cure = (p: ProvinceId) => {
      const x = c!.cities[p], name = PROVINCES[p].city, over = x.unrest + unrestChange(c!, p) - RIOT;
      const all: [string, number][] = ([["a feast", !x.feast && c!.silver[you()] >= feastCost(c!, p) ? feastCalm(c!) : 0], ["low taxes", TAXES[x.tax].unrest - TAXES[0].unrest], ...mine.filter((m) => !m.acted && m.at !== p && !x.siege && !c!.cities[m.at].siege && PROVINCES[m.at].near.includes(p) && generals(m.companies).length).map((m) => [`${leaders(m)}'s army from ${PROVINCES[m.at].city}`, unrestChange(c!, p) - unrestChange(order(c!, (d) => march(d, you(), m.id, p)), p)] as [string, number]), ["letting another city go", n > 1 ? strain(n) - strain(n - 1) : 0]] as [string, number][]).filter(([, by]) => by > 0);
      const enough = all.filter(([, by]) => by > over).map(([w]) => w);
      return enough.length ? `${cap(enough.length > 1 ? `${enough.slice(0, -1).join(", ")} or ${enough.at(-1)}` : enough[0])} would stop it in ${name}.` : all.reduce((k, [, by]) => k + by, 0) > over ? `In ${name}, it would take ${and(all.map(([w]) => w))} together.` : `Nothing will stop it in ${name} now.`;
    };
    const gone = leaving(c!).map((p) => PROVINCES[p].city), bare = REALM_IDS.some((r) => r !== you() && c!.turn > 0 && c!.truce[pair(r, you())] === c!.turn) ? exposed(c!).map((p) => PROVINCES[p].city) : [];
    return [bare.length ? `Your truce is over, and ${and(bare)} ${bare.length > 1 ? "have" : "has"} no army.` : "", gone.length ? `${and(gone)} will throw you out when this turn ends, unless an army goes there or something calms ${gone.length > 1 ? "them" : "it"}.` : "", soon.length ? `${and(soon)} will riot when this turn ends${c!.hold && !c!.crowned ? ", and that breaks your count" : ""}.${angry.map((p) => ` ${cure(p)}`).join("")}` : "", idle.length ? `${and(idle.map((p) => PROVINCES[p].city))} ${idle.length > 1 ? "have" : "has"} nothing to do.` : "", poor ? "You can't pay the army's wages, and men will leave. Send a company home, or raise taxes." : "", mine.length ? "" : "You have no army."].filter(Boolean).join(" ");
  }
  const front = () => `<main class="page title"><h1>Hearth & Banner</h1><div class="heads">${(["aldith", "wymond", "hild", "duncan", "mabel", "cadell"] as TypeId[]).map(portrait).join("")}</div><p>Britain, 1138 to ${END_YEAR}. Three crowns, one island, and nobody willing to share it.</p>
    ${c && !c.over ? `<button class="big" data-do="resume">Continue: ${REALMS[you()].name}, ${whenOf(c)}</button>` : ""}<button class="${c && !c.over ? "" : "big"}" data-do="pick">New campaign<small>Cities, armies and thirty-two years of trouble</small></button><button data-do="single">Single battles<small>Five set battles, from 1138 to 1464</small></button></main>`;
  const WHO: Record<RealmId, string> = { england: "Foot knights hold the line, and companies side by side are hard to hurt.", scotland: "The first blow hits hardest. Galwegians charge without armour.", anjou: "Special moves are ready sooner. Gwent bows pick off one company at a time." };
  const pick = () => `<main class="page title pick"><div class="choose"><h1>Who are you?</h1><div class="three two" role="group" aria-label="Difficulty"><button data-do="normal" aria-pressed="${!hard}">Normal</button><button data-do="hard" aria-pressed="${hard}">Hard</button></div></div>${hard ? `<p>Your armies and feasts calm a city less, and the other realms earn a quarter more.</p>` : ""}${c && !c.over ? `<p>Starting again ends your campaign as ${REALMS[you()].name} in the ${whenOf(c).replace(" ", " of ")}.</p>` : ""}${REALM_IDS.map((r) => { const l = HOUSE_IDS.filter((h) => HOUSE_START[h] === r); return `<button class="side" data-side="${r}" style="--o:${REALMS[r].colour}"><span class="heads">${l.map((h) => portrait(h as TypeId)).join("")}</span><span><b>${REALMS[r].name}</b><small>${REALMS[r].pitch}</small><small><b class="fights">${WAYS[r].name}.</b> ${WHO[r]}</small><small>${and(l.map((h) => UNITS[h].name))} · ${PROVINCE_IDS.filter((p) => PROVINCES[p].owner === r).map((p) => PROVINCES[p].city).join(", ")}</small></span></button>`; }).join("")}<button data-do="title">Back</button></main>`;

  function draw() {
    if (stop) { stop(); stop = null; }
    if (page === "battle") return;
    setEra(0);
    const old = root.querySelector("aside"), top = old?.scrollTop ?? 0, was = old?.dataset.view, now = JSON.stringify([view, spot]);
    root.innerHTML = page === "title" ? front() : page === "pick" ? pick() : c!.over ? over() : screen();
    if (page === "map") for (const e of root.querySelectorAll(".hire small, .flow p")) e.innerHTML = e.innerHTML.replace("axes and bills", "axes");
    const side = root.querySelector("aside"); if (side) { side.dataset.view = now; if (was === now) side.scrollTop = top; }
  }
  /** Hands the screen to the battle, and takes it back after. */
  function fight() {
    page = "battle"; past = [];
    const host = () => { const el = document.createElement("div"); el.className = "host"; root.replaceChildren(el); return el; };
    const leave = c!.fight!.side === "att" ? () => { const free = before; before = null; c = free ?? order(c!, callOff); battle = null; settled(free ? "They come back without a fight, and can still march." : "They come back without a fight, and are done for this turn."); } : () => { c = order(c!, yieldCity); battle = null; settled(""); };
    const done = (j: Journey) => { c = order(c!, (d) => finish(d, j)); battle = null; settled(""); };
    const go = (j: Journey) => { battle = j; keep(); stop?.(); stop = mount(host(), store, { battle: j, keep: (n) => { battle = n; keep(); }, done, leave, leaving: c!.fight!.side === "att" ? "Turn back" : "Yield the city", sure: c!.fight!.side === "att" ? undefined : `${PROVINCES[c!.fight!.at].city} will be theirs. This can't be undone.${armiesAt(c!, c!.fight!.at, you()).length ? " The army inside gets away whole, if you have a city next door." : ""}` }); };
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
    else if (d.army) { const id = Number(d.army); view = view.at === "army" && view.id === id && !view.company && view.tab === "army" ? { at: "realm" } : { at: "army", id, tab: "army" }; spot = null; }
    else if (d.at) {
      const p = d.at as ProvinceId, a = sel === null ? undefined : armyOf(c!, sel);
      if (a && p !== a.at && !d.tab && reach(a).includes(p)) {
        if (c!.cities[p].owner === r) { give((x) => march(x, r, a.id, p)); view = { at: "army", id: a.id, tab: "army" }; }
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
    else if (d.truce) give((x) => buyTruce(x, r, d.truce as RealmId));
    else switch (d.do) {
      case "title": page = "title"; break;
      case "pick": page = "pick"; break;
      case "normal": hard = false; break;
      case "hard": hard = true; break;
      case "single": return single();
      case "resume": page = "map"; view = { at: "news" }; if (c!.fight) return fight(); break;
      case "undo": { const was = sel === null ? null : armyOf(c!, sel)?.at; c = past.at(-1)!; past = past.slice(0, -1); keep(); if (sel !== null && !armyOf(c, sel)) view = { at: "realm" }; if (view.at === "army") view = { at: "army", id: view.id, tab: view.tab }; /* A march taken back leaves nobody chosen, or the next tap would march them again. */ if (sel !== null && armyOf(c, sel)?.at !== was) view = { at: "realm" }; break; }
      case "stay": break;
      case "feast": give((x) => feast(x, r, spot!)); break;
      case "play-on": c = order(c!, playOn); past = []; view = { at: "realm" }; keep(); break;
      case "refill": give((x) => refillOne(x, r, sel!, (view as { company: number }).company)); break;
      case "refill-all": give((x) => { for (const u of [...armyOf(x, sel!)!.companies].sort((m, n) => m.men - n.men)) if (u.men < FULL && refillCost(u, x.silver[r]).men > 0) refillOne(x, r, sel!, u.id); }); break;
      case "let-go": { const p = spot!; give((x) => letGo(x, r, p)); if (c!.cities[p].owner === "free") note = `${PROVINCES[p].city} looks after itself now.`; break; }
      case "dismiss": give((x) => dismiss(x, r, sel!, (view as { company: number }).company)); view = { at: "army", id: sel!, tab: "army" }; break;
      case "attack": { const to = (view as { to: ProvinceId }).to; before = c; give((x) => { x.news = []; march(x, r, sel!, to); }, false); if (c!.fight) return fight(); break; }
      case "besiege": { const to = (view as { to: ProvinceId }).to; give((x) => besiege(x, r, sel!, to)); if (!note) { note = `The siege of ${PROVINCES[to].city} begins. Come back next turn, or they'll recover.`; view = { at: "army", id: sel!, tab: "army" }; } break; }
      case "end":
        if (wanted !== "end" && loose()) { sure = "end"; break; }
        give(endTurn, false); return settled("");
    }
    draw();
  }
  root.addEventListener("click", (e) => {
    if (page === "battle") return;
    const el = (e.target as Element).closest<HTMLElement>("button, [data-army], [data-at]");
    if (el && !(el as HTMLButtonElement).disabled) tap(el.dataset);
  });
  root.addEventListener("keydown", (e) => {
    const el = e.target as HTMLElement;
    if (page !== "battle" && ["Enter", " "].includes(e.key) && el.getAttribute("role") === "button") { e.preventDefault(); tap(el.dataset); }
  });
  try { draw(); } catch { c = null; battle = null; page = "title"; draw(); }
}
