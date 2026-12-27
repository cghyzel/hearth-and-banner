export type Reach = "melee" | "reach" | "ranged";
export type TypeId = "menatarms" | "spearmen" | "axemen" | "archers" | "crossbows" | "knights" | "chaplain"
  | "billmen" | "longbowmen" | "handgunners" | "cannon" | "maud"
  | "aldith" | "wymond" | "hild" | "duncan" | "voss" | House;
/** R-344: the generals of the campaign. All of them lived. */
export type House = "espec" | "aumale" | "matilda" | "ypres" | "henry" | "fergus" | "fitzduncan" | "somerled" | "gloucester" | "baldwin" | "miles" | "mabel" | "ranulf" | "cadwaladr" | "strongbow";
/** What a general does for their side while they are on the field. */
export type Gift = "steady" | "swift" | "bows" | "axes" | "guns";
/** R-130: what a company is, for who beats whom. */
export type Kind = "shields" | "spears" | "blades" | "riders" | "shooters" | "clergy";
export type CommandId = "hold" | "ride" | "loose" | "cry" | "whisper" | "relight";
export type SkillId = "wall" | "brace" | "cleave" | "volley" | "aimed" | "picked" | "charge" | "tend" | "hook" | "ranks" | "hail" | "ward";

export type UnitType = {
  id: TypeId; name: string; /** One word for a general, where there is no room. */ short?: string; reach: Reach; attack: number; armour: number; speed: number; morale: number;
  price: number; mounted?: boolean; gun?: boolean; fixed?: boolean; kind: Kind; job: string; beats: Kind[]; pierce?: number; shock?: number; skill?: SkillId; /** A real general: how their household fights. */ household?: string; note: string;
  general?: { epithet: string; command: CommandId; gift: Gift; trait: string; invented?: true; bio: string; /** R-345: silver a turn. */ wage?: number };
};

export const SKILLS: Record<SkillId, { name: string; rest: number; text: string }> = {
  ward: { name: "Protect", rest: 2, text: "Pick a company beside or behind this one. Until its next turn it guards, takes half of any blow aimed at it alone, and strikes back unless set spears do. Volleys, wide swings and cannon get past. Next blow +50%." },
  wall: { name: "Lock shields", rest: 2, text: "It takes 45% less damage, and so do two each side and whoever is behind, until it acts again. It takes a quarter of each blow on the others, unless somebody else protects them. Next blow +50%." },
  brace: { name: "Set spears", rest: 1, text: "Takes 45% less damage until its next turn. It strikes back at riders and foot who attack it, those beside it or the one in front. Next blow +50%." },
  cleave: { name: "Wide swing", rest: 2, text: "Hit one enemy for 85% damage, and those either side of it for 55%." },
  volley: { name: "Volley", rest: 3, text: "Shoot a whole row, for 60% damage each." },
  aimed: { name: "Aimed bolts", rest: 3, text: "50% more damage, and guarding doesn't help." },
  picked: { name: "Picked shots", rest: 3, text: "50% more damage, and guarding doesn't help." },
  charge: { name: "Charge", rest: 3, text: "50% more damage, and a blow to morale. Spears blunt it and strike back. Little gain at a ford." },
  hook: { name: "Hook and drag", rest: 2, text: "A full blow that ignores guarding and ends it, along with locked shields or set spears. They can't strike back, or take cover next turn." },
  ranks: { name: "Shoot in turns", rest: 2, text: "Half shoot while half load: 55% damage, even while reloading, and no reloading after." },
  hail: { name: "Hail shot", rest: 2, text: "Loose stones and scrap at the whole front row, for 65% damage each. Then reload." },
  tend: { name: "Heal", rest: 2, text: "Return 25 men and 12 morale to a company, and half that to those beside it. Never more men than are still standing. Weaker as the healers' own company thins." },
};

