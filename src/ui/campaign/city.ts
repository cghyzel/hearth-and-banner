import { portrait } from "../../art/figures";
import {
  armiesAt, type Army, armyOf, brewing, type Campaign, citiesOf, exposed, feastCalm, feastCost, garrison, governing, governorOf,
  governors, income, type Job, jobs, lordName, marchLoss, mood, MOST, order, raising, rank, refund, reinforceBar, relievers, RIOT,
  shortName, shutIn, siegeUnrest, strain, truceBar, truceLeft, trucePrice, unrestCauses, unrestChange, whenOf
} from "../../core/campaign";
import { cutBy, peace, source, sworn, trading } from "../../core/trade";
import {
  type BuildingId, BUILDINGS, type CraftId, CRAFTS, FORTS, GOVERNOR, HOUSE_IDS, type ProvinceId, PROVINCES, type RealmId, REALMS,
  seasons, TAXES
} from "../../data/realm";
import { type TypeId } from "../../data/units";
import { reach, since, spareIn } from "./army";
import { the } from "./news";
import {
  ask, back, cap, cost, fold, fort, hireCards, key, leaders, MAKES, men, meter, owner, part, roster, stars, the1, tiles
} from "./pieces";
import { ware } from "./realm";
import { and, esc, game, signed, you } from "./shared";

export const title = (j: { kind: string; what?: string }, breach = false) => (j.kind === "develop"
  ? "Develop"
  : j.kind === "fortify"
    ? breach ? "Wall repairs" : "Fortify"
    : j.kind === "build"
      ? BUILDINGS[j.what as BuildingId].name
      : CRAFTS[j.what as CraftId].name);
