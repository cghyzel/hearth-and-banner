import type { TypeId } from "./units";

export type RealmId = "england" | "scotland" | "anjou";
export type Owner = RealmId | "free";
export type ProvinceId = "alba" | "lothian" | "cumbria" | "northumbria" | "york" | "mercia" | "gwynedd" | "severn" | "wessex" | "devon" | "london";
export type BuildingId = "market" | "church" | "barracks" | "yard" | "stables" | "smithy";
export type CraftId = "engines" | "masons" | "mail" | "clerks";
export type House = "aldith" | "hild" | "duncan" | "wymond" | "voss" | "mabel" | "cadell";

/** R-200: two turns a year, summer then winter. */
export const START_YEAR = 1138, END_YEAR = 1170, END_TURN = (END_YEAR - START_YEAR) * 2 + 1;
export const seasons = (n: number) => `${n} season${n === 1 ? "" : "s"}`;
/** R-232 */
export const TO_WIN = 8, /** Turns they must be held, with none in riot. */ HOLD = 3;

export const REALMS: Record<RealmId, { name: string; ruler: string; capital: ProvinceId; colour: string; pitch: string; people: string }> = {
  england: { name: "England", ruler: "King Stephen", capital: "london", colour: "#c8382c", people: "the English",
    pitch: "The richest cities, and the longest border. Everybody wants what you have." },
  scotland: { name: "Scotland", ruler: "King David", capital: "alba", colour: "#2b6cb5", people: "the Scots",
    pitch: "Hard to reach and hard to beat, but poorer. Look south before the others look north." },
  anjou: { name: "The Angevins", ruler: "For the Empress Matilda", capital: "severn", colour: "#7b3f98", people: "the Angevins",
    pitch: "Two cities, and rich neighbours nobody owns yet. Move early." },
};
export const REALM_IDS = Object.keys(REALMS) as RealmId[];

export type Province = { name: string; city: string; owner: Owner; pop: number; dev: number; fort: number; unrest: number; near: ProvinceId[]; home?: House; note: string };
export const PROVINCES: Record<ProvinceId, Province> = {
  alba: { name: "Alba", city: "Perth", owner: "scotland", pop: 26, dev: 2, fort: 1, unrest: 5, near: ["lothian"], home: "duncan", note: "One road in, and it's a long one." },
  lothian: { name: "Lothian", city: "Edinburgh", owner: "scotland", pop: 24, dev: 2, fort: 3, unrest: 5, near: ["alba", "cumbria", "northumbria"], home: "wymond", note: "A rock with a castle on it, and Scotland behind it." },
  cumbria: { name: "Cumbria", city: "Carlisle", owner: "scotland", pop: 18, dev: 2, fort: 2, unrest: 20, near: ["lothian", "northumbria", "mercia"], note: "It changes hands so often that the bells have two tunes." },
  northumbria: { name: "Northumbria", city: "Durham", owner: "england", pop: 16, dev: 2, fort: 2, unrest: 10, near: ["lothian", "cumbria", "york"], home: "aldith", note: "Thornbeck stands here, with the Thornes in it." },
  york: { name: "Yorkshire", city: "York", owner: "england", pop: 22, dev: 2, fort: 1, unrest: 10, near: ["northumbria", "mercia"], home: "hild", note: "Wool, grain, and forty farms with long memories." },
  mercia: { name: "Mercia", city: "Chester", owner: "free", pop: 26, dev: 2, fort: 2, unrest: 15, near: ["cumbria", "york", "gwynedd", "severn", "london"], note: "Its earl has sworn to everybody, at one time or another." },
  gwynedd: { name: "Gwynedd", city: "Bangor", owner: "free", pop: 14, dev: 1, fort: 2, unrest: 15, near: ["mercia", "severn"], home: "cadell", note: "Mountains, and people who know every one of them." },
  severn: { name: "The Severn", city: "Bristol", owner: "anjou", pop: 24, dev: 2, fort: 2, unrest: 5, near: ["gwynedd", "mercia", "london", "wessex", "devon"], home: "voss", note: "The best harbour in the west." },
  wessex: { name: "Wessex", city: "Winchester", owner: "free", pop: 26, dev: 2, fort: 2, unrest: 15, near: ["severn", "devon", "london"], note: "The old capital. The treasury was here, until somebody asked for it." },
  devon: { name: "Devon", city: "Exeter", owner: "anjou", pop: 15, dev: 2, fort: 1, unrest: 10, near: ["severn", "wessex"], home: "mabel", note: "Tin, wool and weather." },
  london: { name: "London", city: "London", owner: "england", pop: 34, dev: 3, fort: 2, unrest: 5, near: ["mercia", "severn", "wessex"], note: "The biggest city in the island, and it knows it." },
};
export const PROVINCE_IDS = Object.keys(PROVINCES) as ProvinceId[];
/** Rivers an attacker has to wade. */
export const FORDS: [ProvinceId, ProvinceId][] = [["lothian", "northumbria"], ["northumbria", "york"], ["gwynedd", "severn"], ["mercia", "severn"]];

