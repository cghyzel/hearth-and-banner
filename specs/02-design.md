# 02 — Design

## Stack
Vite, TypeScript and Vitest, no framework, no runtime dependencies, no server.

| Path | Purpose |
|---|---|
| `src/core/battle.ts` | Pure, seeded rules: turns, reach, damage, morale, endings |
| `src/core/tactics.ts` | Scores actions; drives the enemy and auto-resolve |
| `src/core/journey.ts` | Muster, the five set battles, recruiting, feedback |
| `src/data/` | Units and generals, battles, story choices |
| `src/art/figures.ts` | Companies and portraits, drawn in code |
| `src/ui/app.ts` | The muster and battle screens |
| `src/style.css` | Every screen, on an iPad first; the phone's rules are at the end |
| `src/ui/install.ts` | Putting the game on a Home Screen, and taking a campaign along |
| `scripts/offline.ts` | Writes the worker that keeps a copy of each build for playing offline |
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
  beside them and the one in front, against anything but bows. Heal returns 25 troops, and 12 to those beside, scaled by the chaplain's own strength, and can be used every turn (R-403).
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

## Guns and the campaign
Guns, bills and longbows are in the later set battles only. They were planned as crafts a city learns, and the campaign once ran to 1463 to
reach them. Since it became 1138 to 1170, crafts are those of the time, and guns wait for a map set later.

## Look
A comic book page: cream paper, inked panels, flat printer's colours, dots for shade, speech balloons, and
losses on a blot of ink. Blows read through weight, not jokes: no lettered sounds, no starbursts. A blade leaves strokes,
bows leave spent arrows, horse and guns throw up dirt, and the struck are shoved back. Weapons are drawn to scale
(28 units to the metre) and move as they were used: spears and bills level and thrust, swords and axes lead with the edge,
crossbows shoot from the shoulder, and guns kick. Yours are blue and gold, theirs red and bone. Generals stand larger than life in front of their men.
Gear follows the date: kite shields and nasal helms in 1138, bascinets in 1432, sallets, poleaxes and a wheeled gun in 1464.
Shields carry a plain wavy band, no real family's arms. One badge is worded, the rest are icons; words are in the side panel.

## Known simplifications
In the set battles silver comes only from battles and ransoms, and no company gains experience; the campaign has both. All characters in the set battles are invented. Most companies are 100 troops; a few enemy ones are
larger or smaller, and say so at the muster.

## Playing offline
Each build writes `sw.js`, which lists every file and carries a version made from their contents. The page comes from the internet when it answers within
three seconds, so an update is seen at once, and from the copy when it doesn't. A new copy replaces the old one whole, and only once every file has arrived.

## Campaign
| Path | Purpose |
|---|---|
| `src/data/realm.ts` | Provinces, realms, buildings, crafts, houses, events. Every campaign number that isn't a rule |
| `src/core/campaign.ts` | Pure, seeded rules: orders, turns, unrest, income, battles in and out |
| `src/core/rivals.ts` | What the other realms do |
| `src/core/trade.ts` | Goods, the roads they travel, trade, and leagues |
| `src/art/goods.ts` | A picture for each province's good |
| `src/ui/campaign/` | The campaign's screens, a file for each: `news`, `realm`, `city`, `army`, `target` (an attack), `pages` (title, choosing, the end). `screen` draws them, `orders` answers taps, `pieces` holds the small parts, and `shared` holds the one `game` they all read |
| `src/art/map.ts` | The map, drawn in code |
| `scripts/simulate-campaign.ts` | Whole campaigns played by the computer |
| `scripts/simulate-snowball.ts` | Whether whoever gets ahead stays ahead |

A campaign battle is a `Journey` with a `custom` scenario, so the battle screen, tests and Auto are the ones already in use.
One turn is a season. Summer is for marching: in winter an army loses 8% on its way to an attack and 14% outside a besieged city, not 7%. Cities grow and build faster than real ones did.

