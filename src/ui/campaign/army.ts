import { portrait } from "../../art/figures";
import { DRILL, STAR } from "../../core/battle";
import {
  armiesAt, type Army, armyOf, campAt, camping, draws, drilled, equipCost, fame, FULL, generals, joinBar, joined, keepOf, LEARNT,
  MOST, newIn, order, penned, rank, refillPrice, relievers, ringers, shortName, shutIn, siegeLoss, split, supplies, toNextStar,
  tooFew, upkeep, watch, WHOLE
} from "../../core/campaign";
import { type Company, type Kit } from "../../core/journey";
import { peace } from "../../core/trade";
import { type House, HOUSES, PROVINCE_IDS, type ProvinceId, PROVINCES, seasons, TALENTS } from "../../data/realm";
import { KIT, UNITS } from "../../data/units";
import {
  alarm, ask, back, cap, cost, fold, good, hireCards, key, kitWords, leaders, men, name, pays, roster, stars, starsOf, stats, the1,
  tiles
} from "./pieces";
import { and, esc, game, kind, View, you } from "./shared";

export function army(v: View & { at: "army" }): string {
  const a = armyOf(game.campaign!, v.id)!,
    x = game.campaign!.cities[a.at],
    silver = game.campaign!.silver[you()],
    home = x.owner === you(),
    u = a.companies.find((k) => k.id === v.company),
    others = armiesAt(game.campaign!, a.at, you()).filter((k) => k !== a);
  const names = generals(a.companies).flatMap((h) => fame(game.campaign!, h).map((n) => `${shortName(game.campaign!, h)}, ${n}`)),
    wear = Math.round(100 * shutIn(game.campaign!, a));
  const head = `<h2>${cap(esc(the1(a)))} <small>${a.base ? "outside " : ""}${PROVINCES[a.at].city}</small></h2>${generals(a.companies).length ? `<ul class="effects lords">${generals(a.companies).map((h) => `<li class="good"><b>${esc(shortName(game.campaign!, h))}${stars(rank(game.campaign!, h))}</b> ${TALENTS[HOUSES[h].talent].name}: ${TALENTS[HOUSES[h].talent].text}</li>`).join("")}</ul>` : `<ul class="effects"><li class="bad"><b>No general</b> they can't besiege, hit 10% less hard and lose 25% more morale</li></ul>`}${v.tab === "army" && !u ? tiles([["Upkeep a turn", `−${draws(game.campaign!, a)}`], ...(home ? [[`Unrest in ${PROVINCES[a.at].city}`, `−${watch(game.campaign!, a.at)}`] as [string, string]] : []), ["Men", men(a.companies)]]) : ""}${names.length ? `<p class="key">${esc(names.join(" · "))}</p>` : ""}${home && x.siege ? `<p class="note siege">Shut in. ${wear ? `They fight with ${wear}% fewer men until the siege ends.` : ""}</p>` : ""}${(() => { const p = campOf(a), s = p && game.campaign!.cities[p].siege!; return p && s ? `<p class="note siege">Besieging ${PROVINCES[p].city}, ${since(s)}.${tooFew(game.campaign!, a) ? ` <b>${ringers(a.companies, game.campaign!.cities[p].siege)} ${ofForty(p)}: the siege ends this season. It takes ${tooFew(game.campaign!, a)}.</b>` : a.acted ? "" : ` This season costs ${Math.round(siegeLoss(game.campaign!, a) * 100)}% of your men.`}</p>` : ""; })()}`;
  if (v.tab === "raise") {
    return `${head}${hireCards("raise", a.at, a)}<div class="stay">${back("Back to the army", "army")}</div>`;
  }
  if (v.tab === "split") {
    const go = a.companies.filter((k) => game.parting.includes(k.id)),
      stay = a.companies.filter((k) => !game.parting.includes(k.id)),
      ok = go.length && stay.length;
    const who = (l: Company[]) => `${l.length} ${l.length === 1 ? "company" : "companies"}, ${generals(l).length ? `led by ${and(generals(l).map((h) => shortName(game.campaign!, h)))}` : "no general"}`;
    return `<h2>Split ${esc(the1(a))}</h2><p class="prompt">Tap the companies that will leave.</p>${roster(a.companies, true, game.parting)}${key(a.companies)}
      <dl class="facts"><dt>Leaving</dt><dd>${go.length ? esc(who(go)) : "nobody yet"}</dd><dt>Staying</dt><dd>${stay.length ? esc(who(stay)) : "somebody has to stay"}</dd></dl>
      <div class="stay pair"><button class="big" data-do="split" ${ok ? "" : "disabled"}>Split the army<small>${ok ? `−${supplies(order(game.campaign!, (d) => split(d, you(), a.id, game.parting)), you()) - supplies(game.campaign!, you())} silver a turn more` : ""}</small></button>${back("Back to the army", "army")}</div>`;
  }
  if (u) {
    const g = !!UNITS[u.type].general,
      h = u.type as House,
      n1 = starsOf(u),
      more = g ? toNextStar(game.campaign!, h) : n1 < 3 ? Math.ceil(LEARNT[n1 + 1] - (u.xp ?? 0)) : 0,
      kit = (k: Kit) => {
        const n = equipCost(game.campaign!, you(), u, k);
        return `<button data-kit="${k}" ${!home || n === null || n > silver || !x.buildings.includes("smithy") ? "disabled" : ""}>${n === null ? `Best ${k}` : `${KIT[u[k] + 1]} ${k} ${cost(n, "iron")}`}<small>${n === null ? "no better exists" : !home ? "only in your own city" : !x.buildings.includes("smithy") ? "no smithy here" : n > silver ? `${n - silver} silver short` : k === "arms" ? `25% more damage · +${keepOf(game.campaign!, you())} wages` : `+12 armour · +${keepOf(game.campaign!, you())} wages`}</small></button>`;
      };
    const all = refillPrice(game.campaign!, you(), u), fill = refillPrice(game.campaign!, you(), u, silver);
    return `<div class="who">${g ? portrait(u.type) : ""}<div><h2>${esc(name(u))}</h2><p>${u.men} of ${FULL} men${kitWords(u) ? ` · ${kitWords(u)}` : ""}${g ? ` · aged ${Math.floor(game.campaign!.lords[u.type as House].age)}` : ""}</p></div></div>
      <p>${stars(n1) || (more ? "" : "No stars yet")}${g ? `${n1 ? `: their side hits ${Math.round(n1 * STAR * 100)}% harder` : ""}${more ? `${n1 ? ". " : ""}Next ★ in ${more} win${more > 1 ? "s" : ""}` : ""}` : `${n1 ? `: hits ${Math.round(n1 * DRILL.hits * 100)}% harder, loses ${Math.round(n1 * DRILL.morale * 100)}% less morale` : ""}${more ? `${n1 ? ". " : ""}Next ★ in ${more} point${more > 1 ? "s" : ""}: battle +1, company beaten +1` : ""}`}.</p>${g ? `<p>${good(h)} Wages ${pays(h)}.</p>` : ""}
      <p>${kind(u.type, you()).job}. ${esc(kind(u.type, you()).note)}${g ? ` ${esc(UNITS[u.type].general!.trait)}` : ""}</p>${stats(u)}
      <div class="orders">${kit("arms")}${kit("armour")}${u.men < FULL ? `<button data-do="refill" ${home && !x.siege && !a.spent && fill.men > 0 ? "" : "disabled"}>Refill ${cost(all.cost, "cattle")}<small>${home && x.siege ? "not while they're shut in" : a.spent ? "next turn: they've just fought" : home ? `${fill.men} men${fading([u], fill.men) ? ` · new men: loses ${fading([u], fill.men)} star${fading([u], fill.men) > 1 ? "s" : ""}` : u.xp ? " · new men, less experience" : ""}` : "in your own city"}</small></button>` : ""}
      ${others.filter((o) => o.companies.length < MOST && !(g && generals(o.companies).length > 1)).map((o) => `<button data-to="${o.id}">Send to ${esc(leaders(o))}<small>${o.companies.length} of ${MOST}${(a.acted || newIn(game.campaign!, a).includes(u)) && !o.acted && !newIn(game.campaign!, o).length ? " · then they can't march this turn" : ""}${shutIn(game.campaign!, a) > shutIn(game.campaign!, o) ? " · then the siege weakens them too" : ""}</small></button>`).join("")}${g ? `<button data-do="rest" ${penned(game.campaign!, a) ? "disabled" : ""}>Send to court<small>${penned(game.campaign!, a) ? "not past the siege" : `no wages, can govern a city · ${UNITS[h].price} silver to return`}</small></button>` : ""}</div>${g ? "" : ask("dismiss", "Send them home", "they'll be gone for good", "Yes, send them home")}${g ? fold("story", "Story", "", `<p><em>${esc(UNITS[u.type].general!.bio)}</em></p>`) : ""}<div class="stay">${back("Back to the army", "army")}</div>`;
  }
  const hurt = a.companies.filter((k) => k.men < FULL), need = hurt.reduce((n, k) => n + refillPrice(game.campaign!, you(), k).cost, 0);
  return `${head}${roster(a.companies, true)}${key(a.companies)}<p class="prompt">${a.acted ? `They've ${campOf(a) ? "pitched camp" : "marched"}, and will be ready next turn.` : penned(game.campaign!, a) ? "They can't leave until the siege is broken." : newIn(game.campaign!, a).length ? "New companies can't march until next season." : reach(a).length === 1 && a.base ? `The siege goes on until you storm the city or march away. ${PROVINCES[a.at].near.some((p) => game.campaign!.cities[p].owner === you()) ? "" : "There is no road home from here."}` : "Tap a lit province to march there. Tap a company to improve it."}</p>${a.acted ? alarm() : ""}
    <div class="orders">${!a.acted && !penned(game.campaign!, a) && newIn(game.campaign!, a).length && newIn(game.campaign!, a).length < a.companies.length ? `<button data-do="unburden">March without them<small>the new companies stay in ${PROVINCES[a.at].city}</small></button>` : ""}${home ? `<button data-go="raise" ${a.companies.length >= MOST ? "disabled" : ""}>Raise companies<small>${a.companies.length} of ${MOST}</small></button>${hurt.length ? `<button data-do="refill-all" ${silver > 0 && !x.siege && !a.spent ? "" : "disabled"}>Refill all ${cost(need, "cattle")}${x.siege ? "<small>not while they're shut in</small>" : a.spent ? "<small>next turn: they've just fought</small>" : fading(hurt) ? `<small>new men: ${fading(hurt)} star${fading(hurt) > 1 ? "s" : ""} lost</small>` : ""}</button>` : ""}` : ""}${others.length ? others.map((o) => `${joinBar(a, o) ? `<button disabled>Join with ${esc(the1(o))}<small>${esc(joinBar(a, o)!)}</small></button>` : `<button data-join="${o.id}">Join with ${esc(the1(o))}<small>${joined(game.campaign!, a, o) > 0 ? `saves ${joined(game.campaign!, a, o)} silver a turn` : `${a.companies.length + o.companies.length} companies in one army`}${(a.acted || newIn(game.campaign!, a).length > 0) !== (o.acted || newIn(game.campaign!, o).length > 0) ? ` · no more marching this turn` : ""}</small></button>`}`).join("") : ""}</div>
    ${a.base ? a.acted ? "" : `<div class="stay"><button class="big" data-at="${a.at}">Storm ${PROVINCES[a.at].city}</button></div>` : `<button data-at="${a.at}">Look at ${PROVINCES[a.at].city}</button>`}${penned(game.campaign!, a) && a.companies.length < 2 ? "" : fold("more", "Split or disband", "", `<div class="orders">${a.companies.length > 1 && !a.base ? `<button data-go="split">Split this army</button>` : ""}${penned(game.campaign!, a) ? "" : ask("disband", "Disband this army", [`saves ${upkeep(game.campaign!, a)} silver a turn`, campOf(a) && `ends the siege of ${PROVINCES[campOf(a)!].city}`, generals(a.companies).length ? `generals go to court, ${generals(a.companies).reduce((n, h) => n + UNITS[h].price, 0)} silver to call back` : "they go home for good"].filter(Boolean).join(" · "), "Yes, send them all home", "risk")}</div>`, game.sure === "disband")}${relievers(game.campaign!, you(), a.at).includes(a) ? `<div class="stay"><button class="big" data-relieve="${a.id}">Break the siege</button></div>` : ""}`;
}

/** R-383: stars lost when fresh men fill these companies up. */
export const fading = (l: Company[], men = FULL) => l.reduce((n, k) => {
  const come = Math.min(FULL - k.men, men);
  return n
    + (UNITS[k.type].general || come <= 0 ? 0 : drilled(k) - drilled({ xp: Math.round(10 * (k.xp ?? 0) * k.men / (k.men + come)) / 10 }));
}, 0);
/** R-372: soldiers in the city beyond those who find a place. */
export const spareIn = (p: ProvinceId, def: Company[]) => {
  const n = armiesAt(game.campaign!, p, game.campaign!.cities[p].owner).reduce((k, a) => k
    + a.companies.length, 0) - def.filter((u) => u.id >= 0).length;
  return n > 0 ? `<p class="key">${n} more ${n > 1 ? "companies are" : "company is"} inside, and won't fight in this battle.</p>` : "";
};
/** The city this army is camped outside. */
/** R-433: which companies count. */
export const ofForty = (p?: ProvinceId) => (p && !game.campaign!.cities[p].siege?.ring ? "companies" : `companies of ${WHOLE} men or more`);
/** R-414: a siege begun this season has lasted none yet. */
export const since = (s: {
  on: number;
  turns: number;
  all?: number
}) => { const n = camping(s as never) - +(s.on === game.campaign!.turn); return n ? `for ${seasons(n)}` : "just begun"; };
export const campOf = (a: Army) => PROVINCE_IDS.find((p) => game.campaign!.cities[p].siege?.army === a.id);
export const reach = (a: Army) => (a.acted || penned(game.campaign!, a) || newIn(game.campaign!, a).length
  ? []
  : [...(a.base
    ? [a.at]
    : []), ...PROVINCES[a.at].near].filter((p) => !(a.base && p !== a.at && game.campaign!.cities[p].owner !== you())
      && !peace(game.campaign!, you(), campAt(game.campaign!, you(), p)?.owner ?? game.campaign!.cities[p].owner)));
