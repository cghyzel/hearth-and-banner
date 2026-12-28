// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  armyOf, autoFight, besiege, callOff, campAt, citiesOf, dismiss, endTurn, exposed, fleeTo, relieve, relievers, fightJourney,
  garrison, hunger, march, newCampaign, order, raisePrice, RAISE_MEN, refillOne, refillPrice, reinforce, reinforceBar, run, shutIn,
  siegeLoss, starved, walls, type Army, type Campaign
} from "../src/core/campaign";
import { createBattle, current, legalActions, perform, reachable, targets, unit, type Battle, type Placement } from "../src/core/battle";
import { road, sign } from "../src/core/trade";
import { map as drawn, winding } from "../src/art/map";
import { rival } from "../src/core/rivals";
import { FORDS, HOUSES, MAP, PROVINCE_IDS, type RealmId } from "../src/data/realm";
import { saveCampaign } from "../src/storage";
import { play } from "../src/ui/campaign";

const start = (you: RealmId = "england") => { const d = newCampaign(5, you); d.silver[you] = 999; return d; };
const led = (c: Campaign, who: string) => c.armies.find((a) => a.companies.some((u) => u.type === who))!;
const fill = (d: Campaign, a: Army, n: number) => {
  while (a.companies.length < n) a.companies.push({ id: d.nextId++, type: "menatarms", men: 100, arms: 2, armour: 2 });
  return a;
};
const P = (type: Placement["type"], row: 0 | 1, col: number, troops = 100): Placement => ({ type, row, col, troops });
/** Makes it this company's turn. */
const turnOf = (b: Battle, id: string) => { b.order = [id, ...b.order.filter((x) => x !== id)]; return b; };

