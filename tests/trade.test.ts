// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import {
  autoFight, balance, besiege, buyTruce, citiesOf, endTurn, equipCost, feastCost, income, jobs, march, militia, newCampaign, order,
  refillPrice, run, siegeLoss, trucePrice, truceLeft, unrestCauses, wage, wagesOf, type Campaign
} from "../src/core/campaign";
import { rival } from "../src/core/rivals";
import {
  betray, brokeUntil, cutBy, deal, endTrade, goodsOf, has, holdings, leagueBar, missing, partedFor, peace, review, road, shunned,
  sign, source, stakes, swear, sworn, tolls, tradeBar, trading, wares
} from "../src/core/trade";
import {
  ANGER, BIG, FAITHLESS, GOODS, HOUSE_IDS, PARTED, PROVINCE_IDS, REALM_IDS, TOLL, remote, type ProvinceId, type RealmId
} from "../src/data/realm";
import { KEY, loadCampaign, saveCampaign } from "../src/storage";
import { play } from "../src/ui/campaign";

const start = (you: RealmId = "england", seed = 5) => newCampaign(seed, you);
const led = (c: Campaign, who: string) => c.armies.find((a) => a.companies.some((u) => u.type === who))!;
const give = (d: Campaign, r: RealmId, ...l: ProvinceId[]) => { for (const p of l) d.cities[p].owner = r; };
/** England with seven provinces, Scotland with two, the Angevins with two. */
const lopsided = (you: RealmId = "scotland") => {
  const d = start(you);
  give(d, "england", "cumbria", "mercia", "gwynedd", "wessex");
  return d;
};

