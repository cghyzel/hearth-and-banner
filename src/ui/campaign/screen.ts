import { setEra } from "../../art/figures";
import {
  armiesAt, armyName, armyOf, callOff, CHASED, citiesOf, fightJourney, finish, fleeTo, generals, governorOf, holding, income,
  lordName, order, REAL, shortName, yieldCity
} from "../../core/campaign";
import { type Journey } from "../../core/journey";
import { HOUSE_IDS, HOUSES, MAP, type ProvinceId, PROVINCES, useMap } from "../../data/realm";
import { rename } from "../../data/units";
import { mount } from "../app";
import { steps } from "../install";
import { scene } from "./news";
import { changes, front, over, pick, screen, story } from "./pages";
import { cap, the1 } from "./pieces";
import { game, keep, View, you } from "./shared";

/** R-344: battles and pages call each house by whoever leads it now. */
export const names = () => {
  if (game.campaign) rename(Object.fromEntries(HOUSE_IDS.map((h) => [h, [lordName(game.campaign!, h), shortName(game.campaign!, h)]])));
};
export function draw() {
  if (game.stop) { game.stop(); game.stop = null; }
  if (game.page === "battle") return;
  useMap(game.campaign?.map); setEra(0); names();
  // The choosing screen shows people as they are when a campaign begins.
  if (game.page === "pick") { useMap(game.mapId); rename(Object.fromEntries(HOUSE_IDS.map((h) => [h, [REAL[h], HOUSES[h].short]]))); }
  const old = game.root.querySelector("aside"),
    top = old?.scrollTop ?? 0,
    was = old?.dataset.view,
    now = JSON.stringify([game.view, game.spot, game.campaign?.turn]),
    slid = game.root.querySelector(".realm")?.scrollTop ?? 0,
    north = game.root.querySelector(".island")?.scrollTop;
  game.root.innerHTML = game.page === "title"
    ? front()
    : game.page === "changes"
      ? changes()
      : game.page === "install"
        ? steps(!!game.campaign && !game.campaign.over, game.copied)
        : game.page === "story"
          ? story()
          : game.page === "pick"
            ? pick()
            : game.campaign!.over
              ? over()
              : screen();
  if (game.page === "map")
    for (const e of game.root.querySelectorAll(".hire small, .flow p")) e.innerHTML = e.innerHTML.replace("axes and bills", "axes");
  const side = game.root.querySelector("aside");
  if (side) {
/* R-299: the choices sit under everything else, whichever way up. */ const stay = side.querySelector(".flow > .stay");
    if (stay) side.append(stay);
    side.dataset.view = now;
    if (was === now) side.scrollTop = top;
    slide(slid, was, now); look(north, was === now);
  }
  if (game.wrote) {
    game.wrote = false;
    [...game.root.querySelectorAll(".pen")].filter((e) => e.textContent === (game.campaign!.journal ?? []).filter((k) => k.by === "pen").at(-1)?.title).at(-1)?.scrollIntoView?.({ block: "center" });
  }
}

/** How far down the map to look, from 0 to 1: at a city, or with the news, at the player's own land. */
export function toward(city: ProvinceId | null): number | null {
  const l = city ? [city] : game.view.at === "news" ? citiesOf(game.campaign!, you()) : []; if (!l.length) return null;
  const [, top, , tall] = MAP.art.view.split(" ").map(Number); return (l.reduce((n, p) => n + MAP.art.at[p][1], 0) / l.length - top) / tall;
}

/** R-439: on a phone the panel slides up over the map. Pages to read open in full, a city opens beside its place on the map, and choosing an army brings the whole map back. */
export function slide(slid: number, was: string | undefined, now: string) {
  const all = game.root.querySelector<HTMLElement>(".realm")!,
    full = all.querySelector("aside")!.offsetTop - all.querySelector("header")!.offsetHeight;
  if (all.scrollHeight <= all.clientHeight || full <= 0) return;
  const old = was ? (JSON.parse(was) as [View])[0] : null,
    part = Math.min(full, 200),
    city = game.view.at === "city" && game.view.tab === "city" ? game.spot : game.view.at === "news" ? scene() : null;
  const y = toward(city);
  if (y !== null) {
    const box = all.querySelector(".map")!.getBoundingClientRect();
    all.style.setProperty("--shift", `${Math.round(Math.max(0, Math.min(part, y * box.height - (all.clientHeight - (all.querySelector("header")!.offsetHeight)) * 0.3)))}px`);
  }
  const up = () => all.classList.toggle("up", all.scrollTop > 8);
  all.scrollTop = game.still
    ? Math.min(slid, full)
    : game.sure === "end"
      ? part
      : was === now
        ? (game.note ? Math.min(slid, full) : slid)
        : game.view.at === "army" && game.view.tab === "army" && !game.view.company
          ? (old?.at === "army" && old.id === game.view.id ? Math.min(slid, full) : 0)
          : game.view.at === "news"
            ? part
            : city
              ? Math.max(part, Math.min(slid, full))
              : full;
  game.still = false; all.onscroll = up; up();
}

