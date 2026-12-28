import { portrait } from "../../art/figures";
import { map } from "../../art/map";
import { RELEASES } from "../../changes";
import {
  armyOf, balance, brewing, type Campaign, citiesOf, exposed, feastCalm, feastCost, isWinter, jobs, leaving, lordName, march,
  militia, mood, newIn, order, pair, ringers, RIOT, shortName, strain, tooFew, unrestChange, whenOf, yearOf
} from "../../core/campaign";
import { goodsOf, trading, wares } from "../../core/trade";
import {
  DILEMMAS, END_YEAR, folkIn, HOUSE_IDS, HOUSES, MAP, MAPS, PROVINCE_IDS, type ProvinceId, PROVINCES, REALM_IDS, type RealmId,
  REALMS, START_YEAR, TAXES
} from "../../data/realm";
import { type TypeId, UNITS, WAYS } from "../../data/units";
import { canInstall, installed } from "../install";
import { army, ofForty, reach } from "./army";
import { city } from "./city";
import { journal, news, pages, the } from "./news";
import { cap, owner, part, progress, the1 } from "./pieces";
import { realm, talk } from "./realm";
import { and, esc, game, signed, you } from "./shared";
import { noise } from "./sound";
import { target } from "./target";

export const panel = () => (game.view.at === "news"
  ? news()
  : game.view.at === "journal"
    ? journal()
    : game.view.at === "realm"
      ? realm()
      : game.view.at === "talk"
        ? talk(game.view.with)
        : game.view.at === "city" && game.spot
          ? city(game.view.tab)
          : game.view.at === "army" && armyOf(game.campaign!, game.view.id)
            ? army(game.view)
            : game.view.at === "target" && armyOf(game.campaign!, game.view.id)
              ? target(game.view)
              : realm());
export function over(): string {
  if (game.reading)
    return `<main class="page read"><h1>${REALMS[you()].name}, ${START_YEAR} to ${yearOf(game.campaign!)}</h1><div class="story">${pages(false)}</div><div class="stay"><button data-do="close-journal">Back</button></div></main>`;
  const [h, t] = MAP.words.ends[game.campaign!.over!],
    who = HOUSE_IDS.filter((x) => game.campaign!.lords[x].owner === you() && game.campaign!.lords[x].state !== "away");
  return `<main class="page${/win/.test(game.campaign!.over!) ? " won" : ""}"><h1>${h}</h1><p>${t}</p><div class="heads">${who.map((x) => portrait(x as TypeId)).join("")}</div>
    <p>${REALMS[you()].name}, ${whenOf(game.campaign!)}: ${citiesOf(game.campaign!, you()).length} province${citiesOf(game.campaign!, you()).length === 1 ? "" : "s"}, battles won ${game.campaign!.won}, lost ${game.campaign!.lost}.${who.length ? ` At your side at the end: ${esc(and(who.map((x) => lordName(game.campaign!, x))))}.` : ""}</p>
    ${part("Who holds what", REALM_IDS.map((r) => `<p>${owner(r)}: ${citiesOf(game.campaign!, r).map((p) => PROVINCES[p].city).join(", ") || "nothing"}</p>`).join(""))}${game.campaign!.over === "win" ? `<button class="big" data-do="play-on">Play on to ${END_YEAR}<small>Your win stands.</small></button>` : ""}<button data-do="open-journal">Read your journal</button><button class="${game.campaign!.over === "win" ? "" : "big"}" data-do="pick">Play another campaign</button><button data-do="title">Title page</button></main>`;
}

