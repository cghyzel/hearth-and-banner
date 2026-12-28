// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cues, player } from "../src/ui/sounds";
import { mount } from "../src/ui/app";
import { begin, newJourney } from "../src/core/journey";
import { loadCampaign, loadPrefs } from "../src/storage";
import { play } from "../src/ui/campaign";
import type { Event } from "../src/core/battle";
import { COMMANDS, SKILLS, UNITS, type TypeId } from "../src/data/units";

const shelf = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};
/** One company of a kind strikes another. */
function blow(type: TypeId, fast = false, text = "Attack", fallen = false, more: Event[] = []) {
  const b = structuredClone(begin(newJourney(7)).battle!), from = b.units[0], to = b.units.find((u) => u.side !== from.side)!;
  from.type = type;
  return cues(b, [
    { kind: "word", from: from.id, text }, { kind: "hit", from: from.id, to: to.id, troops: 9, counter: false }, ...more
  ], fast, fallen);
}
const clips = (c: { clip: string }[]) => c.map((x) => x.clip);

describe("sound", () => {
  it("R-304: every kind of company has a sound when it strikes", () => {
    const want: Partial<Record<TypeId, string[]>> = {
      archers: ["bow", "arrows"],
      longbowmen: ["bow", "arrows"],
      hild: ["bow", "arrows"],
      crossbows: ["crossbow"],
      mabel: ["crossbow"],
      handgunners: ["handgun"],
      maud: ["handgun"],
      cannon: ["cannon"]
    };
    const like = { bows: "archers", crossbows: "crossbows" } as Record<string, TypeId>;
    for (const id of Object.keys(UNITS) as TypeId[]) expect([id, clips(blow(id))]).toEqual([id, want[id] ?? want[like[UNITS[id].household ?? ""]] ?? ["sword"]]);
  });
  it("R-304: the hook and commands sound like themselves", () => {
    expect(clips(blow("billmen", false, SKILLS.hook.name))).toEqual(["hook"]);
    expect(clips(blow("wymond", false, COMMANDS.ride.name))).toEqual(["order", "sword"]);
  });
  it("R-304: sounds start with the drawing, sooner at fast speed", () => {
    const slow = blow("archers"), fast = blow("archers", true);
    expect(slow.map((c) => c.at)).toEqual([0.26, 0.52]); expect(fast.map((c) => c.at)).toEqual([0.1, 0.24]);
  });
  it("R-304: healing rings once, and a strike back adds nothing", () => {
    const b = begin(newJourney(7)).battle!, [a, c] = b.units;
    expect(clips(cues(b, [{
      kind: "heal",
      to: a.id,
      amount: 25
    }, { kind: "heal", to: c.id, amount: 12 }], false, false))).toEqual(["heal"]);
    expect(cues(b, [{ kind: "hit", from: a.id, to: c.id, troops: 3, counter: true }], false, false)).toEqual([]);
  });
  it("R-305: a general lost is heard after the blow", () => {
    const c = blow("menatarms", false, "Attack", true);
    expect(clips(c)).toEqual(["sword", "general"]);
    expect(c[1].at).toBeGreaterThan(c[0].at);
  });
});

