// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  armiesAt, askOath, besiege, camping, campLoss, citiesOf, endTurn, exposed, finish, fightJourney, fleeTo, generals, march,
  newCampaign, run, siegeLoss, takers, type Army, type Campaign
} from "../src/core/campaign";
import { autoBattle, begin, type Journey } from "../src/core/journey";
import { brink, createBattle } from "../src/core/battle";
import { sign } from "../src/core/trade";
import { HOUSE_IDS, REALM_IDS, type RealmId } from "../src/data/realm";
import { map } from "../src/art/map";
import { saveCampaign } from "../src/storage";
import { play } from "../src/ui/campaign";

const start = (you: RealmId = "england") => { const d = newCampaign(5, you); d.silver[you] = 999; return d; };
const led = (c: Campaign, who: string) => c.armies.find((a) => a.companies.some((u) => u.type === who))!;
const fill = (d: Campaign, a: Army, n: number) => {
  while (a.companies.length < n) a.companies.push({ id: d.nextId++, type: "menatarms", men: 100, arms: 2, armour: 2 });
};
/** Ends the season with nobody else moving. */
const alone = (d: Campaign) => {
  for (const p of citiesOf(d, d.you)) d.cities[p].unrest = 0;
  d.todo = ["close"];
  const all = d.armies.filter((a) => a.owner !== d.you).map((a) => [a, a.owner] as const);
  for (const [a] of all) a.owner = "free";
  endTurn(d);
  for (const [a, o] of all) a.owner = o;
};
/** Scotland storms an English Durham, with the end of the battle settled. */
const stormed = (win: boolean, d = start()) => {
  const a = led(d, "henry");
  d.cities.northumbria.owner = "england";
  const h = led(d, "espec");
  h.at = "northumbria";
  d.armies = d.armies.filter((x) => x === a || x === h);
  a.at = "lothian";
  a.acted = false;
  march(d, "scotland", a.id, "northumbria");
  const j: Journey = autoBattle(begin(fightJourney(d)));
  j.battle!.outcome = win ? "win" : "loss";
  finish(d, j);
  return d;
};

