import { describe, expect, it } from "vitest";
import {
  type Action, type Battle, type Placement, MAX_ROUNDS, alive, createBattle, current, exposed, forecast, legalActions, perform,
  reachable, speed, spearCover, unit
} from "../src/core/battle";
import { autoResolve, decide } from "../src/core/tactics";
import type { TypeId } from "../src/data/units";

const open = { ford: false, rain: false };
const p = (type: TypeId, row: 0 | 1, col: number): Placement => ({ type, row, col });
/** Puts one unit at the head of the order, so a test can use it straight away. */
const turn = (b: Battle, id: string): Battle => {
  const c = structuredClone(b);
  c.order = [id, ...c.order.filter((x) => x !== id)];
  return c;
};
const hit = (b: Battle, a: Action) => forecast(b, a)[0].max;
const attack = (target: string): Action => ({ kind: "attack", target });

describe("formation and turns", () => {
  it("R-01: at most 4 in front and 4 behind", () => {
    const nine = Array.from({ length: 9 }, (_, i) => p("archers", (i % 2) as 0 | 1, i >> 1));
    expect(() => createBattle(nine, [p("archers", 0, 0)], open, 1)).toThrow();
    expect(() => createBattle([p("archers", 0, 0), p("knights", 0, 0)], [p("archers", 0, 0)], open, 1)).toThrow();
    expect(createBattle(nine.slice(0, 8), [p("archers", 0, 0)], open, 1).units).toHaveLength(9);
  });
  it("R-02: everyone acts once a round, faster units generally first", () => {
    const b = createBattle([p("cannon", 0, 0), p("knights", 0, 1)], [p("chaplain", 0, 0)], open, 3);
    expect([...b.order].sort()).toEqual(["e1", "p1", "p2"]);
    expect(b.order[0]).toBe("p2");
    expect(b.order[2]).toBe("p1");
    const led = createBattle([p("menatarms", 0, 0), p("wymond", 0, 1)], [p("menatarms", 0, 0)], open, 3);
    expect(speed(led, unit(led, "p1"))).toBe(speed(led, unit(led, "e1")) + 1);
  });
  it("R-03: the same seed gives the same battle", () => {
    const go = () => autoResolve(createBattle([p("aldith", 0, 0), p("archers", 1, 0)], [p("axemen", 0, 0), p("archers", 1, 0)], open, 42), 0.5);
    expect(go()).toEqual(go());
  });
  it("R-04: an empty front slot exposes the unit behind", () => {
    const b = turn(createBattle([p("axemen", 0, 0)], [p("menatarms", 0, 0), p("archers", 1, 0), p("chaplain", 1, 1)], open, 1), "p1");
    expect(reachable(b, current(b)).map((u) => u.id)).toEqual(["e1", "e3"]);
    unit(b, "e1").gone = "fallen";
    expect(exposed(b, unit(b, "e2"))).toBe(true);
  });
  it("R-05: who can strike from the back row", () => {
    const b = createBattle([p("menatarms", 0, 0), p("axemen", 1, 0), p("spearmen", 1, 1), p("archers", 1, 2)],
      [p("menatarms", 0, 0), p("archers", 1, 0)], open, 1);
    expect(reachable(b, unit(b, "p2"))).toHaveLength(0);
    expect(reachable(b, unit(b, "p3")).map((u) => u.id)).toEqual(["e1"]);
    expect(reachable(b, unit(b, "p4"))).toHaveLength(2);
  });
  it("R-06: changing row swaps the pair and uses the turn", () => {
    const b = turn(createBattle([p("archers", 0, 0), p("menatarms", 1, 0)], [p("archers", 0, 0)], open, 1), "p2");
    const after = perform(b, { kind: "swap" }).battle;
    expect([unit(after, "p1").row, unit(after, "p2").row]).toEqual([1, 0]);
    expect(after.order[0]).not.toBe("p2");
  });
});