export const BUILDINGS: Record<BuildingId, { name: string; cost: number; turns: number; text: string; opens: TypeId[] }> = {
  market: { name: "Market", cost: 110, turns: 1, text: "This city pays 40% more.", opens: [] },
  church: { name: "Abbey", cost: 90, turns: 1, text: "Unrest −5 a turn. Trains a healer.", opens: ["chaplain"] },
  barracks: { name: "Garrison", cost: 90, turns: 1, text: "", opens: ["menatarms", "axemen"] },
  yard: { name: "Archery yard", cost: 90, turns: 1, text: "", opens: ["crossbows"] },
  stables: { name: "Stables", cost: 120, turns: 1, text: "", opens: ["knights"] },
  smithy: { name: "Smithy", cost: 110, turns: 1, text: "Forges better arms and armour.", opens: [] },
};
export const BUILDING_IDS = Object.keys(BUILDINGS) as BuildingId[];
/** R-222: things a city can learn, for the whole realm. */
export const CRAFTS: Record<CraftId, { name: string; cost: number; turns: number; needs: BuildingId; dev: number; text: string }> = {
  engines: { name: "Siege engines", cost: 200, turns: 2, needs: "smithy", dev: 2, text: "Whenever you attack, walls protect the defenders one step less." },
  masons: { name: "Building in stone", cost: 90, turns: 2, needs: "church", dev: 2, text: "Your cities can build strong castles and curtain walls." },
  mail: { name: "Master smiths", cost: 260, turns: 2, needs: "smithy", dev: 3, text: "Your smithies can make the best arms and armour." },
  clerks: { name: "Clerks and tallies", cost: 220, turns: 2, needs: "church", dev: 3, text: "Every city pays 10% more." },
};
export const CRAFT_IDS = Object.keys(CRAFTS) as CraftId[];
/** Any city can raise these. */
export const LEVY: TypeId[] = ["spearmen", "archers"];

export const DEVELOP = { cost: [0, 100, 170, 260, 360], turns: 2 };
export const FORTS = ["No walls", "Motte and ditch", "Castle keep", "Strong castle", "Curtain wall"];
export const FORTIFY = { cost: [60, 100, 170, 260], turns: 1, repair: 50 };
export const TAXES = [{ name: "Low", rate: 0.6, unrest: -6 }, { name: "Fair", rate: 1, unrest: 0 }, { name: "High", rate: 1.45, unrest: 9 }];

