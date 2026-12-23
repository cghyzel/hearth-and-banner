import { describe, expect, it } from "vitest";
import { act, actions, autoBattle, begin, choose, enemyAction, feedbackText, isPlayersTurn, lineProblem, newJourney, next, pool, rate, scene, whyLost, fragile, type Journey } from "../src/core/journey";
import { createBattle, perform } from "../src/core/battle";
import { closing } from "../src/data/story";
import { decide } from "../src/core/tactics";
import { BATTLES } from "../src/data/battles";
import { COMMANDS, UNITS } from "../src/data/units";
import { KEY, load, save } from "../src/storage";
import { play, LINES, PLAYERS } from "../scripts/simulate";

const won = (j: Journey): Journey => { for (;;) { const r = autoBattle(begin(j)); if (r.battle!.outcome === "win") return r; j = next(r); } };
const memory = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };

describe("generals", () => {
  it("R-40: each has their own command or trait, voice and story", () => {
    const g = Object.values(UNITS).filter((u) => u.general);
    expect(g).toHaveLength(5);
    for (const u of g) { expect(COMMANDS[u.general!.command]).toBeTruthy(); expect(u.general!.trait && u.general!.bio).toBeTruthy(); }
    expect(new Set(["aldith", "wymond", "hild", "duncan"].map((x) => UNITS[x as "hild"].general!.command)).size).toBe(4);
  });
  it("R-41: nobody can be mustered before they join", () => {
    const j = newJourney(1);
    expect(pool(j)).not.toContain("hild");
    expect(lineProblem(j, [{ type: "hild", row: 0, col: 0 }])).toMatch(/no more/);
    for (const b of BATTLES) expect(b.pool).not.toContain("duncan");
  });
  it("R-08: two generals at most, in every suggested line too", () => {
    const j = { ...newJourney(1), index: 1, flags: ["hild" as const] };
    const three = (["aldith", "wymond", "hild"] as const).map((type, col) => ({ type, row: 0 as const, col }));
    expect(lineProblem(j, three)).toMatch(/Two generals/);
    for (const a of ["hild", "horses"] as const) for (const b of ["duncan", "ransom"] as const) {
      const two = choose({ ...next(won(newJourney(1))) }, a);
      expect(lineProblem(two)).toBeNull();
      const w = won(two);
      w.battle!.units.find((u) => u.type === "duncan" && u.side === "enemy")!.gone = "captured";
      const three_ = choose(next(w), b);
      expect(lineProblem(three_)).toBeNull();
      expect(three_.line.some((p) => p.type === (b === "duncan" ? "duncan" : "crossbows"))).toBe(true);
    }
  });
  it("R-42: the grain wins Hild or horses, never both", () => {
    const story = next(won(newJourney(1)));
    expect(story.stage).toBe("story");
    expect(pool(choose(story, "hild"))).toContain("hild");
    const horses = pool(choose(story, "horses"));
    expect(horses).not.toContain("hild");
    expect(horses.filter((x) => x === "knights")).toHaveLength(2);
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
    expect(pool(choose(next(how("captured")), "duncan"))).toContain("duncan");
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
    expect([beat(8), beat(6), beat(5), beat(3)]).toEqual(["captured", "captured", "fled", "fled"]);
  });
  it("R-32: a defeat explains itself", () => {
    for (let s = 0; s < 30; s++) {
      const j = { ...newJourney(s), index: 2, line: LINES.spears };
      const b = play(2, PLAYERS.careless, s, LINES.spears);
      if (b.outcome === "loss") expect(whyLost({ ...j, battle: b })).toMatch(/round \d+|Night fell|companies|chaplain/);
    }
  });
  it("R-36: no suggested line puts a fragile company in front", () => {
    expect(fragile(LINES.axes)).toContain("Axemen");
    for (const a of ["hild", "horses"] as const) {
      const two = choose(next(won(newJourney(1))), a);
      expect(fragile(two.line)).toEqual([]);
      expect(two.line.some((p) => p.row === 0 && p.type === "knights")).toBe(false);
      for (const b of ["duncan", "ransom"] as const) {
        const w = won(two);
        w.battle!.units.find((u) => u.type === "duncan" && u.side === "enemy")!.gone = "captured";
        expect(fragile(choose(next(w), b).line)).toEqual([]);
      }
    }
  });
  it("R-32: a general who had company is not told to find some", () => {
    const line = [{ type: "duncan" as const, row: 0 as const, col: 1 }, { type: "spearmen" as const, row: 0 as const, col: 0 }, { type: "spearmen" as const, row: 0 as const, col: 2 }];
    const b = createBattle(line, BATTLES[2].enemy, BATTLES[2].field, 1);
    b.outcome = "retreat";
    b.units[0].gone = "wounded"; b.units[0].goneRound = 1;
    expect(whyLost({ ...newJourney(1), index: 2, battle: b, line })).not.toMatch(/two companies touching/);
    expect(whyLost({ ...newJourney(1), index: 2, battle: b, line: line.slice(0, 1) })).toMatch(/two companies touching/);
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
    const j = { ...newJourney(1), index: 2, battle: b };
    expect(whyLost(j)).toMatch(/stayed empty/);
    mine.find((u) => u.id === "p5")!.row = 0;
    expect(whyLost(j)).not.toMatch(/stayed empty/);
  });
  it("R-32: the advice fits the cause", () => {
    const b = createBattle(LINES.spears, BATTLES[2].enemy, BATTLES[2].field, 1);
    b.outcome = "loss";
    b.units.filter((u) => u.side === "player").forEach((u, i) => { u.gone = "fallen"; u.goneRound = i ? 5 : 1; });
    const j = { ...newJourney(1), index: 2, battle: b, line: LINES.spears };
    expect(whyLost(j)).toMatch(/right company for it/); // spears were already there
    const knights = LINES.spears.map((p, i) => (i ? p : { ...p, type: "knights" as const }));
    b.units[0].type = "knights";
    expect(whyLost({ ...j, line: knights })).toMatch(/start shields or spears/);
    b.units.filter((u) => u.side === "enemy").slice(0, 4).forEach((u) => { u.troops = 30; });
    expect(whyLost(j)).toMatch(/Finishing one/);
  });
  it("R-44: the closing scene follows your choices", () => {
    const who = (f: Parameters<typeof closing>[0]) => closing(f).map((l) => l.who);
    expect(who(["hild", "duncan", "voss"])).toEqual(["voss", "aldith", "duncan", "hild"]);
    expect(who(["horses", "ransom"])).toEqual(["aldith", "wymond", "wymond"]);
  });
  it("R-54: a company just won is in the next suggested line", () => {
    const story = next(won(newJourney(1)));
    expect(choose(story, "hild").line.some((p) => p.type === "hild")).toBe(true);
    const horses = choose(story, "horses");
    expect(horses.line.filter((p) => p.type === "knights")).toEqual([{ type: "knights", row: 1, col: 3 }]); // in reserve
    expect(lineProblem(horses)).toBeNull();
  });
});

