export type Reach = "melee" | "reach" | "ranged";
export type TypeId = "menatarms" | "spearmen" | "axemen" | "archers" | "crossbows" | "knights" | "chaplain"
  | "billmen" | "longbowmen" | "handgunners" | "cannon" | "maud"
  | "aldith" | "wymond" | "hild" | "duncan" | "voss" | "mabel" | "cadell";
/** R-130: what a company is, for who beats whom. */
export type Kind = "shields" | "spears" | "blades" | "riders" | "shooters" | "clergy";
export type CommandId = "hold" | "ride" | "loose" | "cry" | "whisper" | "relight";
export type SkillId = "wall" | "brace" | "cleave" | "volley" | "aimed" | "picked" | "charge" | "tend" | "hook" | "ranks" | "hail" | "ward";

export type UnitType = {
  id: TypeId; name: string; reach: Reach; attack: number; armour: number; speed: number; morale: number;
  price: number; mounted?: boolean; gun?: boolean; fixed?: boolean; kind: Kind; job: string; beats: Kind[]; pierce?: number; shock?: number; skill?: SkillId; note: string;
  general?: { epithet: string; command: CommandId; trait: string; invented: true; bio: string };
};

export const SKILLS: Record<SkillId, { name: string; rest: number; text: string }> = {
  ward: { name: "Protect", rest: 2, text: "Pick a company beside or behind her. Until her next turn she guards, takes half of any blow aimed at it alone, and strikes back hand to hand, unless set spears do. Volleys, wide swings and cannon get past. Her next blow lands 50% harder." },
  wall: { name: "Lock shields", rest: 2, text: "This unit, two each side and whoever is behind it take 45% less until it acts again. It takes a quarter of each blow on the others, unless Aldith stands in for them. Its next blow lands 50% harder." },
  brace: { name: "Set spears", rest: 1, text: "Take 45% less until the next turn, and strike back at riders and anyone on foot who attack this unit, those beside it or the one in front. The next blow after that lands 50% harder." },
  cleave: { name: "Wide swing", rest: 2, text: "Hit one enemy a little less hard, and those either side of it for just over half." },
  volley: { name: "Volley", rest: 3, text: "Shoot at a whole row, for 60% damage each." },
  aimed: { name: "Aimed bolts", rest: 3, text: "Half as much damage again, and guarding doesn't help." },
  picked: { name: "Picked shots", rest: 3, text: "Half as much damage again, and guarding doesn't help." },
  charge: { name: "Charge", rest: 3, text: "Half as much damage again and a blow to morale. Spears blunt it and strike back. At a ford it is little better than a plain attack." },
  hook: { name: "Hook and drag", rest: 2, text: "A full blow that ignores guarding and ends it, along with locked shields or set spears on that company. It can't take cover on its next turn. Nobody strikes back." },
  ranks: { name: "Shoot in turns", rest: 2, text: "Half shoot while half load: 55% damage, even while reloading, and no reloading after." },
  hail: { name: "Hail shot", rest: 2, text: "Loose stones and scrap at the whole front row, for 65% damage each. Then reload." },
  tend: { name: "Heal", rest: 2, text: "Return 25 troops and 12 morale to an ally, and half that to those beside it. Never above what a company started the battle with. Never more than are still standing, and less as the chaplain's own company thins." },
};

export const COMMANDS: Record<CommandId, { name: string; rest: number; text: string }> = {
  hold: { name: "Guard the front", rest: 4, text: "Your whole front row guards, each until it next acts, and gains 12 morale. No harder blow after it." },
  ride: { name: "Round the flank", rest: 3, text: "Strike any enemy, even in the back row, for a third more." },
  loose: { name: "Shoot together", rest: 3, text: "Every ranged unit on your side that is loaded shoots one enemy for 60% damage. Best with three or more shooters." },
  relight: { name: "Reload all guns", rest: 4, text: "Every other gun and cannon on your side is loaded at once. Her own still takes its turn. Doesn't use the turn." },
  whisper: { name: "Shake their nerve", rest: 4, text: "One enemy company loses 24 morale. Doesn't use the turn." },
  cry: { name: "War cry", rest: 4, text: "All enemies lose 12 morale. Your side's next attacks hit 20% harder. Doesn't use the turn." },
};