export const HOUSES: Record<House, { name: string; realm: Owner; age: number; oath: string; heir: string[] }> = {
  aldith: { name: "Thorne", realm: "england", age: 34, oath: "I'll hold your line. Don't ask me to like your songs.", heir: ["Every Thorne names a daughter Aldith. I've had the helmet since I was nine. It fits now.", "I've read her orders. They all say “hold”. I can manage that.", "They told me about the songs. I'm ready for the songs."] },
  hild: { name: "Ravensworth", realm: "england", age: 27, oath: "Feed the farms first. Then tell me who to shoot.", heir: ["I've her bow, her book and her temper. Whose turn is it?", "The farms are fed. I checked before I came.", "I missed once, when I was seven. We don't talk about it."] },
  duncan: { name: "mac Raith", realm: "scotland", age: 30, oath: "My people will moan. My people always moan. Where do I stand?", heir: ["He taught me the axe and all nine verses. I'm better at the axe.", "There are ten verses now. The new one's about him.", "My people are moaning, so everything is in order."] },
  wymond: { name: "Carrow", realm: "scotland", age: 29, oath: "I know every ford you own. I may owe money at some of them.", heir: ["I've inherited the horse, the fords and the debts. The horse is good.", "I've paid off two of the debts. Don't tell the others.", "New horse, same fords. One of them has moved."] },
  voss: { name: "Voss", realm: "anjou", age: 38, oath: "I've a very good oath I've hardly used.", heir: ["My father swore eleven oaths and kept four. I mean to beat that.", "I found a chest full of oaths. Some of them are to you.", "I'm told I have an honest face. It's new in the family."] },
  mabel: { name: "Harcourt", realm: "anjou", age: 31, oath: "I counted your crossbows on the way in. You need more. I'll see to it.", heir: ["The accounts were in order. So were the crossbows. I begin tomorrow.", "There's a halfpenny missing from the old books. I'll find it.", "I've counted everything twice. We're one bolt over."] },
  cadell: { name: "ap Rhys", realm: "free", age: 28, oath: "You climbed all that way to ask. Nobody has asked before.", heir: ["The mountain hasn't moved. Neither will I.", "I've walked every pass. Two of them are lies we tell the English.", "He left me the high ground. It's all I asked for."] },
};
export const HOUSE_IDS = Object.keys(HOUSES) as House[];

/** R-242: things that really happened, in the season they happened. Summer is April to September; winter is named for the year it begins in. */
export type Happening = { when: [season: "summer" | "winter", year: number]; title: string; text: string; pop?: number; unrest?: number; /** Only here, or only this realm. */ at?: ProvinceId; realm?: RealmId };
export const HAPPENINGS: Happening[] = [
  { when: ["winter", 1138], title: "The Battle of the Standard", text: "On 22 August 1138 the Scots lost near Northallerton. King David went home by way of Carlisle, and kept Carlisle.", unrest: -5, at: "york" },
  { when: ["winter", 1139], title: "A guest at Arundel", text: "On 30 September 1139 the Empress Matilda landed with 140 knights. She isn't visiting.", unrest: -10, realm: "anjou" },
  { when: ["winter", 1140], title: "The king is taken", text: "On 2 February 1141 Stephen fights at Lincoln, and loses. He is kept at Bristol, later in chains.", unrest: 10, realm: "england" },
  { when: ["summer", 1141], title: "London shuts her out", text: "The Empress asks the Londoners for money before she is even crowned. On 24 June 1141 they ring the bells and chase her out at dinner.", unrest: 10, realm: "anjou" },
  { when: ["summer", 1141], title: "Winchester burns", text: "On 2 August 1141 the bishop's men set fire to Winchester. It was the bishop's city.", pop: -0.1, unrest: 10, at: "wessex" },
  { when: ["winter", 1142], title: "Out of Oxford", text: "In December 1142 the Empress leaves a besieged castle and crosses the ice on foot.", unrest: -5, realm: "anjou" },
  { when: ["summer", 1143], title: "Two bishops", text: "On 20 June 1143 Durham's new bishop is consecrated. William Cumin, who took the castle two years ago, hasn't noticed.", unrest: 10, at: "northumbria" },
  { when: ["winter", 1143], title: "The earl in the abbey", text: "In 1143 Stephen takes Geoffrey de Mandeville's castles and lets him go. Geoffrey throws the monks out of Ramsey Abbey and moves in.", unrest: 10, realm: "england" },
  { when: ["winter", 1147], title: "Earl Robert dies", text: "In 1147 Robert of Gloucester dies at Bristol, in bed. Hardly anybody has managed that lately.", unrest: 10, at: "severn" },
  { when: ["summer", 1149], title: "A knight at Carlisle", text: "On 22 May 1149 King David knights his great-nephew Henry, who is sixteen and wants England.", unrest: -5, at: "cumbria" },
  { when: ["summer", 1153], title: "A boy king", text: "David dies at Carlisle on 24 May 1153. Malcolm, his grandson, is twelve.", unrest: 8, realm: "scotland" },
  { when: ["winter", 1153], title: "Peace at Winchester", text: "In November 1153 it is settled: Stephen keeps the crown, and Henry gets it next. New castles are to come down.", unrest: -10 },
  { when: ["summer", 1157], title: "Carlisle handed back", text: "In 1157 King Malcolm gives Henry the north of England. He is sixteen, and Henry asked firmly.", unrest: 10, at: "cumbria" },
  { when: ["summer", 1160], title: "Six earls at Perth", text: "In 1160 King Malcolm comes home from Henry's war, and six of his earls besiege him.", unrest: 20, at: "alba" },
  { when: ["summer", 1165], title: "Rain on the Berwyns", text: "In 1165 Henry marches into Wales. It rains until he marches out.", unrest: -10, at: "gwynedd" },
];

