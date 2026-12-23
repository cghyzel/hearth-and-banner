import type { Field, Placement } from "../core/battle";
import type { TypeId } from "./units";

const line = (front: (TypeId | null)[], back: (TypeId | null)[]): Placement[] =>
  [front, back].flatMap((r, row) => r.flatMap((type, col) => (type ? [{ type, row: row as 0 | 1, col }] : [])));

export type Scenario = {
  name: string; place: string; intro: { who: TypeId; text: string }[]; field: Field; limit: number; wits: number;
  enemy: Placement[]; pool: TypeId[]; suggested: Placement[];
};

/** Larger veteran companies, named on the muster screen. */
const strong = (list: Placement[], ...sizes: [TypeId, number][]): Placement[] =>
  list.map((p) => { const s = sizes.find(([t]) => t === p.type); return s ? { ...p, troops: s[1] } : p; });

export const BATTLES: Scenario[] = [
  { name: "Smoke at Thornbeck", place: "The Tees valley, summer 1138", field: { ford: false, rain: false }, limit: 5, wits: 0.55,
    intro: [
      { who: "wymond", text: "Thirty head of cattle, two barns, and they stopped to eat the pig. They're not in a hurry, Aldith." },
      { who: "aldith", text: "Then we needn't be. Shields in front, bows behind. Nobody chases the pig." },
    ],
    enemy: line(["axemen", "spearmen", "axemen", null], [null, "archers", null, null]),
    pool: ["aldith", "wymond", "menatarms", "spearmen", "axemen", "archers"],
    suggested: line(["wymond", "aldith", "menatarms", null], [null, "archers", "spearmen", null]) },
  { name: "The Long Acre", place: "Below the moor, a week later", field: { ford: false, rain: false }, limit: 8, wits: 0.95,
    intro: [
      { who: "aldith", text: "That's no raid. Eight companies, and a man in front of them singing." },
      { who: "wymond", text: "Duncan mac Raith. Beat him, or break his nerve, while no more than two of his companies are gone, and he's ours. After that he'll have a way out. Take him or not, the rest will fight on." },
    ],
    enemy: strong(line(["axemen", "duncan", "menatarms", "spearmen"], ["archers", "spearmen", "chaplain", "archers"]), ["duncan", 120], ["menatarms", 110], ["axemen", 110]),
    pool: ["aldith", "wymond", "menatarms", "spearmen", "spearmen", "axemen", "archers", "archers", "crossbows", "knights", "chaplain"],
    suggested: line(["spearmen", "aldith", "menatarms", "wymond"], ["archers", "crossbows", "chaplain", "archers"]) },
  { name: "Carrow Ford", place: "The Tees in flood", field: { ford: true, rain: true }, limit: 8, wits: 0.85,
    intro: [
      { who: "wymond", text: "Named for my grandfather. He drowned in it." },
      { who: "aldith", text: "Voss holds the far bank. The water will slow our front line for two rounds. The mud spoils a charge all day, and wet strings are no friend to a bow." },
      { who: "voss", text: "Come across, both of you! I've changed sides three times this year and one hardly feels it." },
    ],
    enemy: strong(line(["menatarms", "voss", "axemen", "spearmen"], ["crossbows", "chaplain", "archers", null]), ["voss", 130], ["menatarms", 130], ["axemen", 120]).concat({ type: "spearmen", row: 1, col: 3, troops: 60 }),
    pool: ["aldith", "wymond", "menatarms", "menatarms", "spearmen", "spearmen", "axemen", "archers", "archers", "crossbows", "knights", "chaplain"],
    suggested: line(["spearmen", "aldith", "menatarms", "wymond"], ["spearmen", "crossbows", "chaplain", "archers"]) },
];
