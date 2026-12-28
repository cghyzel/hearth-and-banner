// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  armiesAt, besiege, defenders, endTurn, fightJourney, march, muster, newCampaign, newIn, raise, relievers, run, split, transfer,
  type Campaign
} from "../src/core/campaign";
import { rival } from "../src/core/rivals";
import { PROVINCES } from "../src/data/realm";
import { begin } from "../src/core/journey";
import { mount } from "../src/ui/app";
import { loadCampaign, saveCampaign } from "../src/storage";
import { play } from "../src/ui/campaign";

const start = () => { const d = newCampaign(5, "england"); d.silver.england = 999; return d; };
const led = (c: Campaign, who: string) => c.armies.find((a) => a.companies.some((u) => u.type === who))!;

describe("companies raised this season", () => {
  it("R-401: hold their army where it is until the next season, and defend the city meanwhile", () => {
    const d = start(), a = led(d, "aumale"), before = defenders(d, "york").length; raise(d, "england", a.id, "spearmen");
    expect(newIn(d, a)).toHaveLength(1);
    expect(() => march(d, "england", a.id, "northumbria")).toThrow(/next season/);
    expect(() => besiege(d, "england", a.id, "mercia")).toThrow(/next season/);
    expect(a.at).toBe("york");
    expect(defenders(d, "york").length).toBeGreaterThanOrEqual(before);
    expect(defenders(d, "york").some((u) => u.id === newIn(d, a)[0].id)).toBe(true);
    d.turn++; march(d, "england", a.id, "northumbria"); expect(a.at).toBe("northumbria");
  });
  it("R-401: a new army waits too, and changing armies doesn't get round it", () => {
    const d = start(), a = led(d, "aumale");
    muster(d, "england", "york", "spearmen");
    const b = d.armies.at(-1)!;
    expect(() => march(d, "england", b.id, "northumbria")).toThrow(/next season/);
    transfer(d, "england", b.id, b.companies[0].id, a.id); expect(() => march(d, "england", a.id, "northumbria")).toThrow(/next season/);
    split(d, "england", a.id, newIn(d, a).map((u) => u.id));
    march(d, "england", a.id, "northumbria");
    expect(a.at).toBe("northumbria");
    expect(armiesAt(d, "york", "england")).toHaveLength(1);
  });
  it("R-401: nor can they march to break a camp next door", () => {
    const d = start(), a = led(d, "aumale"), h = led(d, "henry");
    h.base = h.at;
    h.at = "northumbria";
    d.cities.northumbria.owner = "england";
    d.cities.northumbria.siege = { army: h.id, turns: 1, on: d.turn };
    expect(relievers(d, "england", "northumbria")).toContain(a);
    raise(d, "england", a.id, "spearmen");
    expect(relievers(d, "england", "northumbria")).not.toContain(a);
  });
  it("R-401: rivals raise companies, and never march with new ones", () => {
    let raised = 0;
    for (const seed of [
      3, 8, 11
    ]) {
      const d = newCampaign(seed, "england");
      for (let t = 0; t < 10 && !d.over; t++) {
        d.silver.scotland += 200; const seen = new Map<number, string>();
        for (let n = 0,
          more = true; more
          && n < 30; n++) {
          more = rival(d, "scotland");
          d.fight = null;
          for (const a of d.armies) if (a.owner === "scotland")
            for (const u of newIn(d, a)) { raised++; const was = seen.get(u.id) ?? a.at; expect(a.at).toBe(was); seen.set(u.id, was); }
        }
        endTurn(d); d.fight = null; run(d); d.fight = null;
      }
    }
    expect(raised).toBeGreaterThan(5);
  });
});

describe("rivals look after their armies", () => {
  it("R-404: a beaten army that got away is refilled, and the realm still sees to its cities", () => {
    for (const marched of [false, true]) {
      const d = newCampaign(5, "england"), a = led(d, "henry");
      d.silver.scotland = 400;
      for (const u of a.companies) u.men = 30;
      a.acted = marched;
      for (const x of d.armies) if (x.owner === "scotland" && x !== a) x.acted = true;
      rival(d, "scotland"); expect(Math.min(...a.companies.filter((u) => u.raised === undefined).map((u) => u.men))).toBe(100);
    }
  });
  it("R-404: refills come before building, and only once a season", () => {
    const d = newCampaign(5, "england"), a = led(d, "henry");
    for (const x of d.armies) if (x !== a && x.owner === "scotland") for (const u of x.companies) u.men = 100;
    for (const u of a.companies) u.men = 60;
    d.silver.scotland = 90;
    rival(d, "scotland");
    expect(a.companies.reduce((n, u) => n + u.men, 0)).toBeGreaterThan(60 * a.companies.length);
    expect(d.minded!.scotland).toBe(d.turn);
  });
});