export const wareHere = (p: ProvinceId) => {
  const o = game.campaign!.cities[p].owner, s = source(game.campaign!, you(), p);
  return `<ul class="wares">${ware(p, s === "own" ? "" : s === "near" ? "you buy it" : s ? `you get it from ${the(s)}` : o === you() ? game.campaign!.cities[p].siege ? "shut off by the siege" : "shut off by the riot" : o === "free" ? "sold to whoever holds two provinces beside it" : trading(game.campaign!, you(), o) ? cap(cutBy(game.campaign!, p, you(), o)) : "you don't have it", s ? "" : "cut")}</ul>`;
};
export function city(tab: "city" | "work" | "muster" | "govern"): string {
  const p = game.spot!,
    x = game.campaign!.cities[p],
    P = PROVINCES[p],
    own = x.owner === you(),
    here = armiesAt(game.campaign!, p, x.owner),
    change = unrestChange(game.campaign!, p);
  const head = `<div class="top"><h2>${P.city} <small>${P.name}</small></h2><p class="whose">${owner(x.owner)}</p></div>`;
  if (own && tab === "work") {
    const gain = (f: (k: Campaign["cities"][ProvinceId]) => void) => `+${income(order(game.campaign!, (d) => f(d.cities[p])), p) - income(game.campaign!, p)} silver a turn`;
    const brings = (j: Pick<Job, "kind" | "what">) => j.kind === "develop"
      ? `${gain((k) => { k.dev++; })}, more people, room for ${x.dev + 2} buildings`
      : j.kind === "fortify"
        ? x.breach
          ? "The walls protect fully again"
          : `${FORTS[x.fort + 1]}: ${["defenders' armour +1 step", "+1 company of townsfolk", "defenders' armour +1 step", "+1 company of townsfolk"][x.fort]}`
        : j.kind === "build"
          ? j.what === "market" ? gain((k) => { k.buildings.push("market"); }) : raising(game.campaign!, j.what as BuildingId)
          : CRAFTS[j.what as CraftId].text;
    const job = (j: Job) => {
      const text = brings(j);
      const locked = !!j.why && !/^You have/.test(j.why);
      return `<button class="job" data-job="${j.kind}" data-what="${j.what ?? ""}" ${j.why || x.work || x.siege ? "disabled" : ""}><b>${j.kind === "fortify" && x.breach ? "Repair the walls" : x.burned?.includes(j.what as BuildingId) ? `Repair the ${title(j).toLowerCase()}` : title(j)}</b>${locked ? `<span class="locked">${j.why}</span>` : `<span>${cost(j.cost, j.kind === "fortify" && x.breach ? undefined : MAKES[j.kind])} · ${seasons(j.turns)}</span>`}<small>${locked ? `${j.cost} silver, ${seasons(j.turns)}. ` : j.why ? `<b>${j.cost - game.campaign!.silver[you()]} silver short.</b> ` : ""}${text}</small></button>`;
    };
    const l = x.work ? [] : jobs(game.campaign!, p),
      crafts = l.filter((j) => j.kind === "study"),
      ready = crafts.some((j) => !j.why || /^You have/.test(j.why)),
      some = (k: Job["kind"]) => l.filter((j) => (k === "develop"
        ? ["develop", "fortify"].includes(j.kind)
        : j.kind === k)).map(job).join("");
    const built = x.buildings.length ? part("Built", `<p>${x.buildings.map((b) => `<b>${BUILDINGS[b].name}</b>`).join(", ")}</p>`) : "";
    const doing = x.work && !x.siege ? `<p>${brings(x.work)}</p>${built}` : "";
    return `${head}${x.siege ? `<p class="prompt">Besieged: ${x.work ? `${title(x.work, x.breach)} ${x.breach && x.work.kind === "fortify" ? "have" : "has"} stopped, with ${seasons(x.work.left)} left` : "nothing new can be started"}.</p>` : x.work ? `<p class="prompt">Busy: ${title(x.work, x.breach)}, ${seasons(x.work.left)} left.</p>${doing}` : ""}${x.work ? "" : part("The city", some("develop"))}${part("Buildings", some("build"))}${crafts.length ? fold("crafts", "Crafts", ready ? "" : and([...new Set(crafts.map((j) => j.why!.replace(/^Needs/, "needs")))]).replace(/ and needs/, " or"), some("study"), ready) : ""}<div class="stay">${x.work ? ask("stopwork", "Stop the work", `${refund(game.campaign!, p)} silver back`, "Yes, stop it", "risk") : ""}${back("Back to the city", "city")}</div>`;
  }
  if (own && tab === "muster")
    return `${head}<h3>A new army</h3><p>With no general, it can't besiege.</p>${hireCards("muster", p)}<div class="stay">${back("Back to the city", "city")}</div>`;
  if (own
    && tab === "govern") {
    const l = HOUSE_IDS.filter((h) => game.campaign!.lords[h].owner === you() && game.campaign!.lords[h].state === "court"),
      full = governors(game.campaign!, you()) >= GOVERNOR.most;
    return `${head}<h3>A governor</h3><p>${GOVERNOR.wage} silver a turn. If the city falls, they are captured with it.</p>${l.map((h) => { const at = game.campaign!.lords[h].governs; return `<div class="item">${portrait(h as TypeId)}<div><b>${esc(lordName(game.campaign!, h))}</b>${stars(rank(game.campaign!, h))}<p>${governing(h)}${game.campaign!.lords[h].kept ? ", and 5 more for having held a city" : ""}.</p><div class="orders"><button data-govern="${h}" ${(full && !at) || (at && game.campaign!.cities[at].siege) ? "disabled" : ""}>Appoint ${esc(shortName(game.campaign!, h))}${at ? `<small>leaves ${PROVINCES[at].city}</small>` : full ? `<small>${GOVERNOR.most} governors at most</small>` : ""}</button></div></div></div>`; }).join("")}<div class="stay">${back("Back to the city", "city")}</div>`;
  }
  /* The army with most men fit to fight there is offered first. */
  const fit = (m: Army) => men(m.companies) * (1 - (m.at === p ? shutIn(game.campaign!, m) : marchLoss(game.campaign!, m)));
  const helpers = own ? [] : game.campaign!.armies.filter((k) => !reinforceBar(game.campaign!, you(), k.id, p));
  const able = own ? relievers(game.campaign!, you(), p).sort((m, n) => fit(n) - fit(m)) : [];
  const def = garrison(game.campaign!, p),
    camp = x.siege && armyOf(game.campaign!, x.siege.army),
    siege = camp
      ? `<p class="note siege">Besieged by ${esc(leaders(camp))} of ${REALMS[camp.owner as RealmId].name.replace(/^The /, "the ")} ${since(x.siege!)}.${own ? ` No building, a quarter less silver, and unrest +${siegeUnrest(x)}.${able.length ? "" : game.campaign!.armies.some((a) => a.owner === you() && a.acted && (a.at === p || P.near.includes(a.at))) ? " Your army there has marched already. It can break the siege next turn." : " To break the siege, bring an army here or next door."}` : ""}</p>${own && camp.owner !== "free" && !truceBar(game.campaign!, you(), camp.owner) ? `<button data-with="${camp.owner}">Talk to ${the(camp.owner)}<small>a truce ends the siege: ${trucePrice(game.campaign!, you(), camp.owner)} silver</small></button>` : ""}`
      : "";
  const moving = game.view.at === "city" && game.view.march !== undefined ? armyOf(game.campaign!, game.view.march) : undefined,
    comes = own && moving && !moving.acted && reach(moving).includes(p) ? moving : undefined;
  const all = citiesOf(game.campaign!, you()).length,
    eased = strain(all) - strain(all - 1),
    bare = own && exposed(game.campaign!).includes(p);
  // R-382: in a city close to riot, whatever calms it comes first.
  const hot = own && (x.unrest >= 50 || brewing(game.campaign!).includes(p));
  const anger = x.owner === "free"
    ? ""
    : part("Unrest", `<p><b>${mood(x.unrest)}</b> · ${Math.round(x.unrest)} of 100${own ? ` · ${change > 0 ? "▲ " : change < 0 ? "▼ " : ""}${change ? signed(change) : "steady,"} a turn`.replace("steady, a turn", "steady") : ""}</p><div>${meter(x.unrest, mood(x.unrest).toLowerCase())}<p class="marks"><span>defiant</span><span>riot</span><span>revolt</span></p></div>${own ? fold("why", "Why", "", `<ul class="effects causes">${unrestCauses(game.campaign!, p).sort((m, n) => n[1] - m[1]).map(([why, n]) => `<li class="${n > 0 ? "bad" : "good"}"><b>${signed(n)}</b> ${why}</li>`).join("")}</ul><p class="key">At ${RIOT} it riots and pays nothing. At 100 it throws you out.</p>`, x.unrest >= 50 || (change > 0 && x.unrest + 2 * change >= 50)) : ""}`);
  const levies = own
    ? part("Taxes", `<div class="three taxes">${TAXES.map((t, i) => `<button data-tax="${i}" aria-pressed="${x.tax === i}">${t.name}<small>+${income({ ...game.campaign!, cities: { ...game.campaign!.cities, [p]: { ...x, tax: i } } } as Campaign, p)} silver<br>unrest ${signed(t.unrest).replace("+0", "±0")}</small></button>`).join("")}</div>${x.unrest >= 25 ? `<button data-do="feast" ${x.feast || game.campaign!.silver[you()] < feastCost(game.campaign!, p) ? "disabled" : ""}>Hold a feast ${cost(feastCost(game.campaign!, p), "wine")}<small>${x.feast ? "they've just had one" : feastCost(game.campaign!, p) > game.campaign!.silver[you()] ? `${feastCost(game.campaign!, p) - game.campaign!.silver[you()]} silver short` : `unrest −${feastCalm(game.campaign!)}, once a turn · the next, ${feastCost(order(game.campaign!, (d) => { d.cities[p].fed = (d.cities[p].fed ?? 0) + 1; }), p)}`}</small></button>` : ""}`)
    : "",
    free = own && all > 1 && !here.length && !x.siege && p !== REALMS[you()].capital
      ? ask("let-go", "Let this city go", eased > 0
        ? `it rules itself · unrest −${eased} a turn in the others`
        : "it rules itself, and pays you nothing", `Yes, let ${P.city} go`)
      : "";
  return `${head}${hot ? `${siege}${levies}${anger}${free}` : siege || `<p class="about"><em>${esc(P.note)}</em></p>`}
    ${tiles([["People", `${Math.round(x.pop)}0,000`], ...(own ? [[`Silver a turn${x.unrest >= 25 && x.unrest < RIOT ? `, ${Math.round(x.unrest / 1.5)}% lost to unrest` : ""}`, `+${income(game.campaign!, p)}`] as [string, string]] : []), ["Development", `${x.dev} of 5`], ["Fortress", fort(x)], ...(own || x.buildings.length ? [["Buildings", `${own ? `${x.buildings.length} of ${x.dev + 1}` : ""}${x.buildings.length ? `${own ? ": " : ""}${x.buildings.map((b) => BUILDINGS[b].name).join(", ")}` : ""}`] as [string, string]] : [])])}${!own && camp?.owner === you() ? `<div class="chips"><button data-army="${camp.id}">${cap(esc(the1(camp)))}<small>${camp.companies.length} of ${MOST} companies</small></button></div>` : ""}
    ${wareHere(p)}
    ${hot ? "" : `${anger}${levies}`}
    ${own && here.length ? `<div class="chips">${here.map((a) => `<button data-army="${a.id}">${cap(esc(the1(a)))}<small>${a.companies.length} of ${MOST} companies</small></button>`).join("")}</div>` : ""}${own ? `<button data-go="muster">Raise a new army</button>` : ""}${governor(p)}
    ${fold("defend", "Defenders", `${here.length || !own ? `${def.length} companies` : "townsfolk only"}, ${men(def)} men`, roster(def, false, undefined, x.owner) + key(def) + spareIn(p, def), !own || bare)}
    ${own ? "" : `<p>${x.owner !== "free" && peace(game.campaign!, you(), x.owner) ? (sworn(game.campaign!, you(), x.owner) ? "You are sworn to the same league." : `Truce until ${whenOf(game.campaign!, game.campaign!.turn + truceLeft(game.campaign!, you(), x.owner))}.`) : camp?.owner === you() ? "" : camp ? `To attack the camp, tap your army next door, then this city.` : "To attack, tap your army next door, then this city."}</p>`}${hot ? "" : free}${helpers.length ? `<div class="stay"><button class="big" data-relieve="${helpers[0].id}">Join the siege<small>with ${esc(the1(helpers[0]))} from ${PROVINCES[helpers[0].at].city}</small></button></div>` : ""}
    ${own ? `<div class="stay">${comes ? `<button class="big" data-do="march-here">March ${esc(the1(comes))} here${armiesAt(game.campaign!, comes.at, you()).length > 1 ? "" : `<small>leaves ${PROVINCES[comes.at].city} with no army</small>`}</button>` : ""}${able.length ? `<button class="big" data-relieve="${able[0].id}">Break the siege<small>with ${esc(the1(able[0]))}${able[0].at === p ? "" : ` from ${PROVINCES[able[0].at].city}`}</small></button>` : ""}${!x.work && !x.siege && !jobs(game.campaign!, p).length ? "" : `<button class="${able.length || comes || hot || x.work ? "" : "big"}" data-go="work" ${x.siege && !x.work ? "disabled" : ""}>${x.siege ? (x.work ? `${title(x.work, x.breach)}: stopped by the siege, ${seasons(x.work.left)} left` : "No work during a siege") : x.work ? `${title(x.work, x.breach)}: ${seasons(x.work.left)} left` : "Give the city work"}</button>`}</div>` : ""}`;
}

/** R-388: who looks after a city, or the way to somebody who could. */
export function governor(p: ProvinceId): string {
  const d = game.campaign!, g = d.cities[p].owner === you() ? governorOf(d, p) : undefined;
  if (g)
    return `<div class="item">${portrait(g as TypeId)}<div><b>${esc(lordName(d, g))} governs here</b><p>${governing(g)}, for ${GOVERNOR.wage} silver.</p>${d.cities[p].siege ? "" : `<div class="orders"><button data-do="recall">Back to court</button></div>`}</div></div>`;
  const idle = d.cities[p].owner === you()
    && !d.cities[p].siege
    && HOUSE_IDS.some((h) => d.lords[h].owner === you() && d.lords[h].state === "court" && !d.lords[h].governs);
  const full = governors(d, you()) >= GOVERNOR.most;
  return idle
    ? `<button data-go="govern"${full ? " disabled" : ""}>Appoint a governor<small>${full ? `you have ${GOVERNOR.most}, the most there can be` : `a general from your court · ${GOVERNOR.wage} silver a turn`}</small></button>`
    : "";
}
