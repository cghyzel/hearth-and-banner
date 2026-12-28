// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import {
  autoFight, citiesOf, endTurn, journalOf, besiege, jot, march, newCampaign, yieldCity, order, playOn, putAway, run, tell, write,
  NOTE, type Campaign
} from "../src/core/campaign";
import { rival } from "../src/core/rivals";
import { worth } from "../src/core/trade";
import { winding } from "../src/art/map";
import { britain } from "../src/data/maps/britain";
import { checkMap } from "../src/data/maps/check";
import { END_TURN, MAP, MAPS, PROVINCES, PROVINCE_IDS, REALM_IDS, TO_WIN, useMap, type World } from "../src/data/realm";
import { KEY, loadCampaign, saveCampaign } from "../src/storage";
import { play } from "../src/ui/campaign";
import { small } from "./fixtures/small-map";

const store = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
};
const whole = (seed: number, you: string, on: string) => {
  const d = newCampaign(seed, you, false, on);
  for (let i = 0; i < 70
    && !d.over; i++) {
    while (rival(d, you) && !d.over) if (d.fight) autoFight(d);
    if (d.over) break;
    endTurn(d);
    for (let n = 0; d.fight && n < 50; n++) { autoFight(d); run(d); }
  }
  return d;
};
let root: HTMLElement;
const tap = (sel: string) => { const b = root.querySelector<HTMLElement>(sel); if (!b) throw new Error(`nothing at ${sel}`); b.click(); };
beforeEach(() => {
  MAPS.small = small;
  root = document.createElement("div");
  document.body.append(root);
  window.scrollTo = vi.fn() as never;
});
afterEach(() => { delete MAPS.small; useMap(); root.remove(); });