describe("sieges, prisoners and the news: the rules", () => {
  it("R-414: a siege is counted in full, and its news gives the men on each side", () => {
    const d = start(), a = led(d, "aumale"); d.cities.mercia.owner = "scotland"; fill(d, a, 5); besiege(d, "england", a.id, "mercia");
    for (let i = 0; i < 5; i++) { alone(d); for (const u of a.companies) u.men = 100; }
    const s = d.cities.mercia.siege!;
    expect(s.turns).toBe(3);
    expect(camping(s)).toBeGreaterThanOrEqual(5);
    expect(d.news.find((n) => n.title === "You are besieging Chester")!.text).toMatch(/^\d+ of theirs left, \d+ of yours\. It won't get any weaker\.$/);
    delete s.all; expect(camping(s)).toBe(3);
  });
  it("R-415: a realm thrown out of its last city is finished, and its prisoners stay where they are", () => {
    const d = start();
    for (const p of citiesOf(d, "scotland")) if (p !== "alba") d.cities[p].owner = "free";
    Object.assign(d.cities.alba, { unrest: 99, tax: 2, held: 1 });
    const l = d.armies.filter((a) => a.owner === "scotland");
    for (const a of l) a.at = "lothian";
    const h = generals(l[0].companies)[0], mine = generals(l[1].companies)[0];
    l[1].companies = l[1].companies.filter((u) => u.type !== mine);
    Object.assign(d.lords[mine], { state: "captive", holder: "england" });
    d.todo = ["close"];
    const seen = d.cities.alba;
    seen.unrest = 100;
    seen.raised = 20;
    run(d);
    for (const a of d.armies) expect(citiesOf(d, a.owner as RealmId).length === 0 && a.owner === "scotland").toBe(false);
    expect(citiesOf(d, "scotland")).toHaveLength(0);
    expect(d.news.some((n) => n.title === "Scotland is finished")).toBe(true);
    expect(d.lords[mine]).toMatchObject({ state: "captive", holder: "england" });
    expect(d.lords[h].state).toBe("court");
  });
  it("R-416: the second season of a siege is reckoned with its own weather and goods", () => {
    const d = start(), a = led(d, "aumale");
    d.cities.mercia.owner = "scotland";
    expect(d.turn % 2).toBe(0);
    const next = campLoss(d, a, "mercia");
    expect(next).toBeGreaterThan(siegeLoss(d, a));
    fill(d, a, 5); besiege(d, "england", a.id, "mercia"); d.turn++; expect(siegeLoss(d, a)).toBeCloseTo(next);
  });
  it("R-417: a general who swears to their captor is news", () => {
    const d = start();
    let told = 0;
    for (let i = 0; i < 40; i++) {
      Object.assign(d.lords.ypres, { owner: "england", state: "captive", holder: "scotland", askedOn: -1, since: -20 });
      delete d.lords.ypres.refused;
      d.news = [];
      const yes = askOath(d, "scotland", "ypres");
      expect(d.news.some((n) => n.title === "William of Ypres now serves Scotland")).toBe(yes);
      told += +yes;
    }
    expect(told).toBeGreaterThan(0);
  });
  it("R-418: a city saved twice and then lost is one story, and names nobody its shield", () => {
    const d = stormed(true);
    expect(d.lords.espec.kept).toBe("northumbria");
    expect(d.news.some((n) => /Shield of Durham/.test(n.title))).toBe(true);
    d.news.push({ title: "Durham is saved", text: "Scotland falls back." });
    const a = d.armies.find((x) => x.owner === "scotland") ?? (d.armies.push({
      id: d.nextId++,
      owner: "scotland",
      at: "lothian",
      acted: false,
      companies: []
    }), d.armies.at(-1)!);
    fill(d, a, 8);
    a.at = "lothian";
    a.acted = false;
    march(d, "scotland", a.id, "northumbria");
    const j = autoBattle(begin(fightJourney(d)));
    j.battle!.outcome = "loss";
    finish(d, j);
    expect(d.cities.northumbria.owner).toBe("scotland");
    expect(d.news.some((n) => /is saved|Shield of/.test(n.title))).toBe(false);
    expect(d.lords.espec.kept).toBeUndefined();
    expect(d.news.find((n) => /^Durham falls/.test(n.title))!.text).toMatch(/^Two attacks were beaten off, and the third took it/);
  });
  it("R-419: a thin army is told of once", () => {
    const d = start(), a = led(d, "aumale"), told = () => d.news.some((n) => /thin$/.test(n.title));
    for (const u of a.companies) u.men = 20;
    alone(d);
    expect(told()).toBe(true);
    alone(d);
    expect(told()).toBe(false);
    for (const u of a.companies) u.men = 100; alone(d); for (const u of a.companies) u.men = 20; alone(d); expect(told()).toBe(true);
  });
  it("R-420: nobody joins a realm they wouldn't swear to, whoever is playing", () => {
    for (const you of REALM_IDS) {
      const d = newCampaign(9, you);
      for (let t = 0; t < 12; t++) {
        alone(d);
        d.over = null;
        for (const h of ["matilda", "mabel"] as const) {
          const l = d.lords[h];
          if (l.state !== "away") expect(h === "matilda" ? "england" : d.lords.gloucester.owner).toBe(l.owner);
        }
      }
    }
    const d = start();
    for (const p of citiesOf(d, "england")) d.cities[p].owner = "scotland";
    expect(takers(d, "matilda")).toEqual([]);
    expect(HOUSE_IDS.every((h) => Array.isArray(takers(d, h)))).toBe(true);
  });
  it("R-250: a trading partner next door is no alarm", () => {
    const d = start();
    d.cities.northumbria.owner = "england";
    d.armies = d.armies.filter((a) => a.at !== "northumbria");
    led(d, "henry").at = "lothian";
    expect(exposed(d)).toContain("northumbria");
    d.trade = [];
    try { sign(d, "england", "scotland"); } catch { d.trade.push("england+scotland"); }
    expect(exposed(d)).not.toContain("northumbria");
  });
  it("R-343: the beaten make for a city that isn't besieged, if there is one", () => {
    const d = start();
    for (const p of ["northumbria", "mercia"] as const) d.cities[p].owner = "england";
    const first = fleeTo(d, "york", "england")!;
    d.cities[first].siege = { army: led(d, "henry").id, turns: 1, on: 0 };
    expect(fleeTo(d, "york", "england")).not.toBe(first);
  });
  it("R-273: with two companies left, the warning comes when the rule could end it", () => {
    const at = (col: number) => ({ type: "spearmen" as const, row: 0 as const, col }),
      b = createBattle([0, 1, 2, 3].map(at), [0, 1, 2, 3].map(at), { ford: false, rain: false }, 3),
      mine = b.units.filter((u) => u.side === "player");
    mine[0].gone = mine[1].gone = "fallen";
    for (const u of mine.slice(2)) u.troops = 110;
    expect(brink(b, "player")).toBe(true);
  });
});

describe("sieges, prisoners and the news: the screens", () => {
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
  const open = (d: Campaign) => {
    root = document.createElement("div");
    document.body.append(root);
    saveCampaign(store(), { campaign: d, battle: null });
    play(root, store());
    hit("[data-do=resume]");
  };
  beforeEach(() => { saved = new Map(); vi.useFakeTimers(); vi.stubGlobal("matchMedia", () => ({ matches: true })); });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); document.body.replaceChildren(); });
  it("R-416: the attack page tells what comes after", () => {
    const d = start(), a = led(d, "aumale");
    d.cities.mercia.owner = "scotland";
    led(d, "henry").at = "cumbria";
    fill(d, a, 5);
    open(d);
    hit(`g[data-army="${a.id}"]`);
    hit("g[data-at=mercia]");
    expect(side()).toMatch(/Unrest there starts at \d+/);
    expect(side()).toMatch(/Next door .*\d+ at Carlisle/);
    expect(side()).toMatch(/No trade with Scotland for 4 seasons/);
    expect(side()).toMatch(/you 7% this season and \d+% next/);
  });
  it("R-421: the journal counts the provinces held today", () => {
    const d = start();
    d.cities.mercia.owner = "england";
    const n = citiesOf(d, "england").length;
    open(d);
    hit("[data-go=realm]");
    hit("[data-go=journal]");
    expect(root.querySelector(".tally")!.getAttribute("aria-label")).toMatch(new RegExp(`England ${n}\\b`));
  });
  it("R-422, R-423: a chosen army leaves owners their colours, and tags shrink to pictures upright", () => {
    const css = readFileSync("src/style.css", "utf8"),
      d = start(),
      draw = (army: number | null) => map({
        cities: Object.fromEntries(Object.entries(d.cities).map(([p, x]) => [p, {
          owner: x.owner,
          fort: x.fort,
          mood: "Calm",
          siege: null,
          folk: 0
        }])) as never,
        tokens: [],
        chosen: null,
        army,
        reach: ["york"],
        winter: false,
        goods: [],
        trade: [["york", "mercia"]]
      });
    expect(css.match(/\.land\.can path:first-child \{([^}]*)\}/)![1]).not.toMatch(/fill/);
    expect(draw(null)).toMatch(/#f2b632" stroke-width="5"/);
    expect(draw(1)).not.toMatch(/#f2b632" stroke-width="5"/);
    expect(css).toMatch(/\.battle \.tags \.tag \{ font-size: 0;/); expect(armiesAt(d, "york", "england").length).toBeGreaterThan(0);
  });
});