describe("healing, joined sieges and the road to London", () => {
  it("R-424: a company is healed once a round, and again in the next", () => {
    const l = [P("menatarms", 0, 0, 100), P("menatarms", 0, 3), P("chaplain", 1, 0), P("chaplain", 1, 1)],
      b = createBattle(l, [P("menatarms", 0, 0), P("menatarms", 0, 3)], { ford: false, rain: false }, 3);
    unit(b, "p1").troops = 40;
    b.order = ["p3", "p4", "p2", "e1", "e2"];
    const c = perform(b, { kind: "skill", target: "p1" }).battle;
    expect(unit(c, "p1").troops).toBe(65);
    expect(current(c).id).toBe("p4");
    expect(targets(c, "skill").map((u) => u.id)).not.toContain("p1");
    expect(() => perform(c, { kind: "skill", target: "p1" })).toThrow();
    c.round++;
    expect(targets(c, "skill").map((u) => u.id)).toContain("p1");
  });
  it("R-430: walls keep riders to whom foot could reach, on either side, and Round the flank to the front row", () => {
    const you = [P("knights", 0, 0), P("ypres", 0, 1)], them = [P("menatarms", 0, 0), P("menatarms", 0, 1), P("archers", 1, 3)];
    const open = createBattle(you, them, { ford: false, rain: false }, 3),
      shut = createBattle(you, them, { ford: false, rain: false, walled: true }, 3),
      ids = (b: Battle) => reachable(b, unit(b, "p1")).map((u) => u.id);
    expect(ids(open)).toContain("e3");
    expect(ids(shut)).toEqual(["e1", "e2"]);
    expect(targets(turnOf(open, "p2"), "command").map((u) => u.id)).toContain("e3");
    expect(targets(turnOf(shut, "p2"), "command").map((u) => u.id)).toEqual(["e1", "e2"]);
    expect(legalActions(shut).length).toBeGreaterThan(0);
    const d = start(), a = led(d, "aumale");
    d.cities.mercia.fort = 3;
    march(d, "england", a.id, "mercia");
    expect(fightJourney(d).custom!.field.walled).toBe(true);
    d.cities.mercia.fort = 0;
    expect(fightJourney(d).custom!.field.walled).toBeUndefined();
  });
  it("R-426: a keeper inside halves hunger, for the men and for the walls", () => {
    const at = (inside: boolean) => {
      const d = start("scotland"), k = led(d, "aumale"), x = d.cities.york;
      x.fort = 3;
      x.siege = { army: led(d, "henry").id, turns: 3, on: 2 };
      d.turn = 3;
      k.came = -5;
      if (!inside) k.companies = k.companies.filter((u) => u.type !== "aumale");
      return { d, x, k };
    };
    const a = at(true), b = at(false);
    expect([starved(a.d, a.x), hunger(a.d, a.x), hunger(b.d, b.x)]).toEqual([3, 1.5, 3]);
    expect(shutIn(a.d, a.k)).toBeCloseTo(0.225);
    expect(shutIn(b.d, b.k)).toBeCloseTo(0.45);
    expect(walls(a.d, "york")).toBe(1);
    expect(walls(b.d, "york")).toBe(0);
    expect(garrison(a.d, "york").every((u) => Number.isInteger(u.armour) && Number.isInteger(u.men))).toBe(true);
    expect(HOUSES.aumale.talent).toBe("keeper");
  });
  it("R-427: a siege from an older save keeps the ring it began with", () => {
    const d = start(), a = led(d, "aumale");
    fill(d, a, 5);
    besiege(d, "england", a.id, "mercia");
    expect(d.cities.mercia.siege!.ring).toBe(5);
    const on = (ring: boolean, n: number) => order(d, (e) => {
      const s = e.cities.mercia.siege!;
      if (!ring) delete s.ring;
      const k = armyOf(e, a.id)!;
      k.companies.length = n;
      k.acted = false;
      e.turn++;
      e.todo = [];
      for (const p of citiesOf(e, "england")) e.cities[p].unrest = 0;
      e.armies = [k];
      endTurn(e);
    }).cities.mercia.siege;
    expect(on(false, 3)).toMatchObject({ turns: 2 });
    expect(on(true, 4)).toBeNull();
    expect(on(true, 5)).toMatchObject({ turns: 2, ring: 5 });
  });
  it("R-428: a second army joins the siege, up to eight companies, and shares its losses", () => {
    const d = start(), a = fill(d, led(d, "aumale"), 5), b = led(d, "espec");
    besiege(d, "england", a.id, "mercia");
    const cost = siegeLoss(d, a);
    b.at = "northumbria";
    expect(reinforceBar(d, "england", b.id, "mercia")).toMatch(/no camp/);
    b.at = "york";
    b.companies.length = 4;
    expect(reinforceBar(d, "england", b.id, "mercia")).toMatch(/Eight companies/);
    b.companies.length = 3;
    const fresh = order(d, (e) => reinforce(e, "england", b.id, "mercia")), k = armyOf(fresh, a.id)!;
    expect(k.companies).toHaveLength(8);
    expect(armyOf(fresh, b.id)).toBeUndefined();
    expect(k.at).toBe("mercia");
    expect(k.companies.at(-1)!.men).toBe(Math.round(100 * (1 - cost)));
    expect(k.companies[0].men).toBe(armyOf(d, a.id)!.companies[0].men);
    expect(fresh.journal!.at(-1)!.title).toMatch(/joins the siege of Chester/);
    // A season later the camp hasn't paid yet, so everybody does, once, and the siege goes on.
    const next = order(d, (e) => {
      e.turn++;
      for (const x of e.armies) x.acted = x.spent = false;
      const was = armyOf(e, a.id)!.companies[0].men;
      reinforce(e, "england", b.id, "mercia");
      expect(armyOf(e, a.id)!.companies[0].men).toBeLessThan(was);
      expect(e.cities.mercia.siege).toMatchObject({ turns: 2, on: e.turn });
    });
    expect(() => order(next, (e) => march(e, "england", a.id, "mercia"))).toThrow(/already/);
  });
  it("R-428: rivals bring a second army to a camp that isn't strong enough", () => {
    const d = start("anjou"), a = fill(d, led(d, "henry"), 5), b = led(d, "fergus");
    d.cities.northumbria.fort = 4;
    fill(d, led(d, "espec"), 8);
    besiege(d, "scotland", a.id, "northumbria");
    b.at = "lothian";
    b.acted = false;
    for (const x of d.armies) if (x !== b && x !== a) x.at = x.owner === "england" && x.at !== "northumbria" ? "london" : x.at;
    d.minded = { scotland: d.turn };
    b.mend = 2;
    rival(d, "scotland"); expect(a.mend).toBe(2); expect(armyOf(d, b.id)).toBeUndefined(); expect(a.companies).toHaveLength(8);
  });
  it("R-429: a rival's beaten army is made whole over two seasons, and the player's at once", () => {
    const d = start("anjou"), a = led(d, "henry");
    d.armies = [a, led(d, "gloucester")];
    d.silver.scotland = 5000;
    a.mend = 2;
    const u = a.companies[1];
    u.men = 40;
    const season = () => { d.minded = {}; a.acted = false; rival(d, "scotland"); };
    season(); expect(u.men).toBe(70); season(); expect(u.men).toBe(100); expect(a.mend).toBeUndefined();
    const e = start("england"), k = led(e, "aumale");
    e.fight = { at: "mercia", from: "york", army: k.id, side: "att", seed: 5, rain: false };
    fill(e, k, 2);
    e.cities.mercia.fort = 4;
    for (const c of k.companies) c.men = 20;
    autoFight(e);
    for (const x of e.armies) if (x.owner === "england") expect(x.mend).toBeUndefined();
    const f = start("england"), h = led(f, "henry");
    for (const c of h.companies) c.men = 30;
    fill(f, led(f, "espec"), 8);
    march(f, "scotland", h.id, "northumbria");
    autoFight(f);
    const left = armyOf(f, h.id);
    if (left) expect(left.mend).toBe(2);
    expect(f.lost).toBe(0);
    const g = start(), m = led(g, "aumale");
    m.companies[1].men = 40;
    refillOne(g, "england", m.id, m.companies[1].id);
    expect(m.companies[1].men).toBe(100);
  });
  it("R-425: after a quiet year rivals ask for less, and an attack puts an end to it", () => {
    let quiet = 0, seasons = 0;
    for (const seed of [1, 2]) {
      const d = newCampaign(seed, "england");
      for (let t = 0; t < 30
        && !d.over; t++) {
        endTurn(d);
        for (let n = 0; d.fight && n < 50; n++) { autoFight(d); run(d); }
        seasons++;
        if (d.turn - (d.struck ?? 0) > 6) quiet++;
      }
    }
    expect(quiet).toBeLessThan(seasons / 4);
    const d = start(), a = led(d, "aumale");
    d.turn = 9;
    d.struck = 2;
    march(d, "england", a.id, "northumbria");
    expect(d.struck).toBe(2);
    a.acted = false;
    a.at = "york";
    march(d, "england", a.id, "mercia");
    expect(d.struck).toBe(9);
  });
  it("R-431: York and London: marching home, attacking and besieging, both ways", () => {
    const d = start(), a = led(d, "aumale");
    march(d, "england", a.id, "london");
    expect(a.at).toBe("london");
    a.acted = false;
    march(d, "england", a.id, "york");
    expect(a.at).toBe("york");
    expect(FORDS.some((f) => f.includes("york") && f.includes("london"))).toBe(false);
    for (const [from, to] of [["york", "london"], ["london", "york"]] as const) {
      const w = start("scotland"), h = fill(w, led(w, "henry"), 5);
      w.armies = [h];
      w.cities[from].owner = "scotland";
      h.at = from;
      const s = order(w, (x) => besiege(x, "scotland", h.id, to));
      expect(s.cities[to].siege!.army).toBe(h.id);
      expect(armyOf(s, h.id)).toMatchObject({ at: to, base: from });
      // The way out of the camp is the same road back.
      expect(armyOf(order(s, (x) => { x.turn++; armyOf(x, h.id)!.acted = false; march(x, "scotland", h.id, from); }), h.id)!.at).toBe(from);
      const f = order(w, (x) => { march(x, "scotland", h.id, to); expect(x.fight).toMatchObject({ from, at: to }); autoFight(x); });
      expect(f.fight).toBeNull();
      expect(["scotland", "england"]).toContain(f.cities[to].owner);
      expect(armyOf(f, h.id)?.at ?? from).toBe(f.cities[to].owner === "scotland" ? to : from);
    }
  });
  it("R-431: York and London: relief, flight, warnings and trade along the road", () => {
    const d = start(), b = led(d, "espec"), camp = fill(d, led(d, "henry"), 5);
    b.at = "london";
    b.acted = false;
    camp.at = "york";
    camp.base = "northumbria";
    d.cities.york.siege = { army: camp.id, turns: 1, on: 0, ring: 5 };
    expect(campAt(d, "england", "york")).toBe(camp);
    expect(relievers(d, "england", "york")).toContain(b);
    relieve(d, "england", b.id, "york");
    expect(d.fight).toMatchObject({ at: "york", from: "london", camp: camp.id });
    const e = start();
    e.cities.northumbria.owner = "scotland";
    expect(fleeTo(e, "york", "england")).toBe("london");
    expect(fleeTo(e, "london", "england")).toBe("york");
    e.armies = e.armies.filter((a) => a.owner !== "england");
    e.cities.york.owner = "scotland";
    led(e, "henry").at = "york";
    expect(exposed(e)).toContain("london");
    const t = start("scotland");
    t.cities.northumbria.owner = t.cities.york.owner = "scotland";
    t.cities.mercia.owner = "anjou";
    sign(t, "scotland", "england");
    expect(road(t, "london", "scotland", "england")).toEqual(["london", "york", "northumbria", "lothian", "alba"]);
    t.cities.york.owner = "anjou";
    expect(road(t, "london", "scotland", "england")).toBeFalsy();
  });
  it("R-256: a riot started by the year's events is told the same season", () => {
    // The king is taken: unrest +10 in every English city.
    const d = start();
    d.turn = 4;
    for (const p of citiesOf(d, "england")) Object.assign(d.cities[p], { unrest: 0, held: 9 });
    d.armies = d.armies.filter((a) => a.owner !== "england");
    d.cities.london.unrest = 70;
    d.cities.london.tax = 1;
    d.todo = ["close"];
    run(d);
    expect(d.cities.london.unrest).toBeGreaterThanOrEqual(75);
    expect(d.news.filter((n) => /riot|Riots/.test(n.title) && n.title.includes("London"))).toHaveLength(1);
  });
  it("R-431: a rival takes the road, both ways", () => {
    for (const [from, to] of [["york", "london"], ["london", "york"]] as const) {
      const d = start("anjou"), a = fill(d, led(d, "henry"), 8);
      d.armies = [a];
      for (const p of ["alba", "lothian", "cumbria", "northumbria", "mercia", "wessex"] as const) d.cities[p].owner = "scotland";
      d.cities[from].owner = "scotland";
      d.cities[to].owner = "england";
      d.cities.severn.owner = d.cities.devon.owner = "anjou";
      for (const p of citiesOf(d, "scotland")) d.cities[p].unrest = 0;
      a.at = from;
      a.acted = false;
      d.cities[to].fort = 0;
      d.cities[to].pop = 60;
      d.minded = { scotland: d.turn };
      for (const p of ["severn", "devon"] as const) d.cities[p].fort = 4;
      rival(d, "scotland");
      expect(d.fight?.at ?? (d.cities[to].siege ? to : "nowhere"), `${from} to ${to}`).toBe(to);
    }
  });
});