describe("the sound button", () => {
  let root: HTMLElement, store: ReturnType<typeof shelf>, started: string[], made: number;
  const tap = (q: string) => root.querySelector<HTMLElement>(q)!.click();
  const flush = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    Element.prototype.animate = vi.fn() as never;
    store = shelf();
    started = [];
    made = 0;
    const node = () => ({
      connect: (n: unknown) => n,
      gain: { value: 1, setTargetAtTime() { /* */ } },
      threshold: {},
      ratio: {},
      knee: {},
      attack: {},
      release: {}
    });
    vi.stubGlobal("AudioContext", class {
      state = "suspended"; currentTime = 0; destination = {}; constructor() {
        made++;
      } async resume() {
        this.state = "running";
      } async suspend() { /* */ } async close() { /* */ } createGain = node; createDynamicsCompressor = node;
      async decodeAudioData(d: string) {
        return d;
      } createBufferSource() {
        const s = { buffer: "", connect: (n: unknown) => n, start: () => { started.push(s.buffer); }, stop() { /* */ } };
        return s;
      }
    });
    vi.stubGlobal("fetch", async (u: string) => ({ ok: true, arrayBuffer: async () => /([a-z]+)\.mp3/.exec(u)![1] }));
    root = document.createElement("div"); mount(root, store); tap("[data-do=fight]");
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
  it("R-303: battles are silent until sound is turned on, and it is remembered", async () => {
    const label = () => root.querySelector("[data-do=sound]")!.textContent;
    expect(label()).toBe("Sound: off"); for (let i = 0; i < 60; i++) { vi.advanceTimersByTime(300); await flush(); }
    expect([made, started]).toEqual([0, []]); expect(loadPrefs(store).sound).toBe(false);
    tap("[data-do=sound]"); await flush(); expect([label(), started, loadPrefs(store).sound]).toEqual(["Sound: on", ["order"], true]);
    tap("[data-do=sound]"); expect([label(), loadPrefs(store).sound]).toEqual(["Sound: off", false]);
  });
  it("R-303: the button leaves the turn on screen alone", () => {
    const field = root.querySelector(".field"); tap("[data-do=sound]"); expect(root.querySelector(".field")).toBe(field);
  });
  it("R-305: the end of a battle has its horn", async () => {
    tap("[data-do=sound]"); await flush(); started.length = 0;
    tap("[data-do=auto]");
    tap("[data-do=auto-yes]");
    for (let i = 0; i < 4000 && root.querySelector(".battle"); i++) { vi.advanceTimersByTime(300); await flush(); }
    await flush(); expect(["won", "lost"]).toContain(started.at(-1)); expect(started).toContain("sword");
  });
  it("R-306: the game carries on when sounds can't be loaded or played", async () => {
    vi.stubGlobal("fetch", async () => { throw new Error("offline"); }); tap("[data-do=sound]"); await flush();
    for (let i = 0; i < 30; i++) { vi.advanceTimersByTime(300); await flush(); }
    expect([started, !!root.querySelector(".battle")]).toEqual([[], true]);
    vi.stubGlobal("AudioContext", undefined); const p = player(); await p.wake(); p.play([{ clip: "sword", at: 0 }]); p.hush(); p.close();
  });
  describe("on the campaign map", () => {
    const heard = async (...q: string[]) => {
      started.length = 0;
      for (const x of q) { root.querySelector(x)!.dispatchEvent(new MouseEvent("click", { bubbles: true })); await flush(); }
      return [...started];
    };
    beforeEach(async () => {
      root = document.createElement("div");
      document.body.replaceChildren(root);
      play(root, store);
      tap("[data-do=story]"), tap("[data-do=pick]");
      tap("[data-side=england]");
    });
    it("R-371: it is silent until turned on, and battles share the choice", async () => {
      const label = () => root.querySelector("[data-do=sound]")!.textContent;
      expect(label()).toBe("Sound: off"); expect(await heard('[data-at="york"]', "[data-go=work]", "[data-job=fortify]")).toEqual([]);
      expect(await heard("[data-do=sound]")).toEqual(["turn"]); expect([label(), loadPrefs(store).sound]).toEqual(["Sound: on", true]);
      expect(await heard("[data-do=sound]")).toEqual([]); expect(loadPrefs(store).sound).toBe(false);
    });
    it("R-371: building, marching and ending a turn each have their sound, and Undo has none", async () => {
      await heard("[data-do=sound]"); expect(await heard('[data-at="york"]', "[data-go=work]")).toEqual([]);
      expect(await heard("[data-job=fortify]")).toEqual(["build"]); expect(await heard("[data-do=undo]")).toEqual([]);
      const s = loadCampaign(store)!.campaign, a = s.armies.find((x) => x.owner === "england" && x.at === "york")!;
      expect(await heard(`[data-army="${a.id}"]`)).toEqual([]);
      expect(await heard('[data-at="northumbria"]')).toEqual([]);
      expect(await heard("[data-do=march-here]")).toEqual(["march"]);
      expect(await heard("[data-do=end]")).toEqual([]); // it asks first
      expect(await heard("aside [data-do=end]")).toEqual(["turn"]);
    });
  });
});