const five = (d: ReturnType<typeof newCampaign>, a: ReturnType<typeof newCampaign>["armies"][number]) => {
  while (a.companies.length < 5) a.companies.push({ id: d.nextId++, type: "menatarms", men: 100, arms: 0, armour: 0 });
  return a;
};
describe("goods", () => {
  it("R-310: every province has a good of its own, and each does what it says", () => {
    expect(new Set(PROVINCE_IDS.map((p) => GOODS[p].name)).size).toBe(PROVINCE_IDS.length);
    expect(new Set(PROVINCE_IDS.map((p) => GOODS[p].text)).size).toBe(PROVINCE_IDS.length);
    // Each effect, with the good and without it: only the city's owner changes.
    const both = (p: ProvinceId, f: (c: Campaign) => number) => {
      const w = start(), o = start();
      for (const d of [w, o]) {
        for (const q of PROVINCE_IDS) d.cities[q].owner = "scotland";
        give(d, "england", "york", "london");
        d.cities.london.buildings.push("smithy", "church");
        d.cities.london.dev = 4;
      }
      w.cities[p].owner = "england";
      o.cities[p].owner = "scotland";
      return [f(w), f(o)];
    };
    const cost = (kind: string, what?: string) => (c: Campaign) => jobs(c, "london").find((j) => j.kind === kind && j.what === what)!.cost,
      man = { id: 1, type: "archers" as const, men: 50, arms: 0 as const, armour: 0 as const };
    let [a, b] = both("alba", (c) => refillPrice(c, "england", man).cost); expect(a / b).toBeCloseTo(0.5, 1);
    [a, b] = both("northumbria", cost("fortify")); expect(a).toBe(5 * Math.round(b * 0.65 / 5));
    [a, b] = both("gwynedd", cost("build", "yard")); expect(a).toBe(5 * Math.round(b * 0.6 / 5));
    [a, b] = both("devon", cost("study", "clerks")); expect(a).toBe(5 * Math.round(b * 0.5 / 5));
    [a, b] = both("severn", (c) => equipCost(c, "england", man, "armour")!); expect(a).toBe(5 * Math.round(b * 0.75 / 5));
    [a, b] = both("cumbria", (c) => tolls(c, "england")); expect([a, b]).toEqual([15, 0]);
    [a, b] = both("york", (c) => income(c, "london")); expect(a / b).toBeCloseTo(1.06, 1);
    [a, b] = both("wessex", (c) => unrestCauses(c, "york").find(([w]) => /Grain/.test(w))?.[1] ?? 0); expect([a, b]).toEqual([-3, 0]);
    [a, b] = both("mercia", (c) => siegeLoss(c, led(c, "aumale"))); expect(a / b).toBeCloseTo(2 / 3);
    const c = start(), dear = start();
    give(dear, "scotland", "london");
    expect(feastCost(c, "york") / feastCost(dear, "york")).toBeCloseTo(2 / 3, 0);
    const grown = (fish: boolean) => {
      const d = start("england");
      d.armies = [];
      give(d, "england", "lothian");
      if (!fish) d.cities.lothian.unrest = 90;
      d.cities.york.pop = 15;
      endTurn(d);
      return d.cities.york.pop;
    };
    expect(grown(true)).toBeGreaterThan(grown(false));
  });
  it("R-335: the more remote the province, the stronger its good", () => {
    const at = (n: number) => PROVINCE_IDS.filter((p) => remote(p) === n).sort();
    expect(at(2)).toEqual(["alba", "devon", "gwynedd"]);
    expect(at(1)).toEqual(["lothian", "northumbria", "wessex"]);
    // Goods that make something cheaper can be compared: far off beats the edge, and the edge beats the middle.
    const off = (n: number, l: ProvinceId[]) => l.filter((p) => remote(p) === n).map((p) => GOODS[p].by),
      price: ProvinceId[] = ["alba", "devon", "gwynedd", "northumbria", "severn"];
    expect(Math.min(...off(2, price))).toBeGreaterThan(Math.max(...off(1, price)));
    expect(Math.min(...off(1, price))).toBeGreaterThan(Math.max(...off(0, price)));
  });
  it("R-336: tin goes on earning when every craft is known", () => {
    const d = start("anjou");
    d.crafts.anjou = ["clerks", "mail", "engines"] as never;
    const was = tolls(d, "anjou");
    d.cities.devon.unrest = 90;
    expect(was - tolls(d, "anjou")).toBe(GOODS.devon.pays!);
  });
  it("R-311: a siege or a riot shuts a city's good off, even from its own realm", () => {
    const d = start(); expect(source(d, "england", "york")).toBe("own");
    d.cities.york.unrest = 80; expect(has(d, "england", "york")).toBe(false); d.cities.york.unrest = 0;
    d.cities.york.siege = { army: 1, turns: 1, on: 0 }; expect(has(d, "england", "york")).toBe(false);
  });
  it("R-312, R-314: an independent city sells next door, and what is bought there isn't passed on", () => {
    const d = start("scotland");
    expect(has(d, "scotland", "mercia")).toBe(false);
    expect(source(d, "england", "mercia")).toBe("near");
    expect(source(d, "anjou", "wessex")).toBe("near");
    expect(has(d, "england", "wessex")).toBe(false);
    sign(d, "scotland", "england");
    expect(has(d, "scotland", "mercia")).toBe(false);
    expect(goodsOf(d, "england").filter((g) => g.p === "mercia")).toHaveLength(1);
    d.cities.mercia.siege = { army: 1, turns: 1, on: 0 }; expect(has(d, "england", "mercia")).toBe(false);
  });
});

