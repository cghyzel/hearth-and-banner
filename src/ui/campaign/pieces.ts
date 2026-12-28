import { company, setColours } from "../../art/figures";
import { goodIcon } from "../../art/goods";
import {
  type Army, armyName, armyOf, balance, brewing, type Campaign, citiesOf, court, drilled, exposed, inTheWay, type Job, leaving,
  lordName, MAX_RAISE, MOST, newIn, order, RAISE_MEN, raisePrice, raises, rank, RING, RIOT, shortName, unrestChange
} from "../../core/campaign";
import { type Company, numbers } from "../../core/journey";
import { worth } from "../../core/trade";
import {
  DEVELOP, END_YEAR, folkIn, FORTS, type GoodKind, HOLD, type House, HOUSES, type Owner, PROVINCE_IDS, type ProvinceId, PROVINCES,
  REALMS, seasons, TALENTS, TO_WIN
} from "../../data/realm";
import { folkOf, KIT, type TypeId, UNITS, WAYS } from "../../data/units";
import { and, esc, game, kind, signed, you } from "./shared";

/** A price, with the good that has brought it down. */
export const cost = (n: number, by?: GoodKind) => `<span class="cost">${n} silver${by && worth(game.campaign!, you(), by) ? goodIcon(by) : ""}</span>`;
export const MAKES: Partial<Record<Job["kind"], GoodKind>> = { fortify: "lead", build: "oak", study: "tin" };
export const part = (name: string, body: string, cls = "") => (body
  ? `<section class="part ${cls}"><h3>${name}</h3>${body}</section>`
  : "");
export const fold = (key: string, name: string, hint: string, body: string, open = false) => `<details class="fold" data-fold="${key}"${game.folds.get(key) ?? open ? " open" : ""}><summary><b>${name}</b>${hint ? `<span>${hint}</span>` : ""}</summary><div>${body}</div></details>`;
/** Numbers to compare at a glance: the figure, then what it is. */
export const tiles = (l: [what: string, value: string | number][]) => `<dl class="tiles">${l.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>`;
export const flag = (o: Owner) => `<i class="flag-of" style="--o:${o === "free" ? "#8c7a4d" : REALMS[o].colour}"></i>`;
export const owner = (o: Owner) => `${flag(o)}${o === "free" ? "Independent" : REALMS[o].name}`;
export const name = (u: Company, of: Owner = you()) => (UNITS[u.type].general && u.type in game.campaign!.lords
  ? lordName(game.campaign!, u.type as House)
  : kind(u.type, folkOf(u, folkIn(of))).name);