describe("the islands", () => {
  it("R-432: every island is coloured by whoever holds the nearest province, and changes hands with it", () => {
    const { isles, land } = MAP.art,
      off = ([x, y]: number[], [a, b]: number[], [c, e]: number[]) => {
        const t = Math.max(0, Math.min(1, ((x - a) * (c - a) + (y - b) * (e - b)) / ((c - a) ** 2 + (e - b) ** 2)));
        return Math.hypot(x - a - t * (c - a), y - b - t * (e - b));
      };
    const edges = (l: number[][]) => l.map((k, i) => [k, l[(i + 1) % l.length]]),
      far = (s: number[][], l: number[][]) => Math.min(...s.flatMap((k) => edges(l).map(([a, b]) => off(k, a, b))), ...l.flatMap((k) => edges(s).map(([a, b]) => off(k, a, b))));
    expect(isles).toHaveLength(8);
    for (const k of isles!) expect(k.of, k.shape.join(" ")).toBe([...PROVINCE_IDS].sort((p, q) => far(k.shape, land[p]) - far(k.shape, land[q]))[0]);
    const at = (owner: "scotland" | "anjou" | "free") => {
      const c = Object.fromEntries(PROVINCE_IDS.map((p) => [p, {
        owner: p === "alba" ? owner : "england",
        fort: 1,
        mood: "calm",
        siege: null,
        folk: 0
      }]));
      return [...(drawn({
        cities: c,
        tokens: [],
        chosen: null,
        army: null,
        reach: [],
        winter: false,
        goods: [],
        trade: []
      } as never).match(/<g class="isles"[^>]*>(.*?)<\/g>/s)![1]).matchAll(/fill="([^"]+)"/g)].map((m) => m[1]);
    };
    const [s, a, f] = [at("scotland"), at("anjou"), at("free")];
    expect(s).toHaveLength(8);
    expect(new Set(s).size).toBe(2);
    expect(s.filter((x, i) => x !== a[i])).toHaveLength(5);
    expect(a.filter((x, i) => x !== f[i])).toHaveLength(5);
  });
});