**Simplified from history.** Three realms last until 1170, whatever happened to the real ones. Eleven broad provinces. Carlisle starts Scottish (sources
disagree on how firmly in 1138). Exeter starts Angevin for balance; Stephen had retaken it in 1136. Chester and Winchester start with nobody, since their lords
played both sides. Gwynedd is on its own. Campaign generals are real people (see "Real generals").
Winchester was Stephen's too, and Matilda didn't land until 1139. Crafts are things a city learns to do well, not inventions: stone-throwers, stone keeps and tallies were all known by 1138.
**Real events used:** the Standard 1138, Arundel 1139, Lincoln, London and Winchester 1141, Oxford 1142, Durham's two bishops 1143, Geoffrey de Mandeville at Ramsey 1143, Robert of Gloucester 1147, Henry's knighting 1149, King David's
death and the Winchester peace 1153, the north handed back 1157, the earls at Perth 1160, Henry in Wales 1165. No dated famine or plague was found for these years, so none is claimed.

**Balance, December 2026, summer and winter turns.** Computer against computer, 90 campaigns: Scotland 32, England 29, the Angevins 29; the median ends in 1161, with about 17 battles each. A careful player with captains
fighting, 45 campaigns: ahead at the end in 25, 10 of them outright. `scripts/simulate-player.ts` plays one side carefully; `scripts/simulate-peoples.ts` sets the same line-up against itself in each people's colours.

**Four peoples (R-266).** The unit kinds are shared, so who beats whom never changes. Each people has its own names, numbers, look and one rule. In fair fights they win 44 to 56% overall, and each has line-ups it is good and bad at.
England: close order, from the dismounted knights at Northallerton in 1138. Scotland: first rush, from the men of Galloway, who asked for the front there and wore no mail. Their axes are a liberty; the chronicles give them spears.
The Angevins: paid soldiers and Welsh troops, who fought for Robert of Gloucester at Lincoln in 1141; Gwent's bowmen are praised by Gerald of Wales, writing late in the century. No kilts and no tartan, which come centuries later.

**Liberties taken with the building and the people.** Cities can grow by half in ten years; the real rise for England and Wales was nearer a quarter in the whole century. A castle takes a season; Newcastle's keep took about five years.
Bangor's keep is assumed. The names generals earn in the field are invented. Losses of 8% and 14% are game figures. "Men-at-arms" is a later term, used here only in the set battles.
Hired men served every side in this war, and Stephen's Flemings were the best known; making them the Angevins' rule is a game choice. Gerald of Wales described the bows of Gwent about 1190, so theirs are read backwards to 1138. Burgh crossbows, Lothian riders and Hill archers are invented labels, and we found no record of crossbows in Scotland this early. Red hair and bare legs are shorthand.
The story of the Empress chased from her dinner comes from a chronicler on Stephen's side; William of Malmesbury, on hers, says she withdrew in good order. Heirs who inherit a general's nickname are a game choice.

**Goods, trade and treaties (R-310 to R-323).** Everything hangs on the map. A good belongs to a province, and travels by road through the two partners' lands and independent ones, so a third realm, a siege or a riot can cut it. Chester sits on nearly every road.
A small partner gets more from a big one than it gives. At 6 provinces nobody trades with a realm, and the other two can swear a league: peace, trade, one more company of townsfolk in each of their cities, and a third off what the big realm's cities pay. Peace from ending a trade lasts until the next season; from a league's end, two seasons.

**Balance with trade.** The computer played all three realms to 1170, 200 campaigns before and 200 after. A realm reached 8 provinces at some point in 30%, down from 54%. A realm was wiped out in 30%, down from 59%. The final gap between first and second fell from 5.3 provinces to 3.4. The first realm to hold 5 finished first in 38%, down from 49%. Battles: 20 a campaign, from 22. The most provinces at the end: Scotland 58, England 52, the Angevins 52, level 38.
A careful player with captains fighting, 90 campaigns before and 144 after: outright wins 22%, from 24%; ahead at the end 47%, from 56%; wiped out 9%, from 18%.
Tried and dropped: leagues from 5 provinces, and leagues that only attack harder, which made for more swings and no fewer runaways; and rivals that broke a trade without warning, which was as well balanced but felt like a cheat the first time it was played. Rivals now give a season's notice. When they were too loyal, battles fell by two thirds, so they end a trade when a siege looks promising and don't sign again for 8 seasons.