export function screen(): string {
  const d = game.campaign!,
    a = game.view.at === "army" || game.view.at === "target"
      ? armyOf(d, game.view.id)
      : game.view.at === "city" && game.view.march !== undefined
        ? armyOf(d, game.view.march)
        : undefined,
    mine = d.armies.filter((x) => x.owner === you());
  return `<main class="realm"><header><div><h1>${cap(whenOf(d))}</h1><span>${REALMS[you()].name}${d.hard ? " (Hard)" : ""} · ${progress()}</span></div>
      <nav><span class="purse">${d.silver[you()]} silver <small>${signed(balance(d, you()))}</small></span><button class="tomap" data-do="slide">Map</button>${game.past.length ? `<button data-do="undo">Undo</button>` : ""}${noise()}<button data-go="realm">Realm</button><button class="end" data-do="end">End turn</button></nav></header>
    <section class="island">${map({
    cities: Object.fromEntries(PROVINCE_IDS.map((p) => { const x = d.cities[p]; return [p, { owner: x.owner, fort: x.fort, mood: mood(x.unrest), trend: x.owner === you() ? Math.sign(unrestChange(d, p)) : 0, siege: x.siege ? armyOf(d, x.siege.army)?.owner ?? null : null, folk: x.owner === you() ? 0 : militia(d, p).length }]; })) as never, winter: isWinter(d), goods: goodsOf(d, you()).map((g) => g.p), trade: REALM_IDS.filter((r) => trading(d, you(), r)).flatMap((r) => [...wares(d, you(), r), ...wares(d, r, you())].flatMap((w) => (w.road && w.road.length > 1 ? [w.road] : []))), chosen: game.view.at === "target" ? game.view.to : game.view.at === "city" ? game.spot : null, army: a?.id ?? null, reach: a && (game.view.at === "army" || game.view.at === "city") ? reach(a) : [],
    tokens: d.armies.map((x) => ({ id: x.id, owner: x.owner, at: x.at, size: x.companies.length, spent: x.owner === you() && x.acted, mine: x.owner === you(), camped: d.cities[x.at].siege?.army === x.id }))
  })}</section>
    <aside aria-live="polite"><button class="grip" data-do="slide" aria-label="Show or hide the map"></button>${game.note ? `<p class="note" role="status">${esc(game.note)}</p>` : ""}${game.sure === "end" ? `<h2>End the turn?</h2>${worst()}${loose(mine)}${exposed(game.campaign!).length && !/>No army in /.test(loose(mine)) ? `<p class="alarm"><b>No army, enemy next door:</b> ${and(exposed(game.campaign!).map((p) => PROVINCES[p].city))}</p>` : ""}<div class="stay"><button class="big" data-do="end">End the turn</button><button data-do="stay">Not yet</button></div>` : `<div class="flow">${panel()}</div>`}</aside></main>`;
}

