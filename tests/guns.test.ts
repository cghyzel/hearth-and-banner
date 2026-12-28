import { describe, expect, it } from "vitest";
import {
  type Action, type Battle, type Placement, type Unit, alive, canSwap, createBattle, current, damage, forced, loadState, forecast,
  legalActions, perform, reachable, reloading, targets, unit
} from "../src/core/battle";
import { arrange, begin, hire, improve, kitCost, lineProblem, newJourney, next, startAt, type Journey } from "../src/core/journey";
import { decide } from "../src/core/tactics";
import { BATTLES, LATER } from "../src/data/battles";
import { EDGE, EFFECTS, UNITS, beaten, fears, type TypeId } from "../src/data/units";
import { company, icon, portrait, setEra } from "../src/art/figures";
import { KEY, load } from "../src/storage";
import { HABITS, PLAYERS, campaign, play } from "../scripts/simulate";

const NEW: TypeId[] = ["billmen", "longbowmen", "handgunners", "cannon"];
const dry = { ford: false, rain: false };
const at = (type: TypeId, row: 0 | 1, col: number, more: Partial<Placement> = {}): Placement => ({ type, row, col, ...more });
/** Puts one unit to act now, in round 2, so the closing rule stays out of the way. */
const turn = (b: Battle, id: string): Battle => ({
  ...structuredClone(b),
  round: 2,
  order: [id, ...b.units.map((u) => u.id).filter((x) => x !== id)]
});
const does = (b: Battle, a: Action) => perform(b, a).battle;
const field = () => createBattle([at("handgunners", 1, 0), at("cannon", 1, 1), at("maud", 1, 2), at("billmen", 0, 1), at("aldith", 0, 2)],
  [at("menatarms", 0, 0), at("archers", 1, 0), at("knights", 0, 1), at("spearmen", 0, 2)], dry, 5);

