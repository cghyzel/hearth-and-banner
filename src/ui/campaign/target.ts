import {
  armyOf, breakers, campAt, campLoss, citiesOf, engines, fordAt, garrison, generals, hunger, keeperIn, marchLoss, MOST, order,
  placed, prospects, reinforceBar, RING, ringers, shortName, shutIn, siegeLoss, starved, strain, together, unrestChange, walls
} from "../../core/campaign";
import { gain, shunBy, stakes, trading } from "../../core/trade";
import {
  ANGER, BIG, BUILDINGS, FAITHLESS, GOODS, PARTED, type ProvinceId, PROVINCES, REALM_IDS, type RealmId, seasons, TOLL_OF_WAR
} from "../../data/realm";
import { UNITS } from "../../data/units";
import { campOf, ofForty, spareIn } from "./army";
import { the } from "./news";
import { back, fold, fort, key, men, owner, part, roster, wayOf } from "./pieces";
import { and, esc, game, signed, View, you } from "./shared";

export const chance = (id: number, p: ProvinceId) => {
  const key = `${id} ${p}`;
  if (game.asked?.c !== game.campaign || game.asked!.key !== key)
    game.asked = { c: game.campaign!, key, n: prospects(game.campaign!, id, p) };
  return game.asked!.n;
};
/** R-263: everybody's next step of arms or armour. */
export const verdictOf = (odds: number) => (odds >= 0.9
  ? "You look much stronger"
  : odds >= 0.7
    ? "You look stronger"
    : odds >= 0.55
      ? "Slightly in your favour"
      : odds >= 0.45
        ? "It looks even"
        : odds >= 0.3
          ? "Slightly against you"
          : odds >= 0.1
            ? "They look stronger"
            : "They look much stronger");
export const guess = (odds: number) => (odds < 0.1
  ? "Your captains see no way to win."
  : `Your captains win about ${Math.min(9, Math.round(odds * 10))} in 10.${odds < 0.3 ? "" : ""}`);
/** R-334: the page for attacking a camp outside one of the player's own cities. */
export function tents(v: View & { at: "target" }): string {
  const a = armyOf(game.campaign!, v.id)!,
    p = v.to,
    k = campAt(game.campaign!, you(), p)!,
    inside = a.at === p,
    ours = game.campaign!.cities[p].owner === you(),
    thin = inside ? shutIn(game.campaign!, a) : marchLoss(game.campaign!, a),
    city = PROVINCES[p].city,
    { odds, cost: price } = chance(a.id, p);
  return `<div class="top"><h2>${ours ? `Break the siege of ${city}?` : `Attack the camp outside ${city}?`}</h2><p class="whose">${owner(k.owner)}</p></div>
    <div class="odds ${odds >= 0.65 ? "good" : odds <= 0.35 ? "bad" : ""}"><b>${verdictOf(odds)}</b><table class="versus"><tr><td></td><th>You</th><th>They</th></tr><tr><th>Companies</th><td>${placed(a.companies)}</td><td>${placed(k.companies)}</td></tr><tr><th>Men</th><td>${Math.round(men(a.companies) * (1 - thin))}</td><td>${men(k.companies)}</td></tr></table>${odds >= 0.3 ? `<p>A win costs about <b>${Math.max(10, Math.round(price / 10) * 10)} men</b> for good.</p>` : ""}<small>${guess(odds)}</small></div>
    <ul class="effects">${trading(game.campaign!, you(), k.owner as RealmId) ? `<li class="bad"><b>Breaks your trade</b> No trade or truces for ${seasons(FAITHLESS)}, and unrest +${ANGER} in your cities</li>` : ""}${generals(a.companies).length ? "" : `<li class="bad"><b>No general</b> your men hit 10% less hard, and lose 25% more morale. <b>If beaten, the army is gone</b></li>`}<li class="good"><b>In the open</b> no walls and no townsfolk on either side</li><li class="good"><b>If you win</b> the siege is over${inside ? "" : ours ? `, and your army moves into ${city}` : ``}</li>${thin ? `<li class="bad"><b>${inside ? "Shut in" : "Winter"}</b> ${Math.round(thin * 100)}% ${inside ? "fewer of your men are fit to fight" : "of your men lost on the way"}</li>` : ""}</ul>
    ${part("Their camp", roster(k.companies, false, undefined, k.owner) + key(k.companies) + wayOf(k.owner))}
    <div class="stay pair"><button class="${odds < 0.3 ? "" : "big"}" data-do="relieve">Attack the camp</button>${inside || !ours ? "" : `<button data-do="march-in">March into ${city}<small>leave the camp alone</small></button>`}${back("Not now", "army")}</div>`;
}