/** R-440: on a phone held sideways the map is taller than the screen. It stays where it was, and moves to a city opened out of sight. */
export function look(north: number | undefined, same: boolean) {
  const isle = game.root.querySelector<HTMLElement>(".island")!; if (isle.scrollHeight <= isle.clientHeight + 4) return;
  if (north !== undefined) isle.scrollTop = north;
  const at = game.view.at === "city"
    ? game.spot
    : game.view.at === "army"
      ? armyOf(game.campaign!, game.view.id)?.at
      : game.view.at === "news"
        ? scene()
        : null,
    far = toward(at ?? null);
  if (far === null || same) return;
  const y = far * isle.scrollHeight;
  if (y < isle.scrollTop + 30 || y > isle.scrollTop + isle.clientHeight - 40) isle.scrollTop = y - isle.clientHeight / 2;
}

/** Hands the screen to the battle, and takes it back after. */
export function fight() {
  game.page = "battle"; game.past = []; useMap(game.campaign!.map); names();
  const host = () => { const el = document.createElement("div"); el.className = "host"; game.root.replaceChildren(el); return el; };
  const leave = game.campaign!.fight!.side === "att"
    ? () => {
      const free = game.before;
      game.before = null;
      game.campaign = free ?? order(game.campaign!, callOff);
      game.battle = null;
      settled(free
        ? "They come back without a fight, and can still march."
        : "They come back without a fight, and are done for this turn.");
    }
    : () => { game.campaign = order(game.campaign!, yieldCity); game.battle = null; settled(""); };
  const done = (j: Journey) => {
    game.before = null;
    const at = game.campaign!.fight!.at;
    game.campaign = order(game.campaign!, (d) => finish(d, j));
    game.battle = null;
    settled("", at);
  };
  const go = (j: Journey) => {
    game.battle = j;
    keep();
    game.stop?.();
    game.stop = mount(host(), game.store, {
      battle: j,
      keep: (n) => { game.battle = n; keep(); },
      done,
      leave,
      leaving: game.campaign!.fight!.side === "att"
        ? "Turn back"
        : game.campaign!.fight!.camp !== undefined
          ? "Lift the siege"
          : "Yield the city",
      sure: game.campaign!.fight!.side === "att"
        ? undefined
        : game.campaign!.fight!.camp !== undefined
          ? `Your army loses ${Math.round(CHASED * 100)}% of its men getting away, and the siege of ${PROVINCES[game.campaign!.fight!.at].city} is over.`
          : `${PROVINCES[game.campaign!.fight!.at].city} will be theirs, with its ${income(game.campaign!, game.campaign!.fight!.at)} silver a turn. Nothing burns.${governorOf(game.campaign!, game.campaign!.fight!.at) ? ` ${shortName(game.campaign!, governorOf(game.campaign!, game.campaign!.fight!.at)!)}, who governs it, will be captured.` : ""}${armiesAt(game.campaign!, game.campaign!.fight!.at, you()).map((k) => { const to = fleeTo(game.campaign!, game.campaign!.fight!.at, you()); return ` ${generals(k.companies).length && to ? `${cap(the1(k))} escapes to ${PROVINCES[to].city}.` : `${cap(the1(k))} ${armyName(game.campaign!, k).led ? "is" : "are"} lost.`}`; }).join("")} This can't be undone.`
    });
  };
  const muster = () => {
    const j = fightJourney(game.campaign!);
    if (game.campaign!.fight!.side === "def") j.custom!.hope = holding(game.campaign!);
    return j;
  };
  try { go(game.battle ?? muster()); } catch { go(muster()); }
}

export function settled(text: string, at: ProvinceId | null = null) {
  game.note = text; game.fought = at; game.view = { at: text ? "realm" : "news" }; game.spot = null; game.page = "map"; keep();
  if (game.campaign!.fight) return fight();
  draw();
}

export function single() {
  game.page = "battle";
  const el = document.createElement("div");
  el.className = "host";
  game.root.replaceChildren(el);
  game.stop = mount(el, game.store, { leave: () => { game.page = "title"; draw(); } });
}