describe("companies raised this season, and crowded sieges, on screen", () => {
  let root: HTMLElement, saved: Map<string, string>;
  const store = () => ({
    getItem: (k: string) => saved.get(k) ?? null,
    setItem: (k: string, v: string) => void saved.set(k, v),
    removeItem: (k: string) => void saved.delete(k)
  });
  const hit = (q: string) => {
    const e = root.querySelector(q);
    if (!e) throw new Error(`no ${q}`);
    e.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  };
  const side = () => root.querySelector("aside")!.textContent!.replace(/\s+/g, " ");
  beforeEach(() => { saved = new Map(); vi.useFakeTimers(); vi.stubGlobal("matchMedia", () => ({ matches: true })); });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); document.body.replaceChildren(); });
  it("R-402: a besieging army can be chosen and told to storm, however crowded the province", () => {
    for (const others of [1, 2, 3, 5]) {
      const d = start(), a = led(d, "aumale");
      d.cities.mercia.owner = "scotland";
      a.companies = a.companies.slice(0, 5);
      while (a.companies.length < 5) a.companies.push({ id: d.nextId++, type: "spearmen", men: 100, arms: 0, armour: 0 });
      for (let i = 0; i < others; i++) d.armies.push({
        id: d.nextId++,
        owner: "scotland",
        at: "mercia",
        acted: false,
        companies: Array.from({ length: 8 }, () => ({ id: d.nextId++, type: "spearmen" as const, men: 100, arms: 0, armour: 0 }))
      });
      besiege(d, "england", a.id, "mercia"); d.turn++; for (const x of d.armies) x.acted = x.spent = false;
      saveCampaign(store(), { campaign: d, battle: null } as never);
      root = document.createElement("div");
      document.body.replaceChildren(root);
      play(root, store());
      hit("[data-do=resume]");
      hit(`g[data-army="${a.id}"]`);
      expect(side()).toMatch(/Storm Chester/);
      hit(".stay [data-at=mercia]");
      expect(side()).toMatch(/Storm/);
      hit(".land[data-at=alba]"); hit(".land[data-at=mercia]"); hit(`aside [data-army="${a.id}"]`); expect(side()).toMatch(/Storm Chester/);
    }
  });
  it("R-406: a company's page names the spears that cover it, until they fall", () => {
    const d = start(), a = led(d, "aumale");
    a.companies = [a.companies.find((u) => u.type === "aumale")!, ...([
      "spearmen", "menatarms", "archers"
    ] as const).map((type) => ({ id: d.nextId++, type, men: 100, arms: 0, armour: 0 }))];
    d.turn = 0;
    march(d, "england", a.id, "mercia");
    const j = begin(fightJourney(d)),
      b = j.battle!,
      s = b.units.find((u) => u.side === "player" && u.type === "spearmen")!,
      m = b.units.find((u) => u.side === "player" && u.type === "menatarms")!;
    Object.assign(s, { row: 0, col: 0, brace: true });
    Object.assign(m, { row: 0, col: 1 });
    for (const u of b.units) if (u.side === "player" && u !== s && u !== m) u.row = 1;
    b.order = [b.units.find((u) => u.side === "player"
      && u.type === "archers")!.id, ...b.order.filter((x) => x !== b.units.find((u) => u.side === "player" && u.type === "archers")!.id)];
    const page = () => {
      const el = document.createElement("div");
      document.body.replaceChildren(el);
      const stop = mount(el, null, { battle: structuredClone(j), keep: () => { } });
      vi.setSystemTime(Date.now() + 1000);
      el.querySelector<HTMLElement>(`[data-unit="${m.id}"]`)!.click();
      const t = el.querySelector("aside")!.textContent!.replace(/\s+/g, " ");
      stop();
      return t;
    };
    expect(page()).toMatch(/Spears near ?Shire spears strike back for it/);
    Object.assign(s, { gone: "fallen", troops: 0 });
    b.order = b.order.filter((x) => x !== s.id);
    expect(page()).not.toMatch(/Spears near/);
  });
  it("R-401: the army says so, nothing is lit, and one tap marches without them", () => {
    const d = start(), a = led(d, "aumale");
    saveCampaign(store(), { campaign: d, battle: null } as never);
    root = document.createElement("div");
    document.body.replaceChildren(root);
    play(root, store());
    hit("[data-do=resume]");
    hit(`g[data-army="${a.id}"]`);
    expect(root.querySelector(".land.can")).toBeTruthy();
    hit("[data-go=raise]");
    expect(side()).toMatch(/can't march until next season/);
    hit("[data-raise=spearmen]");
    hit("[data-go=army]");
    expect(side()).toMatch(/New companies can't march until next season/); expect(root.querySelector(".land.can")).toBeNull();
    hit("[data-do=unburden]");
    expect(root.querySelector(".land.can")).toBeTruthy();
    expect(side()).not.toMatch(/New companies/);
    expect(armiesAt(loadCampaign(store())!.campaign, "york", "england")).toHaveLength(2);
    expect(PROVINCES.york.city).toBe("York");
  });
});