/** R-130: the edge a company has over the kind it beats. */
export const EDGE = (globalThis as { EDGE?: number }).EDGE ?? 0.35;
const list: UnitType[] = [
  { id: "menatarms", name: "Men-at-arms", kind: "shields", job: "Hold the line", beats: ["spears"], reach: "melee", attack: 23, armour: 16, speed: 9, morale: 78, price: 70, skill: "wall",
    note: "Mail and big shields. Locked together, they cover the whole row." },
  { id: "spearmen", name: "Spearmen", kind: "spears", job: "Stop horses", beats: ["riders"], reach: "reach", attack: 18, armour: 11, speed: 10, morale: 70, price: 65, skill: "brace",
    note: "Strongest in the front row, but they strike from the back too." },
  { id: "axemen", name: "Axemen", kind: "blades", job: "Break shields", beats: ["shields"], reach: "melee", attack: 24, armour: 8, speed: 11, morale: 72, price: 70, skill: "cleave",
    note: "Hit hard, die easily." },
  { id: "archers", name: "Archers", kind: "shooters", job: "Shoot down axemen", beats: ["blades"], reach: "ranged", attack: 17, armour: 4, speed: 12, morale: 62, price: 65, skill: "volley",
    note: "Shoot anyone in either row. Keep them behind somebody." },
  { id: "crossbows", name: "Crossbowmen", kind: "shooters", job: "Pierce armour", beats: ["shields"], reach: "ranged", attack: 23, armour: 7, speed: 8, morale: 64, price: 70, skill: "aimed",
    note: "Their bolts ignore half of any armour." },
  { id: "knights", name: "Knights", kind: "riders", job: "Ride down bowmen", beats: ["shooters"], reach: "melee", attack: 25, armour: 15, speed: 13, morale: 82, price: 90, mounted: true, skill: "charge",
    note: "Fast and heavy. They ride round to anyone left uncovered." },
  { id: "chaplain", name: "Chaplain", kind: "clergy", job: "Heal and hearten", beats: [], reach: "melee", attack: 7, armour: 4, speed: 8, morale: 75, price: 60, skill: "tend",
    note: "Binds wounds and steadies nerves from the back row." },
  { id: "billmen", name: "Billmen", kind: "blades", job: "Unhorse riders, open walls", beats: ["riders"], reach: "melee", attack: 25, armour: 12, speed: 8, morale: 76, price: 80, skill: "hook",
    note: "Long hooked blades. They drag a company out of its guard." },
  { id: "longbowmen", name: "Longbowmen", kind: "shooters", job: "Shoot down axes and bills, in either row", beats: ["blades"], reach: "ranged", attack: 17, armour: 4, speed: 12, morale: 68, price: 80, skill: "volley",
    note: "Shoot every turn, and hit the back row as hard as the front." },
  { id: "handgunners", name: "Handgunners", kind: "shooters", job: "Blast through armour", beats: ["shields"], reach: "ranged", attack: 32, armour: 10, speed: 6, morale: 70, price: 85, gun: true, pierce: 0.4, shock: 5, skill: "ranks",
    note: "Shot ignores 60% of armour and frightens. They shoot from behind stout wooden screens. They fire, then reload for a turn." },
  { id: "cannon", name: "Cannon", kind: "shooters", job: "Hit two companies deep", beats: [], reach: "ranged", attack: 34, armour: 10, speed: 3, morale: 68, price: 110, gun: true, fixed: true, pierce: 0.5, shock: 10, skill: "hail",
    note: "The ball goes through the front company into the one behind, for half. Guarding doesn't help. The crew work behind stout wooden screens. Slow, reloads for a turn, and can't be moved in battle." },
  { id: "aldith", name: "Aldith Thorne", kind: "shields", job: "Shares blows with others", beats: ["spears"], reach: "melee", attack: 19, armour: 21, speed: 8, morale: 92, price: 70, skill: "ward",
    note: "Shield company. Put her beside or in front of whoever you can't afford to lose.",
    general: { epithet: "Keeper of Thornbeck", command: "hold", invented: true, trait: "Your side loses 25% less morale.",
      bio: "She has held a border tower for nine winters since her husband rode out of it. Counts everything twice." } },
  { id: "wymond", name: "Wymond Carrow", kind: "riders", job: "Rides down bowmen", beats: ["shooters"], reach: "melee", attack: 23, armour: 11, speed: 14, morale: 84, price: 70, mounted: true, skill: "charge",
    note: "Light riders, quick but not sturdy. They ride round to anyone left uncovered.",
    general: { epithet: "Rider of the debatable land", command: "ride", invented: true, trait: "Your side acts sooner: +1 speed.",
      bio: "Knows every ford between two kingdoms, mostly from leaving in a hurry. Owes money in both." } },
  { id: "hild", name: "Hild Ravensworth", kind: "shooters", job: "Shoots down axemen", beats: ["blades"], reach: "ranged", attack: 20, armour: 6, speed: 12, morale: 80, price: 70, skill: "picked",
    note: "Bow company. Best in the back row.",
    general: { epithet: "Bow-reeve of the dale", command: "loose", invented: true, trait: "Your ranged units hit 10% harder.",
      bio: "Speaks for forty farms that have been burned by both sides. Will follow anyone who feeds people first." } },
  { id: "duncan", name: "Duncan mac Raith", kind: "blades", job: "Breaks shields", beats: ["shields"], reach: "melee", attack: 25, armour: 11, speed: 11, morale: 74, price: 70, skill: "cleave",
    note: "Axe company. Wants the front.",
    general: { epithet: "The Tanner's Son", command: "cry", invented: true, trait: "Your axemen hit 15% harder.",
      bio: "Rose from a tannery to a warband by never once asking a man to go first. Sings badly before battles." } },
  { id: "maud", name: "Maud Ashlock", kind: "shooters", job: "Blasts through armour", beats: ["shields"], reach: "ranged", attack: 32, armour: 10, speed: 7, morale: 84, price: 85, gun: true, pierce: 0.4, shock: 5, skill: "ranks",
    note: "Gun company. Best in the back row. They fire, then reload for a turn.",
    general: { epithet: "Bell-founder of Yarm", command: "relight", invented: true, trait: "Your guns and cannon hit 10% harder.",
      bio: "Cast bells until somebody asked what else would hold a loud noise. Deaf in the left ear, and sits accordingly." } },
  { id: "voss", name: "Sir Reynard Voss", kind: "riders", job: "Rides down bowmen", beats: ["shooters"], reach: "melee", attack: 24, armour: 17, speed: 12, morale: 92, price: 70, mounted: true, skill: "charge",
    note: "Turncoat knight with a household of riders.",
    general: { epithet: "Lately of the other side", command: "whisper", invented: true, trait: "His side loses 25% less morale.",
      bio: "Has sworn three oaths this year and speaks warmly of all of them." } },
  { id: "mabel", name: "Mabel Harcourt", kind: "shooters", job: "Pierces armour", beats: ["shields"], reach: "ranged", attack: 23, armour: 8, speed: 9, morale: 82, price: 70, skill: "aimed",
    note: "Crossbow company. Best in the back row. Their bolts ignore half of any armour.",
    general: { epithet: "Steward of Exeter", command: "loose", invented: true, trait: "Your side loses 25% less morale.",
      bio: "Ran a castle, a harbour and a war from the same ledger. Has never once been surprised by a siege." } },
  { id: "cadell", name: "Cadell ap Rhys", kind: "spears", job: "Stops horses", beats: ["riders"], reach: "reach", attack: 20, armour: 14, speed: 11, morale: 84, price: 70, skill: "brace",
    note: "Spear company. Strongest in the front row, but they strike from the back too.",
    general: { epithet: "Keeper of the high passes", command: "cry", invented: true, trait: "Your side acts sooner: +1 speed.",
      bio: "Has never lost a battle on a slope, and is careful never to fight one anywhere else." } },
];
const WEAPON: Partial<Record<TypeId, string>> = { billmen: "bills", crossbows: "crossbows", mabel: "crossbows", handgunners: "guns", maud: "guns" };
const KINDS: Record<Kind, string> = { shields: "shields", spears: "spears", blades: "axes", riders: "riders", shooters: "bows", clergy: "chaplains" };
const LATE: TypeId[] = ["billmen", "handgunners", "maud", "longbowmen", "cannon"];
/** R-131: plain words for whom a company beats, and who beats it. Bills and guns are left out of the first war. */
export const beaten = (t: UnitType, late: boolean): string[] => t.beats.flatMap((k) => (late && k === "blades" ? ["axes", "bills"] : late && k === "shooters" ? ["bows", "guns"] : [KINDS[k]]));
export const fears = (t: UnitType, late: boolean): string[] => [...new Set(list.filter((x) => x.beats.includes(t.kind) && (late || !LATE.includes(x.id))).map((x) => WEAPON[x.id] ?? KINDS[x.kind]))];
export const UNITS = Object.fromEntries(list.map((u) => [u.id, u])) as Record<TypeId, UnitType>;

