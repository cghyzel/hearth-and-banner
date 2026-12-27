import { count, type Campaign, type Entry } from "./core/campaign";
import type { Journey } from "./core/journey";
import { BATTLES } from "./data/battles";
import { END_TURN, FIRST_MAP, MAPS, useMap, HOUSES, HOUSE_IDS, PROVINCES, PROVINCE_IDS, REALMS, REALM_IDS } from "./data/realm";
import { UNITS, type TypeId } from "./data/units";

export const KEY = "hearth-and-banner";
export type Store = Pick<Storage, "getItem" | "setItem">;

function valid(x: unknown): x is Journey {
  const j = x as Journey;
  if (!j || typeof j !== "object" || j.version !== 5 || !BATTLES[j.index]) return false;
  if (!["muster", "battle", "result", "story", "done"].includes(j.stage)) return false;
  if (![j.seed, j.tries].every(Number.isFinite) || ![j.flags, j.line, j.ratings].every(Array.isArray)) return false;
  if (!Number.isInteger(j.index) || !j.line.every((p) => p && Object.hasOwn(UNITS, p.type) && [0, 1].includes(p.row) && [0, 1, 2, 3].slice(0, j.narrow ? 3 : 4).includes(p.col))) return false;
  const purse = (p: Journey["past"][number]) => !!p && Number.isFinite(p.silver) && Array.isArray(p.forHire) && p.forHire.every((t) => Object.hasOwn(UNITS, t))
    && Array.isArray(p.army) && p.army.every((c) => c && Object.hasOwn(UNITS, c.type) && [c.id, c.men].every(Number.isFinite) && [c.arms, c.armour].every((k) => [0, 1, 2].includes(k)));
  if (!purse(j) || !Array.isArray(j.past) || !j.past.every(purse) || !j.line.every((p) => j.army.some((c) => c.id === p.id && c.type === p.type))) return false;
  if (["battle", "result", "story"].includes(j.stage)) {
    const b = j.battle;
    if (!b || !Array.isArray(b.units) || !Array.isArray(b.order) || !Array.isArray(b.log) || !Number.isFinite(b.rng)) return false;
    if (!b.units.every((u) => u && Object.hasOwn(UNITS, u.type) && Number.isFinite(u.troops) && Number.isFinite(u.morale) && [u.arms, u.armour].every((k) => [0, 1, 2].includes(k)) && !!u.rest)) return false;
    if ((j.stage === "battle" && !b.order.length) || !b.order.every((id) => b.units.some((u) => u.id === id))) return false;
    if (!b.field || typeof b.field !== "object" || !Number.isFinite(b.round) || ![null, "win", "loss", "retreat"].includes(b.outcome)) return false;
    if ((j.stage === "battle") !== (b.outcome === null)) return false;
  }
  return true;
}

