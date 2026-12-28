import type { Campaign, prospects } from "../../core/campaign";
import type { Journey } from "../../core/journey";
import { FIRST_MAP, folkIn, type ProvinceId, type RealmId } from "../../data/realm";
import { type TypeId, unitOf } from "../../data/units";
import { loadCampaign, saveCampaign, type Store } from "../../storage";
import { player, REALM_CLIPS, type Player } from "../sounds";

export type View = { at: "realm" } | { at: "journal" } | { at: "talk"; with: RealmId } | { at: "news" } | {
  at: "city";
  tab: "city" | "work" | "muster" | "govern";
/** R-379: the army that was chosen when this city was tapped. */ march?: number
} | { at: "army"; id: number; tab: "army" | "raise" | "split"; company?: number } | { at: "target"; id: number; to: ProvinceId };
export type Page = "title" | "changes" | "install" | "story" | "pick" | "map" | "battle";

/** Everything the campaign's pages share. There is one, and `open` begins it afresh. */
export type Game = {
  root: HTMLElement;
  store: Store | null;
  audio: Player;
  campaign: Campaign | null;
  /** The battle under way, if there is one. */
  battle: Journey | null;
  page: Page;
  /** What the side panel shows. */
  view: View;
  /** The city chosen on the map. */
  spot: ProvinceId | null;
  /** A line at the top of the panel, until the next tap. */
  note: string;
  /** Ends the battle screen. */
  stop: (() => void) | null;
  /** The order waiting for a second tap. */
  sure: string | null;
  /** What the Copy button says once it has been tried. */
  copied: string;
  /** Earlier states this turn, for Undo. A battle or a promise can't be undone. */
  past: Campaign[];
  /** How things stood before the attack now being mustered, so that turning back costs nothing. Saved too: a tablet may reload the page at any time. */
  before: Campaign | null;
  /** R-300: detail one tap away. What was opened stays open. */
  folds: Map<string, boolean>;
  /** Where the player has just fought, until the turn ends. */
  fought: ProvinceId | null;
  /** An order taken back leaves the panel where it was. */
  still: boolean;
  /** A line has just been added to the journal. */
  wrote: boolean;
  /** The line being written. */
  draft: string;
  /** The journal, open over the last page. */
  reading: boolean;
  /** R-359: the companies picked to leave. */
  parting: number[];
  hard: boolean;
  /** R-393: the map a new campaign will be played on. */
  mapId: string;
  /** The captains' reckoning for the last campaign and attack asked about: it takes a moment to work out. */
  asked: { c: Campaign; key: string; n: ReturnType<typeof prospects> } | null;
};
export let game: Game;

/** Begins with whatever was saved. */
export function open(root: HTMLElement, store: Store | null): void {
  const saved = loadCampaign(store);
  game = {
    root, store, audio: player(REALM_CLIPS),
    campaign: saved?.campaign ?? null, battle: saved?.battle ?? null, before: saved?.before ?? null, past: [],
    page: "title", view: { at: "news" }, spot: null, note: "", stop: null, sure: null, copied: "",
    folds: new Map(), fought: null, still: false, wrote: false, draft: "", reading: false, parting: [],
    hard: false, mapId: saved?.campaign.map ?? FIRST_MAP, asked: null,
  };
}

export const kind = (t: TypeId, o?: string | null) => unitOf(t, o && folkIn(o));
export const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
export const newSeed = () => Math.floor(Math.random() * 2 ** 31);
export const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`.replace("-", "−"));
export const and = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} and ${l.at(-1)}` : l.join(""));
export const you = () => game.campaign!.you;
export const keep = () => saveCampaign(game.store, game.campaign
  && { campaign: game.campaign, battle: game.battle, ...(game.before && game.campaign.fight ? { before: game.before } : {}) });
