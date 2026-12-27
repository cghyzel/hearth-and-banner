import type { World } from "../../src/data/realm";

/** A map only the tests play on: seven invented provinces in a row and a bit, with realms, years and goods unlike Britain's. */
const box = (x: number, y: number): [number, number][] => [[x, y], [x + 100, y], [x + 100, y + 100], [x, y + 100]];
const says = { friend: "Good.", open: "Well?", cold: "No.", sworn: "Together." };
export const small: World = {
  id: "small", name: "The Test Isles", years: [1200, 1204], toWin: 5, hold: 2, big: 4, far: 1.8,
  realms: {
    reds: { name: "The Reds", ruler: "Queen Red", capital: "a", colour: "#aa2200", folk: "anjou", many: true, guard: 1, pitch: "First.", people: "the Reds" },
    blues: { name: "Blue", ruler: "King Blue", capital: "c", colour: "#2b6cb5", folk: "england", guard: 1, pitch: "Second.", people: "the Blues", harder: true },
    greens: { name: "Green", ruler: "King Green", capital: "e", colour: "#227744", folk: "scotland", guard: 2, pitch: "Third.", people: "the Greens" },
  },
  provinces: {
    a: { name: "Aland", city: "Aton", owner: "reds", pop: 24, dev: 2, fort: 1, unrest: 5, near: ["b", "g"], home: "miles", note: "A." },
    b: { name: "Bland", city: "Bton", owner: "free", pop: 16, dev: 2, fort: 1, unrest: 10, near: ["a", "c"], note: "B." },
    c: { name: "Cland", city: "Cton", owner: "blues", pop: 24, dev: 2, fort: 1, unrest: 5, near: ["b", "d"], home: "aumale", note: "C." },
    d: { name: "Dland", city: "Dton", owner: "free", pop: 16, dev: 1, fort: 1, unrest: 10, near: ["c", "e"], note: "D." },
    e: { name: "Eland", city: "Eton", owner: "greens", pop: 24, dev: 2, fort: 1, unrest: 5, near: ["d", "f"], home: "somerled", note: "E." },
    f: { name: "Fland", city: "Fton", owner: "free", pop: 14, dev: 1, fort: 0, unrest: 10, near: ["e", "g"], note: "F." },
    g: { name: "Gland", city: "Gton", owner: "free", pop: 14, dev: 1, fort: 0, unrest: 10, near: ["f", "a"], note: "G." },
  },
  fords: [["a", "b"]],
  goods: { a: { kind: "salt", name: "Salt", text: "Salt.", by: 0.2 }, b: { kind: "wool", name: "Wool", text: "Wool.", by: 0.06 }, c: { kind: "wool", name: "Fine wool", text: "More wool.", by: 0.1 }, d: { kind: "oak", name: "Oak", text: "Oak.", by: 0.4 }, e: { kind: "iron", name: "Iron", text: "Iron.", by: 0.25 }, f: { kind: "ore", name: "Ore", text: "Ore.", by: 15 }, g: { kind: "grain", name: "Grain", text: "Grain.", by: 3 } },
  start: { silver: { reds: 150, blues: 150, greens: 150 }, armies: [["miles", "a", "menatarms", "archers"], ["aumale", "c", "menatarms", "archers"], ["somerled", "e", "axemen", "archers"]] },
  houses: {
    miles: { short: "Miles", realm: "reds", age: 30, talent: "raider", oath: "Yes.", heirs: [] }, aumale: { short: "Aumale", realm: "blues", age: 30, talent: "keeper", oath: "Yes.", heirs: [] }, somerled: { short: "Somerled", realm: "greens", age: 30, talent: "hardy", oath: "Yes.", heirs: [] },
    ypres: { short: "Ypres", realm: null, age: 30, talent: "recruiter", oath: "Yes.", heirs: [] },
  },
  loyal: {}, coming: [{ who: "ypres", when: ["summer", 1201], to: "b", or: "greens", title: "A soldier for hire", text: "He'll go anywhere." }],
  happenings: [{ when: ["winter", 1200], title: "A cold winter", unrest: 5, at: "a" }],
  dilemmas: [{ id: "tolls", when: ["summer", 1202], title: "Silver or swords", real: "It happened.", asks: "Which?", answers: [{ id: "paid", name: "Silver" }, { id: "served", name: "Swords" }] }],
  chronicle: [{ when: ["winter", 1200], date: "1200", title: "A cold winter", text: "Very." }], reigns: { Everywhere: [["summer", 1200, "Nobody"]] },
  envoys: { reds: says, blues: says, greens: says },
  words: { intro: "Seven provinces.", span: "Four years", nearly: "Nearly there", ends: { win: ["Won", "Yes."], loss: ["Lost", "No."], "judged-win": ["Ahead", "Yes."], "judged-loss": ["Behind", "No."] } },
  art: { view: "0 0 800 400", heads: ["miles"], land: { a: box(0, 0), b: box(100, 0), c: box(200, 0), d: box(300, 0), e: box(300, 100), f: box(200, 100), g: box(100, 100) }, at: { a: [50, 50], b: [150, 50], c: [250, 50], d: [350, 50], e: [350, 150], f: [250, 150], g: [150, 150] }, west: [], ships: [], seas: [[600, 200, "The Test Sea"]], waves: [] },
};
