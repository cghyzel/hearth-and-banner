import type { Field, Placement } from "../core/battle";
import type { TypeId } from "./units";

const line = (front: (TypeId | null)[], back: (TypeId | null)[]): Placement[] =>
  [front, back].flatMap((r, row) => r.flatMap((type, col) => (type ? [{ type, row: row as 0 | 1, col }] : [])));

export type Scenario = {
  name: string; place: string; intro: { who: TypeId; text: string }[]; field: Field; prize: number; wits: number;
  enemy: Placement[]; forHire: TypeId[];
  /** R-120: the same enemy, drawn up three wide. */
  narrow: Placement[];
};
/** Where the later wars begin (R-110). */
export const LATER = 3;

/** Better arms and armour, shown on the muster screen (R-88). */
const kitted = (list: Placement[], ...kit: [TypeId, number, number][]): Placement[] =>
  list.map((p) => { const k = kit.find(([t]) => t === p.type); return k ? { ...p, arms: k[1], armour: k[2] } : p; });
/** Larger veteran companies, named on the muster screen. */
const strong = (list: Placement[], ...sizes: [TypeId, number][]): Placement[] =>
  list.map((p) => { const s = sizes.find(([t]) => t === p.type); return s ? { ...p, troops: s[1] } : p; });

/** Every company in a line made larger or smaller by the same share. */
const sized = (f: number, list: Placement[]): Placement[] => list.map((p) => ({ ...p, troops: Math.round((p.troops ?? 100) * f) }));

export const BATTLES: Scenario[] = [
  { name: "Smoke at Thornbeck", place: "The Tees valley, summer 1138", field: { ford: false, rain: false }, prize: 150, wits: 0.55,
    intro: [
      { who: "wymond", text: "Thirty head of cattle, two barns, and they stopped to eat the pig. No hurry in them, Aldith. Their bows are off on the end with nobody in front. I could be among them before they'd swallowed." },
      { who: "aldith", text: "You'd be among everybody else a moment later. Start at the end, away from the axes, or let them come to us first. And keep somebody in front of our own bows." },
    ],
    enemy: [...strong(line(["axemen", "menatarms", "knights", null], [null, null, null, "archers"]), ["knights", 90]), { type: "archers", row: 1, col: 1, troops: 80 }],
    narrow: strong(line(["axemen", "menatarms", null], [null, "archers", "archers"]), ["archers", 60]),
    forHire: ["spearmen", "archers", "axemen"] },
  { name: "The Long Acre", place: "Below the moor, a week later", field: { ford: false, rain: false }, prize: 200, wits: 0.85,
    intro: [
      { who: "aldith", text: "That's no raid. Seven companies, and a man in front of them singing." },
      { who: "wymond", text: "Duncan mac Raith. Beat him, or break his nerve, while no more than two of his companies are gone, and he's ours. After that he'll have a way out. Take him or not, the rest will fight on." },
    ],
    enemy: strong(line(["axemen", "duncan", "menatarms", "spearmen"], ["archers", null, "chaplain", "archers"]), ["duncan", 105], ["chaplain", 60]),
    narrow: strong(line(["axemen", "duncan", "menatarms"], ["archers", "chaplain", "archers"]), ["duncan", 115], ["chaplain", 60]),
    forHire: ["spearmen", "spearmen", "menatarms", "axemen", "archers", "archers", "crossbows", "chaplain", "knights"] },
  { name: "Carrow Ford", place: "The Tees in flood", field: { ford: true, rain: true }, prize: 0, wits: 0.85,
    intro: [
      { who: "wymond", text: "Named for my grandfather. He drowned in it." },
      { who: "aldith", text: "Voss holds the far bank. Mud spoils a charge, and wet strings are no friend to a bow." },
      { who: "voss", text: "Come across, both of you! I've changed sides three times this year and one hardly feels it." },
    ],
    enemy: sized(0.95, strong(kitted(line(["menatarms", "voss", "axemen", "spearmen"], [null, "chaplain", "archers", "crossbows"]), ["voss", 0, 1], ["menatarms", 1, 0]), ["voss", 110], ["chaplain", 60], ["crossbows", 90])),
    narrow: strong(kitted(line(["menatarms", "voss", "axemen"], ["chaplain", "archers", "crossbows"]), ["voss", 0, 1], ["menatarms", 1, 0]), ["voss", 110], ["chaplain", 60], ["crossbows", 90]),
    forHire: ["spearmen", "spearmen", "menatarms", "axemen", "archers", "archers", "crossbows", "chaplain", "knights"] },
  { name: "Sorley Moor", place: "The border, autumn 1432", field: { ford: false, rain: false }, prize: 240, wits: 0.75,
    intro: [
      { who: "maud", text: "Maud Ashlock, bells and other loud noises. They fire once, then they want feeding. Keep somebody large in front of them while they eat." },
      { who: "aldith", text: "Every Thorne names a daughter Aldith. The first one held this moor with shields. She'd have hated the smell." },
      { who: "voss", text: "A Thorne, on a moor, being stubborn! My family has always found yours so easy to find." },
    ],
    enemy: strong(kitted(line(["billmen", "voss", "menatarms", "spearmen"], ["longbowmen", "chaplain", "handgunners", "longbowmen"]), ["voss", 0, 1]), ["voss", 110], ["chaplain", 60]),
    narrow: strong(kitted(line(["billmen", "voss", "menatarms"], ["longbowmen", "chaplain", "handgunners"]), ["voss", 0, 1]), ["voss", 110], ["chaplain", 60]),
    forHire: ["billmen", "billmen", "menatarms", "spearmen", "longbowmen", "longbowmen", "handgunners", "handgunners", "crossbows", "chaplain", "knights"] },
  { name: "The Guns at Thornbeck", place: "Under the old tower, spring 1464", field: { ford: false, rain: false, corner: true }, prize: 0, wits: 0.8,
    intro: [
      { who: "aldith", text: "He's brought a cannon to my tower. It has stood three hundred years and he's brought a cannon." },
      { who: "maud", text: "One gun, one crew, and it can't be moved. Put a ball in it before it puts two in us." },
      { who: "voss", text: "Open the gate and I'll swear to anything you like! I've brought my own Bible." },
    ],
    enemy: sized(1.15, strong(kitted(line(["billmen", "voss", "menatarms", "spearmen"], ["handgunners", "cannon", "chaplain", "longbowmen"]), ["voss", 0, 1]), ["chaplain", 60])),
    narrow: strong(kitted(line(["billmen", "voss", "menatarms"], ["handgunners", "cannon", "chaplain"]), ["voss", 0, 1]), ["cannon", 80], ["handgunners", 80], ["chaplain", 60]),
    forHire: ["billmen", "billmen", "menatarms", "spearmen", "longbowmen", "longbowmen", "handgunners", "handgunners", "cannon", "cannon", "chaplain", "knights"] },
];
/** R-110: an army for each later battle, for those who start there. */
export const LATE_START: Record<number, { army: TypeId[]; silver: number; /** Fewer slots to fill when the line is three wide. */ less: number }> = {
  3: { army: ["aldith", "maud", "menatarms", "spearmen", "longbowmen"], silver: 450, less: 90 },
  4: { army: ["aldith", "maud", "menatarms", "billmen", "longbowmen"], silver: 700, less: 180 },
};

/** What you begin with (R-80). */
export const START: { army: TypeId[]; silver: number } = { army: ["aldith", "wymond", "menatarms", "archers"], silver: 70 };
