// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  armiesAt, askOath, balance, callUp, citiesOf, endTurn, fightJourney, finish, garrison, hire, late, march, muster, newCampaign,
  oathChance, offerOf, order, raise, rest, yieldCity, type Campaign
} from "../src/core/campaign";
import { rival } from "../src/core/rivals";
import { createBattle, damage } from "../src/core/battle";
import { autoBattle, begin, type Journey } from "../src/core/journey";
import { HOUSE_IDS, type House, type ProvinceId } from "../src/data/realm";
import { UNITS, type TypeId } from "../src/data/units";
import { map } from "../src/art/map";
import { loadCampaign, saveCampaign } from "../src/storage";
import { mount } from "../src/ui/app";
import { play } from "../src/ui/campaign";

const start = (you: "england" | "scotland" | "anjou" = "england", seed = 5) => newCampaign(seed, you);
const led = (c: Campaign, who: string) => c.armies.find((a) => a.companies.some((u) => u.type === who))!;
const men = (d: Campaign, type: TypeId, n = 100, arms: 0 | 2 = 0) => ({ id: d.nextId++, type, men: n, arms, armour: arms });
/** Scotland storms Durham, with an army this strong. */
const stormed = (strong: boolean, d = start()) => {
  const a = led(d, "henry");
  if (strong) while (a.companies.length < 8) a.companies.push(men(d, "knights", 100, 2));
  march(d, "scotland", a.id, "northumbria");
  return d;
};
/** Fights it out until the player wins or loses, whichever is asked for. */
const fought = (d: Campaign, win: boolean): Journey => {
  for (let s = 1; s < 60; s++) {
    d.fight!.seed = s;
    const j = autoBattle(begin(fightJourney(d)));
    if ((j.battle!.outcome === "win") === win) return j;
  }
  throw new Error("never");
};

