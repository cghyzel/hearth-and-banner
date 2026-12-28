import { describe, expect, it } from "vitest";
import {
  act, actions, autoBattle, begin, choose, enemyAction, feedbackText, isPlayersTurn, lineProblem, newJourney, next, rate, scene,
  whyLost, fragile, arrange, company, hire, homecoming, improve, kitCost, refill, refillAll, refillCost, spent, takeBack, payday,
  bare, crowded, spoiled, numbers, waiting, wages, weak, thinned, type Company, type Journey
} from "../src/core/journey";
import { alive, createBattle, forecast, perform, speed, unit } from "../src/core/battle";
import { closing } from "../src/data/story";
import { decide } from "../src/core/tactics";
import { BATTLES } from "../src/data/battles";
import { COMMANDS, KIT_COST, SKILLS, STATES, EFFECTS, UNITS, again } from "../src/data/units";
import { KEY, load, save } from "../src/storage";
import { HABITS, campaign, play, LINES, PLAYERS } from "../scripts/simulate";

/** A win with nobody hurt, unless a test says otherwise. */
const won = (j: Journey): Journey => { const r = begin(j); r.battle!.outcome = "win"; return { ...r, stage: "result" }; };
const types = (j: Journey) => j.army.map((c) => c.type);
const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

describe("generals", () => {
  it("R-40: each has their own command or trait, voice and story", () => {
    const g = Object.values(UNITS).filter((u) => u.general);
    expect(g).toHaveLength(21); expect(g.filter((u) => u.general!.invented)).toHaveLength(6);
    for (const u of g) { expect(COMMANDS[u.general!.command]).toBeTruthy(); expect(u.general!.trait && u.general!.bio).toBeTruthy(); }
    expect(new Set(["aldith", "wymond", "hild", "duncan"].map((x) => UNITS[x as "hild"].general!.command)).size).toBe(4);
  });
  it("R-41: no general is for hire", () => {
    const j = newJourney(1);
    expect(types(j)).not.toContain("hild");
    expect(() => hire({ ...j, silver: 999 }, "hild")).toThrow(/for hire/);
    for (const b of BATTLES) expect(b.forHire.some((t) => UNITS[t].general)).toBe(false);
  });
  it("R-08: two generals at most, in every suggested line too", () => {
    const two = choose(next(won(newJourney(1))), "hild");
    const all = two.army.filter((c) => UNITS[c.type].general).map((c, col) => ({ id: c.id, type: c.type, row: 0 as const, col }));
    expect(all).toHaveLength(3);
    expect(lineProblem(two, all)).toMatch(/Two generals/);
    expect(lineProblem(two)).toBeNull();
  });
  it("R-42: the grain wins Hild or horses, and Duncan's ransom pays silver", () => {
    const story = next(won(newJourney(1)));
    expect(story.stage).toBe("story");
    expect(types(choose(story, "hild"))).toContain("hild");
    const horses = choose(story, "horses");
    expect(types(horses)).not.toContain("hild");
    expect(types(horses)).toContain("knights");
    const w = won(horses);
    w.battle!.units.find((u) => u.type === "duncan")!.gone = "captured";
    const singer = next(w);
    expect(choose(singer, "ransom").silver - choose(singer, "duncan").silver).toBe(160);
  });
  it("R-43: Duncan can be asked only if captured", () => {
    const two = won(choose(next(won(newJourney(1))), "hild"));
    const how = (gone: "captured" | "fled") => {
      const j = structuredClone(two);
      j.battle!.units.find((u) => u.type === "duncan" && u.side === "enemy")!.gone = gone;
      return j;
    };
    expect(scene(how("captured"))).not.toBeNull();
    expect(scene(how("fled"))).toBeNull();
    expect(next(how("fled")).index).toBe(2);
    expect(types(choose(next(how("captured")), "duncan"))).toContain("duncan");
  });
});