export const COMMANDS: Record<CommandId, { name: string; rest: number; text: string }> = {
  hold: { name: "Guard the front", rest: 4, text: "Your front row guards, each until it next acts, and gains 12 morale. No +50% blow after it." },
  ride: { name: "Round the flank", rest: 3, text: "Strike anyone in front, or anyone with nobody in front of them, half as hard again. Spears don't blunt it." },
  loose: { name: "Shoot together", rest: 3, text: "Every loaded shooter on your side hits one enemy, for 60% damage each. Best with three or more." },
  relight: { name: "Reload all guns", rest: 4, text: "Every other gun and cannon on your side is loaded at once. Her own still takes its turn. Doesn't use the turn." },
  whisper: { name: "Shake their nerve", rest: 4, text: "One enemy company loses 24 morale. Doesn't use the turn." },
  cry: { name: "War cry", rest: 4, text: "All enemies lose 12 morale. Your side's next attacks +20%. Doesn't use the turn." },
};

/** R-130: the edge a company has over the kind it beats. */
export const EDGE = (globalThis as { EDGE?: number }).EDGE ?? 0.35;
const invented: UnitType[] = [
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
    general: { epithet: "Keeper of Thornbeck", command: "hold", gift: "steady", invented: true, trait: "Your side loses 25% less morale.",
      bio: "She has held a border tower for nine winters since her husband rode out of it. Counts everything twice." } },
  { id: "wymond", name: "Wymond Carrow", kind: "riders", job: "Rides down bowmen", beats: ["shooters"], reach: "melee", attack: 23, armour: 11, speed: 14, morale: 84, price: 70, mounted: true, skill: "charge",
    note: "Light riders, quick but not sturdy. They ride round to anyone left uncovered.",
    general: { epithet: "Rider of the border", command: "ride", gift: "swift", invented: true, trait: "Your side acts sooner: +1 speed.",
      bio: "Knows every ford between two kingdoms, mostly from leaving in a hurry. Owes money in both." } },
  { id: "hild", name: "Hild Ravensworth", kind: "shooters", job: "Shoots down axemen", beats: ["blades"], reach: "ranged", attack: 20, armour: 6, speed: 12, morale: 80, price: 70, skill: "picked",
    note: "Bow company. Best in the back row.",
    general: { epithet: "Bow-reeve of the dale", command: "loose", gift: "bows", invented: true, trait: "Your ranged units hit 10% harder.",
      bio: "Speaks for forty farms that have been burned by both sides. Will follow anyone who feeds people first." } },
  { id: "duncan", name: "Duncan mac Raith", kind: "blades", job: "Breaks shields", beats: ["shields"], reach: "melee", attack: 25, armour: 11, speed: 11, morale: 74, price: 70, skill: "cleave",
    note: "Axe company. Wants the front.",
    general: { epithet: "The Tanner's Son", command: "cry", gift: "axes", invented: true, trait: "Your axemen hit 15% harder.",
      bio: "Rose from a tannery to a warband by never once asking a man to go first. Sings badly before battles." } },
  { id: "maud", name: "Maud Ashlock", kind: "shooters", job: "Blasts through armour", beats: ["shields"], reach: "ranged", attack: 32, armour: 10, speed: 7, morale: 84, price: 85, gun: true, pierce: 0.4, shock: 5, skill: "ranks",
    note: "Gun company. Best in the back row. They fire, then reload for a turn.",
    general: { epithet: "Bell-founder of Yarm", command: "relight", gift: "guns", invented: true, trait: "Your guns and cannon hit 10% harder.",
      bio: "Cast bells until somebody asked what else would hold a loud noise. Deaf in the left ear, and sits accordingly." } },
  { id: "voss", name: "Sir Reynard Voss", kind: "riders", job: "Rides down bowmen", beats: ["shooters"], reach: "melee", attack: 24, armour: 17, speed: 12, morale: 92, price: 70, mounted: true, skill: "charge",
    note: "Turncoat knight with a household of riders.",
    general: { epithet: "Lately of the other side", command: "whisper", gift: "steady", invented: true, trait: "His side loses 25% less morale.",
      bio: "Has sworn three oaths this year and speaks warmly of all of them." } },
];
const TRAITS: Record<Gift, string> = { steady: "Your side loses 25% less morale.", swift: "Your side acts sooner: +1 speed.", bows: "Your ranged units hit 10% harder.", axes: "Your axemen hit 15% harder.", guns: "Your guns and cannon hit 10% harder." };
/** How each kind of household fights. */
const HOUSEHOLDS = {
  shields: { kind: "shields", job: "Shares blows with others", beats: ["spears"], reach: "melee", attack: 19, armour: 21, speed: 8, morale: 92, skill: "ward", note: "Shield company. Best beside or in front of whoever you can't afford to lose." },
  light: { kind: "riders", job: "Rides down bowmen", beats: ["shooters"], reach: "melee", attack: 23, armour: 11, speed: 14, morale: 84, mounted: true, skill: "charge", note: "Light riders, quick but not sturdy. They ride round to anyone left uncovered." },
  knights: { kind: "riders", job: "Rides down bowmen", beats: ["shooters"], reach: "melee", attack: 24, armour: 17, speed: 12, morale: 92, mounted: true, skill: "charge", note: "A household of knights. They ride round to anyone left uncovered." },
  bows: { kind: "shooters", job: "Shoots down axemen", beats: ["blades"], reach: "ranged", attack: 20, armour: 6, speed: 12, morale: 80, skill: "picked", note: "Bow company. Best in the back row." },
  crossbows: { kind: "shooters", job: "Pierces armour", beats: ["shields"], reach: "ranged", attack: 23, armour: 8, speed: 9, morale: 82, skill: "aimed", pierce: 0.5, note: "Crossbow company. Best in the back row. Their bolts ignore half of any armour." },
  axes: { kind: "blades", job: "Breaks shields", beats: ["shields"], reach: "melee", attack: 25, armour: 11, speed: 11, morale: 74, skill: "cleave", note: "Axe company. Wants the front." },
  spears: { kind: "spears", job: "Stops horses", beats: ["riders"], reach: "reach", attack: 20, armour: 14, speed: 11, morale: 84, skill: "brace", note: "Spear company. Strongest in the front row, but they strike from the back too." },
} satisfies Record<string, Pick<UnitType, "kind" | "job" | "beats" | "reach" | "attack" | "armour" | "speed" | "morale" | "mounted" | "skill" | "pierce" | "note">>;
export type Household = keyof typeof HOUSEHOLDS;
const lord = (id: House, name: string, household: Household, command: CommandId, gift: Gift, price: number, wage: number, epithet: string, bio: string): UnitType => ({ id, name, price, ...HOUSEHOLDS[household], household, general: { epithet, command, gift, trait: TRAITS[gift], bio, wage } });
/** R-344: real people of the 1100s. What their household carries, and what they say, is ours. */
const lords: UnitType[] = [
  lord("espec", "Walter Espec", "shields", "hold", "steady", 90, 10, "Lord of Helmsley and Wark", "He gave the monks of Rievaulx their valley, and holds Wark castle against the Scots. In August 1138 he was one of those who led the north at the Battle of the Standard."),
  lord("aumale", "William of Aumale", "bows", "loose", "bows", 90, 10, "Earl of York", "He fought at the Battle of the Standard and was Earl of York before the year was out. He built the castle at Scarborough, and did as he pleased in Yorkshire until Henry II came to take it back."),
  lord("matilda", "Queen Matilda", "crossbows", "loose", "steady", 120, 13, "Countess of Boulogne", "Stephen's queen, and a countess in her own right. She shut Dover in by land and sea in 1138. When her husband was a prisoner in 1141 she raised an army and won him back."),
  lord("ypres", "William of Ypres", "light", "ride", "swift", 110, 13, "Captain of the Flemings", "He tried twice to become Count of Flanders. Then he came to England with his Flemings, and stood by Stephen's queen in the worst year of the war."),
  lord("henry", "Henry of Scotland", "knights", "ride", "swift", 90, 10, "The king's son", "King David's only grown son. At the Standard his charge went clean through the English line. He died before his father, and two of his sons were kings."),
  lord("fergus", "Fergus of Galloway", "axes", "cry", "axes", 90, 10, "Lord of Galloway", "He ruled Galloway much as he liked, and called himself its king when nobody stopped him. He ended his days among the canons of Holyrood."),
  lord("fitzduncan", "William fitz Duncan", "bows", "loose", "bows", 100, 12, "Victor of Clitheroe", "A king's son who never got the crown. In June 1138 he took the men of Galloway deep into Craven and won at Clitheroe."),
  lord("somerled", "Somerled", "spears", "cry", "swift", 110, 12, "Lord of Argyll", "He married a daughter of the King of the Isles, then took half the Isles from her brother in a sea battle, one winter's night. He fell at Renfrew in 1164."),
  lord("gloucester", "Robert of Gloucester", "shields", "hold", "steady", 90, 10, "Earl of Gloucester", "The old king's son, though not by the queen, and the Empress's half-brother. He was her best commander. When he was captured, it took a king to buy him back."),
  lord("baldwin", "Baldwin de Redvers", "crossbows", "loose", "steady", 90, 10, "Earl of Devon", "He held Exeter castle against Stephen for three months in 1136, until the wells ran dry. He came back from exile to fight for the Empress."),
  lord("miles", "Miles of Gloucester", "knights", "ride", "swift", 110, 12, "Constable of Gloucester", "One of the first great men to come over to the Empress, who made him Earl of Hereford. In real history, a stray arrow killed him while he hunted deer on Christmas Eve 1143."),
  lord("mabel", "Mabel of Gloucester", "crossbows", "loose", "steady", 110, 12, "Countess of Gloucester", "Robert's wife, and the heiress who brought him his lands. In 1141 she had charge of a captive king, and helped to arrange his exchange for her husband."),
  lord("ranulf", "Ranulf of Chester", "knights", "whisper", "steady", 120, 14, "Earl of Chester", "He held much of the middle of England, and changed sides whenever it paid. In 1140 he took Lincoln castle by a trick."),
  lord("cadwaladr", "Cadwaladr ap Gruffydd", "spears", "cry", "swift", 90, 10, "Prince of Gwynedd", "Owain Gwynedd's brother. He fought at Lincoln in 1141. When Owain drove him out, he came back with a fleet from Dublin."),
  lord("strongbow", "Richard de Clare", "bows", "loose", "bows", 130, 14, "Called Strongbow", "Lord of Striguil, and out of favour with Henry II. An exiled Irish king offered him a daughter and a kingdom. He married her in 1170, and Leinster came to him the next year."),
];
const list: UnitType[] = [...invented, ...lords];
const WEAPON: Partial<Record<TypeId, string>> = { billmen: "bills", crossbows: "crossbows", matilda: "crossbows", baldwin: "crossbows", mabel: "crossbows", handgunners: "guns", maud: "guns" };
const KINDS: Record<Kind, string> = { shields: "shields", spears: "spears", blades: "axes", riders: "riders", shooters: "bows", clergy: "chaplains" };
const LATE: TypeId[] = ["billmen", "handgunners", "maud", "longbowmen", "cannon"];
/** R-131: plain words for whom a company beats, and who beats it. Bills and guns are left out of the first war. */
export const beaten = (t: UnitType, late: boolean): string[] => t.beats.flatMap((k) => (late && k === "blades" ? ["axes", "bills"] : late && k === "shooters" ? ["bows", "guns"] : [KINDS[k]]));
export const fears = (t: UnitType, late: boolean): string[] => [...new Set(list.filter((x) => x.beats.includes(t.kind) && (late || !LATE.includes(x.id))).map((x) => WEAPON[x.id] ?? KINDS[x.kind]))];
export const UNITS = Object.fromEntries(list.map((u) => [u.id, u])) as Record<TypeId, UnitType>;