describe("defending cities and keeping generals: the rules", () => {
  it("R-372: the two generals with most stars defend a city", () => {
    const d = start(), a = led(d, "espec");
    for (const h of ["ypres", "matilda"] as House[]) {
      Object.assign(d.lords[h], { owner: "england", state: "army", wins: h === "matilda" ? 7 : 2 });
      d.armies.push({ id: d.nextId++, owner: "england", at: a.at, acted: false, companies: [men(d, h)] });
    }
    const lords = garrison(d, a.at).filter((u) => UNITS[u.type].general).map((u) => u.type); expect(lords).toEqual(["matilda", "ypres"]);
  });
  it("R-373: a general sent to court stays there for the season, and nobody gets into a besieged city", () => {
    const d = start();
    d.silver.england = 999;
    rest(d, "england", led(d, "aumale").id, "aumale");
    expect(() => callUp(d, "england", "aumale", "london")).toThrow(/next season/);
    d.turn++;
    callUp(d, "england", "aumale", "london");
    expect(led(d, "aumale").at).toBe("london");
    const e = start(), a = led(e, "espec"), h = led(e, "henry");
    e.silver.england = 999;
    h.base = h.at;
    h.at = a.at;
    e.cities[a.at].siege = { army: h.id, turns: 1, on: 0 };
    expect(() => raise(e, "england", a.id, "spearmen")).toThrow(/besieged/);
    expect(() => muster(e, "england", a.at, "spearmen")).toThrow(/besieged/);
    e.callers = [{ who: "matilda", until: 9 }];
    expect(() => hire(e, "england", "matilda", a.at)).toThrow(/siege/);
  });
  it("R-374: a city that is yielded keeps its walls, and a stormed one doesn't", () => {
    const d = stormed(true);
    expect(d.cities.northumbria.fort).toBeGreaterThan(0);
    const e = structuredClone(d);
    yieldCity(d);
    expect(d.cities.northumbria).toMatchObject({ owner: "scotland", breach: false });
    finish(e, fought(e, false)); expect(e.cities.northumbria).toMatchObject({ owner: "scotland", breach: true });
  });
  it("R-375: news of a defence names the prisoners, and two attacks are told in order", () => {
    const d = stormed(false), j = fought(d, true), foe = j.battle!.units.find((u) => u.type === "henry")!;
    foe.gone = "captured";
    finish(d, j);
    const n = d.news.find((k) => k.title === "Durham is saved")!;
    expect(d.lords.henry).toMatchObject({ state: "captive", holder: "england" });
    expect(n.text).toMatch(/taken prisoner/);
    const e = stormed(true);
    e.news.push({ title: "Durham is saved", text: "Scotland falls back." });
    expect(fightJourney(e).custom!.place).toMatch(/Scotland attacks again/);
    expect(fightJourney(stormed(true)).custom!.place).not.toMatch(/again/);
    finish(e, fought(e, false));
    expect(e.news.some((k) => k.title === "Durham is saved")).toBe(false);
    expect(e.news.find((k) => /^Durham falls/.test(k.title))!.text).toMatch(/first attack was beaten off, and the second took it.*and \d+ silver a turn/);
  });
  it("R-376: generals arrive on different dates in different campaigns, and Mabel follows Robert", () => {
    for (const h of HOUSE_IDS) {
      const l = Array.from({ length: 40 }, (_, i) => late(start("england", 1000 + 7919 * i), h));
      expect([...new Set(l)].sort()).toEqual([0, 1, 2]);
    }
    const d = start();
    expect(offerOf(d, "mabel")).not.toMatch(/captured/);
    Object.assign(d.lords.gloucester, { state: "captive", holder: "england" });
    expect(offerOf(d, "mabel")).toMatch(/captured/);
    const e = start("scotland");
    for (const h of HOUSE_IDS) if (h !== "mabel" && e.lords[h].state === "away") e.lords[h].state = "court";
    Object.assign(e.lords.gloucester, { owner: "scotland", state: "court" });
    e.armies = [];
    e.turn = 9;
    e.todo = ["close"];
    endTurn(e);
    while (e.fight) finish(e, autoBattle(begin(fightJourney(e))));
    expect(e.callers.map((k) => k.who)).toContain("mabel");
  });
  it("R-374, R-367: Robert won't swear while his sister has a city", () => {
    const d = start();
    Object.assign(d.lords.gloucester, { state: "captive", holder: "england" });
    expect(oathChance(d, "gloucester", "england")).toBe(0);
    expect(askOath(d, "england", "gloucester")).toBe(false);
    for (const p of citiesOf(d, "anjou")) d.cities[p].owner = "free"; expect(oathChance(d, "gloucester", "england")).toBeGreaterThan(0);
  });
  it("R-377: two armies shut in together break out where one would wait", () => {
    const out = (pair: boolean) => {
      const d = start(), camp = led(d, "espec"), a = led(d, "henry");
      for (const x of d.armies) if (x !== camp && x !== a) x.acted = true;
      d.armies = [camp, a];
      const at: ProvinceId = "lothian";
      camp.companies = [men(d, "espec"), ...Array.from({ length: 4 }, () => men(d, "spearmen"))];
      a.companies = [men(d, "henry"), ...Array.from({ length: 5 }, () => men(d, "spearmen"))];
      a.at = at;
      camp.base = camp.at;
      camp.at = at;
      d.cities[at].siege = { army: camp.id, turns: 0, on: 0 };
      d.cities[at].unrest = 0;
      d.silver.scotland = 0;
      if (pair)
        d.armies.push({
          id: d.nextId++,
          owner: "scotland",
          at,
          acted: false,
          companies: Array.from({ length: 5 }, () => men(d, "spearmen"))
        });
      d.lords.fergus.state = "court";
      rival(d, "scotland");
      return !!d.fight;
    };
    expect(out(false)).toBe(false); expect(out(true)).toBe(true);
  });
  it("R-386: households with crossbows pierce armour, and walls are part of the battle", () => {
    const blow = (type: TypeId) => {
      const b = createBattle([{
        type,
        row: 1,
        col: 0
      }], [{ type: "spearmen", row: 0, col: 0, armour: 2 }], { ford: false, rain: false }, 1);
      return damage(b, { from: b.units[0], to: b.units[1], power: 1 });
    };
    const plain = UNITS.matilda.pierce;
    expect(plain).toBe(0.5);
    const with_ = blow("matilda");
    UNITS.matilda.pierce = undefined;
    expect(with_).toBeGreaterThan(blow("matilda") * 1.2);
    UNITS.matilda.pierce = plain;
    expect(fightJourney(stormed(true)).custom!.walls).toBeGreaterThan(0);
  });
});