describe("endings", () => {
  it("R-43: a general is taken while most of the side stands, and slips away after", () => {
    const beat = (standing: number) => {
      const b = createBattle([{ type: "axemen", row: 0, col: 0 }], BATTLES[1].enemy, BATTLES[1].field, 4);
      const d = b.units.find((u) => u.type === "duncan")!;
      d.troops = 1;
      b.units.filter((u) => u.side === "enemy" && u !== d).slice(standing - 1).forEach((u) => { u.gone = "fallen"; });
      b.order = ["p1", ...b.order.filter((id) => id !== "p1")];
      return perform(b, { kind: "attack", target: d.id }).battle.units.find((u) => u.id === d.id)!.gone;
    };
    expect([beat(7), beat(5), beat(4), beat(3)]).toEqual(["captured", "captured", "fled", "fled"]);
  });
  it("R-32: a defeat explains itself", () => {
    for (let s = 0; s < 30; s++) {
      const j = { ...newJourney(s), index: 2, line: LINES.spears };
      const b = play(2, PLAYERS.careless, s, LINES.spears);
      if (b.outcome === "loss") expect(whyLost({ ...j, battle: b })).toMatch(/round \d+|Night fell|companies|chaplain/);
    }
  });
  it("R-36: bows in front are flagged while someone sturdier waits behind, and never suggested", () => {
    expect(fragile([{ type: "archers", row: 0, col: 0 }, { type: "spearmen", row: 1, col: 0 }])).toEqual(["Archers"]);
    expect(fragile([{ type: "archers", row: 0, col: 0 }, { type: "archers", row: 1, col: 0 }])).toEqual([]);
    for (const l of [LINES.axes, choose(next(won(newJourney(1))), "hild").line]) expect(fragile(l)).toEqual([]);
  });
  it("R-32: a general who had company is not told to find some", () => {
    const line = [
      { type: "duncan" as const, row: 0 as const, col: 1 }, { type: "spearmen" as const, row: 0 as const, col: 0 },
      { type: "spearmen" as const, row: 0 as const, col: 2 }
    ];
    const b = createBattle(line, BATTLES[2].enemy, BATTLES[2].field, 1);
    b.outcome = "retreat";
    b.units[0].gone = "wounded"; b.units[0].goneRound = 1;
    expect(whyLost({ ...newJourney(1), silver: 0, index: 2, battle: b, line })).not.toMatch(/two companies close by/);
    expect(whyLost({ ...newJourney(1), silver: 0, index: 2, battle: b, line: line.slice(0, 1) })).toMatch(/two companies close by/);
  });
  it("R-45: Voss has his own order and speaks first", () => {
    expect(UNITS.voss.general!.command).toBe("whisper");
    expect(BATTLES[2].intro.some((l) => l.who === "voss")).toBe(true);
  });
  it("R-32: a gap is blamed only if it stayed empty", () => {
    const b = createBattle(LINES.spears, BATTLES[2].enemy, BATTLES[2].field, 1);
    b.outcome = "loss";
    const mine = b.units.filter((u) => u.side === "player");
    mine.forEach((u) => { u.gone = "fallen"; u.goneRound = u.id === "p1" ? 2 : 6; });
    const j = { ...newJourney(1), silver: 0, index: 2, battle: b };
    expect(whyLost(j)).toMatch(/stayed empty/);
    mine.find((u) => u.id === "p5")!.row = 0;
    expect(whyLost(j)).not.toMatch(/stayed empty/);
  });
  it("R-32: unspent silver is mentioned", () => {
    const b = createBattle(LINES.spears, BATTLES[2].enemy, BATTLES[2].field, 1);
    b.outcome = "loss"; b.units[0].gone = "fallen"; b.units[0].goneRound = 2;
    expect(whyLost({ ...newJourney(1), index: 2, battle: b, line: LINES.spears })).toMatch(/still had 70 silver/);
  });
  it("R-32: the advice fits the cause", () => {
    const b = createBattle(LINES.spears, BATTLES[2].enemy, BATTLES[2].field, 1);
    b.outcome = "loss";
    b.units.filter((u) => u.side === "player").forEach((u, i) => { u.gone = "fallen"; u.goneRound = i ? 5 : 1; });
    b.round = 6;
    const j = { ...newJourney(1), silver: 0, index: 2, battle: b, line: LINES.spears };
    expect(whyLost(j)).toMatch(/Guard first, or beat one/); // spears were already there
    const knights = LINES.spears.map((p, i) => (i ? p : { ...p, type: "knights" as const }));
    b.units[0].type = "knights";
    expect(whyLost({
      ...j,
      silver: 20,
      line: knights
    })).toMatch(/hire Spearmen and start them in that slot/); // 20 and the farms' 60 will buy them
    expect(whyLost({ ...j, line: knights })).not.toMatch(/hired/); // too dear, so not suggested
    b.units.filter((u) => u.side === "enemy").slice(0, 4).forEach((u) => { u.troops = 30; });
    expect(whyLost(j)).toMatch(/Finishing one/);
  });
  it("R-44: the closing scene follows your choices", () => {
    const who = (f: Parameters<typeof closing>[0]) => closing(f).map((l) => l.who);
    expect(who(["hild", "duncan", "voss"])).toEqual(["voss", "aldith", "duncan", "hild"]);
    expect(who(["horses", "ransom"])).toEqual(["aldith", "wymond", "wymond"]);
  });
  it("R-54: whoever has just joined is in the next suggested line", () => {
    const story = next(won(newJourney(1)));
    for (const [flag, type] of [["hild", "hild"], ["horses", "knights"]] as const) {
      const j = choose(story, flag);
      expect(j.line.some((p) => p.type === type)).toBe(true);
      expect(lineProblem(j)).toBeNull();
    }
  });
});