/** R-266: in the campaign each people has its own troops, and its own way of fighting. */
export type Folk = "england" | "scotland" | "anjou" | "free";
export const WAYS: Record<Folk, { name: string; /** On the page of one company. */ text: string; /** After "Your companies" or "Their companies", so nobody has to guess whose damage is meant. */ side: string }> = {
  england: { name: "Close order", text: "Takes 14% less damage while another company stands beside it.", side: "take 14% less damage while another company stands beside them" },
  scotland: { name: "First rush", text: "Its first blow hand to hand hits 25% harder.", side: "hit 25% harder with their first blow hand to hand" },
  anjou: { name: "Paid soldiers", text: "Its special moves are ready a turn sooner, except healing.", side: "have special moves ready a turn sooner, except healing" },
  free: { name: "Home ground", text: "Takes 7% less damage, and loses 15% less morale.", side: "take 7% less damage, and lose 15% less morale" },
};
export const WAY = { close: 0.86, rush: 1.25, home: 0.85, cover: 0.93 };
type Own = Partial<Pick<UnitType, "name" | "pierce" | "attack" | "armour" | "speed" | "morale" | "price" | "skill" | "job" | "note">>;
const PEOPLES: Record<Folk | "town", Partial<Record<TypeId, Own>>> = {
  england: {
    menatarms: { name: "Foot knights", attack: 25, armour: 18, speed: 8, morale: 82, price: 80, note: "Knights who send their horses to the rear and stand with everybody else. The heaviest foot anyone has." },
    spearmen: { name: "Shire spears", attack: 17, armour: 12, speed: 9, morale: 72, note: "Farmers with long shields. Slow, and very hard to shift." },
    axemen: { name: "Shire axes", attack: 23, armour: 10, speed: 10, note: "Woodsmen in borrowed helmets. Steadier than most axemen." },
    archers: { name: "Shire bows", note: "Shoot together, at a whole row. Keep them behind somebody." },
    knights: { name: "King's knights", attack: 24, armour: 17, speed: 12, note: "Well mailed and well drilled. They ride round to anyone left uncovered." },
    chaplain: { name: "Parish priest" },
  },
  scotland: {
    menatarms: { name: "Lothian foot", attack: 22, armour: 14, speed: 10, morale: 76, price: 65, note: "Long shields and good helmets. Lighter than English foot, and quicker." },
    spearmen: { name: "Moray spears", attack: 21, armour: 8, speed: 12, morale: 72, note: "Long spears and light shields. They'd rather go to the enemy than wait." },
    axemen: { name: "Galwegians", attack: 28, armour: 3, speed: 12, morale: 72, price: 70, note: "Men of Galloway. They wear no mail, and ask for the front. Nobody hits harder, or falls faster." },
    archers: { name: "Hill archers", attack: 15, armour: 3, speed: 14, price: 55, note: "Few arrows and quick feet. Cheap, and first to shoot." },
    crossbows: { name: "Burgh crossbows", attack: 21, armour: 6, price: 65 },
    knights: { name: "Lothian riders", attack: 23, armour: 11, speed: 15, morale: 80, price: 80, note: "Light horses that know the hills. The fastest riders anyone has." },
    chaplain: { name: "Culdee", note: "One of the old Scottish clergy. Binds wounds and steadies nerves from the back row." },
  },
  anjou: {
    menatarms: { name: "Hired swords", attack: 22, armour: 13, speed: 9, morale: 74, price: 75, note: "They fight for wages, and they've done it before. They lock shields more often than anybody." },
    spearmen: { name: "Welsh spears", attack: 19, armour: 9, speed: 12, note: "From the hills across the Severn. Light, quick, and used to being charged." },
    axemen: { name: "Hired axes", attack: 22, armour: 8, morale: 70, note: "Paid by the week. They can swing wide more often than anybody." },
    archers: { name: "Gwent bows", attack: 19, armour: 3, morale: 64, price: 75, pierce: 0.75, skill: "picked", job: "Pick off one company", note: "Welshmen with bows of rough elm. They don't shoot at a row, they choose somebody. Up close, mail is less help than you'd hope." },
    crossbows: { name: "Anjou crossbows", attack: 23, armour: 6, morale: 66, price: 75, note: "They know their trade. Their bolts ignore half of any armour." },
    knights: { name: "Angevin knights", attack: 27, armour: 13, morale: 82, price: 100, note: "Bred to the lance, and dear to keep. The hardest charge anyone has." },
    chaplain: { name: "Household clerk" },
  },
  free: {
    menatarms: { name: "Local watch", attack: 23, armour: 15 }, spearmen: { name: "Local spears", note: "Whoever lives here, with whatever was over the door." }, axemen: { name: "Local axes" },
    archers: { name: "Local bows", note: "They hunt these hills most days. Today it's you." }, crossbows: { name: "Local crossbows" }, knights: { name: "Local riders", attack: 24, armour: 14 },
  },
  town: {
    spearmen: { name: "Town spears", note: "Bakers and weavers, with whatever was over the door." }, archers: { name: "Town bows", note: "They can hit a barn from the wall. Keep them on the wall." },
  },
};
const PEOPLE = Object.fromEntries((Object.keys(PEOPLES) as (Folk | "town")[]).map((f) => [f, Object.fromEntries(list.map((u) => [u.id, { ...u, ...PEOPLES[f][u.id] }]))])) as Record<Folk | "town", Record<TypeId, UnitType>>;
/** A company as this people fields it, or as the set battles do. */
export const unitOf = (type: TypeId, folk?: string | null): UnitType => (folk && Object.hasOwn(PEOPLE, folk) ? PEOPLE[folk as Folk | "town"] : UNITS)[type];