/** R-84: names for arms and armour as they improve, and what each step costs. */
export const KIT = ["Plain", "Good", "Fine"];
export const KIT_COST = [10, 20];
/** R-124: harness and weapons of the later wars cost more. */
export const LATE_KIT_COST = [20, 40];
export const KIT_TEXT = { arms: "25% more damage", armour: "+12 armour" };
/** R-89: what each company but the generals' draws after a win. */
export const WAGE = 15;
/** R-84: what one step of arms or armour does. The battle and the company sheet both use these. */
export const STEP = { arms: 0.25, armour: 12, speed: 0 };
/** R-14: how soon a skill or an order can be used again, in words. */
export const again = (rest: number) => (rest > 1 ? ` Ready again on ${rest === 2 ? "the turn after next" : `their ${["", "", "", "third", "fourth"][rest]} turn from now`}.` : "");
/** R-99: the states a company can be in. */
export const STATES: Record<string, string> = {
  Guarding: "45% less damage until its next turn. It doesn't add to locked shields.", "Shields locked": "45% less damage. The company that called it takes a quarter of each blow, until it acts again.",
  "Spears set": "45% less damage, and it strikes back at anyone but bows.", "Fired up": "Its next attack hits 20% harder.",
  Ready: "It held last turn, so its next blow lands 50% harder.",
  Wavering: "Morale is under 40: it hits 20% less hard. At no morale it runs.", Exposed: "Nobody stands in front. Riders can reach it from anywhere, and foot from close by.",
  "Dragged out": "It can't guard, lock shields or set spears on its next turn. Another company's locked shields can still cover it.",
  Reloading: "It has fired, and spends its next turn loading. Handgunners can still fire by ranks.",
  "Nearly loaded": "It can fire on its next turn.",
  Wading: "In the water, it hits 20% less hard for the first two rounds.", Shielded: "With two companies close by, a general takes 20% less damage.",
  Defending: "Standing in front of a neighbour: she takes half of any blow aimed at it alone, until she acts again.",
  Defended: "Aldith Thorne takes half of any blow aimed at it alone, until she acts again.",
  "Spears near": "They don't protect it, but set spears nearby strike back at anyone who attacks it hand to hand.",
};
/** R-135: each state in a few words, and whether it helps or hurts. */
export const EFFECTS: Record<string, [good: boolean, short: string]> = {
  Guarding: [true, "45% less damage"], "Shields locked": [true, "45% less damage"], "Spears set": [true, "strikes back"],
  "Fired up": [true, "next attack +20%"], Ready: [true, "next blow +50%"], Shielded: [true, "20% less damage"], Defending: [true, "takes half a neighbour's blows"], Defended: [true, "Aldith takes half"], "Spears near": [true, "they strike back"],
  Wavering: [false, "hits 20% less"], Exposed: [false, "nobody in front"], "Dragged out": [false, "can't guard next turn"],
  Reloading: [false, "can't shoot yet"], "Nearly loaded": [false, "fires next turn"], Wading: [false, "hits 20% less"],
};

/** By 1300 the big shields are gone, so the same orders are given in other words. */
const LATE_WORDS: [string, string][] = [["Mail and big shields. Locked together, they cover the whole row.", "Plate and poleaxes. Shoulder to shoulder, they cover the whole row."], ["Lock shields", "Close ranks"], ["Shields locked", "Ranks closed"], ["locked shields", "closed ranks"]];
export const inPeriod = (html: string, late: boolean) => (late ? LATE_WORDS.reduce((s, [a, b]) => s.replaceAll(a, b), html) : html);