describe("army and silver", () => {
  const rich = (j = newJourney(1)): Journey => ({ ...j, silver: 500 });
  const as = (type: Company["type"], men = 100): Company => ({ id: 1, type, men, arms: 0, armour: 0 });
  it("R-80: companies cost silver and stay with the army", () => {
    const j = newJourney(1), k = hire(j, "spearmen");
    expect([j.silver - k.silver, k.army.length - j.army.length]).toEqual([UNITS.spearmen.price, 1]);
    expect(() => hire({ ...j, silver: 5 }, "spearmen")).toThrow(/Not enough/);
    expect(() => hire(hire(rich(), "spearmen"), "spearmen")).toThrow(/for hire/);
    const after = next(won({ ...k, line: arrange(k.army) }));
    expect(types(choose(after, "horses"))).toContain("spearmen");
  });
  it("R-81: silver never fills all eight slots, and any number may fight", () => {
    for (const grain of ["hild", "horses"] as const) for (let s = 0; s < 6; s++)
      for (const x of campaign(HABITS["refill, hire"], s, grain, "duncan").log.filter((l) => l.index < 2
        && !l.tries)) expect(x.fielded).toBeLessThan(8);
    const alone = { ...newJourney(1), line: [{ id: 1, type: "aldith" as const, row: 0 as const, col: 0 }] };
    expect(autoBattle(begin(alone)).battle!.outcome).toBeTruthy();
  });
  it("R-82: losses last, a third of the hurt return, and generals always do", () => {
    const j = won(newJourney(1)), at = (t: string) => unit(j.battle!, `p${j.line.findIndex((p) => p.type === t) + 1}`);
    Object.assign(at("menatarms"), { troops: 40 });
    Object.assign(at("archers"), { troops: 0, gone: "fallen" });
    Object.assign(at("wymond"), { troops: 0, gone: "wounded" });
    const home = Object.fromEntries(homecoming(j).map((c) => [c.type, c.men]));
    expect(home).toEqual({ aldith: 100, wymond: 40, menatarms: 60 });
    Object.assign(at("menatarms"), { gone: "fled" });
    expect(homecoming(j).find((c) => c.type === "menatarms")!.men).toBe(60);
  });
  it("R-83: refilling beats hiring anew, and buys what the silver allows", () => {
    for (const t of BATTLES[2].forHire) expect(refillCost(as(t, 20)).cost).toBeLessThan(UNITS[t].price);
    const j = { ...newJourney(1), silver: 10 }; j.army = [{ ...j.army[0], men: 10 }, ...j.army.slice(1)];
    const k = refill(j, 1);
    expect(k.silver).toBeGreaterThanOrEqual(0);
    expect(company(k, 1)!.men).toBeGreaterThan(10);
    expect(company(k, 1)!.men).toBeLessThan(100);
    expect(refillAll({ ...j, silver: 500 }).army.every((c) => c.men === 100)).toBe(true);
  });
  it("R-84: arms hit harder, armour protects, twice each", () => {
    const show = (mine: object, theirs: object) => {
      const b = createBattle([{
        type: "axemen",
        row: 0,
        col: 0,
        ...mine
      }], [{ type: "axemen", row: 0, col: 0, ...theirs }], BATTLES[0].field, 1);
      b.order = ["p1", "e1"];
      return { hit: forecast(b, { kind: "attack", target: "e1" })[0].max, pace: speed(b, unit(b, "p1")) };
    };
    const plain = show({}, {});
    expect(show({ arms: 1 }, {}).hit).toBeGreaterThan(plain.hit);
    expect(show({ arms: 2 }, {}).hit).toBeGreaterThan(show({ arms: 1 }, {}).hit);
    expect(show({}, { armour: 1 }).hit).toBeLessThan(plain.hit);
    expect(show({ armour: 2 }, {}).pace).toBe(plain.pace);
    let j = rich();
    for (const cost of KIT_COST) { expect(kitCost(company(j, 1)!, "arms")).toBe(cost); j = improve(j, 1, "arms"); }
    expect(() => improve(j, 1, "arms")).toThrow(/any better/);
    expect(unit(begin(j).battle!, `p${j.line.findIndex((p) => p.id === 1) + 1}`).arms).toBe(2);
    expect(company(choose(next(won(j)), "hild"), 1)!.arms).toBe(2);
  });
  it("R-85: spending can be handed back until the battle starts", () => {
    const j = newJourney(1);
    const k = refillAll(improve(j, 1, "arms"));
    expect(spent(k)).toBeGreaterThan(0);
    expect(k.past).toHaveLength(1); // nobody needed refilling
    const twice = improve(k, 1, "armour");
    expect(company(takeBack(twice), 1)).toMatchObject({ arms: 1, armour: 0 });
    expect(takeBack(takeBack(twice))).toEqual(j);
    expect(() => takeBack(j)).toThrow(/Nothing/);
    expect(() => takeBack(begin(k))).toThrow(/camp/);
  });
  it("R-86: a defeat costs no men, and help comes four times", () => {
    let j = newJourney(1);
    const army = j.army, silver = j.silver;
    for (let i = 0; i < 5; i++) {
      const b = begin(j);
      b.battle!.outcome = "loss";
      b.battle!.round = 5;
      j = next({ ...b, stage: "result" });
    }
    expect(j.army).toEqual(army);
    expect(j.silver).toBe(silver + 260);
    const k = begin(newJourney(1)); k.battle!.outcome = "retreat";
    expect(next({ ...k, stage: "result" }).silver).toBe(silver);
    const spentFirst = begin(improve(newJourney(1), 1, "arms")); spentFirst.battle!.outcome = "loss"; spentFirst.battle!.round = 5;
    const again = next({ ...spentFirst, stage: "result" });
    expect(again.silver).toBe(silver + 55);
    expect(() => takeBack(again)).toThrow(/Nothing/);
    const alone = begin({ ...newJourney(1), line: [{ id: 1, type: "aldith", row: 0, col: 0 }] }); alone.battle!.outcome = "loss";
    expect(next({ ...alone, stage: "result" }).silver).toBe(silver);
  });
  it("R-89: wages come out of the prize, by the company", () => {
    const small = won(newJourney(1)),
      big = won((() => { const j = hire(newJourney(1), "spearmen"); return { ...j, line: arrange(j.army) }; })());
    expect(wages(small.army)).toBe(30);
    expect(payday(small) - payday(big)).toBe(15);
    expect(choose(next(small), "horses").silver).toBe(small.silver + payday(small));
  });
  it("R-96: the next suggested line holds back whoever the advice named", () => {
    let j = { ...choose(next(won(newJourney(1))), "horses"), silver: 500 };
    // Without the knights, the axemen earn a place in front.
    j = { ...j, army: j.army.filter((c) => c.type !== "knights") };
    j = hire(hire(j, "axemen"), "spearmen"); j = { ...j, line: arrange(j.army) };
    const b = begin(j), n = j.line.findIndex((p) => p.type === "axemen");
    b.battle!.outcome = "loss"; Object.assign(b.battle!.units[n], { gone: "fallen", goneRound: 1, goneAt: 3 });
    const retry = next({ ...b, stage: "result" }), row = (l: typeof j.line) => l.find((p) => p.type === "axemen")!.row;
    expect([row(arrange(j.army)), row(arrange(retry.army, retry.wary))]).toEqual([0, 1]);
  });
  it("R-96: the stand-in named takes the slot that broke", () => {
    let j = { ...choose(next(won(newJourney(1))), "horses"), silver: 500 };
    j = hire(j, "axemen"); j = { ...j, line: arrange(j.army) };
    const b = begin({ ...j, silver: 100 }), n = j.line.findIndex((p) => p.type === "knights"), col = j.line[n].col;
    expect(j.line[n].row).toBe(0);
    b.battle!.outcome = "loss"; Object.assign(b.battle!.units[n], { gone: "fallen", goneRound: 1, goneAt: 3 });
    const said = whyLost(b), retry = next({ ...b, stage: "result" });
    expect(retry.wary?.stand).toBeTruthy();
    expect(said).toContain(UNITS[retry.wary!.stand!].name);
    const army = hire({ ...retry, silver: 200 }, retry.wary!.stand!).army;
    expect(arrange(army, retry.wary).find((p) => p.row === 0 && p.col === col)!.type).toBe(retry.wary!.stand);
  });
  it("R-103: a suggested line always has a leader", () => {
    const army: Company[] = [{
      id: 1,
      type: "aldith",
      men: 40,
      arms: 0,
      armour: 0
    }, ...([
      "menatarms", "menatarms", "axemen", "axemen", "archers", "archers", "crossbows", "chaplain"
    ] as const).map((type, i) => ({ id: 2 + i, type, men: 100, arms: 0, armour: 0 }))];
    const line = arrange(army);
    expect(line).toHaveLength(8);
    expect(line.some((p) => p.type === "aldith")).toBe(true);
    expect(new Set(line.map((p) => `${p.row}${p.col}`)).size).toBe(8);
  });
  it("R-104: hiring warns when the ground spoils a company", () => {
    const ford = { ...newJourney(1), index: 2 };
    expect(spoiled(ford, "knights")).toMatch(/charge/);
    expect(spoiled(ford, "archers")).toMatch(/bows/);
    expect([spoiled(ford, "axemen"), spoiled(newJourney(1), "archers")]).toEqual([null, null]);
  });
  it("R-105: a new company takes a sensible slot", () => {
    const j = { ...newJourney(1), silver: 500 };
    const last = (k: Journey) => { const id = k.army.at(-1)!.id; return k.line.find((p) => p.id === id); };
    expect(last(hire(j, "axemen"))?.row).toBe(0);
    const bows = hire({ ...j, forHire: ["archers"] }, "archers"), at = last(bows)!;
    expect(at.row).toBe(1);
    expect(bows.line.some((p) => p.row === 0 && p.col === at.col)).toBe(true);
    expect(lineProblem(bows)).toBeNull();
    expect(takeBack(bows).line).toEqual(j.line);
  });
  it("R-51: a battle that ended at nightfall is still remembered", () => {
    const store = memory(), b = won(newJourney(1));
    b.battle!.order = []; b.battle!.nightfall = true;
    save(store, b);
    expect(load(store)).toEqual(b);
  });
  it("R-101: an honest retreat brings help, an early one keeps the same luck", () => {
    const b = begin(newJourney(1)); b.battle!.outcome = "retreat"; b.battle!.round = 4;
    const early = next({ ...b, stage: "result" });
    expect([early.silver, early.tries]).toEqual([b.silver, 0]);
    b.battle!.units.find((u) => u.side === "enemy")!.gone = "fallen";
    const fought = next({ ...b, stage: "result" });
    expect([fought.silver, fought.tries]).toEqual([b.silver + 65, 1]);
  });
  it("R-97: a general who rests recovers", () => {
    const j = choose(next(won(newJourney(1))), "hild");
    const tired = { ...j, army: j.army.map((c) => (c.type === "wymond" ? { ...c, men: 40 } : c)) };
    expect(homecoming(won(tired)).find((c) => c.type === "wymond")!.men).toBe(60);
  });
  it("R-99: every state is explained, and orders say when they return", () => {
    expect(Object.keys(STATES)).toHaveLength(18);
    expect(Object.keys(EFFECTS).sort()).toEqual(Object.keys(STATES).sort()); // R-135: each has a short form too
    for (const x of [...Object.values(SKILLS), ...Object.values(COMMANDS)]) if (x.rest > 1) expect(again(x.rest)).toMatch(/Ready again/);
  });
  it("R-86: a fight thrown away in two rounds earns nothing", () => {
    const b = begin(newJourney(1)); b.battle!.outcome = "loss"; b.battle!.round = 2;
    const after = (j: Journey) => next({ ...j, stage: "result" }).silver - j.silver;
    expect(after(b)).toBe(0);
    expect(after({ ...b, battle: { ...b.battle!, round: 4 } })).toBe(65);
    b.battle!.units.find((u) => u.side === "enemy")!.gone = "fallen";
    expect(after(b)).toBe(65);
  });
  it("R-95: hiring into a full front row is flagged, and spares are placed behind", () => {
    let j = { ...choose(next(won(newJourney(1))), "horses"), silver: 500 };
    j = hire(j, "axemen"); j = { ...j, line: arrange(j.army) };
    expect(crowded(j, "menatarms")).toBe(true);
    expect(crowded(j, "archers")).toBe(false);
    j = hire(j, "menatarms");
    expect(arrange(j.army)).toHaveLength(6 + 1);
    expect(waiting({ ...j, line: arrange(j.army) })).toEqual([]);
  });
  it("R-32: the first to fall in a round is the one named", () => {
    const b = begin({ ...newJourney(1), silver: 0 });
    b.battle!.outcome = "loss";
    Object.assign(unit(b.battle!, "p1"), { gone: "wounded", goneRound: 2, goneAt: 30 });
    Object.assign(unit(b.battle!, "p3"), { gone: "fallen", goneRound: 2, goneAt: 20 });
    expect(whyLost(b)).toContain(UNITS[unit(b.battle!, "p3").type].name);
  });
  it("R-91: exposed and waiting companies are explained", () => {
    expect(bare([
      { type: "aldith", row: 0, col: 1 }, { type: "archers", row: 1, col: 0 }, { type: "hild", row: 1, col: 1 }
    ])).toEqual(["Archers"]);
    const j = choose(next(won(newJourney(1))), "hild");
    expect(waiting(j).join()).toMatch(/Wymond Carrow: only two generals/);
    const two = { ...j, line: [] };
    expect(waiting(two)).toHaveLength(1);
  });
  it("R-92: Duncan's camp pays when he escapes", () => {
    const w = won(choose(next(won(newJourney(1))), "hild"));
    w.battle!.units.find((u) => u.type === "duncan")!.gone = "fled";
    expect(next(w).silver).toBe(w.silver + payday(w) + 90);
  });
  it("R-93: choices say what they bring, and sheets show improved numbers", () => {
    const s = scene(won(newJourney(1)))!;
    expect(s.choices.every((c) => c.hint)).toBe(true);
    expect(numbers({ type: "archers", arms: 2, armour: 1 })).toEqual({ attack: 26, armour: 16, speed: 12 });
  });
  it("R-32: an exposed company is named as the cause", () => {
    const j = newJourney(1),
      line = [{ id: 1, type: "aldith" as const, row: 0 as const, col: 1 }, { id: 4, type: "archers" as const, row: 1 as const, col: 3 }];
    const b = begin({ ...j, silver: 0, line });
    b.battle!.outcome = "loss"; Object.assign(unit(b.battle!, "p2"), { gone: "fallen", goneRound: 1 });
    expect(whyLost(b)).toMatch(/Archers stood behind an empty front slot/);
  });
  it("R-90: weak companies are flagged, and fuller or better ones are suggested first", () => {
    const j = newJourney(1);
    const thin = { ...j, army: j.army.map((c) => (c.type === "archers" ? { ...c, men: 40 } : c)) };
    expect(weak(thin).map((c) => c.type)).toEqual(["archers"]);
    expect(thinned(thin).map((c) => c.type)).toEqual(["archers"]);
    const more: Company[] = ([
      "menatarms", "menatarms", "axemen", "axemen"
    ] as const).map((type, i) => ({ id: 10 + i, type, men: 100, arms: i === 3 ? 2 : 0, armour: 0 }));
    const line = arrange([...j.army.filter((c) => c.type !== "menatarms"), ...more]).map((p) => p.id);
    expect(line).toContain(13);
    const tired = arrange([
      ...j.army.map((c) => (c.type === "wymond" ? { ...c, men: 40 } : c)), { id: 20, type: "hild", men: 100, arms: 0, armour: 0 },
      { id: 21, type: "duncan", men: 100, arms: 0, armour: 0 }
    ]);
    expect(tired.some((p) => p.type === "wymond")).toBe(false);
  });
  it("R-88: the last enemy has better kit, and it reaches the field", () => {
    expect(BATTLES[2].enemy.some((p) => p.arms || p.armour)).toBe(true);
    expect(alive(begin({ ...newJourney(1), index: 2 }).battle!, "enemy").some((u) => u.arms || u.armour)).toBe(true);
  });
});