describe("joined sieges and the road, on screen", () => {
  let map: Map<string, string>, root: HTMLElement;
  const store = () => ({
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k)
  });
  const tap = (s: string) => {
    const el = root.querySelector<HTMLElement>(s);
    if (!el) throw new Error(`nothing to tap at ${s}`);
    el.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  },
    side = () => root.querySelector("aside")!.textContent!;
  const open = (d: Campaign) => {
    map = new Map();
    saveCampaign(store(), { campaign: d, battle: null });
    root = document.createElement("div");
    document.body.append(root);
    play(root, store());
    tap("[data-do=resume]");
  };
  beforeEach(() => {
    map = new Map();
    window.matchMedia = (() => ({ matches: false, addEventListener: () => { }, removeEventListener: () => { } })) as never;
    vi.useFakeTimers();
  });
  afterEach(() => { vi.useRealTimers(); document.body.replaceChildren(); });
  it("R-428: the page offers to join the camp, and shows the army there afterwards", () => {
    const d = start(), a = fill(d, led(d, "aumale"), 5), b = led(d, "espec");
    besiege(d, "england", a.id, "mercia");
    b.at = "york";
    b.companies.length = 3;
    open(d);
    tap("[data-go=realm]");
    tap(`[data-army="${b.id}"]`);
    tap(".land[data-at=mercia]");
    expect(side()).toMatch(/Join the siege8 companies in one camp, \d+ men, you \d+%/);
    tap("[data-do=reinforce]");
    expect(side()).toMatch(/Besieging Chester/);
    expect(root.querySelectorAll(".army")).toHaveLength(d.armies.length - 1);
  });
  it("R-431: the road is drawn, lights the way, and can be marched by tapping", () => {
    const d = start(), a = led(d, "aumale");
    open(d);
    expect(winding("york", "london")).toEqual([...winding("london", "york")].reverse());
    const line = root.querySelector(".roads")!.innerHTML, [x, y] = winding("london", "york")[4];
    expect(line).toContain(`${x.toFixed(1)} ${y.toFixed(1)}`);
    tap("[data-go=realm]");
    tap(`[data-army="${a.id}"]`);
    expect(root.querySelector(".land.can[data-at=london]")).toBeTruthy();
    tap(".land[data-at=london]");
    tap(".land[data-at=london]");
    expect(side()).toMatch(/London/);
    expect(root.querySelector(".land.can")).toBeNull();
  });
  it("R-427, R-428: a camp too small says so before it ends, and joining shows what it will really cost", () => {
    const d = start(), a = fill(d, led(d, "aumale"), 5);
    besiege(d, "england", a.id, "mercia");
    d.turn++;
    a.companies.length = 4;
    a.acted = a.spent = false;
    open(d);
    tap("[data-go=realm]");
    tap(`[data-army="${a.id}"]`);
    expect(side()).toMatch(/4 companies of 40 men or more: the siege ends this season\. It takes 5\./);
    tap("[data-do=end]");
    expect(side()).toMatch(/The siege of Chester will end/);
    const e = start(), k = fill(e, led(e, "aumale"), 5), b = led(e, "espec");
    besiege(e, "england", k.id, "mercia");
    b.at = "york";
    b.companies[0].type = "somerled";
    b.companies.length = 3;
    for (const u of b.companies) u.men = 100;
    open(e);
    tap("[data-go=realm]");
    tap(`[data-army="${b.id}"]`);
    tap(".land[data-at=mercia]");
    const says = Number(side().match(/in one camp, \d+ men, you (\d+)%/)![1]);
    expect(Math.abs(armyOf(order(e, (x) => reinforce(x, "england", b.id, "mercia")), k.id)!.companies.at(-1)!.men - (100 - says))).toBeLessThanOrEqual(1);
  });
  it("R-270: the turn can end when a city is about to riot and the army next door has a new company", () => {
    const d = start(), a = led(d, "aumale");
    d.turn = 3;
    a.at = "mercia";
    d.cities.mercia.owner = "england";
    Object.assign(d.cities.london, { unrest: 73, tax: 2, held: 0 });
    a.companies.push({ id: d.nextId++, type: "spearmen", men: 80, arms: 0, armour: 0, raised: 3 });
    open(d);
    tap("[data-go=realm]");
    tap("[data-do=end]");
    expect(side()).toMatch(/London will riot/);
    expect(side()).not.toMatch(/Aumale's army from Chester/);
  });
  it("R-433: only companies of 40 men or more count towards a siege", () => {
    const d = start(), a = fill(d, led(d, "aumale"), 5);
    a.companies[4].men = 39;
    expect(() => besiege(d, "england", a.id, "mercia")).toThrow(/40 men or more/);
    open(d);
    tap("[data-go=realm]");
    tap(`[data-army="${a.id}"]`);
    tap(".land[data-at=mercia]");
    expect(side()).toMatch(/it takes 5 companies of 40 men or more/);
    expect((root.querySelector("[data-do=besiege]") as HTMLButtonElement).disabled).toBe(true);
    a.companies[4].men = 40;
    besiege(d, "england", a.id, "mercia");
    expect(a.companies[4].men).toBeLessThan(40);
    d.armies = [a];
    d.silver.england = 9999;
    const two = (x: Campaign) => { endTurn(x); expect(x.cities.mercia.siege).toBeTruthy(); endTurn(x); return x.cities.mercia.siege; };
    const e = structuredClone(d);
    expect(two(e)).toBeNull();
    expect(e.news.some((n) => n.title === "The siege of Chester is over")).toBe(true);
    const old = structuredClone(d); delete old.cities.mercia.siege!.ring; expect(two(old)?.army).toBe(a.id);
  });
  it("R-433: a thin company can be sent home from a siege, one that counts can't", () => {
    const d = start(), a = fill(d, led(d, "aumale"), 6);
    besiege(d, "england", a.id, "mercia");
    a.companies[5].men = 20;
    expect(() => dismiss(structuredClone(d), "england", a.id, a.companies[4].id)).toThrow(/Not during a siege/);
    dismiss(d, "england", a.id, a.companies[5].id);
    expect(a.companies).toHaveLength(5);
  });
  it("R-434: townsfolk don't make good their losses during a siege", () => {
    const after = (siege: boolean) => {
      const d = start(), a = fill(d, led(d, "aumale"), 5);
      d.armies = [a];
      d.cities.mercia.worn = 0.5;
      if (siege) besiege(d, "england", a.id, "mercia");
      endTurn(d);
      return d.cities.mercia.worn!;
    };
    expect(after(true)).toBe(0.5); expect(after(false)).toBeLessThan(0.5);
  });
  it("R-435: rivals look for a player who has sat and built for a year", () => {
    const goes = (stirred: number) => {
      let n = 0;
      for (let seed = 1; seed <= 12; seed++) {
        const d = newCampaign(seed, "england"), a = fill(d, led(d, "henry"), 6);
        d.turn = 12;
        d.struck = 12;
        d.stirred = stirred;
        d.armies = d.armies.filter((x) => x === a || x.owner === "england");
        a.at = "cumbria";
        d.cities.cumbria.owner = "scotland";
        d.cities.mercia.owner = "england";
        fill(d, led(d, "aumale"), 5).at = "mercia";
        for (let i = 0; i < 9 && rival(d, "scotland"); i++) if (d.fight) break;
        if (d.fight || citiesOf(d, "england").some((p) => d.cities[p].siege)) n++;
      }
      return n;
    };
    expect(goes(1)).toBeGreaterThan(goes(12));
  });
  it("R-435: a fight over a city of the player's ends the idle years, calling off a march doesn't", () => {
    const d = start(), a = led(d, "aumale");
    d.turn = 9;
    d.stirred = 1;
    march(d, "england", a.id, "mercia");
    expect(d.stirred).toBe(1);
    const off = order(d, callOff);
    expect(off.stirred).toBe(1);
    autoFight(d);
    expect(d.stirred).toBe(9);
    const e = start(), k = fill(e, led(e, "henry"), 5);
    k.at = "northumbria";
    e.turn = 9;
    e.stirred = 1;
    e.cities.northumbria.owner = "scotland";
    besiege(e, "scotland", k.id, "york");
    expect(e.stirred).toBe(9);
  });
  it("R-436: refilling costs more than half of raising, but never more than all of it", () => {
    const d = start(),
      a = led(d, "aumale"),
      u = a.companies.find((k) => k.type === "spearmen") ?? fill(d, a, a.companies.length + 1).companies.at(-1)!;
    u.men = 20;
    d.trade = [];
    const { men, cost } = refillPrice(d, "england", u), fresh = raisePrice("england", u.type) * men / RAISE_MEN;
    expect(men).toBe(80);
    expect(cost).toBeGreaterThan(fresh / 2);
    expect(cost).toBeLessThan(fresh);
  });
  it("R-389: a title two generals share is shown once for their army", () => {
    const d = start(), a = led(d, "aumale");
    a.companies.push(...led(d, "espec").companies.splice(0, 1));
    for (const h of ["aumale", "espec"] as const) d.lords[h].kept = "london";
    open(d);
    tap("[data-go=realm]");
    expect(side().match(/Shield of London/g)).toHaveLength(1);
  });
  it("R-428: the besieged city's own page leads to joining", () => {
    const d = start(), a = fill(d, led(d, "aumale"), 5), b = led(d, "espec");
    besiege(d, "england", a.id, "mercia");
    b.at = "york";
    b.companies.length = 3;
    open(d);
    tap("[data-go=realm]");
    tap(".land[data-at=mercia]");
    expect(side()).toMatch(/Join the siegewith Espec's army from York/);
    tap("[data-relieve]");
    tap("[data-do=reinforce]");
    expect(side()).toMatch(/Besieging Chester/);
  });
  it("R-426, R-427, R-430: the attack page says what the keeper, the ring and the walls mean", () => {
    const d = start("scotland"), a = fill(d, led(d, "henry"), 4), k = led(d, "aumale");
    d.cities.northumbria.fort = 3;
    k.at = "northumbria";
    open(d);
    tap("[data-go=realm]");
    tap(`[data-army="${a.id}"]`);
    tap(".land[data-at=northumbria]");
    const t = side();
    expect(t).toMatch(/Aumale is inside: hunger weakens them half as much/);
    expect(t).toMatch(/Besiegeit takes 5 companies/);
    expect(t).toMatch(/riders can't get round them/);
  });
});