/** R-277: townsfolk are nobody's army, whoever rules them. */
export const folkOf = (c: { id?: number }, folk?: string | null) => (folk && folk !== "free" && (c.id ?? 0) < 0 ? "town" : folk);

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
  Guarding: "Takes 45% less damage until its next turn. It doesn't add to locked shields.", "Shields locked": "Takes 45% less damage. The company that called it takes a quarter of each blow, until it acts again.",
  "Spears set": "Takes 45% less damage, and it strikes back at anyone but bows.", "Fired up": "Its next attack hits 20% harder.",
  Ready: "It held last turn, so its next blow lands 50% harder.",
  Wavering: "Morale is under 40: it hits 20% less hard. At no morale it runs.", Exposed: "Nobody stands in front. Riders can reach it from anywhere, and foot from close by.",
  "Dragged out": "It can't guard, lock shields or set spears on its next turn. Another company's locked shields can still cover it.",
  Reloading: "It has fired, and spends its next turn loading. Handgunners can still shoot in turns.",
  "Nearly loaded": "It can fire on its next turn.",
  "No general": "Nobody leads them: they hit 10% less hard, and lose 25% more morale.",
  Wading: "In the water, it hits 20% less hard for the first two rounds.", Shielded: "With two companies close by, a general takes 20% less damage.",
  Defending: "Standing in front of a neighbour: she takes half of any blow aimed at it alone, until she acts again.",
  Defended: "Aldith Thorne takes half of any blow aimed at it alone, until she acts again.",
  "First rush": "Its first blow hand to hand hits 25% harder.",
  "Spears near": "They don't protect it, but set spears nearby strike back at anyone who attacks it hand to hand.",
};
/** R-135: each state in a few words, and whether it helps or hurts. */
export const EFFECTS: Record<string, [good: boolean, short: string]> = {
  Guarding: [true, "takes 45% less damage"], "Shields locked": [true, "takes 45% less damage"], "Spears set": [true, "strikes back"],
  "Fired up": [true, "next attack +20%"], Ready: [true, "next blow +50%"], Shielded: [true, "takes 20% less damage"], Defending: [true, "takes half a neighbour's blows"], Defended: [true, "a neighbour takes half"], "Spears near": [true, "they strike back"], "First rush": [true, "first blow +25%"],
  Wavering: [false, "hits 20% less"], Exposed: [false, "nobody in front"], "Dragged out": [false, "can't guard next turn"],
  "No general": [false, "hits 10% less, loses 25% more morale"], Reloading: [false, "can't shoot yet"], "Nearly loaded": [false, "fires next turn"], Wading: [false, "hits 20% less"],
};

/** By 1300 the big shields are gone, so the same orders are given in other words. */
const LATE_WORDS: [string, string][] = [["Mail and big shields. Locked together, they cover the whole row.", "Plate and poleaxes. Shoulder to shoulder, they cover the whole row."], ["Lock shields", "Close ranks"], ["Shields locked", "Ranks closed"], ["locked shields", "closed ranks"]];
export const inPeriod = (html: string, late: boolean) => (late ? LATE_WORDS.reduce((s, [a, b]) => s.replaceAll(a, b), html) : html);
/** R-344: an heir has a name of their own, so the battle uses whoever leads now. */
export function rename(names: Partial<Record<House, [name: string, short: string]>>) { for (const [h, [name, short]] of Object.entries(names)) for (const t of [UNITS, ...Object.values(PEOPLE)]) Object.assign(t[h as House], { name, short }); }
