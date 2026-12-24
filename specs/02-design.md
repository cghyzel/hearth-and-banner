# 02 — Design

## Stack
Vite, TypeScript and Vitest, no framework, no runtime dependencies, no server.

| Path | Purpose |
|---|---|
| `src/core/battle.ts` | Pure, seeded rules: turns, reach, damage, morale, endings |
| `src/core/tactics.ts` | Scores actions; drives the enemy and auto-resolve |
| `src/core/journey.ts` | Muster, three battles, recruiting, feedback |
| `src/data/` | Units and generals, battles, story choices |
| `src/art/figures.ts` | Companies and portraits, drawn in code |
| `src/ui/app.ts`, `src/style.css` | The iPad screen |
| `scripts/playtest.ts` | Text version |
| `scripts/simulate.ts`, `simulate-all.sh` | Win rates by habit and line-up, one process per battle |

## Rules in numbers
- Damage = attack × 2.1 × (10% + 90% × troops out of 100) × 100 / (100 + 4 × armour), then modifiers, ±10%.
- Guard or set spears −45%, locked shields −45%, (these don't add together), a general with two companies close by −20%. Wavering −20%. Spears in the front row +20%, from the back −15%. Whoever hits the kind they beat: +35%.
  Ranged against the back row −20%. Rain: ranged −30%. Ford: charges −30%, your front row −20% for two rounds.
- A charge does 1.5× and 8 extra morale damage; into spears it does 0.8× and is struck back.
- Morale falls by 0.6 per troop lost, 7 when a comrade goes, 14 when a general does. The other side gains 4 or 8.
- Round 1: every blow −20% while the lines close.
- Holding (guard, lock shields, set spears): 45% less damage, and +50% on that company's next blow.
- Turn order: speed plus a seeded 0–4, rolled each round.
- Unit and general numbers live in `src/data/units.ts`, the only place they are written down.

- A line has one or two generals. Front-row shields and spears start on guard. Set spears strike back, at 80%, for the units
  beside them and the one in front, against anything but bows. Heal returns 25 troops, and 12 to those beside, scaled by the chaplain's own strength.
- A side with three eighths of its companies and under a quarter of the other side's fighting troops yields.

## Taking a general
A beaten enemy general is captured while no more than two of their companies are gone, and slips away after that. Two companies
close by shield them, so the way in is to clear a neighbour or two first, but not three. Your own generals are only wounded.

## The army
- Start with Aldith, Wymond, men-at-arms and archers. Prices, prizes and what is for hire live in `src/data/`.
- Hired companies arrive 80 strong. Refilling costs half the hiring price, by the man. Improvements cost 10 silver, then 20.
- Arms: +25% damage a step. Armour: +12 armour and −1 speed a step. Wages: 15 silver a company after each win, none for generals.
- The camp shares a screen with the muster, so a purchase and the place it will stand are seen together.

## Guns
- Handguns: attack 27, ignore 60% of armour, 5 extra morale damage. Cannon: attack 38, ignore 50% of armour, 10 extra morale
  damage, and half as much to the company behind. Both fire, then reload for a turn. Guarding while reloading readies a harder shot.
- By ranks: 55% damage, no reloading. Hail shot: the whole front row at 80%. Hook: full damage, ends the target's cover, no strike back.

## Planned: how guns are earned (campaign, not built yet)
Owner's decision: gunpowder and cannon come from a **tech system inside city management**, not from the calendar alone.
- Each city can learn crafts, one at a time, for silver and seasons. A craft needs a year, a level of development, and often a building.
- Butts on the green -> longbowmen. Smithy + bill drill -> billmen. Development 2 + black powder (from the 1320s) -> handgunners,
  and Maud Ashlock's story. Smithy + bell founding + black powder + development 3 -> cannon.
- Troops can be raised only in a city that knows the craft, and a city in revolt teaches nobody.
- The campaign was planned to end in 1153. Reaching guns needs a longer timeline: later wars, fought by the heirs of the same houses.

## Look
A comic book page: cream paper, inked panels, flat printer's colours, dots for shade, speech balloons, and
losses on a blot of ink. Blows read through weight, not jokes: no lettered sounds, no starbursts. A blade leaves strokes,
bows leave spent arrows, horse and guns throw up dirt, and the struck are shoved back. Weapons are drawn to scale
(28 units to the metre) and move as they were used: spears and bills level and thrust, swords and axes lead with the edge,
crossbows shoot from the shoulder, and guns kick. Yours are blue and gold, theirs red and bone. Generals stand larger than life in front of their men.
Gear follows the date: kite shields and nasal helms in 1138, bascinets in 1432, sallets, poleaxes and a wheeled gun in 1464.
Shields carry a plain wavy band, no real family's arms. One badge is worded, the rest are icons; words are in the side panel.

## Known simplifications
No income from land yet: silver comes only from battles and ransoms, standing in for the campaign map. No veterans. All characters are invented. Most companies are 100 troops; a few enemy ones are
larger or smaller, and say so at the muster.

## Campaign
| Path | Purpose |
|---|---|
| `src/data/realm.ts` | Provinces, realms, buildings, crafts, houses, events. Every campaign number that isn't a rule |
| `src/core/campaign.ts` | Pure, seeded rules: orders, turns, unrest, income, battles in and out |
| `src/core/rivals.ts` | What the other realms do |
| `src/ui/campaign.ts` | Title, map and city screens |
| `src/art/map.ts` | The map, drawn in code |
| `scripts/simulate-campaign.ts` | Whole campaigns played by the computer |

A campaign battle is a `Journey` with a `custom` scenario, so the battle screen, tests and Auto are the ones already in use.
One turn is a season. Summer is for marching: in winter an army loses 8% on its way to an attack and 14% outside a besieged city, not 7%. Cities grow and build faster than real ones did.

**Simplified from history.** Three realms last until 1170, whatever happened to the real ones. Eleven broad provinces. Carlisle starts Scottish (sources
disagree on how firmly in 1138). Exeter starts Angevin for balance; Stephen had retaken it in 1136. Chester and Winchester start with nobody, since their lords
played both sides. Gwynedd is on its own. All generals are invented.
Winchester was Stephen's too, and Matilda didn't land until 1139. Crafts are things a city learns to do well, not inventions: stone-throwers, stone keeps and tallies were all known by 1138.
**Real events used:** the Standard 1138, Arundel 1139, Lincoln, London and Winchester 1141, Oxford 1142, Durham's two bishops 1143, Geoffrey de Mandeville at Ramsey 1143, Robert of Gloucester 1147, Henry's knighting 1149, King David's
death and the Winchester peace 1153, the north handed back 1157, the earls at Perth 1160, Henry in Wales 1165. No dated famine or plague was found for these years, so none is claimed.

**Balance, December 2026, summer and winter turns.** Computer against computer, 90 campaigns: Scotland 32, England 29, the Angevins 29; the median ends in 1161, with about 17 battles each. A careful player with captains
fighting, 45 campaigns: ahead at the end in 25, 10 of them outright. `scripts/simulate-player.ts` plays one side carefully; `scripts/simulate-peoples.ts` sets the same line-up against itself in each people's colours.

**Four peoples (R-266).** The unit kinds are shared, so who beats whom never changes. Each people has its own names, numbers, look and one rule. In fair fights they win 44 to 56% overall, and each has line-ups it is good and bad at.
England: close order, from the dismounted knights at Northallerton in 1138. Scotland: first rush, from the men of Galloway, who asked for the front there and wore no mail. Their axes are a liberty; the chronicles give them spears.
The Angevins: paid soldiers and Welsh troops, who fought for Robert of Gloucester at Lincoln in 1141; Gwent's bowmen are praised by Gerald of Wales, writing late in the century. No kilts and no tartan, which come centuries later.

**Liberties taken with the building and the people.** Cities can grow by half in ten years; the real rise for England and Wales was nearer a quarter in the whole century. A castle takes a season; Newcastle's keep took about five years.
Bangor's keep is assumed. Generals' nicknames are invented. Losses of 8% and 14% are game figures. "Men-at-arms" is a later term, used here only in the set battles.
Hired men served every side in this war, and Stephen's Flemings were the best known; making them the Angevins' rule is a game choice. Gerald of Wales described the bows of Gwent about 1190, so theirs are read backwards to 1138. Burgh crossbows, Lothian riders and Hill archers are invented labels, and we found no record of crossbows in Scotland this early. Red hair and bare legs are shorthand.
The story of the Empress chased from her dinner comes from a chronicler on Stephen's side; William of Malmesbury, on hers, says she withdrew in good order. Heirs who inherit a general's nickname are a game choice.