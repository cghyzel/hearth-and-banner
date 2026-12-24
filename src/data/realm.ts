import type { TypeId } from "./units";

export type RealmId = "england" | "scotland" | "anjou";
export type Owner = RealmId | "free";
export type ProvinceId = "alba" | "lothian" | "cumbria" | "northumbria" | "york" | "mercia" | "gwynedd" | "severn" | "wessex" | "devon" | "london";
export type BuildingId = "market" | "church" | "barracks" | "yard" | "stables" | "smithy";
export type CraftId = "longbow" | "bill" | "powder" | "handgun";
export type House = "aldith" | "hild" | "duncan" | "wymond" | "voss" | "mabel" | "cadell" | "maud";

export const START_YEAR = 1138, YEARS = 5, END_YEAR = 1463;
/** R-232 */
export const TO_WIN = 8, /** Turns they must be held, with none in riot. */ HOLD = 3;

export const REALMS: Record<RealmId, { name: string; ruler: string; capital: ProvinceId; colour: string; pitch: string; people: string }> = {
  england: { name: "England", ruler: "King Stephen", capital: "london", colour: "#c8382c", people: "the English",
    pitch: "The richest cities, and the longest border. Everybody wants what you have." },
  scotland: { name: "Scotland", ruler: "King David", capital: "alba", colour: "#2b6cb5", people: "the Scots",
    pitch: "Hard to reach and hard to beat, but poorer. Look south before the others look north." },
  anjou: { name: "The Angevins", ruler: "Empress Matilda", capital: "severn", colour: "#7b3f98", people: "the Angevins",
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
  church: { name: "Church", cost: 90, turns: 1, text: "Unrest falls by 5 a turn. Raises chaplains.", opens: ["chaplain"] },
  barracks: { name: "Barracks", cost: 90, turns: 1, text: "Raises men-at-arms and axemen, and billmen once you know the craft.", opens: ["menatarms", "axemen", "billmen"] },
  yard: { name: "Archery yard", cost: 90, turns: 1, text: "Raises crossbowmen, and longbowmen once you know the craft.", opens: ["crossbows", "longbowmen"] },
  stables: { name: "Stables", cost: 120, turns: 1, text: "Raises knights.", opens: ["knights"] },
  smithy: { name: "Smithy", cost: 110, turns: 1, text: "Forges better arms and armour, and guns once you know the craft.", opens: ["handgunners", "cannon"] },
};
export const BUILDING_IDS = Object.keys(BUILDINGS) as BuildingId[];
export const CRAFTS: Record<CraftId, { name: string; year: number; cost: number; turns: number; needs: BuildingId; dev: number; after?: CraftId; opens: TypeId; text: string }> = {
  longbow: { name: "The longbow", year: 1278, cost: 140, turns: 2, needs: "yard", dev: 2, opens: "longbowmen", text: "Your archery yards can raise longbowmen." },
  bill: { name: "The bill", year: 1428, cost: 140, turns: 2, needs: "barracks", dev: 2, opens: "billmen", text: "Your barracks can raise billmen." },
  powder: { name: "Gunpowder and cannon", year: 1343, cost: 260, turns: 2, needs: "smithy", dev: 3, opens: "cannon", text: "Your smithies can cast cannon, which also batter walls." },
  handgun: { name: "The handgun", year: 1388, cost: 220, turns: 2, needs: "smithy", dev: 4, after: "powder", opens: "handgunners", text: "Your smithies can raise handgunners." },
};
export const CRAFT_IDS = Object.keys(CRAFTS) as CraftId[];
/** Any city can raise these. */
export const LEVY: TypeId[] = ["spearmen", "archers"];

export const DEVELOP = { cost: [0, 100, 170, 260, 360], turns: 2 };
export const FORTS = ["No walls", "Motte and ditch", "Timber keep", "Stone keep", "Curtain wall"];
export const FORTIFY = { cost: [60, 100, 170, 260], turns: 1, repair: 50 };
export const TAXES = [{ name: "Low", rate: 0.6, unrest: -6 }, { name: "Fair", rate: 1, unrest: 0 }, { name: "High", rate: 1.45, unrest: 9 }];

export const HOUSES: Record<House, { name: string; realm: Owner; age: number; oath: string; heir: string[] }> = {
  aldith: { name: "Thorne", realm: "england", age: 34, oath: "I'll hold your line. Don't ask me to like your songs.", heir: ["Every Thorne names a daughter Aldith. I've had the helmet since I was nine. It fits now.", "I've read her orders. They all say “hold”. I can manage that.", "They told me about the songs. I'm ready for the songs."] },
  hild: { name: "Ravensworth", realm: "england", age: 27, oath: "Feed the farms first. Then tell me who to shoot.", heir: ["I've her bow, her book and her temper. Whose turn is it?", "The farms are fed. I checked before I came.", "I missed once, when I was seven. We don't talk about it."] },
  duncan: { name: "mac Raith", realm: "scotland", age: 30, oath: "My people will moan. My people always moan. Where do I stand?", heir: ["He taught me the axe and all nine verses. I'm better at the axe.", "There are ten verses now. The new one's about him.", "My people are moaning, so everything is in order."] },
  wymond: { name: "Carrow", realm: "scotland", age: 29, oath: "I know every ford you own. I may owe money at some of them.", heir: ["I've inherited the horse, the maps and the debts. The horse is good.", "I've paid off two of the debts. Don't tell the others.", "New horse, same fords. One of them has moved."] },
  voss: { name: "Voss", realm: "anjou", age: 38, oath: "I've a very good oath I've hardly used.", heir: ["My father swore eleven oaths and kept four. I mean to beat that.", "I found a drawer full of oaths. Some of them are to you.", "I'm told I have an honest face. It's new in the family."] },
  mabel: { name: "Harcourt", realm: "anjou", age: 31, oath: "I counted your crossbows on the way in. You need more. I'll see to it.", heir: ["The accounts were in order. So were the crossbows. I begin tomorrow.", "There's a halfpenny missing from the old books. I'll find it.", "I've counted everything twice. We're one bolt over."] },
  cadell: { name: "ap Rhys", realm: "free", age: 28, oath: "You climbed all that way to ask. Nobody has asked before.", heir: ["The mountain hasn't moved. Neither will I.", "I've walked every pass. Two of them are lies we tell the English.", "He left me the high ground. It's all I asked for."] },
  maud: { name: "Ashlock", realm: "free", age: 33, oath: "It only has to go off once at the wrong end, and you learn to listen.", heir: ["She left me the foundry and one good ear. That's plenty.", "The roof is back on. We may begin.", "Stand there. No, further back than that."] },
};
export const HOUSE_IDS = Object.keys(HOUSES) as House[];

/** R-242: things that really happened, at the turn nearest to them. */
export type Happening = { year: number; title: string; text: string; pop?: number; unrest?: number; /** Extra for each step of tax. */ taxed?: number; /** Leaves unrest at least here. */ least?: number; /** Only here, or only this realm. */ at?: ProvinceId; realm?: RealmId };
export const HAPPENINGS: Happening[] = [
  { year: 1213, title: "A charter at Runnymede", text: "In 1215 the barons make King John seal a list of promises. Every city wants to read it aloud.", unrest: 8 },
  { year: 1258, title: "A hungry year", text: "The harvest fails, and the hungry walk to London. Many don't walk back.", pop: -0.04, unrest: 6 },
  { year: 1313, title: "The great famine", text: "From 1315 it rains for the better part of two years, and the harvests rot. One in ten is lost, in every realm.", pop: -0.1, unrest: 10 },
  { year: 1318, title: "A letter from Arbroath", text: "In 1320 the Scots lords write to the Pope that while a hundred of them live, England can't have them.", unrest: -10, realm: "scotland" },
  { year: 1348, title: "The great mortality", text: "The plague lands on the south coast in 1348. By the time it leaves, a third of the island is gone, and perhaps half.", pop: -0.33, unrest: 12 },
  { year: 1363, title: "The second plague", text: "In 1361 the plague comes back, and this time it takes the children.", pop: -0.12, unrest: 6 },
  { year: 1383, title: "The rising", text: "In 1381 a poll tax too many sends the villages to London. The cities you tax hardest take it worst.", unrest: 4, taxed: 8 },
  { year: 1403, title: "A Prince of Wales", text: "Since 1400 Owain Glyndŵr has called himself Prince of Wales, and a good part of Wales agrees.", unrest: 20, least: 60, at: "gwynedd" },
  { year: 1448, title: "Jack Cade", text: "In 1450 Kent marches on London behind a man called Jack Cade, and gets in.", unrest: 20, at: "london" },
];

/** Who really ruled, for the news. Year each reign began. */
const REIGNS = { England: [[1135, "Stephen"], [1154, "Henry II"], [1189, "Richard I"], [1193, "Richard I, a prisoner in Germany"], [1194, "Richard I"], [1199, "John"], [1216, "Henry III"], [1272, "Edward I"], [1307, "Edward II"], [1327, "Edward III"], [1377, "Richard II"], [1399, "Henry IV"], [1413, "Henry V"], [1422, "Henry VI"], [1461, "Edward IV"]],
  Scotland: [[1124, "David I"], [1153, "Malcolm IV"], [1165, "William I"], [1214, "Alexander II"], [1249, "Alexander III"], [1286, "Margaret, a child, still in Norway"], [1290, "no king, so Guardians govern"], [1292, "John Balliol"], [1296, "no king, so Guardians lead"], [1306, "Robert I"], [1329, "David II"], [1334, "David II, in exile in France"], [1341, "David II"], [1346, "David II, a prisoner in England"], [1357, "David II"], [1371, "Robert II"], [1390, "Robert III"], [1406, "James I, a prisoner in England"], [1424, "James I"], [1437, "James II"], [1460, "James III"]] } as const;
export const realRulers = (year: number) => { const who = (l: readonly (readonly [number, string])[]) => l.filter(([y]) => y <= year).at(-1)![1]; return `In the real ${year}. England: ${who(REIGNS.England)}. Scotland: ${who(REIGNS.Scotland)}.`; };
