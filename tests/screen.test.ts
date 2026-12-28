// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { KEY, load } from "../src/storage";
import { autoBattle, begin, newJourney, startAt } from "../src/core/journey";
import { mount } from "../src/ui/app";

const shelf = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};
let root: HTMLElement, store: ReturnType<typeof shelf>;
const tap = (q: string) => root.querySelector<HTMLElement>(q)!.click();
const has = (q: string) => !!root.querySelector(q);
const open = () => { root = document.createElement("div"); mount(root, store); };
const saved = () => load(store)!;
/** Lets the clock run until the test is true. */
const until = (f: () => boolean) => { for (let i = 0; i < 4000 && !f(); i++) vi.advanceTimersByTime(100); expect(f()).toBe(true); };
/** Orders are shown and nothing covers the board. */
const myTurn = () => has(".orders") && !has(".moment");

beforeEach(() => {
  vi.useFakeTimers(); vi.stubGlobal("matchMedia", () => ({ matches: false }));
  Element.prototype.animate = vi.fn() as never;
  store = shelf();
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("the screen", () => {
  it("R-146: the first battle brings in orders over three rounds", () => {
    open(); tap("[data-do=fight]"); until(myTurn);
    expect([
      has("[data-do=guard]"), has("[data-mode=skill]"), has("[data-mode=rally]"), has("[data-do=wait]")
    ]).toEqual([true, false, false, false]);
    const seen: Record<number, boolean[]> = {};
    until(() => {
      if (saved().battle!.outcome || saved().battle!.round > 3) return true;
      if (myTurn()) {
        const r = saved().battle!.round, s = (seen[r] ??= [false, false]);
        s[0] ||= has("[data-mode=skill]");
        s[1] ||= has("[data-mode=rally]");
        vi.advanceTimersByTime(400);
        tap("[data-do=guard]");
      }
      return false;
    });
    expect([seen[1], seen[2], seen[3]]).toEqual([[false, false], [true, false], [true, true]]);
  });
  it("R-146: every order can be shown at once, and stays shown", () => {
    open(); tap("[data-do=fight]"); until(myTurn); tap("[data-do=all-orders]");
    expect([has("[data-mode=skill]"), has("[data-do=swap]"), has("[data-do=all-orders]")]).toEqual([true, true, false]);
    open(); until(myTurn);
    expect(has("[data-mode=skill]")).toBe(true);
  });
  it("R-145: the chosen speed is remembered", () => {
    open(); tap("[data-do=fight]"); tap("[data-do=fast]"); open();
    expect(root.querySelector("[data-do=fast]")!.getAttribute("aria-pressed")).toBe("true");
  });
  it.each([["the first battle", 0], ["the last battle", 4]])("R-147: watching the captains gives the same result as skipping, in %s", (_, n) => {
    const j = begin(n ? startAt(9, n) : newJourney(5));
    store.setItem(KEY, JSON.stringify(j)); open();
    tap("[data-do=auto]"); tap("[data-do=auto-yes]");
    expect([has("[data-do=take-over]"), has("[data-do=auto-skip]"), has("[data-do=retreat]")]).toEqual([true, true, false]);
    until(() => saved().stage === "result");
    expect(saved().battle).toEqual(autoBattle(j).battle);
    expect(saved().auto).toBe(true);
  }, 20000);
  it("R-147: the player can take over again, or skip while watching", () => {
    open(); tap("[data-do=fight]"); tap("[data-do=auto]"); tap("[data-do=auto-yes]"); vi.advanceTimersByTime(5000);
    expect(has(".orders")).toBe(false);
    tap("[data-do=take-over]"); until(() => myTurn() || saved().stage !== "battle");
    expect(saved().stage).toBe("battle");
    tap("[data-do=auto]"); tap("[data-do=auto-yes]"); tap("[data-do=auto-skip]");
    expect([saved().stage, has(".page")]).toEqual(["result", true]);
    vi.advanceTimersByTime(20000); expect(has(".page")).toBe(true);
  });
  it("R-144, R-145: taking a general stops for them, and losses keep the old number until the blow lands", () => {
    const j = begin(startAt(3, 4)),
      b = j.battle!,
      shooter = b.units.find((u) => u.side === "player" && u.type === "longbowmen")!,
      voss = b.units.find((u) => u.type === "voss")!;
    b.order = [shooter.id, ...b.order.filter((x) => x !== shooter.id)];
    const near = structuredClone(j); near.battle!.units.find((u) => u.id === voss.id)!.troops = 2;
    store.setItem(KEY, JSON.stringify(near)); open(); tap(`[data-unit=${voss.id}]`); tap("[data-do=commit]");
    expect(root.querySelector(".moment")!.textContent).toContain("Sir Reynard Voss is taken!");
    expect(root.querySelector(".fate")!.textContent).toBe("Taken");
    until(() => !has(".moment"));
    store = shelf(); store.setItem(KEY, JSON.stringify(j)); open(); tap(`[data-unit=${voss.id}]`); tap("[data-do=commit]");
    const count = root.querySelector(`[data-unit=${voss.id}] .count`)!, now = saved().battle!.units.find((u) => u.id === voss.id)!.troops;
    expect([count.querySelector("s")!.textContent, count.querySelector("b")!.textContent]).toEqual([String(voss.troops), String(now)]);
    expect(has(".moment")).toBe(false);
  });
});
