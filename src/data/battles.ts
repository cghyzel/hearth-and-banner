import type { Field, Placement } from "../core/battle";
import type { TypeId } from "./units";

const line = (front: (TypeId | null)[], back: (TypeId | null)[]): Placement[] =>
  [front, back].flatMap((r, row) => r.flatMap((type, col) => (type ? [{ type, row: row as 0 | 1, col }] : [])));

export type Scenario = {
  name: string; place: string; intro: { who: TypeId; text: string }[]; field: Field; prize: number; wits: number;
  enemy: Placement[]; forHire: TypeId[];
};

/** Better arms and armour, shown on the muster screen (R-88). */
const kitted = (list: Placement[], ...kit: [TypeId, number, number][]): Placement[] =>
  list.map((p) => { const k = kit.find(([t]) => t === p.type); return k ? { ...p, arms: k[1], armour: k[2] } : p; });
/** Larger veteran companies, named on the muster screen. */
const strong = (list: Placement[], ...sizes: [TypeId, number][]): Placement[] =>
  list.map((p) => { const s = sizes.find(([t]) => t === p.type); return s ? { ...p, troops: s[1] } : p; });

export const BATTLES: Scenario[] = [
  { name: "Smoke at Thornbeck", place: "The Tees valley, summer 1138", field: { ford: false, rain: false }, prize: 120, wits: 0.55,
    intro: [
      { who: "wymond", text: "Thirty head of cattle, two barns, and they stopped to eat the pig. They're not in a hurry, Aldith." },
      { who: "aldith", text: "Then we needn't be. Shields in front, bows behind. Nobody chases the pig." },
    ],
    enemy: line(["axemen", "spearmen", "axemen", null], [null, "archers", null, null]),
    forHire: ["spearmen", "archers", "axemen"] },
  { name: "The Long Acre", place: "Below the moor, a week later", field: { ford: false, rain: false }, prize: 180, wits: 0.95,
    intro: [
      { who: "aldith", text: "That's no raid. Seven companies, and a man in front of them singing." },
      { who: "wymond", text: "Duncan mac Raith. Beat him, or break his nerve, while no more than two of his companies are gone, and he's ours. After that he'll have a way out. Take him or not, the rest will fight on." },
    ],
    enemy: strong(line(["axemen", "duncan", "menatarms", "spearmen"], ["archers", null, "chaplain", "archers"]), ["duncan", 110], ["axemen", 90], ["menatarms", 90]),
    forHire: ["spearmen", "spearmen", "menatarms", "axemen", "archers", "archers", "crossbows", "chaplain", "knights"] },
  { name: "Carrow Ford", place: "The Tees in flood", field: { ford: true, rain: true }, prize: 0, wits: 0.75,
    intro: [
      { who: "wymond", text: "Named for my grandfather. He drowned in it." },
      { who: "aldith", text: "Voss holds the far bank. The water will slow our front line for two rounds. The mud spoils a charge all day, and wet strings are no friend to a bow." },
      { who: "voss", text: "Come across, both of you! I've changed sides three times this year and one hardly feels it." },
    ],
    enemy: strong(kitted(line(["menatarms", "voss", "axemen", "spearmen"], [null, "chaplain", "archers", "crossbows"]), ["voss", 0, 1], ["menatarms", 1, 0]), ["voss", 110], ["axemen", 85], ["crossbows", 85]),
    forHire: ["spearmen", "spearmen", "menatarms", "axemen", "archers", "archers", "crossbows", "chaplain", "knights"] },
];

/** What you begin with (R-80). */
export const START: { army: TypeId[]; silver: number } = { army: ["aldith", "wymond", "menatarms", "archers"], silver: 70 };