describe("trade", () => {
  it("R-313: goods flow both ways by road, with silver, until somebody holds the land between", () => {
    const d = start("scotland"), before = balance(d, "scotland"); expect(has(d, "scotland", "severn")).toBe(false);
    sign(d, "scotland", "anjou");
    expect(source(d, "scotland", "severn")).toBe("anjou");
    expect(source(d, "anjou", "alba")).toBe("scotland");
    expect(road(d, "severn", "scotland", "anjou")).toEqual(["severn", "mercia", "cumbria", "lothian", "alba"]);
    expect(balance(d, "scotland")).toBe(before + 2 * TOLL + GOODS.devon.pays!);
    const silver = d.silver.scotland, due = balance(d, "scotland");
    d.armies = d.armies.filter((a) => a.owner === "scotland");
    const after = order(d, (x) => { x.todo = ["close"]; x.news = []; run(x); });
    expect(after.silver.scotland).toBe(silver + due);
    give(d, "england", "mercia");
    expect(has(d, "scotland", "severn")).toBe(false);
    expect(cutBy(d, "severn", "scotland", "anjou")).toBe("England holds the road");
    expect(trading(d, "scotland", "anjou")).toBe(true);
    give(d, "scotland", "mercia");
    expect(has(d, "scotland", "severn")).toBe(true);
    d.cities.mercia.unrest = 80;
    expect(has(d, "scotland", "severn")).toBe(false);
    expect(cutBy(d, "severn", "scotland", "anjou")).toBe("Chester is in riot");
    d.cities.lothian.siege = { army: 1, turns: 1, on: 0 };
    expect(cutBy(d, "severn", "scotland", "anjou")).toBe("Chester is in riot");
    d.cities.mercia.unrest = 0;
    expect(cutBy(d, "severn", "scotland", "anjou")).toBe("Edinburgh is besieged");
    d.cities.severn.siege = { army: 1, turns: 1, on: 0 }; expect(cutBy(d, "severn", "scotland", "anjou")).toBe("Bristol is besieged");
  });
  it("R-313: the smaller partner gains more goods", () => {
    const d = start("anjou");
    expect(wares(d, "anjou", "england").filter((w) => w.road).length).toBeGreaterThan(wares(d, "england", "anjou").filter((w) => w.road).length);
  });
  it("R-326: one partner at a time, and none in the middle of a siege or just after a city is taken", () => {
    const d = start("england");
    sign(d, "england", "scotland");
    expect(tradeBar(d, "england", "anjou")).toBe("You trade with Scotland. One partner at a time.");
    expect(tradeBar(d, "anjou", "scotland")).toBe("They trade with England. One partner at a time.");
    const e = start("england");
    Object.assign(led(e, "henry"), { base: "lothian", at: "york" });
    e.cities.york.siege = { army: led(e, "henry").id, turns: 1, on: 0 };
    expect(tradeBar(e, "england", "scotland")).toBe("Not during the siege of York.");
    expect(tradeBar(e, "scotland", "england")).toMatch(/siege of York/);
    expect(tradeBar(e, "england", "anjou")).toBeNull();
    const f = start("scotland");
    f.cities.northumbria.dev = 1;
    f.armies = f.armies.filter((a) => a.owner === "scotland" || a.at !== "northumbria");
    for (const a of f.armies) if (a.at === "lothian")
      for (let i = 0; i < 6; i++) a.companies.push({ id: f.nextId++, type: "menatarms", men: 100, arms: 2, armour: 2 });
    march(f, "scotland", f.armies.find((a) => a.at === "lothian" && a.owner === "scotland")!.id, "northumbria");
    autoFight(f);
    expect(f.cities.northumbria.owner).toBe("scotland");
    expect(partedFor(f, "scotland", "england")).toBe(PARTED);
    expect(tradeBar(f, "scotland", "england")).toMatch(/Not until summer 1140/);
  });
  it("R-328: a truce at the gates costs double, and one realm won't sell to a sworn enemy", () => {
    const d = start("england");
    d.silver.england = 900;
    const price = trucePrice(d, "england", "scotland");
    Object.assign(led(d, "henry"), { base: "lothian", at: "york" });
    d.cities.york.siege = { army: led(d, "henry").id, turns: 1, on: 0 };
    expect(trucePrice(d, "england", "scotland")).toBeGreaterThan(1.8 * price);
    buyTruce(d, "england", "scotland");
    expect(d.cities.york.siege).toBeNull();
    const e = lopsided("england");
    swear(e, "scotland", "anjou");
    e.silver.england = 5000;
    for (const k of ["mercia", "cumbria"] as const) e.cities[k].owner = "free";
    expect(() => buyTruce(e, "england", "scotland")).toThrow(/sworn to fight you/);
  });
  it("R-327: the price of an attack is known before it is made", () => {
    const d = start("scotland");
    sign(d, "scotland", "england");
    const s = stakes(d, "scotland", "northumbria", true),
      e = order(d, (x) => besiege(x, "scotland", five(x, led(x, "henry")).id, "northumbria"));
    expect(s.lost.length).toBeGreaterThan(0);
    expect(s.lost.every((p) => has(d, "scotland", p) && !has(e, "scotland", p))).toBe(true);
    expect(s.silver).toBe(tolls(d, "scotland") - tolls(e, "scotland"));
    const f = start("england");
    give(f, "england", "mercia", "wessex");
    const six = stakes(f, "england", "gwynedd");
    expect(six.shun).toBeGreaterThan(0);
    const own = citiesOf(f, "england"), was = own.reduce((n, p) => n + income(f, p), 0);
    f.cities.gwynedd.owner = "england";
    expect(was - own.reduce((n, p) => n + income(f, p), 0)).toBe(six.shun);
  });
  it("R-320: goods that stop coming are news, with the reason and the silver", () => {
    const d = start("scotland");
    sign(d, "scotland", "anjou");
    const was = holdings(d);
    d.news = [];
    missing(d, was);
    expect(d.news).toHaveLength(0);
    d.cities.mercia.siege = { army: 1, turns: 1, on: 0 };
    missing(d, was);
    expect(d.news).toHaveLength(1);
    expect(d.news[0].title).toBe("No more iron and tin");
    expect(d.news[0].text).toBe("Chester is besieged. −30 silver a turn.");
    const own = structuredClone(d);
    own.cities.mercia.siege = null;
    const had = holdings(own);
    own.cities.cumbria.siege = { army: 1, turns: 1, on: 0 };
    own.news = [{ title: "Carlisle is besieged", text: "Camped.", big: true }];
    missing(own, had);
    expect(own.news[0].text).toBe("Camped, so no silver ore gets out.");
    expect(own.news.some((n) => /silver ore/.test(n.title))).toBe(false);
    const cut = holdings(d);
    d.news = [];
    d.cities.mercia.siege = null;
    missing(d, cut);
    expect(d.news[0].title).toBe("Iron and tin reach you now");
    expect(d.news[0].text).toBe("+30 silver a turn.");
  });
  it("R-310: iron makes good arms cheaper to keep", () => {
    const d = start("anjou"),
      a = d.armies.find((k) => k.owner === "anjou")!,
      u = a.companies.find((k) => wage(k) > 0 && !HOUSE_IDS.includes(k.type as never))!;
    u.arms = 2;
    u.armour = 1;
    const cheap = wagesOf(d, "anjou");
    d.cities.severn.unrest = 80;
    expect(wagesOf(d, "anjou")).toBe(cheap + 3);
  });
  it("R-315: nobody trades with a realm that has grown too big", () => {
    const d = start("england");
    sign(d, "england", "scotland");
    give(d, "england", "mercia", "wessex");
    review(d);
    expect(d.trade).toHaveLength(1);
    give(d, "england", "gwynedd");
    expect(citiesOf(d, "england")).toHaveLength(BIG);
    d.news = [];
    review(d);
    expect(d.trade).toHaveLength(0);
    expect(d.news.at(-1)!.title).toMatch(/Trade with Scotland ends/);
    expect(tradeBar(d, "england", "scotland")).toMatch(/Nobody trades/);
    expect(() => sign(d, "scotland", "england")).toThrow(/6 provinces/);
  });
  it("R-316: attacking a partner breaks every agreement, and is remembered; ending one openly isn't", () => {
    const d = start("scotland"); sign(d, "scotland", "england"); d.news = []; const calm = d.cities.alba.unrest;
    const e = order(d, (x) => march(x, "scotland", led(x, "henry").id, "northumbria"));
    expect(e.trade).toHaveLength(0);
    expect(brokeUntil(e, "scotland")).toBe(FAITHLESS);
    expect(tradeBar(e, "scotland", "anjou")).toMatch(/Not until summer 1142: you attacked a partner/);
    expect(e.cities.alba.unrest).toBe(calm + ANGER);
    expect(() => buyTruce(e, "scotland", "anjou")).toThrow(/worth nothing until summer 1142/);
    const later = order(e, (x) => { x.turn += FAITHLESS; });
    expect(tradeBar(later, "scotland", "england")).toBeNull();
    expect(tradeBar(e, "anjou", "scotland")).toMatch(/Nobody trades with them/);
    const s = order(d, (x) => besiege(x, "scotland", five(x, led(x, "henry")).id, "northumbria")); expect(s.trade).toHaveLength(0);
    const f = order(d, (x) => endTrade(x, "scotland", "england"));
    expect(brokeUntil(f, "scotland")).toBe(0);
    expect(f.trade).toHaveLength(0);
    expect(f.cities.alba.unrest).toBe(calm);
    expect(() => order(f, (x) => march(x, "scotland", led(x, "henry").id, "northumbria"))).toThrow(/truce/);
    f.turn++;
    expect(peace(f, "scotland", "england")).toBe(false);
    expect(tradeBar(f, "scotland", "england")).toMatch(/Not until summer 1140/);
    f.turn += PARTED - 1;
    expect(tradeBar(f, "scotland", "england")).toBeNull();
    const g = order(d, (x) => march(x, "scotland", led(x, "fergus").id, "lothian")); expect(g.trade).toHaveLength(1);
    const h = order(d, (x) => { x.you = "england"; betray(x, "scotland", "england"); });
    expect(h.news.at(-1)!.title).toMatch(/Scotland breaks/);
  });
});

