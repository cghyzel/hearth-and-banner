// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { newCampaign } from "../src/core/campaign";
import { saveCampaign } from "../src/storage";
import { play } from "../src/ui/campaign";

/** Stands in for a phone's layout: a bar of 104, a map of 450, and a long panel below. */
function phone() {
  const as = (name: string, f: (e: HTMLElement) => number) => vi.spyOn(HTMLElement.prototype, name as "offsetTop", "get").mockImplementation(function (this: HTMLElement) { return f(this); });
  as("offsetTop", (e) => (e.tagName === "ASIDE" ? 554 : 0)); as("offsetHeight", (e) => (e.tagName === "HEADER" ? 104 : 0));
  vi.spyOn(Element.prototype, "clientHeight", "get").mockReturnValue(664); vi.spyOn(Element.prototype, "scrollHeight", "get").mockReturnValue(2000);
}
afterEach(() => vi.restoreAllMocks());

describe("on a phone", () => {
  it("R-439: pages to read open in full, a city half way, an army shows the whole map, and an order doesn't move the page", () => {
    phone(); document.body.innerHTML = `<div id="app"></div>`;
    const root = document.querySelector<HTMLElement>("#app")!, map = new Map<string, string>(), store = { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v), removeItem: (k: string) => void map.delete(k) } as Storage;
    saveCampaign(store, { campaign: newCampaign(5, "england"), battle: null }); play(root, store);
    const hit = (s: string) => root.querySelector<Element>(s)!.dispatchEvent(new MouseEvent("click", { bubbles: true })), at = () => root.querySelector(".realm")!.scrollTop;
    hit("[data-do=resume]"); expect(at()).toBe(200);
    hit("[data-go=realm]"); expect(at()).toBe(450); expect(root.querySelector(".realm")!.classList.contains("up")).toBe(true);
    hit("aside [data-army]"); expect(at()).toBe(0); expect(root.querySelector(".realm")!.classList.contains("up")).toBe(false);
    hit(".land[data-at=york]"); expect(at()).toBe(200);
    root.querySelector(".realm")!.scrollTop = 700; hit("[data-tax]"); expect(at()).toBe(700);
  });
});