describe("journey", () => {
  it("R-50: three battles, with a retry after a defeat", () => {
    let j = begin(newJourney(5));
    while (!isPlayersTurn(j)) j = act(j, enemyAction(j)).journey;
    j = next(act(j, { kind: "retreat" }).journey);
    expect([j.stage, j.index, j.tries]).toEqual(["muster", 0, 1]);
    for (let i = 0; i < 3; i++) { j = next(won(j)); if (j.stage === "story") j = choose(j, scene(j)!.choices[0].flag); }
    expect(j.stage).toBe("done");
  });
  it("R-51: saves resume mid-battle and bad ones are dropped", () => {
    const store = memory();
    let j = begin(newJourney(8));
    for (let i = 0; i < 5; i++) j = act(j, isPlayersTurn(j) ? decide(j.battle!) : enemyAction(j)).journey;
    save(store, j);
    expect(load(store)).toEqual(j);
    for (const bad of ["{", "null", "[]", JSON.stringify({ ...j, version: 9 }), JSON.stringify({ ...j, index: 7 }),
      JSON.stringify({ ...j, battle: null }), JSON.stringify({ ...j, battle: { ...j.battle, order: ["zz"] } })]) {
      store.setItem(KEY, bad);
      expect(load(store)).toBeNull();
    }
  });
  it("R-52: feedback becomes text with ratings and the log", () => {
    const text = feedbackText(rate(won(newJourney(2)), { fun: 4, hard: 2, note: "Pig lived" }));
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
  const rateOf = (i: number, who: string, line?: (typeof LINES)[string]) =>
    Array.from({ length: 40 }, (_, s) => +(play(i, PLAYERS[who], s * 31 + 7, line).outcome === "win")).reduce((a, b) => a + b) / 40;
  it("R-70: sensible play beats careless play, and no simple habit wins all three", () => {
    for (const i of [1, 2]) expect(rateOf(i, "sensible")).toBeGreaterThan(rateOf(i, "careless"));
    expect(rateOf(0, "sensible")).toBeGreaterThan(0.9);
    for (const who of ["attackFirst", "guardOnly", "skillFirst"]) expect(rateOf(2, who)).toBeLessThan(0.5);
  }, 60000);
});