**Liberties taken with borders.** Lincolnshire was a county of its own, and never Yorkshire's: it joins York here so that York and London touch. The Great North Road ran further inland than there is room to draw. Each island has the colours of the nearest province, though Man and the Hebrides were under Olaf, King of the Isles, in 1138.

**Liberties taken with goods.** Carlisle's silver, Weardale's lead, Cheshire's salt, the Forest of Dean's iron, Devon's tin, Yorkshire's wool and London's wine were all real trades of the time or close to it. Cattle for Perth, herring for Edinburgh, grain for Winchester and oak for Bangor are the game's choices. One good each is a simplification, as is trade between realms at war. The league and the embargo are invented.

**What eleven playtesters changed (December 2026).** Signing was always the right answer, so each realm now has one partner and the first turn is a choice. Destroying the weaker rival switched the league off just as somebody ran away with the game, so the lost third of city pay no longer depends on a league. Signing in the middle of a siege sent the besiegers home for nothing. Breaking a word was shorter-lived than parting honestly (6 seasons against 8), so the numbers changed places in effect: 8 and 4.
One partner each made leaders run away more often, because trade had been keeping the peace: a realm reached 8 provinces in 53% of 100 campaigns. Stronger penalties didn't help. Rivals that hesitate before finishing a realm with two provinces or fewer (R-329) did.
**Balance after the changes**, on fresh seeds. 204 computer campaigns: a realm reached 8 provinces in 38%, was wiped out in 22%; the final gap was 3.1 provinces; the first to hold 5 finished first in 30%; 27 battles each. Ends: Scotland 65, England 63, the Angevins 49, level 27. A careful player, 288 campaigns: outright wins 17%, ahead 50%, wiped out 6%. On Hard, 48 campaigns: outright 8%, ahead 40%.
The min-maxer's scripts, 80 campaigns each: attacking partners at will wins outright 20% (35% before), ending trades openly 15% (18% before). Waiting at 5 provinces until clearly stronger is still the best plan found, ahead in 64%; most of those are decided in 1170, not by conquest.

**Checked by the history reader.** Carlisle's silver, Weardale's lead, Dean's iron, Devon's tin and London's wine (landed there, not made) are well attested. Salt, wool, cattle, herring and grain are defensible. Oak for Bangor is the weakest: hardly anything is known of what Wales sold then. Most bulk trade really went by sea; roads keep it on the map. The embargo has a cousin in Gerald of Wales, who in the 1190s advised cutting off corn, cloth and salt from the Welsh. Tolls on goods were real. The league and the envoys are invented.

**Balance after the siege changes.** 272 computer campaigns before and after, same seeds: a realm reached 8 provinces in 45%, from 40%, and was wiped out in 27%, from 23%; both within chance. Halving a besieged city's silver was tried first, and gave 47% and 29%, with a wider final gap (4.1 provinces against 3.4), because it hurts whoever is already losing. It loses a quarter instead. A careful player, 72 campaigns each: outright wins 28%, from 25%.