/** Who really ruled, by the season it began in. */
type Reign = [season: "summer" | "winter", year: number, who: string];
const REIGNS: Record<"England" | "Scotland", Reign[]> = {
  England: [["summer", 1138, "Stephen"], ["winter", 1140, "Stephen, captured at Lincoln in February"], ["summer", 1141, "Stephen, a prisoner, while Matilda claims the crown"], ["winter", 1141, "Stephen"], ["winter", 1154, "Henry II"], ["summer", 1170, "Henry II, and his son crowned beside him"]],
  Scotland: [["summer", 1138, "David I"], ["summer", 1153, "Malcolm IV"], ["winter", 1165, "William I"]] };
export const turnAt = (season: "summer" | "winter", year: number) => (year - START_YEAR) * 2 + +(season === "winter");
/** "summer 1141", or "winter 1140–41", which runs into the next year. */
export const named = (turn: number) => { const y = START_YEAR + Math.floor(turn / 2); return turn % 2 ? `winter ${y}–${String(y + 1).slice(2)}` : `summer ${y}`; };
export const realRulers = (turn: number) => { const who = (l: Reign[]) => l.filter(([s, y]) => turnAt(s, y) <= turn).at(-1)![2]; return `In the real ${named(turn)}. England: ${who(REIGNS.England)}. Scotland: ${who(REIGNS.Scotland)}.`; };

/** R-310: one good for each province. What it does is for the whole realm that has it. */
export type Good = { name: string; text: string };
export const GOODS: Record<ProvinceId, Good> = {
  alba: { name: "Cattle", text: "Refilling companies costs 25% less." },
  lothian: { name: "Herring", text: "Your cities grow half as fast again." },
  cumbria: { name: "Silver ore", text: "+15 silver a turn." },
  northumbria: { name: "Lead", text: "Walls and castles cost 25% less." },
  york: { name: "Wool", text: "Your cities pay 6% more." },
  mercia: { name: "Salt", text: "Armies lose a third fewer men to winter and sieges." },
  gwynedd: { name: "Oak", text: "Buildings cost 20% less." },
  severn: { name: "Iron", text: "Arms and armour cost 25% less, and less to keep." },
  wessex: { name: "Grain", text: "Unrest −2 a turn in all your cities." },
  devon: { name: "Tin", text: "Crafts cost 25% less." },
  london: { name: "Wine", text: "Feasts cost a third less." },
};
/** R-330: what a realm's envoy says when you talk. Invented, like the envoys. */
export const ENVOYS: Record<RealmId, { friend: string; open: string; cold: string; sworn: string }> = {
  england: { friend: "Your wagons are on time. The king has remarked on it.", open: "The king would rather count your silver than your spears.", cold: "The king is busy. He'll be busy for some time.", sworn: "We'll hold our end. The king has said so in front of witnesses." },
  scotland: { friend: "Good roads, fair weights. My king has nothing to complain of, and has tried.", open: "It's a long way to come and say no. So ask.", cold: "You've had a long ride for nothing. The soup is hot, at least.", sworn: "Your fight's our fight. Until it's finished, mind." },
  anjou: { friend: "The Empress calls you useful. She doesn't say that to many.", open: "The Empress will hear you. Stand up straight.", cold: "The Empress remembers. It's what she does best.", sworn: "She has chosen her friends for this one. Try to deserve it." } };
/** R-315, R-317: provinces that make a realm too big to trade with. */
export const BIG = 6;
/** Silver for each good that comes from a trade partner, and how long a broken word is remembered. */
export const TOLL = 10, FAITHLESS = 8, /** Unrest in every city of whoever does it. */ ANGER = 10;
/** Seasons a rival keeps a new agreement at least, and seasons before two realms that parted openly will trade again. */
export const KEPT = 2, PARTED = 4;
/** R-317: while a league stands, its cities turn out this many more companies of townsfolk, and the big realm's pay this much less. */
export const LEAGUE = { help: 1, embargo: 1 / 3 };
