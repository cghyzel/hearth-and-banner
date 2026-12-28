// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { fightJourney, march, newCampaign } from "../src/core/campaign";
import { begin } from "../src/core/journey";
import { current, targets } from "../src/core/battle";
import { mount } from "../src/ui/app";
import { saveCampaign } from "../src/storage";
import { play } from "../src/ui/campaign";

/** Stands in for a phone's layout: a bar of 104, a map of 450, and a long panel below. */
function phone() {
  const as = (name: string, f: (e: HTMLElement) => number) => vi.spyOn(HTMLElement.prototype, name as "offsetTop", "get").mockImplementation(function(this: HTMLElement) {
    return f(this);
  });
  as("offsetTop", (e) => (e.tagName === "ASIDE" ? 554 : 0)); as("offsetHeight", (e) => (e.tagName === "HEADER" ? 104 : 0));
  vi.spyOn(Element.prototype, "clientHeight", "get").mockReturnValue(664);
  vi.spyOn(Element.prototype, "scrollHeight", "get").mockReturnValue(2000);
}
afterEach(() => vi.restoreAllMocks());

describe("on a phone", () => {
  it("R-439: pages to read open in full, a city half way, an army shows the whole map, and an order doesn't move the page", () => {
    phone(); document.body.innerHTML = `<div id="app"></div>`;
    const root = document.querySelector<HTMLElement>("#app")!,
      map = new Map<string, string>(),
      store = {
        getItem: (k: string) => map.get(k) ?? null,
        setItem: (k: string, v: string) => void map.set(k, v),
        removeItem: (k: string) => void map.delete(k)
      } as Storage;
    saveCampaign(store, { campaign: newCampaign(5, "england"), battle: null }); play(root, store);
    const hit = (s: string) => root.querySelector<Element>(s)!.dispatchEvent(new MouseEvent("click", { bubbles: true })),
      at = () => root.querySelector(".realm")!.scrollTop;
    hit("[data-do=resume]"); expect(at()).toBe(200);
    hit("[data-go=realm]"); expect(at()).toBe(450); expect(root.querySelector(".realm")!.classList.contains("up")).toBe(true);
    hit("aside [data-army]"); expect(at()).toBe(0); expect(root.querySelector(".realm")!.classList.contains("up")).toBe(false);
    hit(".land[data-at=york]"); expect(at()).toBe(200);
    root.querySelector(".realm")!.scrollTop = 700; hit("[data-tax]"); expect(at()).toBe(700);
  });
  it("R-442: a company chosen for hire goes straight into an empty place", () => {
    const root = document.createElement("div"); mount(root, null); const hit = (q: string) => root.querySelector<HTMLElement>(q)!.click();
    const empty = [...root.querySelectorAll<HTMLElement>("[data-slot]")].find((e) => /empty/.test(e.getAttribute("aria-label")!))!.dataset.slot!,
      before = root.querySelector(".purse")!.textContent;
    hit("[data-hire=spearmen]"); hit(`[data-slot="${empty}"]`);
    expect(root.querySelector(`[data-slot="${empty}"]`)!.getAttribute("aria-label")).toContain("Spearmen");
    expect(root.querySelector(".purse")!.textContent).not.toBe(before);
  });
  it("R-443: a healer's order shows what it brings back on everyone it can reach", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true })); Element.prototype.animate = vi.fn() as never;
    const c = newCampaign(5, "england"), a = c.armies.find((x) => x.companies.some((u) => u.type === "aumale"))!; c.truce = {} as never;
    a.companies.push({ id: c.nextId++, type: "chaplain", men: 100, arms: 0, armour: 0 }); march(c, "england", a.id, "mercia");
    const j = begin(fightJourney(c)),
      b = j.battle!,
      priest = b.units.find((u) => u.side === "player" && u.type === "chaplain")!,
      hurt = b.units.find((u) => u.side === "player" && u.type !== "chaplain")!;
    hurt.troops = 40; b.order = [priest.id, ...b.order.filter((x) => x !== priest.id)]; expect(current(b).id).toBe(priest.id);
    const root = document.createElement("div");
    mount(root, null, { battle: j, keep: () => { }, done: () => { }, leave: () => { } } as never);
    root.querySelector<HTMLElement>("[data-mode=skill]")!.click();
    expect(root.querySelector(`[data-unit="${hurt.id}"] .heals`)!.textContent).toMatch(/^\+\d+$/); vi.unstubAllGlobals();
  });
  it("R-444: after a battle the news begins with the city it was fought over", () => {
    document.body.innerHTML = `<div id="app"></div>`;
    const root = document.querySelector<HTMLElement>("#app")!,
      map = new Map<string, string>(),
      store = {
        getItem: (k: string) => map.get(k) ?? null,
        setItem: (k: string, v: string) => void map.set(k, v),
        removeItem: (k: string) => void map.delete(k)
      } as Storage;
    const c = newCampaign(5, "england"), a = c.armies.find((x) => x.companies.some((u) => u.type === "aumale"))!;
    while (a.companies.length < 8) a.companies.push({ id: c.nextId++, type: "menatarms", men: 100, arms: 3, armour: 3 });
    c.news.push({ title: "Something big elsewhere", text: "", big: true }); march(c, "england", a.id, "mercia");
    saveCampaign(store, { campaign: c, battle: null });
    play(root, store);
    const hit = (q: string) => root.querySelector<HTMLElement>(q)!.click();
    hit("[data-do=resume]"); hit("[data-do=skip-battle]"); hit("[data-do=next]");
    expect(root.querySelector("aside .item b")!.textContent).toMatch(/Chester/);
  });
  it("R-445: a new campaign asks before it ends one that is under way", () => {
    document.body.innerHTML = `<div id="app"></div>`;
    const root = document.querySelector<HTMLElement>("#app")!,
      map = new Map<string, string>(),
      store = {
        getItem: (k: string) => map.get(k) ?? null,
        setItem: (k: string, v: string) => void map.set(k, v),
        removeItem: (k: string) => void map.delete(k)
      } as Storage;
    const c = newCampaign(5, "england");
    c.turn = 4;
    saveCampaign(store, { campaign: c, battle: null });
    play(root, store);
    const hit = (q: string) => root.querySelector<HTMLElement>(q)!.click(),
      begin = () => { hit("[data-do=story]"); hit("[data-do=pick]"); hit("[data-side=scotland]"); };
    begin();
    expect(root.textContent).toMatch(/Start again\?.*campaign as England in the summer of 1140/s);
    hit("[data-do=title]");
    expect(root.querySelector("[data-do=resume]")!.textContent).toMatch(/England/);
    begin(); hit("[data-side=scotland]"); expect(root.querySelector("header")!.textContent).toMatch(/Scotland/);
  });
  it("R-447: before a turn ends, besieged and rioting cities are named first", () => {
    document.body.innerHTML = `<div id="app"></div>`;
    const root = document.querySelector<HTMLElement>("#app")!,
      map = new Map<string, string>(),
      store = {
        getItem: (k: string) => map.get(k) ?? null,
        setItem: (k: string, v: string) => void map.set(k, v),
        removeItem: (k: string) => void map.delete(k)
      } as Storage;
    const c = newCampaign(5, "england");
    c.turn = 4;
    c.cities.london.unrest = 80;
    saveCampaign(store, { campaign: c, battle: null });
    play(root, store);
    root.querySelector<HTMLElement>("[data-do=resume]")!.click();
    root.querySelector<HTMLElement>("[data-do=end]")!.click();
    expect(root.querySelector("aside h2 + *")!.textContent).toBe("Riot: London");
  });
  it("R-446: with an enemy chosen, the order in hand says what the blow would do, and strikes", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true })); Element.prototype.animate = vi.fn() as never;
    const c = newCampaign(5, "england"), a = c.armies.find((x) => x.companies.some((u) => u.type === "aumale"))!;
    c.truce = {} as never;
    march(c, "england", a.id, "mercia");
    const j = begin(fightJourney(c)), b = j.battle!, us = b.units.find((u) => u.side === "player" && u.row === 0)!;
    b.order = [us.id, ...b.order.filter((x) => x !== us.id)];
    const root = document.createElement("div");
    mount(root, null, { battle: j, keep: () => { }, done: () => { }, leave: () => { } } as never);
    expect(root.querySelector(".strike")).toBeNull();
    const foe = targets(b, "attack")[0], men = () => [...root.querySelectorAll(".log li, .blow")].length;
    root.querySelector<HTMLElement>(`[data-unit="${foe.id}"]`)!.click();
    expect(root.querySelector(".strike small")!.textContent).toMatch(/lost|beats them/);
    expect(root.querySelector("[data-do=guard]")).toBeTruthy();
    const before = men();
    root.querySelector<HTMLElement>(".strike")!.click();
    expect(root.querySelector(".strike")).toBeNull();
    expect(men()).toBeGreaterThan(before);
    vi.unstubAllGlobals();
  });
  it("R-448: a city lost to its own people comes first in the news", () => {
    document.body.innerHTML = `<div id="app"></div>`;
    const root = document.querySelector<HTMLElement>("#app")!,
      map = new Map<string, string>(),
      store = {
        getItem: (k: string) => map.get(k) ?? null,
        setItem: (k: string, v: string) => void map.set(k, v),
        removeItem: (k: string) => void map.delete(k)
      } as Storage;
    const c = newCampaign(5, "england");
    c.turn = 4;
    c.news = [{
      title: "Something big elsewhere",
      text: "",
      big: true
    }, { title: "London throws you out", text: "No army was there to stop it.", big: true, at: "london" }];
    saveCampaign(store, { campaign: c, battle: null });
    play(root, store);
    root.querySelector<HTMLElement>("[data-do=resume]")!.click();
    expect(root.querySelector("aside .item b")!.textContent).toBe("London throws you out");
  });
});