const five = (d: ReturnType<typeof newCampaign>, a: ReturnType<typeof newCampaign>["armies"][number]) => {
  while (a.companies.length < 5) a.companies.push({ id: d.nextId++, type: "menatarms", men: 100, arms: 0, armour: 0 });
  return a;
};
describe("more than one map", () => {
  it("R-392: the rules, the screens and the drawing name nothing that belongs to Britain", () => {
    const own = [...Object.keys(britain.provinces), ...Object.values(britain.provinces).flatMap((p) => [p.name, p.city])];
    for (const f of [
      "core", "ui", "art"
    ].flatMap((d) => readdirSync(`src/${d}`).filter((x) => x.endsWith(".ts")).map((x) => `src/${d}/${x}`))) {
      const t = readFileSync(f, "utf8");
      for (const w of own) expect(t.includes(`"${w}"`) || t.includes(`.${w}.`), `${f} names ${w}`).toBe(false);
    }
  });
  it("R-392: whole campaigns play on another map, by its own size and years", () => {
    for (const [i, you] of [
      "reds", "blues", "greens"
    ].entries()) {
      const d = whole(41 + i, you, "small");
      expect(MAP.id).toBe("small");
      expect(END_TURN).toBe(9);
      expect(TO_WIN).toBe(5);
      expect(d.map).toBe("small");
      expect(d.over).toBeTruthy();
      expect(Object.keys(d.cities)).toEqual([..."abcdefg"]);
    }
  });
  it("R-392: a good works by its kind, and two of a kind count once, at the better", () => {
    const d = newCampaign(3, "blues", false, "small");
    expect(worth(d, "blues", "wool")).toBe(0.1);
    d.cities.b.owner = "blues";
    expect(worth(d, "blues", "wool")).toBe(0.1);
    d.cities.c.owner = "reds";
    expect(worth(d, "blues", "wool")).toBe(0.06);
    expect(worth(d, "greens", "wool")).toBe(0);
  });
  it("R-392: an order puts its own campaign's map back on the table", () => {
    const a = newCampaign(3, "england"), b = newCampaign(3, "blues", false, "small");
    order(a, () => { });
    expect(PROVINCE_IDS).toHaveLength(11);
    order(b, () => { });
    expect(REALM_IDS).toEqual(["reds", "blues", "greens"]);
  });
  it("R-411: every city stands inside its own province, and neighbours by road share a border", () => {
    const { land, at } = MAP.art,
      inside = ([x, y]: number[], l: number[][]) => l.reduce((n, [a, b], i) => {
        const [c, d] = l[(i + 1) % l.length];
        return (b > y) !== (d > y) && x < ((c - a) * (y - b)) / (d - b) + a ? !n : n;
      }, false);
    for (const p of PROVINCE_IDS) for (const q of PROVINCE_IDS) expect(inside(at[p], land[q]), `${p} in ${q}`).toBe(p === q);
    for (const p of PROVINCE_IDS) for (const q of PROVINCES[p].near) expect(land[p].filter((a) => land[q].some((b) => a.join() === b.join())).length, `${p} and ${q}`).toBeGreaterThan(0);
  });
  it("R-413: roads wind, stay on dry land, and are the same both ways", () => {
    const { land } = MAP.art,
      inside = ([x, y]: number[], l: number[][]) => l.reduce((n, [a, b], i) => {
        const [c, d] = l[(i + 1) % l.length];
        return (b > y) !== (d > y) && x < ((c - a) * (y - b)) / (d - b) + a ? !n : n;
      }, false);
    const wet: string[] = [];
    for (const p of PROVINCE_IDS) for (const q of PROVINCES[p].near.filter((k) => p < k)) {
      const l = winding(p, q), [a, b] = [l[0], l[l.length - 1]], far = Math.hypot(b[0] - a[0], b[1] - a[1]);
      expect(winding(q, p)).toEqual([...l].reverse());
      expect(Math.max(...l.map(([x, y]) => Math.abs((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) / far)), `${p} to ${q}`).toBeGreaterThan(4);
      if (l.some((k) => ![p, q].some((o) => inside(k, land[o])))) wet.push(`${p}-${q}`);
    }
    expect(wet).toEqual([]);
  });
  it("R-408: how the war began comes before the choice, one tap long, and only on a map that tells it", () => {
    play(root, store());
    tap('[data-do="story"]');
    for (const w of ["White Ship", "The oath", "King Stephen", "King David", "The Empress Matilda"]) expect(root.textContent).toContain(w);
    expect(root.querySelector("[data-side]")).toBeNull();
    tap('[data-do="pick"]');
    expect(root.querySelectorAll("[data-side]")).toHaveLength(3);
    tap('[data-map="small"]');
    tap('[data-do="title"]');
    expect(root.querySelector('[data-do="story"]')).toBeNull();
    expect(root.querySelector('.title [data-do="pick"]')).toBeTruthy();
    expect(checkMap({ ...britain, story: { ...britain.story!, sides: {} } }).join()).toMatch(/how it began/);
  });
  it("R-393: one map is never mentioned, and two are offered", () => {
    delete MAPS.small;
    const rest = Object.keys(MAPS).filter((k) => k !== "britain").map((k) => { const m = MAPS[k]; delete MAPS[k]; return m; });
    play(root, store());
    tap('[data-do="story"]'), tap('[data-do="pick"]');
    expect(root.querySelector("[data-map]")).toBeNull();
    root.replaceChildren();
    for (const m of rest) MAPS[m.id] = m;
    MAPS.small = small;
    const s = store();
    root.remove();
    root = document.createElement("div");
    document.body.append(root);
    play(root, s);
    tap('[data-do="story"]'), tap('[data-do="pick"]');
    expect(root.querySelectorAll("[data-map]")).toHaveLength(Object.keys(MAPS).length);
    tap('[data-map="small"]');
    expect(root.textContent).toContain("The Reds");
    tap('[data-side="reds"]');
    expect(root.querySelector("svg[aria-label='Map of The Test Isles']")).toBeTruthy();
    expect(root.textContent).not.toMatch(/Britain|Angevin|undefined|NaN/);
    expect(loadCampaign(s)!.campaign.map).toBe("small");
  });
  it("R-393: looking at another map leaves the campaign under way alone", () => {
    const s = store();
    saveCampaign(s, { campaign: newCampaign(5, "scotland"), battle: null });
    play(root, s);
    tap('[data-do="story"]'), tap('[data-do="pick"]');
    tap('[data-map="small"]');
    expect(root.textContent).toContain("Scotland");
    tap('[data-do="title"]');
    tap('[data-do="resume"]');
    expect(root.querySelector("svg[aria-label='Map of Britain']")).toBeTruthy();
  });
  it("R-393: the choosing screen shows people as they begin, whoever leads their house by now", () => {
    const s = store(), c = newCampaign(5, "scotland");
    c.lords.espec.gen = 2;
    saveCampaign(s, { campaign: c, battle: null });
    play(root, s);
    tap('[data-do="story"]'), tap('[data-do="pick"]');
    expect(root.textContent).toContain("Walter Espec");
  });
  it("R-394: old saves are Britain's, and a map that is gone is left out", () => {
    const s = store(), c = newCampaign(5, "england") as Partial<Campaign>;
    delete c.map;
    delete c.journal;
    delete c.held;
    s.setItem(`${KEY}-campaign`, JSON.stringify({ campaign: c, battle: null }));
    expect(loadCampaign(s)!.campaign.map).toBe("britain");
    s.setItem(`${KEY}-campaign`, JSON.stringify({ campaign: { ...c, map: "atlantis" }, battle: null }));
    expect(loadCampaign(s)).toBeNull();
    expect(() => play(root, s)).not.toThrow();
    expect(root.querySelector('[data-do="story"]')).toBeTruthy();
    s.setItem(`${KEY}-campaign`, JSON.stringify({ campaign: { ...c, map: "toString" }, battle: null })); expect(loadCampaign(s)).toBeNull();
  });
  it("R-395: every map in the game can be played, and faults are named", () => {
    for (const m of Object.values(MAPS)) expect(checkMap(m), m.id).toEqual([]);
    const m = structuredClone(small) as World;
    m.provinces.a.near = ["b"];
    delete (m.goods as Record<string, unknown>).c;
    m.coming[0].when = ["summer", 1300];
    const l = checkMap(m).join("; ");
    expect(l).toContain("g: the road to a doesn't come back"); expect(l).toContain("c: no good"); expect(l).toContain("outside the years");
  });
});

describe("the journal", () => {
  it("R-396: it keeps what mattered, a season at a time, and leaves out what didn't", () => {
    const d = newCampaign(7, "england");
    d.news = [];
    tell(d, "York is defiant", "Do something.");
    tell(d, "Durham falls to you", "You hold it now. More.", { big: true });
    putAway(d);
    expect(d.news).toEqual([]);
    const l = journalOf(d);
    expect(l[0].title).toMatch(/the story begins/);
    expect(l.map((e) => e.title)).toContain("Durham falls to you");
    expect(l.map((e) => e.title)).not.toContain("York is defiant");
    tell(d, "York is besieged", "x");
    putAway(d);
    d.turn++;
    tell(d, "York is besieged", "x");
    putAway(d);
    expect(journalOf(d).filter((e) => e.title === "York is besieged")).toHaveLength(1);
  });
  it("R-396: a whole campaign's journal is in order, says something each year, and stays small", () => {
    const d = whole(11, "england", "britain"), l = journalOf(d);
    expect(l.every((e, i) => !i || e.turn >= l[i - 1].turn)).toBe(true);
    expect(l.every((e) => e.title && !/undefined|NaN/.test(e.title + (e.text ?? "")))).toBe(true);
    expect(l.length).toBeGreaterThan(8);
    expect(JSON.stringify([d.journal, d.held]).length).toBeLessThan(80_000);
    expect(Object.keys(d.held!).length).toBeGreaterThanOrEqual(d.turn);
    expect(d.held![0]).toEqual(Object.fromEntries(REALM_IDS.map((r) => [r, citiesOf(newCampaign(11, "england"), r).length])));
  });
  it("R-396: reading it changes nothing", () => {
    const d = newCampaign(7, "england"), was = JSON.stringify(d);
    journalOf(d);
    expect(JSON.stringify(d)).toBe(was);
  });
  it("R-396: playing on after the crown is written down once", () => {
    const d = newCampaign(7, "england");
    d.over = "win";
    playOn(d);
    expect(journalOf(d).filter((e) => e.title === "You play on")).toHaveLength(1);
  });
  it("R-396: a campaign under way starts its journal where it is, and says so", () => {
    const s = store(), c = newCampaign(5, "england");
    c.turn = 12;
    delete c.journal;
    delete c.held;
    saveCampaign(s, { campaign: c, battle: null });
    play(root, s);
    tap('[data-do="resume"]');
    tap('[data-go="journal"]');
    expect(root.textContent).toContain("This journal was begun in");
  });
  it("R-397: the player's own lines are kept as written, cut at the limit, and only ever words", () => {
    const d = newCampaign(7, "england");
    expect(() => write(d, "  ")).toThrow(/nothing written/);
    write(d, "x".repeat(999));
    expect(d.journal!.at(-1)!.title).toHaveLength(NOTE);
    const s = store();
    saveCampaign(s, { campaign: newCampaign(5, "england"), battle: null });
    play(root, s);
    tap('[data-do="resume"]');
    tap('[data-go="realm"]');
    tap('[data-go="journal"]');
    const t = root.querySelector<HTMLTextAreaElement>("[data-draft]")!;
    t.value = "Dad's <img src=x> plan & more";
    t.dispatchEvent(new Event("input", { bubbles: true }));
    tap('[data-do="write"]');
    expect(root.querySelector(".pen")!.textContent).toBe("Dad's <img src=x> plan & more");
    expect(root.querySelector(".pen img")).toBeNull();
    expect(root.querySelector<HTMLTextAreaElement>("[data-draft]")!.value).toBe("");
    expect(loadCampaign(s)!.campaign.journal!.at(-1)).toMatchObject({ by: "pen" });
  });
  it("R-398: it opens from the realm page, and at the end as the whole story from the beginning", () => {
    const s = store(), c = newCampaign(5, "england");
    jot(c, "First");
    c.turn = 6;
    jot(c, "Second");
    c.over = "judged-win";
    saveCampaign(s, { campaign: c, battle: null });
    play(root, s);
    root.querySelector<HTMLElement>('[data-do="resume"]')?.click();
    tap('[data-do="open-journal"]');
    const text = root.textContent!;
    expect(text.indexOf("First")).toBeLessThan(text.indexOf("Second"));
    expect(text.indexOf("First")).toBeGreaterThan(-1);
    expect(s.getItem(`${KEY}-campaign`)).toContain("judged-win");
    tap('[data-do="close-journal"]');
    expect(root.querySelector('[data-do="open-journal"]')).toBeTruthy();
  });
  it("R-398: Undo takes back what an order wrote", () => {
    const c = newCampaign(5, "england"),
      a = c.armies.find((k) => k.at === "northumbria")!,
      n = (five(c, a), c.journal!.length),
      d = order(c, (x) => { besiege(x, "england", a.id, "lothian"); });
    expect(c.journal).toHaveLength(n);
    expect(d.journal!.at(-1)!.title).toBe("You besiege Edinburgh");
  });
  it("R-396: everything is told in the order it happened, in the season it happened", () => {
    const d = newCampaign(7, "england");
    d.news = [];
    jot(d, "one");
    tell(d, "two", "x");
    write(d, "three");
    tell(d, "four", "x");
    jot(d, "five");
    d.turn++;
    tell(d, "six", "x");
    putAway(d);
    expect(journalOf(d).slice(1).map((e) => [e.title, e.turn])).toEqual([
      ["one", 0], ["two", 0], ["three", 0], ["four", 0], ["five", 0], ["six", 1]
    ]);
  });
  it("R-399: a siege goes on by itself, at the same price, until the army leaves", () => {
    const d = newCampaign(7, "england"), a = d.armies.find((k) => k.at === "york")!;
    for (const p of PROVINCE_IDS) d.cities[p].unrest = 0;
    d.armies = [a];
    five(d, a);
    besiege(d, "england", a.id, "mercia");
    const men = () => a.companies.reduce((n, u) => n + u.men, 0);
    for (let s = 1; s <= 5; s++) {
      const was = men();
      d.todo = [];
      endTurn(d);
      while (d.fight) { autoFight(d); run(d); }
      expect(d.cities.mercia.siege).toMatchObject({ army: a.id, turns: Math.min(3, s) });
      expect(a.acted).toBe(false);
      if (s > 1) expect(men()).toBeLessThan(was);
      expect(d.news.filter((n) => n.title === "You are besieging Chester")).toHaveLength(1);
    }
    march(d, "england", a.id, "york");
    expect(d.cities.mercia.siege).toBeNull();
    endTurn(d);
    expect(d.cities.mercia.siege).toBeNull();
    expect(journalOf(d).filter((e) => e.title === "You besiege Chester")).toHaveLength(1);
  });
  it("R-396: battles are told with who led, how many and the cost, and yielding is owned up to", () => {
    const d = newCampaign(7, "england"), a = d.armies.find((k) => k.at === "york")!;
    d.news = [];
    march(d, "england", a.id, "mercia");
    autoFight(d);
    const e = journalOf(d).find((k) => /^Chester/.test(k.title))!;
    expect(e.text).toMatch(/^William of Aumale led \d+ men against \d+, and lost (\d+|nobody)\./);
    expect(e.text).not.toMatch(/not happy|realm page/);
    const y = newCampaign(7, "england"), h = y.armies.find((k) => k.at === "lothian")!;
    y.todo = ["close"];
    march(y, "scotland", h.id, "northumbria");
    if (y.fight) y.fight.side = "def";
    yieldCity(y);
    expect(journalOf(y).find((k) => /^Durham falls/.test(k.title))!.text).toBe("You gave it up without a fight.");
  });
  it("R-396: a second siege is told again, and no battle is lost", () => {
    const d = newCampaign(7, "england"), n = (t: string) => journalOf(d).filter((e) => e.title === t).length;
    d.news = [];
    for (const t of [
      "York is besieged", "The siege of York is lifted", "York is besieged", "York is besieged", "York is saved, but still besieged",
      "York is saved, but still besieged"
    ]) { tell(d, t, "x"); putAway(d); d.turn++; }
    expect(n("York is besieged")).toBe(2); expect(n("York is saved, but still besieged")).toBe(2);
  });
  it("R-396: the story has a last page", () => {
    for (const s of [
      11, 12, 13
    ]) {
      const d = whole(s, "scotland", "britain"), l = journalOf(d);
      expect(l.at(-1)!.title).toBe(MAP.words.ends[d.over!][0]);
      expect(l.filter((e) => e.title === l.at(-1)!.title)).toHaveLength(1);
    }
  });
  it("R-396: a damaged journal never stops the game", () => {
    for (const bad of [
      { journal: {}, held: "x" }, { journal: 5, held: [1] },
      {
        journal: [
          null, { title: 5, turn: 0 }, { title: "Good", turn: 0 }, { title: "x", turn: 0, who: "nobody" }
        ], held: { 0: { england: "<img src=x>" } }
      },
      { journal: "x", held: null }
    ]) {
      const s = store(), c = { ...newCampaign(5, "england"), ...bad };
      c.news = [{ title: "News", text: "x" }];
      s.setItem(`${KEY}-campaign`, JSON.stringify({ campaign: c, battle: null }));
      const d = loadCampaign(s)!.campaign;
      expect(() => endTurn(d)).not.toThrow();
      expect(d.held![0].england).toBe(3);
      root.replaceChildren();
      play(root, s);
      tap('[data-do="resume"]');
      tap('[data-go="realm"]');
      tap('[data-go="journal"]');
      expect(root.querySelector(".tally img")).toBeNull();
      expect(root.textContent).toContain("Your journal");
    }
  });
  it("R-397: Return adds the line, and Undo gives the words back", () => {
    const s = store();
    saveCampaign(s, { campaign: newCampaign(5, "england"), battle: null });
    play(root, s);
    tap('[data-do="resume"]');
    tap('[data-go="realm"]');
    tap('[data-go="journal"]');
    const t = root.querySelector<HTMLTextAreaElement>("[data-draft]")!;
    t.value = "One line";
    t.dispatchEvent(new Event("input", { bubbles: true }));
    t.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    expect(root.querySelector(".pen")!.textContent).toBe("One line");
    tap('[data-do="undo"]');
    expect(root.querySelector(".pen")).toBeNull();
    expect(root.querySelector<HTMLTextAreaElement>("[data-draft]")!.value).toBe("One line");
  });
  it("R-395: the checker names whatever would crash a campaign", () => {
    const faults: [(m: any) => void, RegExp][] = [
      [(m) => m.start.armies[0].push("menatrams"), /no such company as menatrams/],
      [(m) => { m.reigns.Everywhere[0][1] = 1201; }, /nobody rules it/], [(m) => { m.houses.miles.talent = "x"; }, /no such talent/],
      [(m) => { delete m.houses.miles.heirs; }, /heirs: has to be a list/], [(m) => { delete m.art.west; }, /art west/],
      [(m) => { m.dilemmas[0].answers[0].id = "x"; }, /no such answer/], [(m) => { delete m.goods.a.by; }, /how strong/],
      [(m) => { m.goods.a.kind = "silk"; }, /no such good as silk/], [(m) => { m.hold = 0; }, /held for a turn/],
      [(m) => { m.id = 'a"b'; }, /small letters/], [(m) => { m.realms.close = m.realms.reds; }, /close: an id/]
    ];
    for (const [f, r] of faults) { const m = structuredClone(small); f(m); expect(checkMap(m).join("; ")).toMatch(r); }
  });
});