describe("reserves", () => {
  it("R-07: a reserve may step into any empty front slot", () => {
    const b = turn(createBattle([p("aldith", 0, 0), p("knights", 1, 0)], [p("axemen", 0, 0)], open, 1), "p2");
    const after = perform(b, { kind: "swap", col: 3 }).battle;
    expect(unit(after, "p2")).toMatchObject({ row: 0, col: 3, guard: true });
    expect(unit(after, "p1")).toMatchObject({ row: 0, col: 0 });
    expect(() => perform(b, { kind: "swap", col: 0 })).toThrow();
    expect(() => perform(turn(b, "p1"), { kind: "swap", col: 2 })).toThrow();
  });
});

describe("fighting", () => {
  const duel = (a: TypeId, d: TypeId, field = open) => turn(createBattle([p(a, 0, 0)], [p(d, 0, 0)], field, 5), "p1");
  it("R-10: fewer troops hit less hard, and armour helps", () => {
    const b = duel("axemen", "archers");
    const full = hit(b, attack("e1"));
    unit(b, "p1").troops = 40;
    expect(hit(b, attack("e1"))).toBeLessThan(full);
    expect(hit(duel("knights", "aldith"), attack("e1"))).toBeLessThan(hit(duel("knights", "archers"), attack("e1")));
  });
  it("R-11: spears blunt a charge and strike back", () => {
    const b = duel("knights", "spearmen");
    const charge: Action = { kind: "skill", target: "e1" };
    expect(forecast(b, charge)[0].counter).toBe(true);
    expect(hit(b, charge)).toBeLessThan(hit(b, attack("e1")));
    const after = perform(b, charge);
    expect(after.events.some((e) => e.kind === "hit" && e.counter)).toBe(true);
    expect(unit(after.battle, "p1").troops).toBeLessThan(100);
  });
  it("R-12: guarding lowers damage until the unit's next turn", () => {
    let b = duel("axemen", "archers");
    const open_ = hit(b, attack("e1"));
    b = perform(turn(b, "e1"), { kind: "guard" }).battle;
    expect(hit(turn(b, "p1"), attack("e1"))).toBeLessThan(open_);
    for (let i = 0; i < 4 && current(b).id !== "e1"; i++) b = perform(b, { kind: "guard" }).battle;
    expect(unit(b, "e1").guard).toBe(false);
  });
  it("R-13: every result falls inside its forecast", () => {
    for (let seed = 0; seed < 40; seed++) {
      let b = createBattle([p("aldith", 0, 0), p("knights", 0, 1), p("hild", 1, 0), p("crossbows", 1, 1)],
        [
          p("axemen", 0, 0), p("spearmen", 0, 1), p("archers", 1, 0), p("chaplain", 1, 1)
        ], { ford: seed % 2 === 0, rain: seed % 3 === 0 }, seed);
      while (!b.outcome) {
        const a = decide(b, 0.4);
        const f = forecast(b, a);
        const { battle, events } = perform(b, a);
        for (const x of f) {
          const n = events.reduce((s, e) => s + (e.kind === "hit" && e.to === x.target && !e.counter ? e.troops : 0), 0);
          const fled = events.some((e) => e.kind === "gone" && e.to === x.target);
          if (!fled) expect(n).toBeGreaterThanOrEqual(x.min);
          expect(n).toBeLessThanOrEqual(x.max);
        }
        b = battle;
      }
    }
  });
  it("R-14: a skill has to recover", () => {
    let b = perform(duel("axemen", "menatarms"), { kind: "skill", target: "e1" }).battle;
    b = turn(b, "p1");
    expect(legalActions(b).some((a) => a.kind === "skill")).toBe(false);
    expect(() => perform(b, { kind: "skill", target: "e1" })).toThrow();
  });
  it("R-16: the cry strengthens each ally's next action, then fades", () => {
    const b = turn(createBattle([p("duncan", 0, 0), p("menatarms", 0, 1)], [p("menatarms", 0, 0), p("menatarms", 0, 1)], open, 5), "p1");
    const plain = hit(turn(b, "p2"), attack("e1"));
    let after = perform(b, { kind: "command", target: "p1" }).battle;
    while (current(after).id !== "p2") after = perform(after, { kind: "guard" }).battle;
    unit(after, "e1").guard = false;
    expect(hit(after, attack("e1"))).toBeGreaterThan(plain);
    expect(unit(perform(after, attack("e1")).battle, "p2").fury).toBe(false);
  });
  it("R-17: a unit stepping forward arrives guarding", () => {
    const b = turn(createBattle([p("knights", 1, 0), p("aldith", 0, 1)], [p("axemen", 0, 0)], open, 5), "p1");
    expect(unit(perform(b, { kind: "swap" }).battle, "p1").guard).toBe(true);
  });
  it("R-17: a unit swapped forward by another arrives guarding too", () => {
    const b = turn(createBattle([p("aldith", 0, 0), p("crossbows", 1, 0)], [p("axemen", 0, 0)], open, 5), "p1");
    expect(unit(perform(b, { kind: "swap" }).battle, "p2")).toMatchObject({ row: 0, guard: true });
  });
  it("R-18: locked shields last until their caller acts again, and not twice running", () => {
    let b = turn(createBattle([p("menatarms", 0, 0), p("spearmen", 0, 1)], [p("axemen", 0, 0)], open, 5), "p1");
    b = perform(b, { kind: "skill", target: "p1" }).battle;
    for (let i = 0; i < 6
      && current(b).id !== "p1"; i++) { expect(unit(b, "p2").wall).toBe("p1"); b = perform(b, { kind: "guard" }).battle; }
    expect(unit(b, "p2").wall).toBeNull();
    expect(legalActions(b).some((a) => a.kind === "skill")).toBe(false);
    b = perform(b, { kind: "guard" }).battle;
    while (current(b).id !== "p1") b = perform(b, { kind: "guard" }).battle;
    expect(legalActions(b).some((a) => a.kind === "skill")).toBe(true);
  });
  it("R-23: two companies close by shield a general", () => {
    const lone = turn(createBattle([p("knights", 0, 0)], [p("duncan", 0, 1), p("axemen", 0, 0)], open, 5), "p1");
    const held = turn(createBattle([p("knights", 0, 0)], [p("duncan", 0, 1), p("axemen", 0, 0), p("archers", 1, 1)], open, 5), "p1");
    expect(hit(held, attack("e1"))).toBeLessThan(hit(lone, attack("e1")) * 0.9);
  });
  it("R-19: shields and spears in front start on guard", () => {
    const b = createBattle([p("knights", 0, 0)], [p("menatarms", 0, 0), p("axemen", 0, 1), p("spearmen", 1, 0)], open, 5);
    expect(["e1", "e2", "e3"].map((id) => unit(b, id).guard)).toEqual([true, false, false]);
  });
  it("R-25: set spears strike back for their neighbours", () => {
    const b = turn(createBattle([p("axemen", 0, 0)], [p("archers", 0, 0), p("spearmen", 0, 1), p("archers", 0, 3)], open, 5), "p1");
    unit(b, "e2").brace = true;
    expect(forecast(b, attack("e1"))[0].counter).toBe(true);
    expect(forecast(b, attack("e3"))[0].counter).toBe(false);
    expect(unit(perform(b, attack("e1")).battle, "p1").troops).toBeLessThan(100);
  });
  it("R-25: set spears answer spears, but not bows", () => {
    const b = createBattle([p("spearmen", 0, 0), p("archers", 1, 0)], [p("spearmen", 0, 0)], open, 5);
    unit(b, "e1").brace = true;
    expect(forecast(turn(b, "p1"), attack("e1"))[0].counter).toBe(true);
    const c = turn(b, "p2"); unit(c, "e1").brace = true;
    expect(forecast(c, attack("e1"))[0].counter).toBe(false);
  });
  it("R-37: reports tell two of a kind apart", () => {
    const b = turn(createBattle([p("axemen", 0, 0)], [p("spearmen", 0, 0), p("spearmen", 1, 2)], open, 5), "p1");
    expect(perform(b, attack("e1")).battle.log.join()).toMatch(/Axemen hit Enemy Spearmen \(front 1\)/);
  });
  it("R-26: a wall falls with the company that made it", () => {
    const b = turn(createBattle([p("axemen", 0, 0)], [p("menatarms", 0, 0), p("archers", 0, 1)], open, 5), "p1");
    unit(b, "e1").wall = unit(b, "e2").wall = "e1";
    unit(b, "e1").troops = 1;
    expect(unit(perform(b, attack("e1")).battle, "e2").wall).toBeNull();
  });
  it("R-15: rain spoils bows; the ford spoils charges and slows waders", () => {
    expect(hit(duel("archers", "axemen", { ford: false, rain: true }), attack("e1"))).toBeLessThan(hit(duel("archers", "axemen"), attack("e1")));
    const ford = { ford: true, rain: false };
    expect(hit(duel("menatarms", "axemen", ford), attack("e1"))).toBeLessThan(hit(duel("menatarms", "axemen"), attack("e1")));
    const charge: Action = { kind: "skill", target: "e1" };
    expect(hit(duel("knights", "archers", ford), charge)).toBeLessThan(hit(duel("knights", "archers"), charge) * 0.7);
  });
});