describe("journey", () => {
  it("R-50: three battles, with a retry after a defeat", () => {
    let j = begin(newJourney(5));
    while (!isPlayersTurn(j)) j = act(j, enemyAction(j)).journey;
    j = next(act(j, { kind: "retreat" }).journey);
    expect([j.stage, j.index]).toEqual(["muster", 0]);
    for (let i = 0; i < 3; i++) { j = next(won(j)); if (j.stage === "story") j = choose(j, scene(j)!.choices[0].flag); }
    expect(j.stage).toBe("done");
  });
  it("R-51: saves resume mid-battle and bad ones are dropped", () => {
    const store = memory();
    let j = begin(newJourney(8));
    for (let i = 0; i < 5; i++) j = act(j, isPlayersTurn(j) ? decide(j.battle!) : enemyAction(j)).journey;
    save(store, j);
    expect(load(store)).toEqual(j);
    for (const bad of [
      "{", "null", "[]", JSON.stringify({ ...j, version: 9 }), JSON.stringify({ ...j, index: 7 }), JSON.stringify({ ...j, army: [] }),
      JSON.stringify({ ...j, past: null }),
      JSON.stringify({ ...j, battle: null }), JSON.stringify({ ...j, battle: { ...j.battle, order: ["zz"] } })]) {
      store.setItem(KEY, bad);
      expect(load(store)).toBeNull();
    }
  });
  it("R-52: feedback becomes text with ratings and the log", () => {
    const text = feedbackText(rate(autoBattle(begin(newJourney(2))), { fun: 4, hard: 2, note: "Pig lived" }));
    expect(text).toMatch(/Fun 4\/5/);
    expect(text).toMatch(/Pig lived/);
    expect(text).toMatch(/Round 1/);
  });
  it("R-53: every listed action can be played", () => {
    let j = begin(newJourney(3));
    for (let i = 0; i < 12 && !j.battle!.outcome; i++) {
      for (const a of actions(j)) expect(() => act(j, a)).not.toThrow();
      j = act(j, isPlayersTurn(j) ? decide(j.battle!) : enemyAction(j)).journey;
    }
  });
});