describe("defending cities and keeping generals: the screens", () => {
  let root: HTMLElement, saved: Map<string, string>;
  const store = () => ({
    getItem: (k: string) => saved.get(k) ?? null,
    setItem: (k: string, v: string) => void saved.set(k, v),
    removeItem: (k: string) => void saved.delete(k)
  });
  const open = (d: Campaign) => {
    saveCampaign(store(), { campaign: d, battle: null } as never);
    root = document.createElement("div");
    document.body.replaceChildren(root);
    play(root, store());
    hit("[data-do=resume]");
  };
  const hit = (q: string) => {
    const e = root.querySelector(q);
    if (!e) throw new Error(`no ${q}`);
    e.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  };
  const now = () => loadCampaign(store())!.campaign, side = () => root.querySelector("aside")!.textContent!.replace(/\s+/g, " ");
  beforeEach(() => { saved = new Map(); vi.useFakeTimers(); vi.stubGlobal("matchMedia", () => ({ matches: true })); });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); document.body.replaceChildren(); });
  it("R-379: tapping your own city looks, and the button or a second tap marches", () => {
    for (const second of ["[data-do=march-here]", ".land[data-at=northumbria]"]) {
      const d = start(), a = led(d, "aumale");
      open(d);
      hit(`g[data-army="${a.id}"]`);
      hit(".land[data-at=northumbria]");
      expect(led(now(), "aumale").at).toBe("york");
      expect(side()).toMatch(/March Aumale's army here ?leaves York with no army/);
      expect(root.querySelector(".land.can[data-at=mercia]")).toBeTruthy();
      hit(second); expect(led(now(), "aumale")).toMatchObject({ at: "northumbria", acted: true }); expect(side()).toMatch(/Aumale's army/);
    }
  });
  it("R-380: the raise page shows the true cost, and warns about people", () => {
    const d = start(), a = led(d, "aumale");
    d.silver.england = 500;
    d.cities.york.pop = 22;
    open(d);
    hit(`g[data-army="${a.id}"]`);
    hit("[data-go=raise]");
    const said = Number(/Silver a turn ?−(\d+)/.exec(side())![1]);
    expect(side()).toMatch(/can't develop with fewer than 220,000/);
    hit("[data-raise=spearmen]");
    expect(balance(d, "england") - balance(now(), "england")).toBe(said);
  });
  it("R-372, R-381, R-382: bad news is red, cures come first, and hidden companies are counted", () => {
    const d = start();
    d.turn = 1;
    d.news = [{ title: "York is defiant", text: "Unrest is 60." }, { title: "York grows", text: "More people." }];
    d.cities.york.unrest = 60;
    const a = led(d, "aumale");
    while (a.companies.length < 8) a.companies.push(men(d, "spearmen"));
    d.armies.push({ id: 900, owner: "england", at: "york", acted: false, companies: Array.from({ length: 5 }, () => men(d, "archers")) });
    open(d);
    expect([...root.querySelectorAll(".item.ill b")].map((e) => e.textContent)).toEqual(["York is defiant"]);
    hit(".land[data-at=york]");
    const t = side();
    expect(t.indexOf("Hold a feast")).toBeLessThan(t.indexOf("Raise a new army"));
    expect(t.indexOf("Hold a feast")).toBeGreaterThan(0);
    expect(t).toMatch(/3 more companies are inside, and won't fight/);
    expect(armiesAt(now(), "york")).toHaveLength(2);
    d.cities.york.unrest = 0;
    open(d);
    hit(".land[data-at=york]");
    expect(root.querySelector(".about")).toBeTruthy();
  });
  it("R-383: refilling says what it costs in stars", () => {
    const d = start(), a = led(d, "aumale"), u = a.companies.find((k) => k.type === "archers")!;
    u.men = 40;
    u.xp = 9;
    d.silver.england = 500;
    open(d);
    hit(`g[data-army="${a.id}"]`);
    expect(root.querySelector("[data-do=refill-all]")!.textContent).toMatch(/\d stars? lost/);
    hit(`[data-company="${u.id}"]`);
    expect(root.querySelector("[data-do=refill]")!.textContent).toMatch(/loses \d star/);
  });
  it("R-378: a beaten army without a general is said to be gone, with a lesson from somebody who was there", () => {
    let d = start();
    d.armies.push({ id: 900, owner: "england", at: "york", acted: false, companies: [men(d, "archers"), men(d, "archers")] });
    d = order(d, (x) => march(x, "england", 900, "mercia"));
    const j = fought(d, false), el = document.createElement("div");
    document.body.append(el);
    const stop = mount(el, null, { battle: j, keep: () => { } });
    const t = el.textContent!;
    expect(t).toMatch(/What went wrong/);
    expect(t).toMatch(/Shire bows/);
    expect(t).not.toMatch(/Town spears|will be back/);
    stop();
    finish(d, j);
    expect(d.armies.some((a) => a.id === 900)).toBe(false);
    expect(d.news.at(-1)!.text).toMatch(/army is gone/);
  });
  it("R-384: a gap opens the reserve", () => {
    const d = stormed(true), a = led(d, "espec");
    while (a.companies.length < 8) a.companies.push(men(d, "spearmen", 90));
    d.armies.push({ id: 901, owner: "england", at: "northumbria", acted: false, companies: [men(d, "archers"), men(d, "archers")] });
    const j = begin(fightJourney(d)), b = j.battle!;
    while (b.units.find((u) => u.id === b.order[0])!.side !== "player") b.order = [...b.order.slice(1), b.order[0]];
    const dead = b.units.find((u) => u.side === "player" && u.row === 0 && u.id !== b.order[0] && !UNITS[u.type].general)!;
    dead.gone = "fallen";
    dead.troops = 0;
    b.order = b.order.filter((id) => id !== dead.id);
    b.round = 4;
    const el = document.createElement("div");
    document.body.append(el);
    let last = j;
    const stop = mount(el, null, { battle: j, keep: (x) => { last = x; } });
    vi.setSystemTime(Date.now() + 1000);
    const gap = el.querySelector<HTMLElement>("[data-gap]")!;
    expect(gap.textContent).toMatch(/Fill this gap/);
    gap.click();
    el.querySelector<HTMLElement>("[data-who]")!.click();
    expect(last.battle!.units.at(-1)).toMatchObject({ side: "player", row: 0, col: dead.col });
    expect(last.battle!.order[0]).toBe(b.order[0]);
    stop();
  });
  it("R-385: a crowd is two shields and a count, and words are drawn last", () => {
    const draw = (n: number) => map({
      cities: Object.fromEntries(Object.entries(start().cities).map(([p, x]) => [p, {
        owner: x.owner,
        fort: x.fort,
        mood: "Defiant",
        siege: null,
        folk: 0
      }])) as never,
      tokens: Array.from({ length: n }, (_, i) => ({ id: i + 1, owner: "england", at: "york", size: i + 1, spent: false, mine: true })),
      chosen: null,
      army: 1,
      reach: [],
      winter: false,
      goods: [],
      trade: []
    } as never);
    expect(draw(3).match(/class="army/g)).toHaveLength(3);
    const five = draw(5);
    expect(five.match(/class="army/g)).toHaveLength(3);
    expect(five).toMatch(/>\+3</);
    expect(five).toMatch(/data-army="1"/);
    expect(five.indexOf('class="flagged')).toBeGreaterThan(five.lastIndexOf('class="army'));
  });
});