describe("later wars", () => {
  it("R-110: both later battles open with an army that can fight, and the first can lead to the second", () => {
    for (const i of [3, 4]) for (const narrow of [false, true]) {
      const j = startAt(3, i, narrow);
      expect(lineProblem(j)).toBeNull();
      expect(begin(j).battle!.units.filter((u) => u.side === "enemy")).toHaveLength(narrow ? 6 : 8);
      expect(j.silver).toBeGreaterThan(0);
    }
    const w = begin(startAt(3, 3)); w.battle!.outcome = "win";
    expect(next({ ...w, stage: "result" })).toMatchObject({ index: 4, stage: "muster" });
    expect(BATTLES[3].place + BATTLES[4].place).toMatch(/1432.*1464/);
  });
  it("R-111, R-121: the new companies are for hire only in the later battles, and cannon only in 1464", () => {
    BATTLES.forEach((b, i) => { for (const t of NEW) expect(b.forHire.includes(t)).toBe(i >= (t === "cannon" ? 4 : LATER)); });
  });
  it("R-126: a front company can step sideways to cover a gap", () => {
    const b = turn(createBattle([at("aldith", 0, 0), at("cannon", 1, 1)], [at("axemen", 0, 0)], dry, 1), "p1");
    expect(legalActions(b).filter((a) => a.kind === "swap" && a.col !== undefined)).toEqual([{ kind: "swap", col: 1 }]);
    expect(unit(does(b, { kind: "swap", col: 1 }), "p1")).toMatchObject({ row: 0, col: 1, guard: true });
  });
  it("R-127: waiting moves a turn to the end of the round, once, and costs nothing", () => {
    const b = turn(field(), "p4"); unit(b, "p4").rest.skill = 1;
    const w = does(b, { kind: "wait" });
    expect([w.order.at(-1), w.round, current(w).id]).toEqual(["p4", 2, b.order[1]]);
    let k = w; while (current(k).id !== "p4") k = does(k, { kind: "guard" });
    const g = turn(createBattle([at("menatarms", 0, 0), at("archers", 1, 0)], [at("axemen", 0, 0)], dry, 1), "p2");
    const held = does(does(g, { kind: "guard" }), { kind: "wait" });
    expect(held.units.filter((u) => u.kept?.guard
      && !u.guard)).toHaveLength(current(held).kept?.guard ? 1 : 0); // cover is kept while waiting
    expect([k.round, unit(k, "p4").rest.skill, legalActions(k).some((a) => a.kind === "wait")]).toEqual([2, 1, false]);
  });
  it("R-18: shields locked in a middle slot cover all four", () => {
    const b = turn(createBattle([0, 1, 2, 3].map((c) => at(c === 1 ? "menatarms" : "billmen", 0, c)), [at("axemen", 0, 0)], dry, 1), "p2");
    expect(does(b, { kind: "skill", target: "p2" }).units.filter((u) => u.wall === "p2")).toHaveLength(4);
    const end = turn(createBattle([
      0, 1, 2, 3
    ].map((c) => at(c === 0 ? "menatarms" : "billmen", 0, c)), [at("axemen", 0, 0)], dry, 1), "p1");
    expect(does(end, { kind: "skill", target: "p1" }).units.filter((u) => u.wall === "p1")).toHaveLength(3);
  });
  it("R-122: the years between the later wars fill the companies up again", () => {
    const j = startAt(1, 3); j.army.forEach((c) => { c.men = 60; });
    const w = begin(j); w.battle!.outcome = "win";
    expect(next({ ...w, stage: "result" }).army.every((c) => c.men === 100)).toBe(true);
    w.battle!.units.find((u) => u.id === "p3")!.gone = "fallen";
    const lost = next({ ...w, stage: "result" }), id = w.line[2].id;
    expect(lost.army.find((c) => c.id === id)).toMatchObject({ men: 60, arms: 0, armour: 0 });
  });
  it("R-123: Voss is taken when his side yields in 1464", () => {
    const b = turn(createBattle([
      at("cannon", 1, 0), at("aldith", 0, 0), at("knights", 0, 1)
    ], [at("voss", 0, 0), at("archers", 1, 1), ...([1, 2, 3] as const).map((c) => at("axemen", 0, c))], { ...dry, corner: true }, 1), "p1");
    b.units.filter((u) => u.type === "axemen").forEach((u) => { u.gone = "fallen"; });
    unit(b, "e1").troops = 30; unit(b, "e2").troops = 1; b.order = b.order.filter((id) => !unit(b, id).gone);
    expect(unit(does(b, { kind: "attack", target: "e2" }), "e1").gone).toBe("captured");
  });
  it("R-124: arms cost twice as much in the later wars", () => {
    const j = startAt(1, 3), c = j.army[0];
    expect(kitCost(c, "arms", j)).toBe(2 * kitCost(c, "arms", newJourney(1))!);
    expect(j.silver - improve(j, c.id, "arms").silver).toBe(kitCost(c, "arms", j));
  });
  it("R-125: a reloading cannon has nothing to decide", () => {
    const b = turn(field(), "p2");
    expect(forced(b)).toBe(false);
    unit(b, "p2").rest.shot = 1;
    expect([forced(b), loadState(b, unit(b, "p2"))]).toEqual([true, "Reloading"]);
    unit(b, "p1").rest.shot = 1;
    expect(loadState(b, unit(b, "p1"))).toBe("Nearly loaded");
    expect(hire({ ...startAt(1, 4) }, "cannon").army.at(-1)!.type).toBe("cannon");
  });
  it("R-112: a gun that fires misses its next turn's shot, then can fire again", () => {
    let b = does(turn(field(), "p1"), { kind: "attack", target: "e1" });
    expect(reloading(unit(b, "p1"))).toBe(true);
    // Its next turn: no shot. The one after: loaded.
    const again = (x: Battle) => { let k = x; do k = does(k, { kind: "guard" }); while (current(k).id !== "p1"); return k; };
    b = again(b);
    expect(legalActions(b).some((a) => a.kind === "attack")).toBe(false);
    expect(legalActions(b).some((a) => a.kind === "guard")).toBe(true);
    b = again(b);
    expect(legalActions(b).some((a) => a.kind === "attack")).toBe(true);
  });
  it("R-113: handguns ignore most armour, and frighten", () => {
    const b = turn(field(), "p1"), plain = { ...UNITS.handgunners };
    const hit = (armour: number) => damage(b, { from: unit(b, "p1"), to: { ...unit(b, "e2"), row: 0, armour } as Unit, power: 1 });
    expect(hit(1) / hit(0)).toBeGreaterThan(0.8);
    expect([plain.pierce! < 0.5, plain.shock! > 0]).toEqual([true, true]);
    const after = does(b, { kind: "attack", target: "e1" }), e = unit(after, "e1"), was = unit(b, "e1");
    expect(was.morale - e.morale).toBeGreaterThan((was.troops - e.troops) * 0.6 + 3);
  });
  it("R-114: a ball goes through to the company behind, guard or no guard", () => {
    const b = turn(field(), "p2");
    expect(forecast(b, { kind: "attack", target: "e1" }).map((f) => f.target)).toEqual(["e1", "e2"]);
    expect(forecast(b, { kind: "attack", target: "e2" }).map((f) => f.target)).toEqual(["e2"]);
    const open = turn(field(), "p2"); unit(open, "e1").guard = false;
    expect(forecast(b, { kind: "attack", target: "e1" })[0].max).toBe(forecast(open, { kind: "attack", target: "e1" })[0].max);
  });
  it("R-115: a cannon isn't moved, by itself or by anyone", () => {
    const b = field();
    expect(canSwap(b, unit(b, "p2"))).toBe(false);
    expect(legalActions(turn(b, "p2")).some((a) => a.kind === "swap")).toBe(false);
    const c = createBattle([at("aldith", 0, 1), at("cannon", 1, 1)], [at("axemen", 0, 0)], dry, 1);
    expect(legalActions(turn(c, "p1")).some((a) => a.kind === "swap" && a.col === undefined)).toBe(false);
    expect(() => does(turn(c, "p1"), { kind: "swap" })).toThrow();
  });
  it("R-116: ranks fire while reloading, for less, and stay loaded", () => {
    const b = turn(field(), "p1"); unit(b, "p1").rest.shot = 1;
    const full = turn(field(), "p1");
    expect(legalActions(b).some((a) => a.kind === "skill")).toBe(true);
    expect(forecast(b, { kind: "skill", target: "e1" })[0].max).toBeLessThan(forecast(full, { kind: "attack", target: "e1" })[0].max);
    expect(reloading(unit(does(full, { kind: "skill", target: "e1" }), "p1"))).toBe(false);
  });
  it("R-117: bills end a guard, locked shields or set spears, and nobody strikes back", () => {
    const b = turn(field(), "p4"); Object.assign(unit(b, "e4"), { brace: true, guard: true }); unit(b, "e3").wall = "e4";
    const before = unit(b, "p4").troops, after = does(b, { kind: "skill", target: "e4" }), e = unit(after, "e4");
    expect([e.guard, e.brace, unit(after, "e3").wall, unit(after, "p4").troops]).toEqual([false, false, null, before]);
    const next = turn(after, "e4");
    expect(legalActions(next).some((a) => a.kind === "guard" || a.kind === "skill")).toBe(false);
    expect(unit(does(next, { kind: "attack", target: "p4" }), "e4").dragged).toBe(false);
  });
  it("R-118: longbows lose nothing at the back row, and archers do", () => {
    const b = field(),
      shot = (type: TypeId, row: 0 | 1) => damage(b, { from: { ...unit(b, "p1"), type }, to: { ...unit(b, "e2"), row }, power: 1 });
    expect(shot("longbowmen", 1)).toBeCloseTo(shot("longbowmen", 0));
    expect(shot("archers", 1)).toBeLessThan(shot("archers", 0));
  });
  it("R-119: Maud loads every gun but her own, and still has her turn", () => {
    const b = turn(field(), "p3"); for (const id of ["p1", "p2", "p3"]) unit(b, id).rest.shot = 2;
    const after = does(b, { kind: "command", target: "p3" });
    expect(["p1", "p2", "p3"].map((id) => reloading(unit(after, id)))).toEqual([false, false, true]);
    expect(current(after).id).toBe("p3");
  });
  it("R-120: a line can be three wide everywhere, and nothing stands outside it", () => {
    for (const i of [0, 3, 4]) for (let s = 0; s < 4; s++) {
      let j: Journey = { ...startAt(s, i, true), silver: 3000 };
      for (const t of j.forHire) j = hire(j, t);
      const line = arrange(j.army, undefined, 3);
      expect(line.length).toBeLessThanOrEqual(6);
      expect([...line, ...j.line].every((p) => p.col < 3)).toBe(true);
      let b = begin({ ...j, line }).battle!;
      while (!b.outcome) { b = perform(b, decide(b, 0.5)).battle; expect(b.units.every((u) => u.col < 3)).toBe(true); }
    }
    expect(lineProblem(startAt(1, 3, true), [{ ...startAt(1, 3, true).line[0], col: 3 }])).toMatch(/3 wide/);
    const memory = { getItem: () => JSON.stringify(startAt(1, 4, true)), setItem: () => { } };
    expect(load(memory)).toMatchObject({ index: 4, narrow: true });
    expect(KEY).toBeTruthy();
    expect(newJourney(1).narrow).toBeUndefined();
  });
  it("R-102: the forecast holds for guns, cannon and bills", () => {
    for (const i of [3, 4]) for (let s = 0; s < 6; s++) {
      let b = begin({ ...startAt(s, i), silver: 0 }).battle!;
      while (!b.outcome) {
        const a = decide(b, 0.6), f = forecast(b, a), { battle, events } = perform(b, a);
        for (const x of f) {
          const lost = events.reduce((n, e) => n + (e.kind === "hit" && e.to === x.target && !e.counter ? e.troops : 0), 0);
          expect(lost).toBeGreaterThanOrEqual(x.min); expect(lost).toBeLessThanOrEqual(x.max);
        }
        b = battle;
      }
    }
  });
});
describe("later balance", () => {
  const F: TypeId[] = ["aldith", "menatarms", "billmen", "spearmen"];
  const line = (...back: TypeId[]): Placement[] => [...F.map((t, c) => at(t, 0, [
    1, 2, 0, 3
  ][c], { troops: 85 })), ...back.map((t, c) => at(t, 1, c, { troops: 85 }))];
  it("R-71: no one kind of company is the answer to both later battles", () => {
    const wins = (i: number, l: Placement[]) => Array.from({ length: 50 }, (_, s) => +(play(i, PLAYERS.sensible, s * 31
      + 7, l).outcome === "win")).reduce((a, b) => a + b);
    const mixed = [3, 4].map((i) => wins(i, line("maud", "handgunners", "longbowmen", "cannon")));
    // Cannon can't be had in 1432 at all, so it can't be the answer to both.
    for (const t of ["handgunners", "longbowmen"] as TypeId[]) {
      const same = [3, 4].map((i) => wins(i, line("maud", t, t, t)));
      expect(same[0] - mixed[0] > 5 && same[1] - mixed[1] > 5).toBe(false);
    }
  }, 30000);
  it("R-70: careful play beats careless play in the later wars", () => {
    const rate = (who: string) => Array.from({ length: 24 }, (_, s) => campaign(HABITS["refill, hire"], s, "hild", "duncan", PLAYERS[who], 3)).filter((r) => r.log[0].win).length;
    expect(rate("sensible")).toBeGreaterThan(rate("careless"));
  }, 30000);
});
describe("jobs", () => {
  it("R-133: foot reach only what is near, and riders reach any company with nobody in front of it", () => {
    const foes = [at("spearmen", 0, 0), at("chaplain", 1, 0), at("archers", 1, 3), at("menatarms", 0, 2)];
    const sees = (type: TypeId, col: number, f = foes) => {
      const b = turn(createBattle([at(type, 0, col)], f, dry, 1), "p1");
      return reachable(b, current(b)).map((u) => u.id);
    };
    for (const t of ["knights", "wymond"] as TypeId[]) for (const c of [0, 3]) expect(sees(t, c)).toEqual(["e1", "e3", "e4"]);
    expect(sees("axemen", 0)).toEqual(["e1"]);
    expect(sees("axemen", 3)).toEqual(["e3", "e4"]);
    expect(sees("axemen", 0, [at("spearmen", 0, 3)])).toEqual(["e1"]); // nobody near: they go to the nearest
  });
  it("R-133: a mounted general's own order can't pass a standing company either", () => {
    const foe: Placement[] = [
      { type: "spearmen", row: 0, col: 0 }, { type: "archers", row: 1, col: 0 }, { type: "archers", row: 1, col: 1 }
    ];
    for (const type of ["wymond", "henry", "ypres", "miles"] as const) {
      const b = createBattle([{ type, row: 0, col: 0 }], foe, dry, 1), me = alive(b, "player")[0];
      expect(targets(b, "command", me).map((u) => `${u.row}${u.col}`).sort()).toEqual(["00", "11"]);
    }
  });
  it("R-133: in the first battle Wymond can charge the uncovered archers at once", () => {
    const j = begin(newJourney(1)), b = turn(j.battle!, j.battle!.units.find((u) => u.type === "wymond")!.id);
    expect(reachable(b, current(b)).some((u) => u.type === "archers")).toBe(true);
  });
  it("R-132: four men or fewer break and run", () => {
    const b = turn(createBattle([at("axemen", 0, 0)], [at("axemen", 0, 0), at("axemen", 0, 1)], dry, 1), "p1");
    const f = forecast(b, { kind: "attack", target: "e1" })[0];
    unit(b, "e1").troops = f.max + 2;
    expect(unit(does(b, { kind: "attack", target: "e1" }), "e1").gone ?? "standing").toMatch(/standing|fled/);
    unit(b, "e1").troops = f.min + 4;
    expect(["fled", "fallen"]).toContain(unit(does(b, { kind: "attack", target: "e1" }), "e1").gone);
  });
  it("R-136, R-137: Aldith takes half the blows meant for one neighbour, until she acts again", () => {
    const b = turn(createBattle([
      at("aldith", 0, 1), at("archers", 0, 0), at("spearmen", 0, 3)
    ], [at("axemen", 0, 0), at("archers", 1, 0)], dry, 1), "p1");
    expect(legalActions(b).flatMap((a) => (a.kind === "skill" ? [a.target] : []))).toEqual(["p2"]); // only somebody beside or behind her
    const a = does(b, { kind: "skill", target: "p2" });
    expect([unit(a, "p2").ward, unit(a, "p1").guard, unit(a, "p1").ready]).toEqual(["p1", true, true]);
    const axes = turn(a, "e1");
    expect(forecast(axes, { kind: "attack", target: "p2" }).map((f) => f.target)).toEqual(["p2", "p1"]);
    const alone = structuredClone(axes); unit(alone, "p2").ward = null;
    const max = (x: Battle) => forecast(x, { kind: "attack", target: "p2" })[0].max;
    expect(Math.abs(max(axes) - max(alone) / 2)).toBeLessThanOrEqual(1);
    const after = does(axes, { kind: "attack", target: "p2" });
    expect([unit(after, "p2").troops < 100, unit(after, "p1").troops < 100]).toEqual([true, true]);
    const said = forecast(axes, { kind: "attack", target: "p2" });
    for (const f of said) { const lost = 100 - unit(after, f.target).troops; expect(lost >= f.min && lost <= f.max).toBe(true); }
    expect(forecast(axes, { kind: "skill", target: "p2" }).map((f) => f.target)).toEqual(["p2", "p1"]); // Hew sweeps past
    expect(after.log.join()).toMatch(/Aldith Thorne shares the blow meant for Archers: \d+ lost/);
    expect(unit(after, "e1").troops).toBeLessThan(100); // she strikes back
    const gun = turn(createBattle([at("aldith", 0, 1), at("spearmen", 0, 0)], [at("cannon", 1, 0), at("axemen", 0, 0)], dry, 1), "p1");
    const shot = turn(does(gun, { kind: "skill", target: "p2" }), "e1");
    expect(forecast(shot, { kind: "attack", target: "p2" }).map((f) => f.target)).toEqual(["p2"]); // a cannon gets past, even at one company
    expect(unit(turn(a, "p1"), "p2").ward).toBe("p1");
    let c = a; while (current(c).id !== "p1") c = does(c, { kind: "guard" });
    expect(unit(c, "p2").ward ?? null).toBeNull();
    const fallen = structuredClone(axes); unit(fallen, "p1").troops = 5;
    expect(unit(does(fallen, { kind: "attack", target: "p2" }), "p2").ward).toBeNull();
  });
  it("R-12: guarding and locked shields don't add together", () => {
    const b = turn(createBattle([at("axemen", 0, 0)], [at("axemen", 0, 0)], dry, 1), "p1"),
      low = () => forecast(b, { kind: "attack", target: "e1" })[0].max;
    unit(b, "e1").guard = true; const guarded = low();
    unit(b, "e1").wall = "e1";
    expect(low()).toBe(guarded);
  });
  it("R-137: whoever calls locked shields takes a quarter of the blows on the others", () => {
    const b = turn(createBattle([at("menatarms", 0, 1), at("menatarms", 0, 2)], [at("axemen", 0, 2), at("crossbows", 1, 0)], dry, 1), "p1");
    const a = turn(does(b, { kind: "skill", target: "p1" }), "e1");
    const [other, caller] = forecast(a, { kind: "attack", target: "p2" });
    expect([other.target, caller.target]).toEqual(["p2", "p1"]);
    expect(Math.abs(other.max - 3 * caller.max)).toBeLessThanOrEqual(3);
    expect(forecast(a, { kind: "attack", target: "p1" })).toHaveLength(1); // nobody shares the caller's own
    expect(forecast(turn(a, "e2"), { kind: "skill", target: "p2" })).toHaveLength(1); // aimed bolts ignore cover
  });
  it("R-137: a company covered by another shares arrows, but no blows hand to hand", () => {
    const b = createBattle([
      at("menatarms", 1, 1), at("spearmen", 0, 1), at("archers", 0, 2)
    ], [at("knights", 0, 2), at("archers", 1, 0)], dry, 1);
    unit(b, "p3").wall = "p1";
    const hit = (who: string) => forecast(turn(structuredClone(b), who), { kind: "attack", target: "p3" }).map((f) => f.target);
    expect(hit("e1")).toEqual(["p3"]); expect(hit("e2")).toEqual(["p3", "p1"]);
    const open = structuredClone(b);
    open.units = open.units.filter((u) => u.id !== "p2");
    expect(forecast(turn(open, "e1"), { kind: "attack", target: "p3" }).map((f) => f.target)).toEqual(["p3", "p1"]);
  });
  it("R-136: Aldith cannot stand in front of a company from behind it", () => {
    const b = turn(createBattle([at("aldith", 1, 1), at("spearmen", 0, 1), at("archers", 1, 0)], [at("axemen", 0, 0)], dry, 1), "p1");
    expect(legalActions(b).flatMap((a) => (a.kind === "skill" ? [a.target] : []))).toEqual(["p3"]);
  });
  it("R-137: when Aldith and locked shields cover the same company, only she shares the blow", () => {
    const b = turn(createBattle([at("aldith", 0, 1), at("archers", 0, 2), at("menatarms", 0, 3)], [at("axemen", 0, 2)], dry, 1), "p1");
    unit(b, "p2").ward = "p1"; unit(b, "p2").wall = "p3";
    expect(forecast(turn(b, "e1"), { kind: "attack", target: "p2" }).map((f) => f.target)).toEqual(["p2", "p1"]);
  });
  it("R-142: a shared blow says so, so the screen can name it", () => {
    const b = turn(createBattle([at("menatarms", 0, 1), at("menatarms", 0, 2)], [at("axemen", 0, 2)], dry, 1), "p1");
    const { events } = perform(turn(does(b, { kind: "skill", target: "p1" }), "e1"), { kind: "attack", target: "p2" });
    expect(events.flatMap((e) => (e.kind === "hit" && !e.counter ? [[e.to, !!e.shared]] : []))).toEqual([["p2", false], ["p1", true]]);
  });
  it("R-409: every soldier and general has two whole arms, of one length", () => {
    for (const battle of [
      0, 3, 4
    ]) {
      setEra(battle);
      for (const people of battle ? [null] : [null, "england", "scotland", "anjou", "free"]) for (const u of Object.values(UNITS)) {
        const one = company(u.id, "player", 1, 100, !!u.general, 1, people),
          upper = [...one.matchAll(/<path d="M([-\d.]+) ([-\d.]+)L([-\d.]+) ([-\d.]+)L[-\d. ]+" fill="none" stroke="#[0-9a-f]+" stroke-width="4.3"/g)].map((m) => m.slice(1).map(Number));
        expect(upper, `${people} ${u.id}`).toHaveLength(one.includes('class="raised"')
          ? 6
          : /M-7.8-8.2L[^"]+"[^>]+"4.2"/.test(one)
            ? 1
            : 2);
        for (const [a, b, x, y] of upper) {
          const long = Math.hypot(x - a, y - b);
          expect(long).toBeGreaterThan(5.5);
          expect(long).toBeLessThan(10);
          expect(Math.abs(a)).toBeGreaterThan(6.5);
        }
      }
    } setEra(0);
  });
  it("R-412: every effect has a picture of its own", () => {
    const all = Object.keys(EFFECTS).filter((k) => k !== "No general").map((k) => icon(k)); expect(new Set(all).size).toBe(all.length);
  });
  it("R-141, R-143: every company and general has a drawing, and gear follows the date", () => {
    const draw = (battle: number) => {
      setEra(battle);
      return Object.fromEntries(Object.values(UNITS).map((u) => [u.id, company(u.id, "player", 100, 100, !!u.general)]));
    };
    const [early, late, last] = [draw(0), draw(3), draw(4)];
    for (const u of Object.values(UNITS)) {
      expect(early[u.id]).not.toMatch(/undefined|NaN/);
      if (u.general) expect(portrait(u.id)).toContain("<svg");
    }
    for (const id of ["menatarms", "knights", "voss"]) expect(new Set([early[id], late[id], last[id]]).size).toBe(3);
    expect(late.spearmen).not.toBe(early.spearmen);
    expect(company("archers", "enemy", 10, 100, false).length).toBeLessThan(company("archers", "enemy", 100, 100, false).length);
  });
  it("R-134: locked shields shelter whoever stands behind the caller", () => {
    const b = turn(createBattle([
      at("menatarms", 0, 1), at("handgunners", 1, 1), at("archers", 1, 2)
    ], [at("archers", 0, 0)], dry, 1), "p1");
    const a = does(b, { kind: "skill", target: "p1" });
    expect([unit(a, "p2").wall, unit(a, "p3").wall]).toEqual(["p1", null]);
  });
  it("R-130: every kind beats the next one round the ring, by the same edge", () => {
    const b = createBattle([at("axemen", 0, 0)], [at("axemen", 0, 0)], dry, 1);
    const hit = (from: TypeId, to: TypeId) => damage(b, {
      from: { ...unit(b, "p1"), type: from },
      to: { ...unit(b, "e1"), type: to } as Unit,
      power: 1
    });
    const plain = (from: TypeId, to: TypeId) => hit(from, to) * (100 + UNITS[to].armour * 4) / UNITS[from].attack;
    for (const [from, prey, other] of [
      ["spearmen", "knights", "axemen"], ["knights", "archers", "axemen"], ["archers", "axemen", "menatarms"],
      ["axemen", "menatarms", "knights"], ["menatarms", "spearmen", "knights"]
    ] as [TypeId, TypeId, TypeId][])
      expect(plain(from, prey) / plain(from, other)).toBeCloseTo(1 + EDGE);
  });
  it("R-131: everyone's job is told in words, and the first war never mentions bills or guns", () => {
    for (const u of Object.values(UNITS)) {
      expect(u.job).toBeTruthy();
      if (u.kind !== "clergy" && u.id !== "cannon") expect(beaten(u, true).length).toBeGreaterThan(0);
    }
    expect(fears(UNITS.menatarms, false)).toEqual(["axes", "crossbows"]);
    expect(fears(UNITS.knights, true)).toEqual(["spears", "bills"]);
    expect(Object.values(UNITS).flatMap((u) => [...beaten(u, false), ...fears(u, false)]).some((w) => /bills|guns/.test(w))).toBe(false);
  });
});