describe("leagues", () => {
  it("R-317: the other two unite against a big realm, and part when it shrinks", () => {
    const d = lopsided();
    expect(leagueBar(start(), "scotland", "anjou")).toMatch(/Only against/);
    expect(leagueBar(d, "scotland", "england")).not.toBeNull();
    const slim = income(order(d, (x) => { x.cities.mercia.owner = x.cities.cumbria.owner = "free"; }), "london"),
      poor = income(d, "london"),
      folk = militia(d, "alba").length,
      theirs = militia(d, "york").length;
    swear(d, "scotland", "anjou");
    expect(d.league).toBe("england");
    expect(sworn(d, "scotland", "anjou")).toBe(true);
    expect(trading(d, "anjou", "scotland")).toBe(true);
    expect(sworn(d, "scotland", "england")).toBe(false);
    expect(poor / slim).toBeCloseTo(0.7, 1);
    expect(income(d, "london")).toBe(poor);
    expect(militia(d, "alba")).toHaveLength(folk + 1);
    expect(militia(d, "york")).toHaveLength(theirs);
    give(d, "scotland", "cumbria", "mercia");
    d.armies.push({ ...structuredClone(led(d, "henry")), id: 900, at: "mercia" });
    expect(() => march(d, "scotland", 900, "severn")).toThrow(/same league/);
    d.news = [];
    review(d);
    expect(d.league).toBeNull();
    expect(truceLeft(d, "scotland", "anjou")).toBe(2);
    expect(d.news.at(-1)!.title).toMatch(/league against England is over/);
  });
  it("R-325: merchants stay away from a big realm while it has any rival left", () => {
    const d = lopsided("england");
    expect(shunned(d, "england")).toBe(true);
    swear(d, "scotland", "anjou");
    give(d, "england", "severn", "devon");
    d.news = [];
    review(d);
    expect(d.league).toBeNull();
    expect(shunned(d, "england")).toBe(true);
    expect(d.news.at(-1)!.text).toMatch(/Scotland stands alone now.*stay away/);
    expect(d.news.at(-1)!.text).not.toMatch(/each other/);
    give(d, "england", "alba", "lothian"); expect(shunned(d, "england")).toBe(false); expect(shunned(start(), "england")).toBe(false);
  });
  it("R-317: a league is sworn one season and marches the next, and is never news twice at once", () => {
    for (let s = 1; s <= 12; s++) {
      const d = lopsided("england");
      d.seed = d.rng = s;
      d.armies = d.armies.filter((a) => a.owner !== "england");
      for (const a of d.armies) for (let i = 0; i < 3; i++) a.companies.push({
        id: d.nextId++,
        type: "menatarms",
        men: 100,
        arms: 1,
        armour: 1
      });
      swear(d, "scotland", "anjou");
      d.turn = d.swore!;
      const now = structuredClone(d);
      while (rival(now, "scotland")) expect(now.fight).toBeNull();
      expect(PROVINCE_IDS.some((p) => now.cities[p].siege)).toBe(false);
      const next = structuredClone(d);
      next.turn++;
      let hit = false;
      while (!hit && rival(next, "scotland")) hit = !!next.fight;
      expect(hit).toBe(true);
    }
    const e = lopsided("england");
    e.news = [];
    swear(e, "scotland", "anjou");
    give(e, "free" as RealmId, "mercia", "gwynedd");
    review(e);
    expect(e.news.map((n) => n.title)).toEqual(["The league against you is over"]);
  });
  it("R-329: rivals want better odds before finishing a realm that is nearly gone", () => {
    /* `guard`: somebody stays at home, so the march leaves nothing open. */
    const tries = (few: boolean, more: number, guard = false) => {
      let n = 0;
      for (let s = 1; s <= 60; s++) {
        const d = start("england", s);
        d.askedYou = { scotland: 0, anjou: 0 };
        d.truce["england+scotland"] = 9;
        give(d, "anjou", "northumbria");
        d.cities.severn.owner = few ? "free" : "anjou";
        for (const a of d.armies) if (a.owner === "scotland" && a.at === "lothian")
          for (let i = 0; i < more; i++) a.companies.push({ id: d.nextId++, type: "menatarms", men: 100, arms: 0, armour: 0 });
        if (guard)
          d.armies.push({
            id: d.nextId++,
            owner: "scotland",
            at: "lothian",
            acted: true,
            companies: Array.from({ length: 6 }, () => ({
              id: d.nextId++,
              type: "menatarms" as const,
              men: 100,
              arms: 0 as const,
              armour: 0 as const
            }))
          });
        d.cities.cumbria.owner = "scotland";
        while (!d.fight && rival(d, "scotland"));
        n += +(d.fight?.at === "northumbria" || d.cities.northumbria.siege !== null);
      }
      return n;
    };
    expect(tries(true, 3)).toBeLessThan(tries(false, 3) / 2); expect(tries(true, 3, true)).toBeGreaterThan(30);
  });
  it("R-317: a league lifts sieges between its members, and tells the big realm", () => {
    const d = lopsided("england");
    give(d, "scotland", "mercia");
    d.cities.gwynedd.owner = "england";
    const a = led(d, "gloucester");
    Object.assign(a, { base: a.at, at: "mercia" });
    d.cities.mercia.siege = { army: a.id, turns: 1, on: 0 };
    d.news = [];
    swear(d, "scotland", "anjou");
    expect(d.cities.mercia.siege).toBeNull();
    expect(d.news.at(-1)!.title).toMatch(/against you/);
  });
  it("R-318: rivals sign with each other, and only ask the player", () => {
    const d = start("england");
    deal(d, "scotland", () => 0);
    expect(d.trade).toEqual(["anjou+scotland"]);
    expect(d.offers).toEqual([{ from: "scotland", kind: "trade" }]);
    deal(d, "scotland", () => 0);
    expect(d.offers).toHaveLength(1);
    const e = lopsided("scotland");
    deal(e, "anjou", () => 0);
    expect(e.league).toBeNull();
    expect(e.offers).toEqual([{ from: "anjou", kind: "league" }]);
    const f = lopsided("england"); deal(f, "scotland", () => 0); expect(f.league).toBe("england"); expect(f.offers).toHaveLength(0);
    give(e, "scotland", "cumbria", "mercia"); review(e); expect(e.offers).toHaveLength(0);
    const g = start("england");
    g.offers = [{ from: "scotland", kind: "trade" }];
    g.askedYou.scotland = 0;
    g.askedYou.anjou = 0;
    endTurn(g);
    expect(g.offers).toHaveLength(0);
  });
  it("R-324: a rival warns its partner a season before it marches", () => {
    let told = 0;
    for (let s = 1; s <= 30; s++) {
      const d = start("scotland", s);
      d.turn = 4;
      d.trade = ["england+scotland"];
      d.dealt["england+scotland"] = 0;
      d.askedYou = { england: 4, anjou: 4 };
      d.armies = d.armies.filter((a) => a.owner !== "scotland");
      give(d, "england", "mercia");
      for (const a of d.armies) if (a.owner === "england")
        for (let i = 0; i < 4; i++) a.companies.push({ id: d.nextId++, type: "menatarms", men: 100, arms: 1, armour: 1 });
      const young = structuredClone(d);
      young.dealt["england+scotland"] = 3;
      endTurn(young);
      expect(young.fight?.side ?? null).toBeNull();
      expect(young.trade).toContain("england+scotland");
      endTurn(d);
      expect(d.fight).toBeNull();
      expect(citiesOf(d, "scotland")).toHaveLength(3);
      if (d.trade.includes("england+scotland")) continue;
      told++;
      expect(brokeUntil(d, "england")).toBe(0);
      expect(d.news.some((n) => /England ends the trade/.test(n.title) && /no army/.test(n.text))).toBe(true);
      expect(d.news.some((n) => /truce with England is over/.test(n.title))).toBe(false);
      expect(peace(d, "england", "scotland")).toBe(false);
    }
    expect(told).toBeGreaterThan(5);
  });
  it("R-318: whole campaigns keep to the rules", () => {
    let trade = 0, league = 0;
    for (let s = 1; s <= 6; s++) {
      const d = newCampaign(s, REALM_IDS[s % 3]); d.crowned = true;
      while (!d.over
        && d.turn < 40) {
        while (!d.over && rival(d, d.you)) while (d.fight) autoFight(d);
        if (d.over) break;
        endTurn(d);
        while (d.fight && !d.over) { autoFight(d); run(d); }
        expect(Object.keys(d.broke)).toHaveLength(0); if (d.over) break; trade += +!!d.trade.length; league += +!!d.league;
        for (const k of d.trade) for (const r of k.split("+") as RealmId[]) {
          expect(citiesOf(d, r).length).toBeLessThan(BIG);
          expect(citiesOf(d, r).length).toBeGreaterThan(0);
        }
        if (d.league) expect(citiesOf(d, d.league).length).toBeGreaterThanOrEqual(BIG);
      }
    }
    expect(trade).toBeGreaterThan(20); expect(league).toBeGreaterThan(5);
  });
  it("R-323: a campaign from before there was trade goes on", () => {
    const box = new Map<string, string>(),
      store = { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v) },
      d = start() as Partial<Campaign>;
    for (const k of ["trade", "dealt", "league", "broke", "offers", "askedYou"] as const) delete d[k];
    box.set(`${KEY}-campaign`, JSON.stringify({ campaign: d, battle: null }));
    const c = loadCampaign(store)!.campaign;
    expect(c).toMatchObject({ trade: [], league: null, broke: {}, offers: [] });
    endTurn(c);
  });
});