/** What is still undone this turn, each with the way to see to it. Empty when nothing is. */
/** R-447: before a turn ends, the worst first: cities besieged, and cities in riot. */
export const worst = () => {
  const l = citiesOf(game.campaign!, you()),
    line = (what: string, on: ProvinceId[]) => (on.length
      ? `<p class="alarm"><b>${what}:</b> ${and(on.map((p) => PROVINCES[p].city))}</p>`
      : "");
  return line("Besieged", l.filter((p) => game.campaign!.cities[p].siege))
    + line("Riot", l.filter((p) => game.campaign!.cities[p].unrest >= RIOT));
};
export function loose(mine = game.campaign!.armies.filter((x) => x.owner === you())): string {
  const idle = citiesOf(game.campaign!, you()).filter((p) => !game.campaign!.cities[p].work
    && !game.campaign!.cities[p].siege
    && jobs(game.campaign!, p).some((j) => !j.why && (j.kind !== "fortify" || game.campaign!.cities[p].breach))),
    poor = game.campaign!.silver[you()] + balance(game.campaign!, you()) < 0;
  const angry = brewing(game.campaign!), n = citiesOf(game.campaign!, you()).length;
  // Only what would still help, and hasn't been done.
  const cure = (p: ProvinceId) => {
    const x = game.campaign!.cities[p], over = x.unrest + unrestChange(game.campaign!, p) - RIOT;
    const all: [string, number][] = ([
      ["a feast", !x.feast && game.campaign!.silver[you()] >= feastCost(game.campaign!, p) ? feastCalm(game.campaign!) : 0],
      ["low taxes", TAXES[x.tax].unrest - TAXES[0].unrest],
      ...mine.filter((m) => !m.acted
        && m.at !== p
        && !x.siege
        && !game.campaign!.cities[m.at].siege
        && !newIn(game.campaign!, m).length
        && PROVINCES[m.at].near.includes(p)).map((m) => [`${the1(m)} from ${PROVINCES[m.at].city}`, unrestChange(game.campaign!, p) - unrestChange(order(game.campaign!, (d) => march(d, you(), m.id, p)), p)] as [string, number]),
      ["letting another city go", n > 1 ? strain(n) - strain(n - 1) : 0]
    ] as [string, number][]).filter(([, by]) => by > 0);
    const enough = all.filter(([, by]) => by > over).map(([w]) => w);
    return enough.length
      ? `${cap(enough.length > 1 ? `${enough.slice(0, -1).join(", ")} or ${enough.at(-1)}` : enough[0])} would stop it.`
      : all.reduce((k, [, by]) => k + by, 0) > over
        ? `It would take ${and(all.map(([w]) => w))} together.`
        : "Nothing will stop it now.";
  };
  const ended = REALM_IDS.filter((r) => r !== you()
    && game.campaign!.turn > 0
    && game.campaign!.truce[pair(r, you())] === game.campaign!.turn
    && !trading(game.campaign!, you(), r)),
    bare = ended.length ? exposed(game.campaign!) : [];
  const todo = (what: string, text: string, p?: ProvinceId) => `<div class="item"><div><b>${esc(what)}</b><p>${esc(text)}</p></div>${p ? `<button data-at="${p}" aria-label="Show ${PROVINCES[p].city}">Go</button>` : ""}</div>`;
  return (game.campaign!.asks ?? []).filter((k) => k.until - game.campaign!.turn <= 1).map((k) => `<div class="item"><div><b>${esc(DILEMMAS.find((e) => e.id === k.id)!.title)}</b><p>They won't wait longer for your answer.</p></div><button data-go="news">Go</button></div>`).join("")
    + game.campaign!.callers.filter((k) => k.until - game.campaign!.turn <= 1
      && game.campaign!.silver[you()] >= UNITS[k.who].price).map((k) => `<div class="item"><div><b>${esc(shortName(game.campaign!, k.who))} won't wait longer</b></div><button data-go="realm">Go</button></div>`).join("")
    + leaving(game.campaign!).map((p) => todo(`${PROVINCES[p].city} will throw you out`, "Send an army there, or calm it.", p)).join("")
    + angry.map((p) => todo(`${PROVINCES[p].city} will riot`, `${cure(p)}${game.campaign!.hold && !game.campaign!.crowned ? " A riot breaks your count." : ""}`, p)).join("")
    + (bare.length ? todo(`No army in ${and(bare.map((p) => PROVINCES[p].city))}`, `Your truce with ${and(ended.map(the))} is over.`) : "")
    + mine.filter((m) => tooFew(game.campaign!, m)).map((m) => todo(`The siege of ${PROVINCES[m.at].city} will end`, `It takes ${tooFew(game.campaign!, m)} ${ofForty(m.at)}, and ${ringers(m.companies, game.campaign!.cities[m.at].siege)} are left.`, m.at)).join("")
    + (poor ? todo("You can't pay the army", "Men will leave. Send a company home, or raise taxes.") : "")
    + (mine.length ? "" : todo("You have no army", "Any of your cities can raise one."))
    + (idle.length
      ? part("Idle cities", `<div class="chips">${idle.map((p) => `<button data-at="${p}" data-tab="work">${PROVINCES[p].city}</button>`).join("")}</div>`)
      : "");
}

export const front = () => `<main class="page title"><h1>Hearth & Banner</h1><div class="heads">${MAP.art.heads.map((h) => portrait(h)).join("")}</div><p>${MAP.words.intro}</p>${game.note ? `<p class="note" role="status">${esc(game.note)}</p>` : ""}
  ${game.campaign ? `<button class="${!game.campaign.over || game.campaign.over === "win" ? "big" : ""}" data-do="resume">${!game.campaign.over ? "Continue" : game.campaign.over === "win" ? "Back to your victory" : "How it ended"}: ${REALMS[you()].name}, ${whenOf(game.campaign)}</button>` : installed() ? `<button data-do="unpack">Bring your campaign<small>Copied from Safari</small></button>` : ""}<button class="${game.campaign && (!game.campaign.over || game.campaign.over === "win") ? "" : "big"}" data-do="${MAPS[game.mapId].story ? "story" : "pick"}">New campaign<small>${MAP.words.span}</small></button><button data-do="single">Single battles<small>Five set battles, from 1138 to 1464</small></button>${canInstall() ? `<button data-do="install">Install<small>Put the game on your Home Screen</small></button>` : ""}<button data-do="changes">What's new<small>${esc(RELEASES[0].name)}</small></button><a class="maker" href="https://cghyzel.github.io/" target="_blank" rel="noopener author">More by Chris Ghyzel</a></main>`;