export function target(v: View & { at: "target" }): string {
  if (campAt(game.campaign!, you(), v.to)) return tents(v);
  const a = armyOf(game.campaign!, v.id)!,
    p = v.to,
    x = game.campaign!.cities[p],
    engine = engines(game.campaign!, you()),
    guns = breakers(game.campaign!, a),
    led = generals(a.companies).length > 0,
    cold = a.at === p ? 0 : marchLoss(game.campaign!, a),
    def = garrison(game.campaign!, p, guns),
    { odds, cost: price } = chance(a.id, p),
    w = walls(game.campaign!, p, guns),
    done = x.siege?.turns ?? 0,
    other = !!x.siege && x.siege.army !== a.id,
    shut = a.at !== p && !!game.campaign!.cities[a.at].siege,
    held = citiesOf(game.campaign!, you()).length,
    more = strain(held + 1) - strain(held);
  const risk = stakes(game.campaign!, you(), p),
    camp = stakes(game.campaign!, you(), p, true),
    partner = x.owner !== "free" && trading(game.campaign!, you(), x.owner),
    less = (s: typeof risk) => [and(s.lost.map((g) => GOODS[g].name.toLowerCase())), s.silver
      && `${s.silver} silver a turn`].filter(Boolean).join(", and ");
  const own = x.siege && armyOf(game.campaign!, x.siege.army),
    camped = own && own !== a && own.owner === you() ? own : undefined,
    full = camped ? reinforceBar(game.campaign!, you(), a.id, p) : null;
  // R-416: how the city would take it, and who could come for it.
  const won = order(game.campaign!, (d) => {
    Object.assign(d.cities[p], {
      owner: you(),
      held: 0,
      worn: 0,
      unrest: Math.min(70, Math.max(35, x.unrest + 15)),
      tax: 1,
      raised: 0,
      siege: null
    });
    d.armies = d.armies.filter((k) => k.at !== p || k.id === a.id);
    Object.assign(armyOf(d, a.id)!, { at: p, base: undefined });
  }),
    rise = Math.round(unrestChange(won, p)),
    beside = game.campaign!.armies.filter((k) => k.owner !== you() && k.owner !== "free" && k.at !== p && PROVINCES[p].near.includes(k.at));
  const after = `<li class="bad"><b>Unrest there</b> starts at ${Math.round(won.cities[p].unrest)}, ${rise ? `${signed(rise)} a turn with your army inside` : "steady with your army inside"}</li>${beside.length ? `<li class="bad"><b>Next door</b> ${and(beside.map((k) => `${k.companies.length} at ${PROVINCES[k.at].city}`))}</li>` : ""}${x.owner !== "free" && !partner ? `<li class="bad"><b>No trade</b> with ${the(x.owner)} for ${seasons(PARTED)}</li>` : ""}`;
  const pays = camped ? together(game.campaign!, a.id, p) : a,
    now = Math.round(siegeLoss(game.campaign!, pays) * 100),
    next = Math.round(campLoss(game.campaign!, pays, p) * 100),
    wear = `you ${now}%${next !== now ? ` this season and ${next}% next` : ""}`;
  const ford = fordAt({ at: p, from: a.at, army: a.id, side: "att", seed: 0, rain: false });
  return `<div class="top"><h2>Attack ${PROVINCES[p].city}?</h2><p class="whose">${owner(x.owner)}</p></div>
    <div class="odds ${odds >= 0.65 ? "good" : odds <= 0.35 ? "bad" : ""}"><b>${verdictOf(odds)}</b><table class="versus"><tr><td></td><th>You</th><th>They</th></tr><tr><th>Companies</th><td>${a.companies.length}</td><td>${def.length}</td></tr><tr><th>Men</th><td>${Math.round(men(a.companies) * (1 - cold))}</td><td>${men(def)}</td></tr></table>${odds >= 0.3 ? `<p>A win costs about <b>${Math.max(10, Math.round(price / 10) * 10)} men</b> for good.</p>` : ""}<small>${guess(odds)}</small></div>
    <ul class="effects">${partner ? `<li class="bad"><b>Breaks your trade</b> ${less(camp) ? `you lose ${less(camp)}. ` : ""}No trade or truces for ${seasons(FAITHLESS)}, and unrest +${ANGER} in your cities</li>` : less(risk) ? `<li class="bad"><b>Ends your trade</b> you lose ${less(risk)}</li>` : ""}${risk.shun ? `<li class="bad"><b>${held + 1} provinces</b> your cities pay ${Math.round(100 * shunBy(order(game.campaign!, (d) => { d.cities[p].owner = you(); }), you()))}% less (−${risk.shun} silver)${more ? `, unrest +${more} a turn in all` : ""}${held + 1 === BIG ? `, ${REALM_IDS.every((r) => r === you() || citiesOf(game.campaign!, r).some((q) => q !== p)) ? `${less(risk) ? "" : "nobody trades with you, "}and the others may unite` : less(risk) ? "" : "and nobody trades with you"}` : ""}</li>` : ""}${w ? `<li class="bad"><b>${fort(x)}</b> their armour +${w * 12}${a.companies.some((u) => UNITS[u.type].mounted) ? ", and your riders can't get round them" : ""}</li>` : ""}${ford ? `<li class="bad"><b>A river</b> charges 30% weaker at the ford</li>` : ""}${guns && x.fort ? `<li class="good"><b>${[engine && "Siege engines", guns > +engine && "Castle-breaker"].filter(Boolean).join(" and ")}</b> their walls −${guns} step${guns > 1 ? "s" : ""}</li>` : ""}${def.length > MOST ? `<li class="bad"><b>Reserve</b> ${def.length - MOST} of theirs wait, and come in as others fall</li>` : ""}${keeperIn(game.campaign!, p) ? `<li class="bad"><b>${esc(shortName(game.campaign!, keeperIn(game.campaign!, p)!))} is inside:</b> hunger weakens them half as much</li>` : ""}${led ? "" : `<li class="bad"><b>No general</b> your men hit 10% less hard, and lose 25% more morale. <b>If beaten, the army is gone</b></li>`}${def.some((u) => u.id >= 0) && !generals(def).length ? `<li class="good"><b>Their soldiers have no general</b> they hit 10% less hard</li>` : ""}${hunger(game.campaign!, x) ? `<li class="good"><b>Besieged ${seasons(starved(game.campaign!, x))}</b> fewer men${Math.floor(hunger(game.campaign!, x)) ? ", weaker walls" : ""}</li>` : ""}${cold ? `<li class="bad"><b>Winter</b> ${Math.round(cold * 100)}% of your men lost on the way.</li>` : ""}</ul>${fold("after", "What it wins and costs", "", `<ul class="effects">${gain(game.campaign!, you(), p) ? `<li class="good"><b>Wins you ${GOODS[p].name.toLowerCase()}</b> ${GOODS[p].text}</li>` : ""}${more && !risk.shun ? `<li class="bad"><b>One more city to watch</b> unrest +${more} a turn in all</li>` : ""}<li class="bad"><b>Storming</b> its people −${TOLL_OF_WAR.storm * 100}%${x.buildings.length ? `, and the ${BUILDINGS[x.buildings.at(-1)!].name.toLowerCase()} ${/s$/.test(BUILDINGS[x.buildings.at(-1)!].name) ? "burn" : "burns"}` : ""}</li>${after}<li class="bad"><b>Besieging</b> its people −${TOLL_OF_WAR.siege * 100}% a season${!partner && less(camp) ? `, and cuts off ${less(camp)}` : ""}</li></ul>`)}
    ${part("Defenders", roster(def, false, undefined, x.owner) + key(def) + spareIn(p, def) + wayOf(x.owner))}
    <div class="stay pair"><button class="${odds < 0.3 ? "" : "big"}" data-do="attack">Attack</button>
    ${campOf(a) === p ? "" : camped ? `<button data-do="reinforce" ${full ? "disabled" : ""}>Join the siege<small>${full ?? `${a.companies.length + camped.companies.length} companies in one camp, ${men(pays.companies)} men, ${wear}${camped.acted ? "" : " · no storming until next turn"}`}</small></button>` : `<button data-do="besiege" ${done >= 3 || other || shut || !led || ringers(a.companies) < RING ? "disabled" : ""}>Besiege<small>${shut ? "your own army is shut in" : !led ? "only a general can besiege" : ringers(a.companies) < RING ? `it takes ${RING} ${ofForty()}` : other ? "another army is camped there" : done >= 3 ? "they have nothing left to starve" : `each season they lose ${keeperIn(game.campaign!, p) ? 8 : 15}%${walls(game.campaign!, p) ? " and their walls weaken" : ""}, ${wear}`}</small></button>`}${back("Not now", "army")}</div>`;
}