**Balance with lasting losses and reserves.** Losses that last, townsfolk in reserve, people needed for growth and slower building all help whoever defends. At first a careful player won outright in 1 of 72 campaigns, from 28% before. Cities now turn out one company of townsfolk fewer, no more than two companies wait in reserve, and on Normal the other realms collect 15% less from their cities. On those terms the careful player, letting captains fight, finished ahead in 27 of 48 campaigns and won outright in 7. Before that last change, in 84 computer campaigns, a realm reached 8 provinces in 26% and was wiped out in 17%, with 21 battles each.
**After five playtesters (UI, history, min-maxer, gamer, QA).** Two of them found developing a city was never worth its silver, so each level adds 25% to what a city pays, not 15%. Refills cost 30% more and take people from the city, because throwing a weak army at the walls first was nearly free. An army shut in an angry city now breaks out if it can win: three companies had held eight for two seasons. A careful player, 64 campaigns: ahead at the end in 35, 7 of them outright, wiped out in 5. Computer campaigns, 54: a realm reached 8 provinces in 25% and was wiped out in 12%.
**Heard and left:** the sixth province costs a third of city pay, which the gamer called a punishment and the min-maxer called the one thing that stopped a blitz. Losses before the player's first order stay, as first blows are already 20% weaker.

**After eleven playtesters (December 2026).** Four of them hit the wall at six provinces, so the loss of city pay now grows: 20%, 30%, 40% at 6, 7 and 8, not a third at once. 144 computer campaigns before and after, same seeds: a realm reached 8 provinces in 35% and 36%, and was wiped out in 20% and 20%. A careful player, 64 campaigns: ahead 40 (35 before), outright 6 (7), wiped out 3 (5).
Tried and dropped, because leaders ran away more often: 10%, 20% and a third with the league from 7 provinces (50% reached 8); less unrest in developed cities (40%); rivals leaving a city empty for an easy win.
**Heard and left:** most reviewers find building weaker than conquest. Making it pay more feeds whoever is ahead, so it stays.
**A city taken** is set back, not reset: one building burned, a level lost only with the people for it, and unfinished work lost.
**Left as it was:** the history reader wanted slower growth in population. It would make a harder game harder still, so growth stays, and is listed among the liberties.

### Real generals
Fifteen people of the time, each with an heir or two, most of them real sons, daughters or nephews. The history was checked on the web in December 2026.
- **Events that bring them** are told as they happened: Queen Matilda at Dover (1138), William fitz Duncan after Clitheroe, Miles of Gloucester going over to the Empress (1139), Somerled, Ranulf taking Lincoln by a trick (winter 1140), William of Ypres, Mabel of Gloucester and the exchange of prisoners (1141), Richard de Clare and Ireland (1166).
- **Ours, not history's:** what they say, their faces, their talents, the troops they lead and their price. No portrait of any of them from life is known.
- **Liberties:** Baldwin de Redvers was in exile when 1138 began. Mabel and Queen Matilda directed wars and did not fight in the line. Heirs come when the game's general dies, not when the real one did.
- **Less certain:** sources differ on several birth years, on when Miles changed sides, and on the marriage that makes William de Mandeville Aumale's heir.
- **Not real people:** the six generals of the set battles.
- **More liberties:** prisoners who change sides so readily are ours. So is a town that always falls with its castle. Generals may arrive up to two seasons after the event that brought them.

### After the designer's review
- **Oaths:** one question for each prisoner: 50%, or 80% for whoever holds their home. It was 35% and 15% more each season, so patience won everybody. A rival whose offer is refused may ransom the prisoner to another rival, but no longer takes 120 silver from the player unasked.
- **Governors:** 10 silver a season, three at most. Steward +25% pay, peacemaker −4 unrest, anybody else −3, and a keeper keeps hunger out too. Only the player appoints them: rivals send every general they can pay into the field.
- **Answers:** castles down is 100 silver for −2 unrest a turn everywhere; left standing, one more company of townsfolk in each city. Shield money is 120 silver, or a full company of knights with better arms (about 150 silver's worth, and 10 a season). The crown's courts bring 5% more pay; the Church's, 3 more off unrest for each abbey.
- **Measured** on 96 computer campaigns with one set of seeds. Before: 6 won outright, 49 ahead at the end, 2 lost early. New rules, not used by the player: 6, 51 and 3. Used: 12, 51 and 2. With three spare generals handed over in 1143 to govern: 10, 53 and 3. No answer stood out. Scotland is still ahead in 28 of 32, England in 12 and the Angevins in 11, which is why two starts are marked harder.