/** R-437: what changed, version by version. */
export const changes = () => `<main class="page title changes"><section class="chronicle"><h1>What's new</h1>${RELEASES.map((r) => `<h3>${esc(r.name)}</h3>${r.intro ? `<p>${esc(r.intro)}</p>` : ""}<ul>${r.changes.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`).join("")}</section><div class="stay"><button data-do="title">Back</button></div></main>`;
/** R-408: how it began. */
export const story = () => {
  const m = MAPS[game.mapId], s = m.story!;
  return `<main class="page title story"><section class="chronicle"><h1>${s.title}</h1><div class="past">${s.past.map((x) => `<p><time>${esc(x.date)}</time><b>${esc(x.title)}</b> ${esc(x.text)}</p>`).join("")}</div><h3>${m.years[0]}: the three sides</h3><div class="sides">${Object.entries(s.sides).map(([r, x]) => `<p style="--o:${m.realms[r].colour}"><b>${esc(x.who)}</b> ${esc(x.text)}</p>`).join("")}</div></section><div class="foot"><button class="big" data-do="pick">Choose your kingdom</button><button data-do="title">Back</button></div></main>`;
};
export const WHO: Record<string, string> = {
  england: "Foot knights hold the line, and companies side by side are hard to hurt.",
  scotland: "The first blow hits hardest. Galwegians charge without armour.",
  anjou: "Special moves are ready sooner. Gwent bows pick off one company at a time."
};
/** "the summer of 1143", by the years of the campaign's own map. */
export const seasonOn = (k: Campaign) => `the ${k.turn % 2 ? "winter" : "summer"} of ${MAPS[k.map].years[0] + Math.floor(k.turn / 2)}`;
export const pick = () => game.sure?.startsWith("side ") && game.campaign
  ? `<main class="page title"><h1>Start again?</h1><p>This ends your campaign as ${MAPS[game.campaign.map].realms[you()].name.replace(/^The /, "the ")} in ${seasonOn(game.campaign)}.</p><button class="big" data-do="title">Keep playing it</button><button class="risk" data-side="${game.sure.slice(5)}">Start again as ${REALMS[game.sure.slice(5) as RealmId].name}</button></main>`
  : `<main class="page title pick">${Object.keys(MAPS).length > 1 ? `<div class="three two" role="group" aria-label="Map">${Object.values(MAPS).map((m) => `<button data-map="${m.id}" aria-pressed="${game.mapId === m.id}">${m.name}<small>${m.years.join(" to ")}</small></button>`).join("")}</div>` : ""}<div class="choose"><h1>Who are you?</h1><div class="three two" role="group" aria-label="Difficulty"><button data-do="normal" aria-pressed="${!game.hard}">Normal</button><button data-do="hard" aria-pressed="${game.hard}">Hard</button></div></div>${game.hard ? `<p>The other realms earn a quarter more than you would. Your armies and feasts calm a city less.</p>` : `<p>The other realms earn 15% less than you would.</p>`}${game.campaign && !game.campaign.over ? `<p>Starting again ends your campaign as ${MAPS[game.campaign.map].realms[you()].name} in ${seasonOn(game.campaign)}.</p>` : ""}${REALM_IDS.map((r) => { const l = HOUSE_IDS.filter((h) => HOUSES[h].realm === r); return `<button class="side" data-side="${r}" style="--o:${REALMS[r].colour}"><span class="heads">${l.map((h) => portrait(h as TypeId)).join("")}</span><span><b>${REALMS[r].name}</b>${REALMS[r].harder ? ` <em class="harder">Harder start</em>` : ""}<small>${REALMS[r].pitch}</small><small><b class="fights">${WAYS[folkIn(r)].name}.</b> ${WHO[folkIn(r)]}</small><small>${and(l.map((h) => UNITS[h].name))} · ${PROVINCE_IDS.filter((p) => PROVINCES[p].owner === r).map((p) => PROVINCES[p].city).join(", ")}</small></span></button>`; }).join("")}<button data-do="title">Back</button></main>`;