describe("morale and ending", () => {
  it("R-20: losses shake a unit, and a fallen comrade shakes them all", () => {
    const b = turn(createBattle([p("axemen", 0, 0)], [p("menatarms", 0, 0), p("archers", 0, 1)], open, 2), "p1");
    unit(b, "e2").troops = 1;
    const { battle } = perform(b, attack("e2"));
    expect(unit(battle, "e2").gone).toBe("fallen");
    expect(unit(battle, "e1").morale).toBeLessThan(unit(b, "e1").morale);
  });
  it("R-21: wavering units hit less hard, and broken ones flee", () => {
    const b = turn(createBattle([p("axemen", 0, 0)], [p("menatarms", 0, 0), p("archers", 0, 1)], open, 2), "p1");
    const steady = hit(b, attack("e1"));
    unit(b, "p1").morale = 39;
    expect(hit(b, attack("e1"))).toBeLessThan(steady);
    unit(b, "e1").morale = 1;
    expect(unit(perform(b, attack("e1")).battle, "e1").gone).toBe("fled");
  });
  it("R-22: only a general can rally", () => {
    const b = turn(createBattle([p("aldith", 0, 0), p("archers", 1, 0)], [p("axemen", 0, 0)], open, 2), "p1");
    unit(b, "p2").morale = 20;
    expect(unit(perform(b, { kind: "rally", target: "p2" }).battle, "p2").morale).toBe(40);
    expect(legalActions(turn(b, "p2")).some((a) => a.kind === "rally")).toBe(false);
  });
  it("R-24: words are free, blows are not", () => {
    const b = turn(createBattle([p("duncan", 0, 0), p("archers", 1, 0)], [p("axemen", 0, 0)], open, 2), "p1");
    const held = perform(b, { kind: "command", target: "p1" }).battle;
    expect(current(held).id).toBe("p1");
    const line = turn(createBattle([p("aldith", 0, 0), p("axemen", 0, 1)], [p("axemen", 0, 0)], open, 2), "p1");
    unit(line, "p2").dragged = true;
    const firm = perform(line, { kind: "command", target: "p1" }).battle;
    expect(firm.log.join()).toMatch(/Guard the front/);
    expect(firm.order).not.toContain("p1"); // it takes the turn
    expect(unit(firm, "p2").guard).toBe(false); // and can't put a dragged company back under cover
    const rallied = perform(held, { kind: "rally", target: "p2" }).battle;
    expect(current(rallied).id).toBe("p1");
    expect(legalActions(rallied).some((a) => a.kind === "command" || a.kind === "rally")).toBe(false);
    expect(perform(rallied, attack("e1")).battle.order[0]).not.toBe("p1");
  });
  it("R-30: battles end by victory, retreat or nightfall", () => {
    let b = createBattle([p("aldith", 0, 0), p("menatarms", 0, 1)], [p("aldith", 0, 0)], open, 9);
    expect(perform(turn(b, "p1"), { kind: "retreat" }).battle.outcome).toBe("retreat");
    while (!b.outcome) b = perform(b, { kind: "guard" }).battle;
    expect([b.round, b.nightfall, b.outcome]).toEqual([MAX_ROUNDS, true, "loss"]);
  });
  it("R-33: a hopeless side yields, but a last stand with numbers does not", () => {
    const line = ["axemen", "axemen", "axemen", "axemen"].map((t, c) => p(t as TypeId, 0, c));
    const start = (last: number) => {
      const b = turn(createBattle(line, line, open, 3), "p4");
      for (const id of ["e2", "e3"]) unit(b, id).gone = "fallen";
      unit(b, "e4").troops = 1; unit(b, "e1").troops = last;
      return perform(b, attack("e4")).battle;
    };
    expect(start(30).outcome).toBe("win");
    expect(start(100).outcome).toBe("win"); // a last company, outnumbered more than two to one
    expect(start(220).outcome).toBeNull();
  });
  it("R-98: a side that yields sees its general ride away", () => {
    const b = turn(createBattle([
      p("axemen", 0, 0), p("axemen", 0, 1), p("axemen", 0, 2)
    ], [p("voss", 0, 0), p("axemen", 0, 1), p("axemen", 0, 2), p("axemen", 0, 3), p("chaplain", 1, 0), p("axemen", 1, 1)], open, 3), "p3");
    for (const id of ["e2", "e3", "e6"]) unit(b, id).gone = "fallen";
    unit(b, "e4").troops = 1; unit(b, "e1").troops = 30; unit(b, "e1").morale = 100;
    const after = perform(b, attack("e4")).battle;
    expect([after.outcome, unit(after, "e1").gone]).toEqual(["win", "fled"]);
    expect(after.log.join()).toMatch(/Voss rides away/);
  });
  it("R-100: holding makes the next blow half as hard again, once", () => {
    const b = turn({ ...createBattle([p("axemen", 0, 0)], [p("menatarms", 0, 0)], open, 1), round: 2 }, "p1");
    const held = perform(b, { kind: "guard" }).battle;
    expect(unit(held, "p1").ready).toBe(true);
    const again = turn(held, "p1"), tired = structuredClone(again);
    unit(tired, "p1").ready = false;
    const plain = hit(tired, attack("e1"));
    expect(hit(again, attack("e1")) / plain).toBeCloseTo(1.5, 1);
    expect(unit(perform(again, attack("e1")).battle, "p1").ready).toBe(false);
  });
  it("R-102: the forecast says what a strike back will cost", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const b = turn({ ...createBattle([p("axemen", 0, 0)], [p("spearmen", 0, 0)], open, seed), round: 2 }, "p1");
      unit(b, "e1").brace = true;
      const f = forecast(b, attack("e1"))[0], after = perform(b, attack("e1"));
      const lost = after.events.reduce((n, e) => n + (e.kind === "hit" && e.counter ? e.troops : 0), 0);
      expect(lost).toBeGreaterThanOrEqual(f.cost[0]);
      expect(lost).toBeLessThanOrEqual(f.cost[1]);
    }
  });
  it("R-107: late in the day a beaten side yields sooner", () => {
    const line = ["axemen", "axemen", "axemen", "axemen"].map((t, c) => p(t as TypeId, 0, c));
    const end = (round: number) => {
      const six = [...line, p("axemen", 1, 0), p("axemen", 1, 1)];
      const b = turn({ ...createBattle(six, six, open, 3), round }, "p4");
      for (const id of ["e2", "e3", "e6"]) unit(b, id).gone = "fallen";
      unit(b, "e4").troops = 1; unit(b, "e1").troops = 70; unit(b, "e5").troops = 30;
      for (const id of ["p1", "p2", "p3", "p5", "p6"]) unit(b, id).troops = 30;
      return perform(b, attack("e4")).battle.outcome;
    };
    expect([end(6), end(7)]).toEqual([null, "win"]);
  });
  it("R-94: round 1 blows are a fifth weaker", () => {
    const b = turn(createBattle([p("axemen", 0, 0)], [p("knights", 0, 0)], open, 1), "p1");
    const later = { ...b, round: 2 };
    expect(hit(b, attack("e1")) / hit(later, attack("e1"))).toBeCloseTo(0.8, 1);
  });
  it("R-35: a thinned chaplain heals less", () => {
    const heal = (own: number) => {
      const b = turn(createBattle([p("aldith", 0, 0), p("chaplain", 1, 0)], [p("axemen", 0, 0)], open, 3), "p2");
      unit(b, "p1").troops = 40; unit(b, "p2").troops = own;
      const after = perform(b, { kind: "skill", target: "p1" }).battle;
      expect(after.mended!.player).toBe(unit(after, "p1").troops - 40);
      return after.mended!.player;
    };
    expect([heal(100), heal(4)]).toEqual([25, 1]);
  });
  it("R-406: set spears cover nobody once they are beaten, or routed", () => {
    for (const end of ["troops", "morale"] as const) {
      let b = createBattle([p("axemen", 0, 0), p("menatarms", 0, 1)], [
        p("spearmen", 0, 0), p("archers", 0, 1), p("axemen", 0, 3), p("axemen", 1, 3)
      ], open, 3);
      b.units.find((u) => u.id === "e1")!.brace = true;
      expect(spearCover(b, b.units.find((u) => u.id === "e2")!)?.id).toBe("e1");
      b.units.find((u) => u.id === "e1")![end] = 1;
      b = perform(turn(b, "p1"), attack("e1")).battle;
      expect(b.units.find((u) => u.id === "e1")!.gone).toBeTruthy();
      expect(spearCover(b, b.units.find((u) => u.id === "e2")!)).toBeUndefined();
      const x = perform(turn(b, "p2"), attack("e2")).events; expect(x.some((e) => e.kind === "hit" && e.from === "e1")).toBe(false);
    }
  });
  it("R-403: a healer can heal every turn, whoever they serve", () => {
    for (const folk of ["england", "anjou"] as const) {
      let b = createBattle([p("aldith", 0, 0), p("chaplain", 1, 0)], [p("axemen", 0, 0)], { ...open, folk: { player: folk, enemy: "england" } }, 3);
      for (let i = 0; i < 3; i++) {
        while (current(b).id !== "p2") b = perform(b, { kind: "guard" }).battle;
        b.units.find((u) => u.id === "p1")!.troops = 60;
        b = perform(b, { kind: "skill", target: "p1" }).battle;
        expect(b.units.find((u) => u.id === "p1")!.troops).toBe(85);
      }
    }
  });
  it("R-34: healing stops at the starting size", () => {
    const b = turn(createBattle([
      p("aldith", 0, 0), p("chaplain", 1, 1), { ...p("spearmen", 1, 0), troops: 60 }
    ], [p("axemen", 0, 0)], open, 3), "p2");
    unit(b, "p3").troops = 50;
    expect(unit(perform(b, { kind: "skill", target: "p3" }).battle, "p3").troops).toBe(60);
  });
  it("R-31: auto-resolve plays legal turns to an end", () => {
    const b = autoResolve(createBattle([p("aldith", 0, 0), p("archers", 1, 0)], [p("axemen", 0, 0)], open, 9), 0.5);
    expect(b.outcome).toBe("win");
    expect(alive(b, "enemy")).toHaveLength(0);
  });
});