describe("balance", () => {
  it("R-87: hiring, arms and armour each pay, and arms suit bows while armour suits the front", () => {
    const base = [...[
      "menatarms", "aldith", "axemen", "spearmen"
    ].map((type, col) => ({
      type,
      row: 0,
      col
    })), ...[
      "crossbows", "hild", "archers"
    ].map((type, col) => ({ type, row: 1, col }))].map((p) => ({ ...p, troops: 88 })) as typeof LINES.axes;
    const wins = (line: typeof base) => Array.from({ length: 120 }, (_, s) => +(play(2, PLAYERS.sensible, s * 31
      + 7, line).outcome === "win")).reduce((a, b) => a + b);
    const plain = wins(base), kit = (i: number, k: object) => wins(base.map((p, n) => (n === i ? { ...p, ...k } : p)));
    expect(wins([...base, { type: "spearmen", row: 1, col: 3, troops: 80 }])).toBeGreaterThan(plain);
    expect(kit(4, { arms: 2 })).toBeGreaterThan(plain);
    expect(kit(2, { armour: 2 })).toBeGreaterThan(plain);
    expect(kit(4, { arms: 2 })).toBeGreaterThan(kit(4, { armour: 2 }));
  }, 60000);
  const rateOf = (i: number, who: string) =>
    Array.from({ length: 40 }, (_, s) => +(play(i, PLAYERS[who], s * 31 + 7).outcome === "win")).reduce((a, b) => a + b) / 40;
  it("R-70: sensible play beats careless play, and no simple habit wins all three", () => {
    const first = (who: string, ...of: number[]) => {
      const l = Array.from({ length: 24 }, (_, s) => campaign(HABITS["refill, hire"], s, "hild", "duncan", PLAYERS[who])).flatMap((r) => r.log.filter((x) => of.includes(x.index)
        && !x.tries));
      return l.filter((x) => x.win).length / l.length;
    };
    // The third battle alone proves little: whoever gets there does so with a different army.
    expect(first("sensible", 1, 2)).toBeGreaterThan(first("careless", 1, 2) + 0.05);
    expect(first("sensible", 0)).toBeGreaterThan(0.9);
    for (const who of ["attackFirst", "guardOnly", "skillFirst"]) expect(rateOf(2, who)).toBeLessThan(0.5);
  }, 60000);
});