/** R-51: anything unreadable is dropped. */
export function load(store: Store | null): Journey | null {
  try {
    const j: unknown = JSON.parse(store?.getItem(KEY) ?? "null");
    return valid(j) ? j : null;
  } catch {
    return null;
  }
}
export function save(store: Store | null, j: Journey): void {
  try { store?.setItem(KEY, JSON.stringify(j)); } catch { /* full or blocked: the game just isn't remembered */ }
}
/** How this player likes to play, kept apart from the battle itself (R-145, R-146). */
export type Prefs = { fast: boolean; /** Has met every order, so battle 1 shows them all. */ taught: boolean; /** R-303: silent until asked. */ sound: boolean };
export function loadPrefs(store: Store | null): Prefs {
  try { const p = JSON.parse(store?.getItem(`${KEY}-prefs`) ?? "null"); return { fast: p?.fast === true, taught: p?.taught === true, sound: p?.sound === true }; } catch { return { fast: false, taught: false, sound: false }; }
}
export function savePrefs(store: Store | null, p: Prefs): void {
  try { store?.setItem(`${KEY}-prefs`, JSON.stringify(p)); } catch { /* not remembered */ }
}
/** R-240: the campaign, and the battle it is in the middle of. */
export type CampaignSave = { campaign: Campaign; battle: Journey | null; /** R-338: how things stood before the attack being mustered, for turning back. */ before?: Campaign };
/** R-255: a campaign begun when a turn was five years goes on, turn for turn, with the kinds of its new time. */
function older(c: Campaign) {
  if ((c.version as number) !== 3) return;
  const now: Partial<Record<TypeId, TypeId>> = { longbowmen: "archers", handgunners: "crossbows", cannon: "crossbows", billmen: "axemen" };
  for (const a of c.armies) { a.companies = a.companies.filter((u) => u.type !== "maud"); for (const u of a.companies) u.type = now[u.type] ?? u.type; }
  c.armies = c.armies.filter((a) => a.companies.length);
  delete (c.lords as Record<string, unknown>).maud; for (const r of REALM_IDS) c.crafts[r] = []; c.turn = Math.min(c.turn, END_TURN - 1);
  if (c.fight && !c.armies.some((a) => a.id === c.fight!.army)) c.fight = null;
  (c.version as number) = 4;
}
/** R-348: invented generals hand over to the real ones, with their men, prisoners and names. */
const REAL: Record<string, string> = { aldith: "espec", hild: "aumale", duncan: "fergus", wymond: "henry", voss: "gloucester", mabel: "baldwin", cadell: "cadwaladr" };
function peopled(c: Campaign) {
  if ((c.version as number) !== 4) return;
  for (const h of HOUSE_IDS) c.lords[h] ??= { gen: 1, age: HOUSES[h].age, owner: "free", state: "away", askedOn: -1 };
  c.callers = []; c.version = 5;
  // R-352: besiegers used to stand next door.
  for (const p of PROVINCE_IDS) { const a = c.armies.find((k) => k.id === c.cities[p].siege?.army); if (a && a.at !== p) { a.base = a.at; a.at = p; } }
}
export function loadCampaign(store: Store | null): CampaignSave | null {
  try {
    const text = store?.getItem(`${KEY}-campaign`) ?? "null";
    let s = JSON.parse(text) as CampaignSave | null;
    if ((s?.campaign?.version as number) < 5) s = JSON.parse(text.replace(/"(aldith|hild|duncan|wymond|voss|mabel|cadell)"/g, (_, h: string) => `"${REAL[h]}"`)) as CampaignSave;
    const c = usable(s?.campaign);
    if (!s || !c) return null;
    const before = c.fight?.side === "att" ? usable(s.before) : null;
    return { campaign: c, battle: s.battle?.custom && c.fight ? s.battle : null, ...(before && before.turn === c.turn && !before.fight ? { before } : {}) };
  } catch { return null; }
}
/** The campaign brought up to date, or null if it can't be played. */
function usable(c: Campaign | undefined): Campaign | null {
  try {
    // R-394: a campaign on a map this game doesn't have can't be opened.
    if (c) { c.map ??= FIRST_MAP; if (!Object.hasOwn(MAPS, c.map)) return null; useMap(c.map); older(c); peopled(c); }
    // R-323: begun before there was trade.
    if (c) { c.trade ??= []; c.dealt ??= {}; c.league ??= null; c.broke ??= {}; c.offers ??= []; c.askedYou ??= {}; }
    if (c) {
      // R-396: a journal that can't be read is begun again. Whatever isn't words or numbers is left out.
      const word = (x: unknown) => x === undefined || typeof x === "string", had = c.held && typeof c.held === "object" && !Array.isArray(c.held) ? c.held : {};
      if (c.journal !== undefined) c.journal = (Array.isArray(c.journal) ? c.journal : []).filter((e: Entry) => e && typeof e.title === "string" && word(e.text) && Number.isInteger(e.turn) && e.turn >= 0 && e.turn <= END_TURN && (e.who === undefined || (Object.hasOwn(UNITS, e.who) && UNITS[e.who].general)));
      c.held = Object.fromEntries(Object.entries(had).filter(([t, h]) => Number.isInteger(+t) && +t >= 0 && +t <= c.turn && h && REALM_IDS.every((r) => Number.isInteger(h[r]))));
      if (!Object.keys(c.held).length && c.cities && Number.isInteger(c.turn)) count(c);
    }
    if (!c || c.version !== 5 || !Array.isArray(c.callers) || !c.cities || !c.lords || !Object.hasOwn(REALMS, c.you) || ![c.turn, c.rng, c.nextId].every(Number.isFinite)) return null;
    if (![c.armies, c.news, c.todo, c.trade, c.offers].every(Array.isArray) || !PROVINCE_IDS.every((p) => c.cities[p] && Number.isFinite(c.cities[p].pop)) || !HOUSE_IDS.every((h) => c.lords[h])) return null;
    if (!c.armies.every((a) => Object.hasOwn(PROVINCES, a.at) && Array.isArray(a.companies) && a.companies.every((u) => Object.hasOwn(UNITS, u.type)))) return null;
    // A fight whose armies are gone can't be fought.
    if (c.fight && ![c.fight.army, c.fight.camp ?? c.fight.army].every((id) => c.armies.some((a) => a.id === id))) c.fight = null;
    return c;
  } catch { return null; }
}
export function saveCampaign(store: Store | null, s: CampaignSave | null): void {
  try { store?.setItem(`${KEY}-campaign`, JSON.stringify(s)); } catch { /* not remembered */ }
}
export function browserStore(): Store | null {
  try { return window.localStorage; } catch { return null; }
}
