// @vitest-environment jsdom
import { existsSync, readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { play } from "../src/ui/campaign";

const KEY = "hearth-and-banner-campaign",
  root = () => document.querySelector<HTMLElement>("#app")!,
  hit = (s: string) => root().querySelector<HTMLElement>(s)!.click();
const later = () => new Promise((r) => setTimeout(r, 0));
const set = (k: string, value: unknown) => Object.defineProperty(navigator, k, { value, configurable: true });
function open(map = new Map<string, string>()) {
  document.body.innerHTML = `<div id="app"></div>`;
  play(root(), { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v) }); return map;
}
const begun = () => { const map = open(); hit("[data-do=story]"); hit("[data-do=pick]"); hit("[data-side=england]"); return map; };
const IPAD = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/26.0 Safari/605.1.15";
afterEach(() => {
  for (const k of ["userAgent", "maxTouchPoints", "standalone", "clipboard"]) delete (navigator as unknown as Record<string, unknown>)[k];
});

describe("installing", () => {
  it("R-449: an iPad in Safari is shown the steps; a Mac, and the installed game, are offered nothing", () => {
    set("userAgent", IPAD); set("maxTouchPoints", 0); open(); expect(root().querySelector("[data-do=install]")).toBeNull();
    set("maxTouchPoints", 5); open(); hit("[data-do=install]");
    expect(root().querySelector("h1")!.textContent).toBe("Install on this iPad");
    for (const w of [
      "Share", "Add to Home Screen", "View More", "Open as Web App", "Add"
    ]) expect([...root().querySelectorAll("li b")].map((e) => e.textContent)).toContain(w);
    expect(root().querySelector("[data-do=pack]")).toBeNull();
    hit("[data-do=title]"); expect(root().querySelector("[data-do=install]")).toBeTruthy();
    set("standalone", true); open(); expect(root().querySelector("[data-do=install]")).toBeNull();
  });
  it("R-449: a browser with an install question of its own is asked to show it", () => {
    open(); expect(root().querySelector("[data-do=install]")).toBeNull();
    const prompt = vi.fn(async () => { }); window.dispatchEvent(Object.assign(new Event("beforeinstallprompt"), { prompt }));
    hit("[data-do=install]"); expect(prompt).toHaveBeenCalledOnce();
  });
  it("R-450: a campaign copied in Safari goes on in the installed game", async () => {
    let clip = ""; set("clipboard", { writeText: async (t: string) => void (clip = t), readText: async () => clip });
    set("userAgent", IPAD); set("maxTouchPoints", 5);
    const old = begun(); open(old); hit("[data-do=install]"); hit("[data-do=pack]"); await later();
    expect(root().querySelector("[data-do=pack]")!.textContent).toBe("Copied");
    set("standalone", true); const fresh = open(); hit("[data-do=unpack]"); await later();
    expect(fresh.get(KEY)).toBe(old.get(KEY));
    expect(root().querySelector("[data-do=resume]")!.textContent).toContain("England");
    expect(root().querySelector("[data-do=unpack]")).toBeNull();
  });
  it("R-450: anything else changes nothing and says so", async () => {
    set("standalone", true);
    for (const bad of ["", "hello", "Hearth & Banner campaign:", "Hearth & Banner campaign:{\"campaign\":{}}", null]) {
      set("clipboard", { readText: async () => { if (bad === null) throw new Error("no"); return bad; } });
      const map = open(); hit("[data-do=unpack]"); await later();
      expect(map.has(KEY)).toBe(false); expect(root().querySelector(".note")!.textContent).toContain("No campaign to bring");
    }
  });
  it("R-451: the page names its icon and manifest, and every icon is there", () => {
    const html = readFileSync("index.html", "utf8"), m = JSON.parse(readFileSync("public/manifest.webmanifest", "utf8"));
    expect(html).toContain(`rel="manifest"`);
    expect(html).toContain("apple-mobile-web-app-title");
    expect(m.display).toBe("standalone");
    expect(m.start_url).toBe("./");
    for (const f of [html.match(/apple-touch-icon" href="([^"]+)/)![1], ...m.icons.map((i: { src: string }) => i.src)]) expect(existsSync(`public/${f}`), f).toBe(true);
  });
  it("R-452: the title page and the readme link to the maker's portfolio", () => {
    open();
    expect(root().querySelector<HTMLAnchorElement>("a.maker")!.href).toBe("https://cghyzel.github.io/");
    expect(readFileSync("README.md", "utf8")).toContain("(https://cghyzel.github.io/)");
  });
});
