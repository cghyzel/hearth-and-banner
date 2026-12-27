import type { House, TypeId } from "./units";
export type { House } from "./units";

export type RealmId = "england" | "scotland" | "anjou";
export type Owner = RealmId | "free";
export type ProvinceId = "alba" | "lothian" | "cumbria" | "northumbria" | "york" | "mercia" | "gwynedd" | "severn" | "wessex" | "devon" | "london";
export type BuildingId = "market" | "church" | "barracks" | "yard" | "stables" | "smithy";
export type CraftId = "engines" | "masons" | "mail" | "clerks";

/** R-200: two turns a year, summer then winter. */
export const START_YEAR = 1138, END_YEAR = 1170, END_TURN = (END_YEAR - START_YEAR) * 2 + 1;
export const seasons = (n: number) => `${n} season${n === 1 ? "" : "s"}`;
/** R-232 */
export const TO_WIN = 8, /** Turns they must be held, with none in riot. */ HOLD = 3;

export const REALMS: Record<RealmId, { name: string; ruler: string; capital: ProvinceId; colour: string; pitch: string; people: string; /** R-391 */ harder?: boolean }> = {
  england: { name: "England", ruler: "King Stephen", capital: "london", colour: "#c8382c", people: "the English", harder: true,
    pitch: "The richest cities, and the longest border. Everybody wants what you have." },
  scotland: { name: "Scotland", ruler: "King David", capital: "alba", colour: "#2b6cb5", people: "the Scots",
    pitch: "Hard to reach and hard to beat, but poorer. Look south before the others look north." },
  anjou: { name: "The Angevins", ruler: "For the Empress Matilda", capital: "severn", colour: "#7b3f98", people: "the Angevins", harder: true,
    pitch: "Two cities, and rich neighbours nobody owns yet. Move early." },
};
export const REALM_IDS = Object.keys(REALMS) as RealmId[];

export type Province = { name: string; city: string; owner: Owner; pop: number; dev: number; fort: number; unrest: number; near: ProvinceId[]; home?: House; note: string };
export const PROVINCES: Record<ProvinceId, Province> = {
  alba: { name: "Alba", city: "Perth", owner: "scotland", pop: 26, dev: 2, fort: 1, unrest: 5, near: ["lothian"], home: "somerled", note: "One road in, and it's a long one." },
  lothian: { name: "Lothian", city: "Edinburgh", owner: "scotland", pop: 24, dev: 2, fort: 3, unrest: 5, near: ["alba", "cumbria", "northumbria"], home: "henry", note: "A rock with a castle on it, and Scotland behind it." },
  cumbria: { name: "Cumbria", city: "Carlisle", owner: "scotland", pop: 18, dev: 2, fort: 2, unrest: 20, near: ["lothian", "northumbria", "mercia"], home: "fergus", note: "It changes hands so often that the bells have two tunes." },
  northumbria: { name: "Northumbria", city: "Durham", owner: "england", pop: 16, dev: 2, fort: 2, unrest: 10, near: ["lothian", "cumbria", "york"], home: "espec", note: "Walter Espec's castle at Wark watches the Tweed, and the Scots mean to starve it out." },
  york: { name: "Yorkshire", city: "York", owner: "england", pop: 22, dev: 2, fort: 1, unrest: 10, near: ["northumbria", "mercia"], home: "aumale", note: "Wool, grain, and forty farms with long memories." },
  mercia: { name: "Mercia", city: "Chester", owner: "free", pop: 26, dev: 2, fort: 2, unrest: 15, near: ["cumbria", "york", "gwynedd", "severn", "london"], home: "ranulf", note: "Its earl has sworn to everybody, at one time or another." },
  gwynedd: { name: "Gwynedd", city: "Bangor", owner: "free", pop: 14, dev: 1, fort: 2, unrest: 15, near: ["mercia", "severn"], home: "cadwaladr", note: "Mountains, and people who know every one of them." },
  severn: { name: "The Severn", city: "Bristol", owner: "anjou", pop: 24, dev: 2, fort: 2, unrest: 5, near: ["gwynedd", "mercia", "london", "wessex", "devon"], home: "gloucester", note: "The best harbour in the west." },
  wessex: { name: "Wessex", city: "Winchester", owner: "free", pop: 26, dev: 2, fort: 2, unrest: 15, near: ["severn", "devon", "london"], note: "The old capital. The treasury was here, until somebody asked for it." },
  devon: { name: "Devon", city: "Exeter", owner: "anjou", pop: 15, dev: 2, fort: 1, unrest: 10, near: ["severn", "wessex"], home: "baldwin", note: "Tin, wool and weather." },
  london: { name: "London", city: "London", owner: "england", pop: 34, dev: 3, fort: 2, unrest: 5, near: ["mercia", "severn", "wessex"], home: "matilda", note: "The biggest city in the island, and it knows it." },
};
export const PROVINCE_IDS = Object.keys(PROVINCES) as ProvinceId[];
/** Rivers an attacker has to wade. */
export const FORDS: [ProvinceId, ProvinceId][] = [["lothian", "northumbria"], ["northumbria", "york"], ["gwynedd", "severn"], ["mercia", "severn"]];

