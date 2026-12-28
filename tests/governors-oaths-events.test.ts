// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  appoint, armiesAt, askOath, autoFight, balance, callUp, citiesOf, decide, defenders, governorOf, governors, hunger, income,
  keeperIn, letGo, march, militia, newCampaign, oathChance, order, ransom, recall, run, unrestCauses, unrestChange, wagesOf,
  yieldCity, type Campaign
} from "../src/core/campaign";
import { rival } from "../src/core/rivals";
import { giveNotice, sign } from "../src/core/trade";
import { DILEMMAS, HOUSE_IDS, REALM_IDS, turnAt, type House, type ProvinceId } from "../src/data/realm";
import type { TypeId } from "../src/data/units";
import { loadCampaign, saveCampaign } from "../src/storage";
import { play } from "../src/ui/campaign";

const start = (you: "england" | "scotland" | "anjou" = "england", seed = 5) => newCampaign(seed, you);
const led = (c: Campaign, who: string) => c.armies.find((a) => a.companies.some((u) => u.type === who))!;
const men = (d: Campaign, type: TypeId, n = 100, kit: 0 | 2 = 0) => ({ id: d.nextId++, type, men: n, arms: kit, armour: kit });
const close = (d: Campaign) => { d.news = []; d.todo = ["close"]; run(d); };
const atCourt = (d: Campaign, ...l: House[]) => {
  for (const h of l) {
    Object.assign(d.lords[h], { owner: d.you, state: "court" });
    d.armies = d.armies.filter((a) => !a.companies.some((u) => u.type === h));
  }
};
const held = (seed = 5) => {
  const d = start("england", seed);
  d.armies = d.armies.filter((a) => a !== led(d, "henry"));
  Object.assign(d.lords.henry, { state: "captive", holder: "england", askedOn: -1 });
  return d;
};
/** Scotland is about to storm Durham, which nobody but the townsfolk holds. */
const stormed = (d: Campaign) => {
  const a = led(d, "henry");
  d.armies = d.armies.filter((x) => x.at !== "northumbria");
  while (a.companies.length < 8) a.companies.push(men(d, "knights", 100, 2));
  march(d, "scotland", a.id, "northumbria");
  return d;
};