/** R-267: what sets a people's troops apart. */
export const wayOf = (o: Owner) => `<p class="way" style="--o:${o === "free" ? "#8c7a4d" : REALMS[o].colour}"><b>${WAYS[folkIn(o)].name}</b> Their companies ${WAYS[folkIn(o)].side}.</p>`;
export const figures = (u: Pick<Company, "type" | "arms" | "armour">) => {
  const n = numbers(u, folkIn(you()));
  return `attack ${n.attack} · armour ${n.armour} · speed ${n.speed}`;
};
export const stats = (u: Company) => `<p class="key">${figures(u).replace("a", "A")}</p>`;
/** R-342 */
export const leaders = (a: Army) => armyName(game.campaign!, a).name;
export const the1 = (a: Army) => armyName(game.campaign!, a).the;
export const stars = (n: number) => (n ? ` <em class="stars" aria-label="${n} star${n > 1 ? "s" : ""}">${"★".repeat(n)}</em>` : "");
export const starsOf = (u: Company) => (u.type in game.campaign!.lords ? rank(game.campaign!, u.type as House) : drilled(u));
/** R-344: what a general costs, and what they are good for. */
export const pays = (h: House) => `${UNITS[h].general!.wage} a turn`;
export const good = (h: House) => `<b>${TALENTS[HOUSES[h].talent].name}.</b> ${TALENTS[HOUSES[h].talent].text}`;
export const hireCards = (attr: string, p: ProvinceId, a?: Army) => {
  const x = game.campaign!.cities[p],
    silver = game.campaign!.silver[you()],
    full = !!a && a.companies.length >= MOST,
    given = x.raised >= MAX_RAISE;
  // R-380: what one more company really does to the silver: its wages, a new army's supplies, and people who no longer pay.
  const more = order(game.campaign!, (d) => {
    d.cities[p].pop--;
    const u = { id: -1, type: "spearmen" as TypeId, men: RAISE_MEN, arms: 0 as const, armour: 0 as const };
    if (a) armyOf(d, a.id)!.companies.push(u); else d.armies.push({ id: -1, owner: you(), at: p, acted: false, companies: [u] });
  }),
    need = x.dev < 5 ? DEVELOP.people[x.dev] : 0,
    stunts = Math.round(x.pop) >= need && Math.round(x.pop - 1) < need;
  return `${full ? "<p class=\"prompt\">Eight companies is a full army.</p>" : given ? `<p class="prompt">${PROVINCES[p].city} has no more to give until next turn.</p>` : tiles([["Men each", RAISE_MEN], ["Left this season", MAX_RAISE - x.raised], ["Silver a turn", signed(balance(more, you()) - balance(game.campaign!, you()))], ["Unrest here", "+3"]])}${a ? a.acted || newIn(game.campaign!, a).length ? "" : "<p class=\"key\">Raise here, and this army can't march until next season.</p>" : "<p class=\"key\">They can march next season.</p>"}${need && stunts ? `<p class="key">Each takes 10,000 people. ${PROVINCES[p].city} can't develop with fewer than ${need}0,000.</p>` : ""}
      ${raises(game.campaign!, p).map((t) => { const k = kind(t, you()), price = raisePrice(you(), t, a); return `<button class="hire" data-${attr}="${t}" ${full || given || price > silver ? "disabled" : ""}>${(setColours(folkIn(you())), company(t, "player", 100, 100, false))}<span><b>${k.name}</b> ${cost(price)}${lack(price)}<small class="figures">${`${UNITS[t].reach === "ranged" || t === "chaplain" ? "Back row" : "Front row"} · ${figures({ type: t, arms: 0, armour: 0 })}`.split(" · ").map((f) => `<span>${f}</span>`).join(" · ")}</small><small>${k.job}</small></span></button>`; }).join("")}
      ${fold("way", WAYS[folkIn(you())].name, "how your troops fight", `<p>Your companies ${WAYS[folkIn(you())].side}.</p>`)}`;
};
export const seated = () => court(game.campaign!, you());
/** R-410: why a price can't be paid. */
export const lack = (price: number) => (price > game.campaign!.silver[you()]
  ? ` <b class="lack">${price - game.campaign!.silver[you()]} short</b>`
  : "");
export const kitWords = (u: Company) => [u.arms && `${KIT[u.arms]} arms`, u.armour && `${KIT[u.armour]} armour`].filter(Boolean).join(", ");
export const meter = (n: number, cls = "") => `<i class="meter ${cls}" style="--v:${Math.min(100, Math.max(0, n))}%"></i>`;
export const roster = (l: Company[], tap = false, on?: number[], of: Owner = you()) => (setColours(folkIn(of)), `<ul class="roster" data-us="${folkIn(of)}">${l.map((u) => { const inner = `${company(u.type, "player", u.men, 100, !!UNITS[u.type].general, u.men, folkOf(u, folkIn(of)))}<b>${esc(UNITS[u.type].general ? shortName(game.campaign!, u.type as House) : kind(u.type, folkOf(u, folkIn(of))).name.replace(/^(Cross|Long)bowmen/, "$1bows"))}</b><span>${u.men}${kitWords(u) ? ` <em>${"◆".repeat(u.arms)}${"◈".repeat(u.armour)}</em>` : ""}${u.id >= 0 ? stars(starsOf(u)) : ""}</span>`; return tap ? `<li><button data-company="${u.id}" class="${on?.includes(u.id) ? "aim" : ""}" ${on ? `aria-pressed="${on.includes(u.id)}"` : ""} aria-label="${esc(`${name(u, of)}, ${u.men} men${kitWords(u) ? `, ${kitWords(u)}` : ""}${starsOf(u) ? `, ${starsOf(u)} stars` : ""}`)}">${inner}</button></li>` : `<li>${inner}</li>`; }).join("")}</ul>`);
export const men = (l: Company[]) => l.reduce((n, u) => n + u.men, 0);
export const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
/** How far off winning is. */
export const progress = () => {
  const mine = citiesOf(game.campaign!, you()), angry = inTheWay(game.campaign!).map((p) => PROVINCES[p].city);
  return mine.length < TO_WIN || game.campaign!.crowned
    ? `${mine.length} province${mine.length > 1 ? "s" : ""}${game.campaign!.crowned ? "" : ` of ${TO_WIN}`}`
    : `${mine.length} provinces, ${angry.length ? `but ${and(angry)} ${angry.length > 1 ? "riot" : "riots"}` : `held ${game.campaign!.hold} of ${seasons(HOLD)}`}`;
};
export const key = (l: Company[]) => {
  const k = [
    l.some((u) => u.arms) && "◆ better arms", l.some((u) => u.armour) && "◈ better armour",
    l.some((u) => u.id >= 0 && starsOf(u)) && "★ experience"
  ].filter(Boolean);
  return k.length ? `<p class="key">${k.join(" · ")}</p>` : "";
};
/** R-274: what the numbers on the map stand for. */
export const sign = (d: string, fill: string) => `<svg viewBox="-18 -21 36 44" aria-hidden="true"><path d="${d}" fill="${fill}" stroke="#17141f" stroke-width="3" stroke-linejoin="round"/></svg>`;
export const LEGEND = `<ul class="legend"><li>${sign("M-16-19h32v18q0 13-16 21q-16-8-16-21z", "#6b7280")}Companies in an army</li><li>${sign("M-14 16v-19l14-13l14 13v19z", "#fff6df")}Companies of townsfolk who'd fight</li><li><i>▲ ▼</i>Unrest rising, falling</li><li>${goodIcon("wool")}A province's good: bright when you have it</li></ul>`;
export const HOW = `<ol class="steps"><li>Tap a city to give it work.</li><li>Tap an army, then a lit province to march.</li><li>In your own city, an army can raise companies. New ones march next season.</li><li>A siege takes a general and ${RING} companies. A second army next door can join it. Soldiers fight worse without a general.</li><li>Tap Realm, then Talk, to trade goods.</li><li>End the turn.</li></ol><p>Marching in winter costs men.</p>`;
export const goal = () => `<p>For ${seasons(HOLD)}, hold <b>${TO_WIN} of ${PROVINCE_IDS.length} provinces</b> with none in riot, or all ${PROVINCE_IDS.length}. Or hold the most when ${END_YEAR} ends.</p>`;
/** Your cities that are calm enough today, and won't be in two turns. */
export const climbing = () => citiesOf(game.campaign!, you()).filter((p) => {
  const x = game.campaign!.cities[p], n = unrestChange(game.campaign!, p);
  return n > 0 && x.unrest < RIOT && x.unrest + n < RIOT && x.unrest + 2 * n >= RIOT;
});
/** R-250, R-256, R-284: said wherever a turn might be ended. */
export const alarm = (/** Already in the news on this page. */ told = "") => {
  const named = (l: ProvinceId[]) => and(l.map((p) => PROVINCES[p].city)),
    gone = leaving(game.campaign!),
    soon = brewing(game.campaign!),
    up = climbing().filter((p) => !told.includes(`${PROVINCES[p].city} is defiant`)),
    bare = exposed(game.campaign!).filter((p) => !told.split("\n").some((l) => l.includes(PROVINCES[p].city)
      && /ha(s|ve) no army\.$/.test(l))),
    say = (what: string, who: string) => `<p class="alarm"><b>${what}</b> ${who}</p>`;
  return (gone.length ? say("Will throw you out this turn:", `${named(gone)}, unless you calm it or send an army.`) : "")
    + (soon.length ? say("Riot this turn:", named(soon)) : "")
    + (up.length
      ? say(`Close to a riot, at ${RIOT}:`, and(up.map((p) => `${PROVINCES[p].city} is at ${Math.round(game.campaign!.cities[p].unrest)}, ${signed(unrestChange(game.campaign!, p))} a turn`)))
      : "")
    + (bare.length ? say("No army, enemy next door:", named(bare)) : "");
};
export const fort = (x: Campaign["cities"][ProvinceId]) => FORTS[x.fort] + (x.breach ? ", breached" : "");
export const back = (text: string, to: string) => `<button class="back" data-go="${to}">${text}</button>`;
export const ask = (key: string, label: string, small: string, yes: string, cls = "") => (game.sure === key
  ? `<button data-do="stay">No, leave it</button><button data-do="${key}" class="grave">${yes}</button>`
  : `<button data-sure="${key}"${cls && ` class="${cls}"`}>${label}<small>${small}</small></button>`);