describe("on the screen", () => {
  let root: HTMLElement;
  const box = new Map<string, string>(),
    store = { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v) };
  const tap = (q: string) => {
    const el = root.querySelector(q);
    if (!el) throw new Error(`nothing at ${q}`);
    el.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  },
    side = () => root.querySelector("aside")!.textContent!,
    now = () => loadCampaign(store)!.campaign;
  const open = (d: Campaign) => {
    box.clear();
    saveCampaign(store, { campaign: d, battle: null });
    root = document.createElement("div");
    document.body.replaceChildren(root);
    play(root, store);
    tap("[data-do=resume]");
  };
  beforeEach(() => { box.clear(); });
  it("R-319, R-320: goods on the map and pages, both sides of a trade, and the roads it takes", () => {
    open(start("scotland"));
    expect(root.querySelectorAll(".ware")).toHaveLength(11);
    expect(root.querySelectorAll(".ware.lacking")).toHaveLength(8);
    expect(root.querySelectorAll(".wagons path")).toHaveLength(0);
    tap("[data-go=realm]");
    expect(side()).toContain("Herring");
    expect(side()).toContain("3 of 11");
    expect(side()).toContain("Chester, independent");
    tap("[data-with=anjou]");
    expect(side()).toMatch(/They'd send you.*\+20 silver/s);
    expect(side()).toContain("Iron");
    expect(side()).toMatch(/They'd get/);
    tap("[data-trade=anjou]");
    expect(now().trade).toEqual(["anjou+scotland"]);
    expect(root.querySelectorAll(".wagons path").length).toBeGreaterThan(0);
    expect(root.querySelectorAll(".ware.lacking")).toHaveLength(6);
    expect(side()).toContain("You trade");
    tap("[data-sure=end-trade]"); expect(now().trade).toHaveLength(1); tap("[data-do=end-trade]"); expect(now().trade).toHaveLength(0);
    const d = start("scotland");
    sign(d, "scotland", "anjou");
    give(d, "england", "mercia");
    open(d);
    tap("[data-go=realm]");
    tap("[data-with=anjou]");
    expect(side()).toContain("Nothing gets through: England holds the road");
    tap("[data-at=severn]");
    expect(side()).toContain("England holds the road");
    expect(side()).toContain("Arms and armour cost 25% less");
  });
  it("R-318: an offer is in the news, and is only signed with a tap", () => {
    const d = lopsided("scotland");
    d.turn = 3;
    d.offers = [{ from: "anjou", kind: "league" }];
    open(d);
    expect(side()).toMatch(/The Angevins offer a league/);
    expect(now().league).toBeNull();
    tap("[data-accept=anjou]");
    expect(now().league).toBe("england");
    expect(now().offers).toHaveLength(0);
    expect(side()).toMatch(/sworn against England/);
    const e = start("scotland");
    e.turn = 3;
    e.offers = [{ from: "england", kind: "trade" }];
    open(e);
    expect(side()).toMatch(/England wants to trade/);
    tap("[data-accept=england]");
    expect(now().trade).toEqual(["england+scotland"]);
  });
  it("R-316, R-321: the attack page names the good to be won, and the word to be broken", () => {
    const d = start("scotland");
    sign(d, "scotland", "england");
    d.turn = 0;
    d.trade = [];
    const a = led(d, "henry");
    open(d);
    tap(`[data-army="${a.id}"]`);
    tap(".land[data-at=northumbria]");
    expect(side()).toContain("Wins you lead");
    expect(side()).not.toContain("Breaks your trade");
    d.trade = ["england+scotland"];
    open(d);
    tap(`[data-army="${a.id}"]`);
    tap(".land[data-at=northumbria]");
    expect(side()).toContain("Breaks your trade");
    expect(side()).toMatch(/you lose .*wool.*silver a turn.*No trade or truces for 8 seasons/);
    const six = start("england");
    give(six, "england", "wessex", "gwynedd");
    const b = six.armies.find((k) => k.owner === "england" && k.at === "york")!;
    open(six);
    tap(`[data-army="${b.id}"]`);
    tap(".land[data-at=mercia]");
    expect(side()).toMatch(/6 provinces your cities pay 20% less \(−\d+ silver\)/);
  });
  it("R-299, R-330: the main choice on the Talk page is along the bottom, and what can't happen isn't offered", () => {
    open(start("scotland"));
    tap("[data-go=realm]");
    tap("[data-with=england]");
    expect(root.querySelector("aside > .stay [data-trade=england]")).not.toBeNull();
    expect(root.querySelector("[data-league]")).toBeNull();
    expect(side()).toMatch(/“.+”/);
    const d = start("scotland");
    d.silver.scotland = 5;
    sign(d, "scotland", "anjou");
    open(d);
    tap("[data-go=realm]");
    tap("[data-with=england]");
    expect(side()).toContain("You trade with the Angevins. One partner at a time.");
    expect(root.querySelector("[data-trade]")).toBeNull();
    expect(side()).toMatch(/\d+ silver short/);
    const e = lopsided("scotland");
    open(e);
    tap("[data-go=realm]");
    tap("[data-with=anjou]");
    expect(root.querySelector("aside > .stay [data-league=anjou]")).not.toBeNull();
  });
  it("R-246: a truce still works from the same page", () => {
    const d = start("england");
    d.silver.england = 900;
    open(d);
    tap("[data-go=realm]");
    tap("[data-with=scotland]");
    tap("[data-truce=scotland]");
    expect(truceLeft(now(), "england", "scotland")).toBe(4);
    expect(() => buyTruce(now(), "england", "scotland")).toThrow(/already/);
  });
});
