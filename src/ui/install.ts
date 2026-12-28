// R-449 to R-451: putting the game on a Home Screen, and taking a campaign along.
import { KEY, loadCampaign, type Store } from "../storage";

type Ask = Event & { prompt(): Promise<unknown> };
let ask: Ask | null = null;
/** Browsers that can install a page themselves say so once, early on. */
export function listen(changed: () => void): void {
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); ask = e as Ask; changed(); });
  window.addEventListener("appinstalled", () => { ask = null; changed(); });
}

/** Opened from its icon, not in a browser tab. */
export const installed = (): boolean => (navigator as { standalone?: boolean }).standalone === true
  || !!window.matchMedia?.("(display-mode: standalone)").matches;
/** An iPad calls itself a Mac. No Mac has a touch screen. */
export const tablet = (): "iPad" | "iPhone" | null => /iPhone|iPod/.test(navigator.userAgent)
  ? "iPhone"
  : /iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
    ? "iPad"
    : null;
export const canInstall = (): boolean => !installed() && (!!ask || !!tablet());
/** True if the browser put up its own question. */
export function install(): boolean {
  if (!ask) return false;
  void ask.prompt(); ask = null; return true;
}

const MARK = "Hearth & Banner campaign:";
/** The Home Screen keeps its own saves, apart from Safari's, so a campaign travels as text. */
export const pack = (store: Store | null): string => MARK + (store?.getItem(`${KEY}-campaign`) ?? "");
/** Saves a copied campaign. False, and nothing touched, if the text isn't one this game can open. */
export function unpack(store: Store | null, text: string): boolean {
  const t = text.trim(); if (!t.startsWith(MARK)) return false;
  const body = t.slice(MARK.length);
  if (!loadCampaign({ getItem: (k) => (k === `${KEY}-campaign` ? body : null), setItem: () => { } })) return false;
  try { store!.setItem(`${KEY}-campaign`, body); return true; } catch { return false; }
}

const SHARE = `<svg class="share" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 9H5v12h14V9h-3M12 15V3M8 6.5 12 2.5l4 4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
export function steps(carry: boolean, copied: string): string {
  const phone = tablet() === "iPhone";
  return `<main class="page title install"><h1>Install on this ${phone ? "iPhone" : "iPad"}</h1><ol>${carry ? `<li><span>Copy your campaign, to take it along.</span><button data-do="pack">${copied || "Copy"}</button></li>` : ""}
    <li><span>Tap <b>Share</b> ${SHARE} ${phone ? "in Safari. If you don't see it, tap <b>•••</b> first." : "at the top of Safari."}</span></li>
    <li><span>Tap <b>Add to Home Screen</b>. If you don't see it, ${phone ? "scroll down" : "tap <b>View More</b>"}.</span></li>
    <li><span>Leave <b>Open as Web App</b> on, and tap <b>Add</b>.</span></li>
    <li><span>Open the game from its new icon${carry ? `, and tap <b>Bring your campaign</b>` : ""}.</span></li></ol><button data-do="title">Back</button></main>`;
}
