import { type Campaign } from "../../core/campaign";
import { PROVINCE_IDS } from "../../data/realm";
import { loadPrefs, savePrefs } from "../../storage";
import { type Clip } from "../sounds";
import { game, you } from "./shared";

export const noise = () => {
  const on = loadPrefs(game.store).sound;
  return `<button data-do="sound" aria-pressed="${on}">Sound: ${on ? "on" : "off"}</button>`;
};
export const ring = (clip: Clip) => void game.audio.wake().then(() => {
  if (loadPrefs(game.store).sound) game.audio.play([{ clip, at: 0 }]);
});
/** The battle screen has the same button, so the choice is read afresh each time. */
export function hear() {
  const p = loadPrefs(game.store); p.sound = !p.sound; savePrefs(game.store, p);
  game.root.querySelectorAll("[data-do=sound]").forEach((e) => { e.outerHTML = noise(); });
  game.root.querySelector<HTMLElement>("[data-do=sound]")?.focus();
  if (p.sound) ring("turn"); else game.audio.hush();
}

/** What an order sounds like, from what it changed. Undo and refusals change nothing worth hearing. */
export function heard(was: Campaign | null, d: DOMStringMap): Clip | null {
  if (!was || !game.campaign || game.campaign === was || d.side || d.do === "undo") return null;
  if (d.do === "end") return "turn";
  if ((game.campaign.fight && !was.fight)
    || game.campaign.armies.some((a) => {
      const b = was.armies.find((k) => k.id === a.id);
      return a.owner === you() && b && (b.at !== a.at || b.base !== a.base);
    }))
    return "march";
  return PROVINCE_IDS.some((p) => { const w = game.campaign!.cities[p].work; return w && w.kind !== "study" && !was.cities[p].work; })
    ? "build"
    : null;
}