export const BUILDINGS: Record<BuildingId, { name: string; cost: number; turns: number; text: string; opens: TypeId[] }> = {
  market: { name: "Market", cost: 130, turns: 2, text: "This city pays 40% more.", opens: [] },
  church: { name: "Abbey", cost: 110, turns: 2, text: "Unrest −5 a turn. Trains a healer.", opens: ["chaplain"] },
  barracks: { name: "Garrison", cost: 110, turns: 2, text: "", opens: ["menatarms", "axemen"] },
  yard: { name: "Archery yard", cost: 110, turns: 2, text: "", opens: ["crossbows"] },
  stables: { name: "Stables", cost: 145, turns: 2, text: "", opens: ["knights"] },
  smithy: { name: "Smithy", cost: 130, turns: 2, text: "Forges better arms and armour.", opens: [] },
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

/** R-356: `people` is what a city needs, in tens of thousands, before it can grow past each level. */
export const DEVELOP = { cost: [0, 115, 195, 300, 415], turns: 3, people: [0, 15, 22, 32, 42] };
/** R-360: what comes back to those who hold a city: a share of their own lost men, a share of the beaten who are taken and join them, and how much of the townsfolk's losses is still felt a season later. */
export const HELD = { back: 0.2, captives: 0.25, felt: 0.6 };
/** R-357: the share of its people a city loses to a storm, and to each season under siege. */
export const TOLL_OF_WAR = { storm: 0.15, siege: 0.04 };
export const FORTS = ["No walls", "Motte and ditch", "Castle keep", "Strong castle", "Curtain wall"];
export const FORTIFY = { cost: [70, 115, 195, 300], turns: 2, repair: 50 };
export const TAXES = [{ name: "Low", rate: 0.6, unrest: -6 }, { name: "Fair", rate: 1, unrest: 0 }, { name: "High", rate: 1.45, unrest: 9 }];

/** R-346: what a general does for the realm, apart from battle. */
export type Talent = "calm" | "steward" | "recruiter" | "siege" | "hardy" | "keeper" | "raider";
export const TALENTS: Record<Talent, { name: string; text: string }> = {
  calm: { name: "Peacemaker", text: "Unrest −4 a turn in the city where they stay." },
  steward: { name: "Steward", text: "The city where they stay pays 25% more." },
  recruiter: { name: "Recruiter", text: "New companies and fresh men cost their army 25% less." },
  siege: { name: "Castle-breaker", text: "When they attack, walls protect the enemy one step less." },
  hardy: { name: "Hardy", text: "Their army loses nobody to winter marches, and half as many to sieges." },
  keeper: { name: "Keeper", text: "Hunger doesn't weaken a besieged city while they are in it." },
  raider: { name: "Raider", text: "60 silver for every city they take." },
};
export type Heir = [name: string, short: string, says: string];
/** `realm` is whom they serve in 1138. The others come later (COMING). */
export const HOUSES: Record<House, { short: string; realm: Owner | null; age: number; talent: Talent; oath: string; heirs: Heir[] }> = {
  espec: { short: "Espec", realm: "england", age: 50, talent: "calm", oath: "I've buried three kings' worth of friends. I'll stand where you put me.", heirs: [["Robert de Ros", "Ros", "My uncle left the monks his money and me his border. I'll manage."]] },
  aumale: { short: "Aumale", realm: "england", age: 32, talent: "keeper", oath: "Yorkshire has had worse lords than you. Very well.", heirs: [["William de Mandeville", "Mandeville", "I married the daughter and got the castle. Show me the walls."]] },
  matilda: { short: "Queen Matilda", realm: null, age: 33, talent: "steward", oath: "I've won back one king already. Let's see what you're worth.", heirs: [["Marie of Boulogne", "Marie", "My mother kept lists. I have them all."]] },
  ypres: { short: "Ypres", realm: null, age: 44, talent: "recruiter", oath: "My Flemings go where the silver goes. So far, so do I.", heirs: [["Faramus of Boulogne", "Faramus", "The Flemings know me. They'll want paying on the same day as before."]] },
  henry: { short: "Henry", realm: "scotland", age: 24, talent: "calm", oath: "My father taught me to keep my word. I'll keep it to you.", heirs: [["William of Scotland", "William", "I've my father's horse and more of a temper."], ["David of Huntingdon", "David", "Third choice, they tell me. Let's see."]] },
  fergus: { short: "Fergus", realm: "scotland", age: 40, talent: "recruiter", oath: "Galloway follows me, and I'll follow you. For now.", heirs: [["Uhtred of Galloway", "Uhtred", "My brother wanted this. Watch him for me."], ["Gille Brigte of Galloway", "Gille Brigte", "It should have been mine to begin with."]] },
  fitzduncan: { short: "Fitz Duncan", realm: null, age: 44, talent: "raider", oath: "My father was a king. I'll settle for a good share.", heirs: [["William of Egremont", "Egremont", "They call me the Boy. They can stop now."]] },
  somerled: { short: "Somerled", realm: null, age: 32, talent: "hardy", oath: "My ships can wait. Point me at something.", heirs: [["Dugald of Argyll", "Dugald", "The Isles are my father's work. I mean to keep them."], ["Ranald of the Isles", "Ranald", "My turn at the oar."]] },
  gloucester: { short: "Robert", realm: "anjou", age: 46, talent: "siege", oath: "I swore to my sister first. But she isn't here.", heirs: [["William of Gloucester", "William", "My father liked war. I like being warm. Let's be quick."]] },
  baldwin: { short: "Baldwin", realm: "anjou", age: 42, talent: "keeper", oath: "I held a dry castle for three months. Give me one with a well.", heirs: [["Richard de Redvers", "Redvers", "First thing: I've had the well dug deeper."]] },
  miles: { short: "Miles", realm: null, age: 41, talent: "raider", oath: "I've changed sides once. It gets no easier. Lead on.", heirs: [["Roger of Hereford", "Roger", "It was a hunting arrow, they say. I'll be careful of friends."], ["Walter of Hereford", "Walter", "My brother's gone to the monks. You have me."]] },
  mabel: { short: "Mabel", realm: null, age: 43, talent: "steward", oath: "I've had a king in my cellar. You don't frighten me.", heirs: [["Maud of Gloucester", "Maud", "She left me the keys, and a list of who mustn't have them."]] },
  ranulf: { short: "Ranulf", realm: null, age: 41, talent: "siege", oath: "Of course I'll swear. I'm very good at it.", heirs: [["Hugh of Chester", "Hugh", "Father swore to everybody. I've had to write them all letters."]] },
  cadwaladr: { short: "Cadwaladr", realm: "free", age: 38, talent: "hardy", oath: "My brother has the most land. Help me look at him from higher up.", heirs: [["Cadfan ap Cadwaladr", "Cadfan", "I know the passes, and which cousin is waiting in each."]] },
  strongbow: { short: "Strongbow", realm: null, age: 37, talent: "raider", oath: "The king won't have me, and Ireland can wait. I'm yours.", heirs: [] },
};
type Coming = { who: House; when: [season: "summer" | "winter", year: number]; /** Whom they come to: a realm, whoever holds a province, or the smallest realm. */ to: RealmId | ProvinceId | "smallest"; /** Whom they go to if nobody holds that place. */ or?: RealmId; title: string; text: string; /** Said when the game has gone another way. */ also?: string };
/** R-344: generals who come through real events. What really happened is told first, and the offer follows. */
export const COMING: Coming[] = [
  { who: "matilda", when: ["winter", 1138], to: "england", title: "The queen takes Dover", text: "Queen Matilda shut Dover in from the land while ships from Boulogne closed the sea. The castle gave up. She'd like another." },
  { who: "fitzduncan", when: ["summer", 1139], to: "scotland", title: "The victor of Clitheroe", text: "William fitz Duncan took the men of Galloway into Craven last year, and beat the knights sent to stop him. He is looking for more of the same." },
  { who: "miles", when: ["winter", 1139], to: "anjou", title: "Gloucester opens its gates", text: "The Empress has landed, and Miles, who keeps Gloucester castle for Stephen, has gone over to her." },
  { who: "somerled", when: ["summer", 1140], to: "scotland", title: "Ships from Argyll", text: "Somerled has married the King of the Isles' daughter, and has more ships than he has work for." },
  { who: "ranulf", when: ["winter", 1140], to: "mercia", or: "anjou", title: "Lincoln taken by a trick", text: "Ranulf of Chester's wife went to call on the ladies at Lincoln castle. He came to fetch her home, and kept the castle." },
  { who: "ypres", when: ["summer", 1141], to: "england", title: "The queen's Flemings", text: "Stephen is a prisoner, and most of his friends have gone home. William of Ypres and his Flemings have not." },
  { who: "mabel", when: ["winter", 1141], to: "anjou", title: "A king for an earl", text: "Robert of Gloucester has been captured. His countess, Mabel, had charge of King Stephen, and the two wives arranged the exchange.", also: "Robert of Gloucester's countess has held castles and guarded a king's ransom. She'd sooner have an army of her own than wait for news." },
  { who: "strongbow", when: ["winter", 1166], to: "smallest", title: "An exiled king at Bristol", text: "Diarmait of Leinster is looking for soldiers, and Richard de Clare is looking for a fortune. He might be had for less than a kingdom." },
];
/** R-388: what a governor costs a season, how many a realm can have, and what most of them take off unrest. */
export const GOVERNOR = { wage: 10, most: 3, calm: 3 };
/** R-390: real events that ask the player something. What happened is told first. The bargain is the game's own. */
export type AnswerId = "razed" | "kept" | "paid" | "served" | "crown" | "church";
export type Answer = { id: AnswerId; name: string; text: string; cost?: number };
export type Dilemma = { id: string; when: [season: "summer" | "winter", year: number]; title: string; real: string; asks: string; answers: [Answer, Answer] };
export const LAWS = { razed: 2, crown: 0.05, church: 3, silver: 120 };
export const DILEMMAS: Dilemma[] = [
  { id: "castles", when: ["winter", 1153], title: "What to do with the new castles", real: "Stephen and Henry have agreed that castles built during the war must come down.", asks: "Your own lords built some too. Townspeople hate them.",
    answers: [{ id: "razed", name: "Pull them down", cost: 100, text: `Unrest −${LAWS.razed} a turn in all your cities, for good` }, { id: "kept", name: "Let them stand", text: "One more company of townsfolk defends each of your cities, for good" }] },
  { id: "shield", when: ["summer", 1159], title: "Shield money", real: "Henry lets lords pay silver instead of going to war in Toulouse. He hires soldiers with it.", asks: "Your own lords would like to know which you want.",
    answers: [{ id: "paid", name: "Take their silver", text: `+${LAWS.silver} silver, once` }, { id: "served", name: "Call them to serve", text: "" }] },
  { id: "courts", when: ["winter", 1163], title: "Who judges a priest?", real: "At Clarendon, Henry claims a say when a priest breaks the law. Archbishop Becket says only the Church can judge him.", asks: "Your own bishops are watching what you do.",
    answers: [{ id: "crown", name: "The crown", text: `Your cities pay ${LAWS.crown * 100}% more, for good` }, { id: "church", name: "The Church", text: `Every abbey of yours takes ${LAWS.church} more off unrest a turn, for good` }] },
];
export const HOUSE_IDS = Object.keys(HOUSES) as House[];

type Season = [season: "summer" | "winter", year: number];
/** R-242: real events that stir the game, in the season they are heard of. The story itself is in CHRONICLE. Summer is April to September; winter is named for the year it begins in. */
export type Happening = { when: Season; /** Its entry in CHRONICLE. */ title: string; pop?: number; unrest?: number; /** Only here, or only this realm. */ at?: ProvinceId; realm?: RealmId };
export const HAPPENINGS: Happening[] = [
  { when: ["winter", 1138], title: "The Battle of the Standard", unrest: -5, at: "york" },
  { when: ["winter", 1139], title: "A guest at Arundel", unrest: -10, realm: "anjou" },
  { when: ["winter", 1140], title: "The king is taken", unrest: 10, realm: "england" },
  { when: ["summer", 1141], title: "London shuts her out", unrest: 10, realm: "anjou" },
  { when: ["summer", 1141], title: "Winchester burns", pop: -0.1, unrest: 10, at: "wessex" },
  { when: ["winter", 1142], title: "Out of Oxford", unrest: -5, realm: "anjou" },
  { when: ["summer", 1143], title: "Two bishops", unrest: 10, at: "northumbria" },
  { when: ["winter", 1143], title: "The earl in the abbey", unrest: 10, realm: "england" },
  { when: ["winter", 1147], title: "Earl Robert dies", unrest: 10, at: "severn" },
  { when: ["summer", 1149], title: "A knight at Carlisle", unrest: -5, at: "cumbria" },
  { when: ["summer", 1153], title: "A boy king", unrest: 8, realm: "scotland" },
  { when: ["winter", 1153], title: "Peace at Winchester", unrest: -10 },
  { when: ["summer", 1157], title: "Carlisle handed back", unrest: 10, at: "cumbria" },
  { when: ["summer", 1160], title: "Six earls at Perth", unrest: 20, at: "alba" },
  { when: ["summer", 1165], title: "Rain on the Berwyns", unrest: -10, at: "gwynedd" },
];

/** R-331: what was really going on, season by season, whatever has become of the game's own kingdoms. See the note in 03-tasks.md. */
export type Entry = { when: Season; /** As it is known: a day, a month or only a year. */ date: string; title: string; text: string };
const e = (season: "summer" | "winter", year: number, date: string, title: string, text: string): Entry => ({ when: [season, year], date, title, text });
export const CHRONICLE: Entry[] = [
  e("summer", 1138, "May 1138", "Earl Robert changes sides", "Robert of Gloucester takes back his oath to King Stephen. The Empress Matilda is his half-sister, and he has remembered it."),
  e("winter", 1138, "22 August 1138", "The Battle of the Standard", "The Scots lose near Northallerton, to an army gathered round a ship's mast hung with saints' banners. King David goes home by way of Carlisle, and keeps Carlisle."),
  e("summer", 1139, "9 April 1139", "Peace at Durham", "Stephen makes King David's son Earl of Northumberland, all but Newcastle and Bamburgh. David lost the battle, but not the argument."),
  e("summer", 1139, "24 June 1139", "Two bishops arrested", "A brawl breaks out at Stephen's court in Oxford. He arrests the bishops of Salisbury and Lincoln, and takes their castles. The Church doesn't forget it."),
  e("winter", 1139, "30 September 1139", "A guest at Arundel", "The Empress Matilda lands with 140 knights to claim her father's crown. She isn't visiting."),
  e("winter", 1139, "20 March 1140", "Dark at dinner", "The sun goes out in mid-afternoon. The monks of Peterborough write that people lit candles to eat by."),
  e("summer", 1140, "1140", "Talks near Bath", "Stephen's brother Henry, the Bishop of Winchester, sits both sides down together. Stephen won't have the terms, and everybody goes back to the war."),
  e("winter", 1140, "2 February 1141", "The king is taken", "Stephen fights on foot at Lincoln, and loses. He is kept at Bristol, later in chains."),
  e("summer", 1141, "24 June 1141", "London shuts her out", "The Empress asks the Londoners for money before she is even crowned. They ring the bells and chase her out at dinner."),
  e("summer", 1141, "2 August 1141", "Winchester burns", "The bishop's men set fire to Winchester. It was the bishop's city."),
  e("winter", 1141, "1 November 1141", "A king for an earl", "Earl Robert was caught covering the Empress's escape from Winchester. Now he is swapped for Stephen, and both sides are back where they started."),
  e("summer", 1142, "26 September 1142", "Stephen goes swimming", "The rivers round Oxford are too deep to wade, so Stephen's men swim. He takes the town, and shuts the Empress in the castle."),
  e("winter", 1142, "December 1142", "Out of Oxford", "The Empress leaves the besieged castle by night and crosses the ice on foot, dressed in white against the snow. She gets clean away."),
  e("winter", 1142, "Late 1142", "A boy at Bristol", "The Empress asked her husband for an army. He sends their son Henry, who is nine."),
  e("summer", 1143, "20 June 1143", "Two bishops", "Durham's new bishop is consecrated. William Cumin, who took the castle two years ago, hasn't noticed."),
  e("summer", 1143, "1 July 1143", "Night at Wilton", "Earl Robert attacks Stephen's camp at Wilton Abbey at sunset. The king gets away in the dark. His steward stays to hold them off, and is caught."),
  e("winter", 1143, "Late 1143", "The earl in the abbey", "Stephen takes Geoffrey de Mandeville's castles and lets him go. Geoffrey throws the monks out of Ramsey Abbey and moves in."),
  e("summer", 1144, "Summer 1144", "Normandy changes hands", "Count Geoffrey of Anjou, the Empress's husband, has taken Rouen. He is Duke of Normandy now. Stephen's barons with land there have some thinking to do."),
  e("summer", 1144, "September 1144", "An arrow at Burwell", "Geoffrey de Mandeville, the earl in the abbey, attacks a royal castle in the Fens and is hit by an arrow. He dies of it, and no churchyard will have him."),
  e("winter", 1144, "24 December 1144", "Edessa falls", "Zengi of Mosul takes the Christian city of Edessa. It is a long way off, but the news will empty a good many castles."),
  e("summer", 1145, "1145", "The castle at Faringdon", "Earl Robert builds a new castle, and Stephen takes it. It was his son Philip's idea. Philip now joins the king."),
  e("winter", 1145, "31 March 1146", "Crosses at Vézelay", "Bernard of Clairvaux preaches a new crusade in a field, because the church is too small. The King of France is the first to take the cross."),
  e("summer", 1146, "August 1146", "The earl asks a favour", "Ranulf, Earl of Chester, asks Stephen for help against the Welsh. Stephen has him put in chains until he gives his castles back."),
  e("winter", 1146, "Early 1147", "Trouble at York", "The Pope removes William, the Archbishop of York. William's friends have burned Fountains Abbey, which didn't help his case."),
  e("summer", 1147, "May 1147", "The fleet at Dartmouth", "Crusaders from England, Flanders and the Rhine sail for the Holy Land. They stop on the way to help the King of Portugal take Lisbon, and many of them stay."),
  e("summer", 1147, "1147", "A loan from the enemy", "Matilda's son Henry, now fourteen, invades England with a few hired men and can't pay them. His family won't help. King Stephen settles the bill, and Henry goes home."),
  e("winter", 1147, "31 October 1147", "Earl Robert dies", "Robert of Gloucester dies at Bristol, in bed. Hardly anybody has managed that lately."),
  e("winter", 1147, "Early 1148", "The Empress goes home", "After more than eight years, Matilda sails for Normandy. She never comes back. The claim is her son's now."),
  e("summer", 1148, "1148", "An abbey for a family", "Stephen and his queen found an abbey at Faversham in Kent. They mean kings of their line to be buried there."),
  e("winter", 1148, "Late 1148", "The archbishop comes back", "Stephen banished the Archbishop of Canterbury for going to a council of the Pope's. The archbishop held court at Framlingham instead, until the king gave in."),
  e("summer", 1149, "22 May 1149", "A knight at Carlisle", "King David knights his great-nephew Henry, who is sixteen and wants England."),
  e("winter", 1149, "1150", "Duke Henry", "Count Geoffrey hands Normandy to his son. Henry hasn't got England yet, but he has somewhere to start from."),
  e("summer", 1150, "1150", "Locked out of York", "Henry Murdac has been Archbishop of York for three years, and York still won't let him in. He runs the place from Ripon."),
  e("winter", 1150, "November 1150", "An abbey by the Tweed", "Hugh de Morville, Constable of Scotland, founds Dryburgh Abbey. King David's borders now have four great monasteries within a day's ride."),
  e("summer", 1151, "7 September 1151", "A fever", "Count Geoffrey of Anjou dies on the way home from seeing the King of France. Henry is eighteen, and has Anjou as well as Normandy."),
  e("winter", 1151, "21 March 1152", "A royal marriage ends", "Louis of France and Eleanor of Aquitaine find that they are cousins. They have been married for fourteen years. She keeps Aquitaine."),
  e("summer", 1152, "18 May 1152", "A quick wedding", "Eight weeks later Eleanor marries Henry of Anjou. He now holds more of France than its king does."),
  e("summer", 1152, "1152", "The boy at Newbury", "Stephen threatens to hang a hostage of five unless his father gives up a castle. The father says he can make more sons. Stephen can't do it. The boy is William Marshal."),
  e("winter", 1152, "January 1153", "Rain at Malmesbury", "Henry and Stephen line up for battle across the River Avon. The rain blows in the king's face, the river rises, and nobody much wants to fight."),
  e("summer", 1153, "24 May 1153", "A boy king", "David dies at Carlisle after 29 years as king. Malcolm, his grandson, is twelve."),
  e("summer", 1153, "17 August 1153", "Eustace dies", "Stephen's elder son dies suddenly, days after raiding abbey lands. The monks have a view about that. Stephen has little left to fight for."),
  e("winter", 1153, "November 1153", "Peace at Winchester", "It is settled: Stephen keeps the crown, and Henry gets it next. New castles are to come down."),
  e("summer", 1154, "9 May 1154", "The bridge at York", "William is Archbishop of York again. So many people come out to cheer that the bridge falls down under them. It is said nobody drowned, and that this was his doing."),
  e("winter", 1154, "25 October 1154", "Stephen dies", "Stephen dies at Dover and is buried at Faversham, beside his wife and his son."),
  e("winter", 1154, "19 December 1154", "King Henry II", "Henry is crowned at Westminster with Eleanor. He is twenty-one. For once nobody else claims to be king."),
  e("summer", 1155, "7 July 1155", "Three castles at once", "Hugh de Mortimer won't hand back Bridgnorth. King Henry besieges all three of his castles, and Hugh changes his mind."),
  e("winter", 1155, "January 1156", "A battle of ships", "Somerled of Argyll fights the King of Man at sea, by night. Neither wins, so they share out the islands between them."),
  e("winter", 1155, "1155–56", "The king's accounts", "The accounts are older, but from this year the rolls survive almost unbroken until 1832."),
  e("summer", 1156, "Summer 1156", "Brothers", "Henry's brother Geoffrey says Anjou was meant to be his. Henry takes his castles, then gives him a pension."),
  e("winter", 1156, "1156", "Caught at Whithorn", "Donald, a rebel with a claim to the north of Scotland, is captured in Galloway, and locked up where his father already is."),
  e("summer", 1157, "1157", "Carlisle handed back", "King Malcolm gives Henry the north of England. He is sixteen, and Henry asked firmly."),
  e("summer", 1157, "Summer 1157", "An ambush in Wales", "Owain of Gwynedd's men catch King Henry in the woods. Henry of Essex drops the royal standard. Somebody will bring that up later."),
  e("winter", 1157, "25 December 1157", "A crown outside Lincoln", "It is bad luck for a king to wear his crown inside Lincoln. Henry wears his in the suburbs."),
  e("summer", 1158, "1158", "The chancellor goes to Paris", "Thomas Becket goes to ask for a French princess for the king's son. He brings hounds, monkeys, and wagons of English beer for the French."),
  e("winter", 1158, "1158", "New pennies", "Henry has all the money in England melted down and struck again with his own name on it. Until now it was mostly Stephen's."),
  e("summer", 1159, "Summer 1159", "Toulouse", "Henry marches on Toulouse with the biggest army he ever raised. Then the King of France goes inside. Henry won't attack his own lord, and goes home."),
  e("winter", 1159, "7 September 1159", "Two popes", "The cardinals elect Alexander III. A few of them elect Victor IV. There was some pulling at the robes."),
  e("summer", 1160, "1160", "Six earls at Perth", "King Malcolm comes home from Henry's war, and six of his earls besiege him. They don't like how well he gets on with Henry."),
  e("winter", 1160, "2 November 1160", "A small wedding", "Henry marries his son to the King of France's daughter. The groom is five and the bride is two. She comes with castles, and Henry moves in at once."),
  e("summer", 1161, "18 April 1161", "Canterbury falls vacant", "Archbishop Theobald dies. King Henry takes a year to fill the place. He has a friend in mind."),
  e("winter", 1161, "About 1161", "A cathedral at St Andrews", "Bishop Arnold starts on what will be the largest church in Scotland. It is consecrated in 1318."),
  e("summer", 1162, "3 June 1162", "Archbishop Becket", "Thomas Becket becomes Archbishop of Canterbury. He was made a priest the day before. King Henry expects no trouble."),
  e("winter", 1162, "January 1163", "The king comes back", "Henry lands at Southampton. He has been abroad for more than four years, and England has run without him."),
  e("summer", 1163, "1163", "The standard, again", "Henry of Essex is accused of dropping the flag in Wales. He fights his accuser on an island in the Thames, and is left for dead. The monks nurse him, and he joins them."),
  e("summer", 1163, "1 July 1163", "Everybody kneels at Woodstock", "Malcolm of Scotland and the princes of Wales do homage to Henry and his small son. It settles very little."),
  e("winter", 1163, "January 1164", "Clarendon", "Henry writes down the old customs about who judges the clergy. Archbishop Becket agrees to them, and then wishes he hadn't."),
  e("summer", 1164, "1164", "Somerled at Renfrew", "Somerled, lord of the isles, brings a fleet up the Clyde against King Malcolm. He is killed at Renfrew."),
  e("winter", 1164, "Late 1164", "Becket leaves by night", "On trial at Northampton, Becket walks out, dresses as a monk and crosses the Channel in a small boat. He is gone for six years."),
  e("summer", 1165, "Summer 1165", "Rain on the Berwyns", "Henry marches into Wales with a great army. It rains until he marches out."),
  e("winter", 1165, "9 December 1165", "William of Scotland", "King Malcolm dies at Jedburgh, aged twenty-four. His brother William is king, and will be for 49 years."),
  e("summer", 1166, "1 August 1166", "A king without a kingdom", "Diarmait of Leinster is driven out of Ireland, and sails to Bristol to look for help. Ireland will be a long time getting over it."),
  e("winter", 1166, "About 1167", "Students at Oxford", "Henry, cross about Becket, is said to call English students home from Paris. Tradition sends them to Oxford."),
  e("summer", 1167, "10 September 1167", "The Empress dies", "Matilda dies at Rouen. She was never crowned in England, but her son was. Her tomb says her best work was her children."),
  e("winter", 1167, "27 March 1168", "The Marshal is captured", "The Earl of Salisbury is killed in an ambush in Poitou. His nephew William Marshal, the boy from Newbury, is captured. Queen Eleanor buys him back."),
  e("summer", 1168, "1168", "A letter to France", "King William has quarrelled with Henry, and sends messengers to the King of France. Nothing comes of it this time."),
  e("winter", 1168, "6 January 1169", "Nearly, at Montmirail", "Becket kneels to King Henry and submits, “saving God's honour”. They were three words too many, and the peace is off."),
  e("summer", 1169, "May 1169", "Landing at Bannow Bay", "Norman knights from Wales land in Ireland to help Diarmait. Together with his own men, they take Wexford."),
  e("winter", 1169, "Late 1169", "No kiss at Montmartre", "Henry and Becket agree on nearly everything. Becket asks for the kiss of peace to seal it. Henry won't give it."),
  e("summer", 1170, "14 June 1170", "Two kings at once", "Henry has his son crowned while he is still alive himself, by the Archbishop of York. Crowning kings is Canterbury's job, and Becket is furious."),
];

/** Who really ruled, by the season it began in. */
type Reign = [...Season, who: string];
const REIGNS: Record<"England" | "Scotland", Reign[]> = {
  England: [["summer", 1138, "Stephen"], ["winter", 1140, "Stephen, captured at Lincoln in February"], ["summer", 1141, "Stephen, a prisoner, while Matilda claims the crown"], ["winter", 1141, "Stephen"], ["winter", 1154, "Henry II"], ["summer", 1170, "Henry II, and his son crowned beside him"]],
  Scotland: [["summer", 1138, "David I"], ["summer", 1153, "Malcolm IV"], ["winter", 1165, "William I"]] };
export const turnAt = (season: "summer" | "winter", year: number) => (year - START_YEAR) * 2 + +(season === "winter");
/** "summer 1141", or "winter 1140–41", which runs into the next year. */
export const named = (turn: number) => { const y = START_YEAR + Math.floor(turn / 2); return turn % 2 ? `winter ${y}–${String(y + 1).slice(2)}` : `summer ${y}`; };
/** R-251 */
export const realRulers = (turn: number) => (["England", "Scotland"] as const).map((land) => ({ land, who: REIGNS[land].filter(([s, y]) => turnAt(s, y) <= turn).at(-1)![2] }));
export const chronicle = (turn: number) => CHRONICLE.filter((x) => turnAt(...x.when) === turn);

/** R-335: how hard a province is to reach: 2 far off, 1 on the edge, 0 in the middle. Far off is a long way from everywhere with two roads in at most. */
export const remote = (p: ProvinceId): 0 | 1 | 2 => {
  let ring = [p], steps = 0, sum = 0; const seen = new Set(ring);
  while (ring.length) { sum += steps++ * ring.length; ring = ring.flatMap((q) => PROVINCES[q].near).filter((q) => !seen.has(q) && !!seen.add(q)); }
  const mean = sum / (PROVINCE_IDS.length - 1); return mean < 2.15 ? 0 : PROVINCES[p].near.length <= 2 ? 2 : 1;
};
/** R-310: one good for each province. What it does is for the whole realm that has it. The more remote the province, the more it does (R-335). */
export type Good = { name: string; text: string; /** How strong it is, as a share of the price saved or a figure to add. */ by: number; /** Silver a turn besides. */ pays?: number };
export const GOODS: Record<ProvinceId, Good> = {
  alba: { name: "Cattle", text: "Refilling companies costs half as much.", by: 0.5 },
  lothian: { name: "Herring", text: "Your cities grow 75% faster.", by: 0.75 },
  cumbria: { name: "Silver ore", text: "+15 silver a turn.", by: 15 },
  northumbria: { name: "Lead", text: "Walls and castles cost 35% less.", by: 0.35 },
  york: { name: "Wool", text: "Your cities pay 6% more.", by: 0.06 },
  mercia: { name: "Salt", text: "Armies lose a third fewer men to winter and sieges.", by: 1 / 3 },
  gwynedd: { name: "Oak", text: "Buildings cost 40% less.", by: 0.4 },
  severn: { name: "Iron", text: "Arms and armour cost 25% less, and less to keep.", by: 0.25 },
  wessex: { name: "Grain", text: "Unrest −3 a turn in all your cities.", by: 3 },
  devon: { name: "Tin", text: "Crafts cost half as much. +10 silver a turn.", by: 0.5, pays: 10 },
  london: { name: "Wine", text: "Feasts cost a third less.", by: 1 / 3 },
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
/** R-317: while a league stands, its cities turn out this many more companies of townsfolk, and a big realm's pay this much less at 6, 7 and 8 provinces. */
export const LEAGUE = { help: 1, embargo: [0.2, 0.3, 0.4] };