describe("governors, oaths and events: the rules", () => {
  it("R-387: a prisoner is asked once, at even odds, or better from their own home", () => {
    const d = held();
    expect(oathChance(d, "henry", "england")).toBe(0.5);
    d.cities.lothian.owner = "england";
    expect(oathChance(d, "henry", "england")).toBe(0.8);
    d.cities.lothian.owner = "scotland";
    let yes = 0;
    for (let s = 1; s <= 200; s++) {
      const e = held(s * 7919);
      if (askOath(e, "england", "henry")) {
        yes++;
        expect(e.lords.henry).toMatchObject({ owner: "england", state: "court" });
      } else {
        e.turn++;
        expect(oathChance(e, "henry", "england")).toBe(0);
        expect(() => askOath(e, "england", "henry")).toThrow(/won't be asked again/);
        e.silver.scotland = 500;
        ransom(e, "henry");
        expect(e.lords.henry).toMatchObject({ owner: "scotland", state: "court" });
        expect(e.lords.henry.refused).toBeUndefined();
      }
    }
    expect(yes).toBeGreaterThan(75); expect(yes).toBeLessThan(125);
  });
  it("R-387: an heir may be asked afresh, and loyalty isn't a refusal", () => {
    const d = held();
    d.lords.henry.refused = true;
    d.lords.henry.age = 300;
    close(d);
    expect(d.lords.henry.gen).toBe(2);
    expect(oathChance(d, "henry", "england")).toBe(0.5);
    const e = start();
    Object.assign(e.lords.gloucester, { state: "captive", holder: "england" });
    expect(askOath(e, "england", "gloucester")).toBe(false);
    expect(e.lords.gloucester.refused).toBeUndefined();
  });
  it("R-387: rivals ask once too, and never help themselves to the player's silver", () => {
    let kept = 0;
    for (let s = 1; s <= 12; s++) {
      const d = start("england", s * 104729);
      d.armies = d.armies.filter((a) => a.owner === "scotland");
      for (const a of d.armies) a.acted = false;
      Object.assign(d.lords.aumale, { state: "captive", holder: "scotland", askedOn: -1 });
      d.silver.england = 999;
      for (let i = 0; i < 4; i++) { rival(d, "scotland"); for (const a of d.armies) a.acted = false; d.fight = null; d.turn++; }
      expect(d.silver.england).toBe(999);
      if (d.lords.aumale.state === "captive" && d.lords.aumale.owner === "england") { kept++; expect(d.lords.aumale.refused).toBe(true); }
    }
    expect(kept).toBeGreaterThan(0); expect(kept).toBeLessThan(12);
  });
  it("R-388: a governor costs silver and uses a talent where they live", () => {
    const d = start();
    atCourt(d, "espec", "ypres", "matilda", "aumale", "miles");
    const w = wagesOf(d, "england"),
      u = (p: ProvinceId) => unrestChange(d, p),
      was = { york: u("york"), northumbria: u("northumbria"), london: income(d, "london") };
    appoint(d, "england", "espec", "york"); expect(u("york")).toBe(was.york - 4); expect(wagesOf(d, "england")).toBe(w + 10);
    appoint(d, "england", "ypres", "northumbria");
    expect(u("northumbria")).toBe(was.northumbria - 3);
    expect(unrestCauses(d, "northumbria")).toContainEqual(["A governor", -3]);
    appoint(d, "england", "matilda", "london");
    expect(income(d, "london") / was.london).toBeCloseTo(1.25, 1);
    expect(governors(d, "england")).toBe(3);
    d.cities.wessex.owner = "england";
    expect(() => appoint(d, "england", "miles", "wessex")).toThrow(/Three governors/);
    expect(() => appoint(d, "england", "miles", "york")).toThrow(/already/);
    appoint(d, "england", "ypres", "wessex");
    expect(governorOf(d, "northumbria")).toBeUndefined();
    recall(d, "england", "wessex");
    d.cities.wessex.owner = "free";
    expect(governors(d, "england")).toBe(2);
    appoint(d, "england", "aumale", "northumbria");
    expect(u("northumbria")).toBe(was.northumbria - 3);
    expect(keeperIn(d, "northumbria")).toBe("aumale");
    d.cities.northumbria.siege = { army: led(d, "henry").id, turns: 3, on: 0 };
    d.turn = 3;
    expect(hunger(d, d.cities.northumbria)).toBe(1.5);
    expect(() => recall(d, "england", "northumbria")).toThrow(/siege/);
    d.silver.england = 999;
    expect(() => callUp(d, "england", "aumale", "london")).toThrow(/siege/);
    expect(() => appoint(d, "england", "aumale", "london")).toThrow(/siege/);
    callUp(d, "england", "espec", "london");
    expect(governorOf(d, "york")).toBeUndefined();
    expect(led(d, "espec").at).toBe("london");
  });
  it("R-389: a governor is captured with the city, and comes home when it is lost any other way", () => {
    const d = start();
    atCourt(d, "aumale");
    appoint(d, "england", "aumale", "northumbria");
    stormed(d);
    yieldCity(d);
    expect(d.lords.aumale).toMatchObject({ holder: "scotland" });
    expect(d.lords.aumale.governs).toBeUndefined();
    expect(d.news.some((n) => /Aumale is taken prisoner/.test(n.text))).toBe(true);
    const e = start();
    atCourt(e, "aumale");
    e.armies = e.armies.filter((a) => a.at !== "york");
    appoint(e, "england", "aumale", "york");
    const f = structuredClone(e), g = structuredClone(e);
    Object.assign(e.cities.york, { unrest: 99, tax: 2 });
    close(e);
    expect(e.cities.york.owner).toBe("free");
    expect(e.lords.aumale).toMatchObject({ state: "court", owner: "england" });
    expect(e.lords.aumale.governs).toBeUndefined();
    expect(e.news.find((n) => /throws you out/.test(n.title))!.text).toMatch(/back at your court/);
    letGo(f, "england", "york"); expect(f.lords.aumale.governs).toBeUndefined(); expect(f.lords.aumale.state).toBe("court");
    g.silver.england = -5000;
    close(g);
    expect(governors(g, "england")).toBe(0);
    expect(g.news.some((n) => /governor comes back/.test(n.title))).toBe(true);
  });
  it("R-390: three events ask, wait three seasons and pass", () => {
    expect(DILEMMAS).toHaveLength(3);
    for (const e of DILEMMAS) {
      const t = turnAt(...e.when), y = e.when[1];
      expect(y).toBeGreaterThanOrEqual(1150);
      expect(y).toBeLessThanOrEqual(1165);
      const d = start();
      d.armies = [];
      d.turn = t - 1;
      close(d);
      expect(d.asks!.map((k) => k.id)).toEqual([e.id]);
      close(d);
      close(d);
      expect(d.asks).toHaveLength(1);
      close(d);
      expect(d.asks).toHaveLength(0);
      expect(d.laws ?? []).toHaveLength(0);
      expect(() => decide(d, e.id, e.answers[1].id)).toThrow(/any more/);
    }
  });
  it("R-390: each answer does what it says, for the player alone", () => {
    const ask = (id: string) => {
      const d = start();
      d.silver.england = 150;
      d.asks = [{ id, until: 9 }];
      d.cities.york.buildings = ["church"];
      return d;
    },
      un = (d: Campaign, p: ProvinceId) => unrestChange(d, p);
    let d = ask("castles"), e = order(d, (x) => decide(x, "castles", "razed"));
    expect(e.silver.england).toBe(50);
    expect(un(e, "york")).toBe(un(d, "york") - 2);
    expect(un(e, "alba")).toBe(un(d, "alba"));
    expect(e.asks).toHaveLength(0);
    d.silver.england = 90;
    expect(() => decide(d, "castles", "razed")).toThrow(/silver/);
    expect(d.asks).toHaveLength(1);
    e = order(d, (x) => decide(x, "castles", "kept"));
    expect(militia(e, "york")).toHaveLength(militia(d, "york").length + 1);
    expect(militia(e, "alba")).toHaveLength(militia(d, "alba").length);
    expect(defenders(e, "york").length).toBeGreaterThanOrEqual(defenders(d, "york").length);
    d = ask("shield");
    expect(order(d, (x) => decide(x, "shield", "paid")).silver.england).toBe(270);
    e = order(d, (x) => decide(x, "shield", "served"));
    const u = armiesAt(e, "london", "england").flatMap((a) => a.companies).find((k) => k.type === "knights")!;
    expect(u).toMatchObject({ men: 100, arms: 1 });
    expect(e.silver.england).toBe(150);
    d = ask("courts");
    d.cities.london.pop = 60;
    d.cities.london.unrest = 0;
    e = order(d, (x) => decide(x, "courts", "crown"));
    expect(income(e, "london") / income(d, "london")).toBeCloseTo(1.05, 1);
    expect(income(e, "london")).toBeGreaterThan(income(d, "london"));
    expect(income(e, "alba")).toBe(income(d, "alba"));
    e = order(d, (x) => decide(x, "courts", "church"));
    expect(un(e, "york")).toBe(un(d, "york") - 3);
    expect(un(e, "london")).toBe(un(d, "london"));
    expect(balance(e, "england")).toBe(balance(d, "england"));
  });
  it("R-289: taking the fifth province brings the warning at once", () => {
    const d = start();
    for (const p of ["cumbria", "wessex"] as const) d.cities[p].owner = "england";
    expect(citiesOf(d, "england")).toHaveLength(5);
    d.cities.wessex.owner = "free";
    const a = led(d, "aumale");
    a.at = "london";
    while (a.companies.length < 8) a.companies.push(men(d, "knights", 100, 2));
    d.news = [];
    march(d, "england", a.id, "wessex");
    autoFight(d);
    expect(d.cities.wessex.owner).toBe("england");
    expect(d.news.at(-1)!.points).toHaveLength(4);
    expect(d.warned).toBe(true);
  });
  it("R-318: a rival who ends a trade says how soon it can attack", () => {
    const d = start();
    d.cities.wessex.owner = "england";
    sign(d, "england", "anjou");
    d.turn = 6;
    expect(giveNotice(d, "anjou", "england")).toBe(true);
    expect(d.news.at(-1)!.text).toMatch(/as soon as you end this turn/);
  });
});

describe("governors, oaths and events: the screens", () => {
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
  const open = (d: Campaign) => {
    saveCampaign(store(), { campaign: d, battle: null } as never);
    root = document.createElement("div");
    document.body.replaceChildren(root);
    play(root, store());
    hit("[data-do=resume]");
  };
  const now = () => loadCampaign(store())!.campaign, side = () => root.querySelector("aside")!.textContent!.replace(/\s+/g, " ");
  beforeEach(() => { saved = new Map(); vi.stubGlobal("matchMedia", () => ({ matches: true })); });
  afterEach(() => { vi.unstubAllGlobals(); document.body.replaceChildren(); });
  it("R-388: a governor is appointed and recalled from the city's page", () => {
    const d = start();
    atCourt(d, "matilda");
    open(d);
    hit(".land[data-at=york]");
    hit("[data-go=govern]");
    expect(side()).toMatch(/10 silver a turn\. If the city falls, they are captured/);
    expect(side()).toMatch(/pays 25% more/);
    hit("[data-govern=matilda]");
    expect(now().lords.matilda.governs).toBe("york");
    expect(side()).toMatch(/governs here/);
    hit("[data-go=realm]");
    expect(side()).toMatch(/Governs York/);
    expect(side()).toMatch(/Governors cost ?−10/);
    hit(".land[data-at=york]");
    hit("[data-do=recall]");
    expect(now().lords.matilda.governs).toBeUndefined();
    const e = start();
    open(e);
    hit(".land[data-at=york]");
    expect(root.querySelector("[data-go=govern]")).toBeNull();
  });
  it("R-387: the realm page says an oath is asked once, and what came of it", () => {
    const d = held();
    open(d);
    hit("[data-go=realm]");
    expect(side()).toMatch(/About 50 in 100 to swear to you\. You can ask once/);
    d.lords.henry.refused = true;
    open(d);
    hit("[data-go=realm]");
    expect(side()).toMatch(/refused you, and won't be asked again/);
    expect(root.querySelector("[data-oath]")).toBeNull();
    expect(root.querySelector("[data-ransom=henry]")).toBeTruthy();
  });
  it("R-390: an event shows both results, and is answered from the news", () => {
    for (const e of DILEMMAS) for (const o of e.answers) {
      const d = start();
      d.turn = turnAt(...e.when);
      d.silver.england = 500;
      d.asks = [{ id: e.id, until: d.turn + 1 }];
      open(d);
      expect(side()).toMatch(/In real history:/);
      expect(side()).toMatch(/last season they will wait/);
      for (const k of root.querySelectorAll("[data-decide] small")) expect(k.textContent!.length).toBeGreaterThan(8);
      hit("[data-do=end]");
      expect(side()).toMatch(/won't wait longer/);
      hit("[data-do=stay]");
      hit(`[data-answer=${o.id}]`);
      expect(now().asks).toHaveLength(0);
      expect(root.querySelector("[data-decide]")).toBeNull();
      hit("[data-do=undo]");
      expect(now().asks).toHaveLength(1);
    }
  });
  it("R-289: the five provinces notice is shown whole", () => {
    const d = start();
    d.cities.mercia.owner = d.cities.wessex.owner = "england";
    close(d);
    expect(d.over).toBeNull();
    const n = d.news.find((k) => k.points)!;
    d.news = [n];
    open(d);
    const item = [...root.querySelectorAll(".item")].find((k) => /Five provinces/.test(k.textContent!))!;
    expect(item.querySelectorAll("li")).toHaveLength(4);
    expect(item.querySelector("details")).toBeNull();
    expect(item.className).toMatch(/ill/);
  });
  it("R-391: the choosing screen names the harder starts", () => {
    root = document.createElement("div");
    document.body.replaceChildren(root);
    play(root, store());
    hit("[data-do=story]"), hit("[data-do=pick]");
    expect(REALM_IDS.filter((r) => /Harder start/.test(root.querySelector(`[data-side=${r}]`)!.textContent!))).toEqual(["england", "anjou"]);
    expect(HOUSE_IDS.length).toBe(15);
  });
  it("R-327: nobody is said to unite when only one rival is left", () => {
    const page = (last: boolean) => {
      const d = start();
      for (const p of ["mercia", "cumbria"] as const) d.cities[p].owner = "england";
      if (last) { d.cities.severn.owner = d.cities.devon.owner = "free"; d.armies = d.armies.filter((a) => a.owner !== "anjou"); }
      const a = led(d, "aumale");
      a.at = "london";
      open(d);
      hit(`g[data-army="${a.id}"]`);
      hit(".land[data-at=wessex]");
      return side();
    };
    expect(page(false)).toMatch(/others may unite/);
    expect(page(true)).toMatch(/and nobody trades with you/);
    expect(page(true)).not.toMatch(/may unite/);
  });
});
