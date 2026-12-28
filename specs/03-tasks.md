# 03 — Tasks

- [x] T-01 Prototype specs
- [x] T-02 Battle engine and tests — R-01 – R-31
- [x] T-03 Generals and journey — R-40 – R-52
- [x] T-04 Text version and simulations — R-53, R-70
- [x] T-05 iPad screen — R-60 – R-64
- [x] T-06 AI playtests: armchair strategist, min-maxer, scrub, and from round 14 a game critic
- [x] T-08 Army building: silver, hiring, losses, arms and armour — R-80 – R-88
- [x] T-09 The campaign: map, cities, sieges, generals, rivals, trade — R-200 – R-436
- [x] T-10 Sounds, picked by ear — R-303, R-304, R-371
- [x] T-11 Changelog, and version 1.0 — R-437
- [x] T-12 The game on a phone — R-438 – R-448
- [x] T-13 Installing, playing offline, links to the portfolio — R-449 – R-453
- [x] T-14 The campaign screen split into a file for each page, and tests named for what they test
- [ ] T-07 Playtest on a real iPad: the open lines in `manual-checks.md`

## Decisions log
| Area | Decision | Why |
|---|---|---|
| Order | Battle prototype before the campaign | Owner: battles are the core of the loop. |
| Battles | Up to 8 units a side, 4 front and 4 back | Owner's choice. |
| Generals | Major characters, recruited by story and conquest | Owner's choice. |
| Army | Fewer than 8 companies is normal; silver is short | Owner: players will lack resources on the world map. |
| Look | A comic book page, seen from above the line. Replaced the first look, an embroidered hanging | Owner's request. Reviewed by two art critics, one for readability and one for history. |
- 2026-12-23: Playtest rounds 8 to 13 done with three agents. Prototype published for hands-on feedback; a session on the real iPad is still to come.
- 2026-12-23: Playtest rounds 14 to 18 done with four agents. Fun for battle 1: owner 2/5, then critic and strategist 3.5/5, scrub 4/5 in round 18.
| Area | Decision | Why |
|---|---|---|
| Width | Lines stay 4 wide; 3 wide is still offered to compare | Split 2-2 in rounds 14 and 15. Once a middle slot could cover the whole row, all four chose 4, though most played no 3-wide battle that round. |
| Cavalry | Only riders reach an uncovered back row from anywhere; foot reach one column either side | Owner's rule. It gave riders a job and made place in the line matter. |
| Units | Each kind beats another by 35%, and Aldith stands in for others instead of locking shields | Owner: units weren't told apart beyond front and back. |
| Unit screens | Description, effects and actions in three titled parts | Owner's request. |
| Guns | Earned through city technology in the campaign; two later battles test them now | Owner's decision. |
| Casual player | Orders arrive gradually, plainer names, bigger moments, an Auto to watch. Battle length left alone until the owner's father has played | Fun 3/5 from a casual reviewer, who got bored in battle 2 and lost in seven buttons on the first turn. |
| Campaign time | One long timeline, 1138 to 1463, five years a turn; generals become houses with heirs | Owner chose the timeline. Houses keep the characters across it. |
| Campaign side | Pick a kingdom | Owner's choice. |
| First campaign | 11 provinces, everything working together, then expand | Owner chose small but complete. |
| Critic rounds | Three rounds with a pilot and a historian: sieges in the news, winning by holding on, defences worth fighting, absent kings said to be absent | Requested by the owner. Both critics called it ready for a real person. |
| Seasons | A summer and a winter turn each year, 1138 to 1170. Longbows, bills, guns and later events left the campaign and stay in the set battles | Owner chose every season with a shorter story. Replaces the long timeline. |
| Battle sounds | The owner picked every clip by ear over seven rounds: men shouting, with a few weapons on top. Off until turned on. Axes and spears share the swords' sound. Riders, the charge, locked shields, set spears and routs have none of their own yet | Sounds made in code were turned down as pots, pans and drums; recordings of real weapons and voices were kept. |
| Trade and diplomacy | One good for each province, sent by road between partners; nobody trades with a realm of 6 provinces, and the other two can unite against it | Owner asked for unique resources that flow from partners, with map control still at the centre, to stop big realms snowballing. |
| Trade round | Eleven playtesters, one round. One partner at a time, merchants shun a big realm whether or not a league stands, betrayal costs more than parting, no trade in the middle of a siege, prices shown before an attack, lost goods in the news, seven goods redrawn | Nobody found a reason to refuse a trade. The numbers are in `02-design.md`. |
| Real history | A card of its own under the news, drawn like a page from an old book, with one or two dated entries for all 65 seasons. The game's news says only what an event changed | Owner found the old line odd, and wanted history told apart from game news and fleshed out. Entries were checked against web sources; two that could not be were left out. Some dates are only a year, because the sources give no more. |
| Sieges | Work stops in a besieged city, unrest grows by 6 a season, and the camp can be attacked in the open from inside or next door. Before, the only way to break a siege was to storm the city the besiegers came from | Owner's request. Rivals attack a camp only at 1.4 times its strength: at 1.05 weak realms threw their generals away, and a realm reached 8 provinces in 52% of 136 computer campaigns, not 41% (33% before the change). Computer-held cities now hold 9% of storms, not 13%, because walls wait for the siege to end. |
| Remote goods | The harder a province is to reach, the stronger its good. Perth, Exeter and Bangor are far off (half off refills and crafts, 40% off buildings), Edinburgh, Durham and Winchester are on the edge (75% growth, 35% off walls, unrest −3), the other five are unchanged. Measured by average steps to everywhere else and roads in | Owner's request. In 136 computer campaigns a realm reached 8 provinces in 33%, from 41%, and was wiped out in 18%, from 24%. Making rivals want remote provinces more was tried and made no clear difference. |
| Six reviewers | Sieges now cost something on both sides (R-333 to R-341) | One company tied up 800 men for eleven seasons, a lone general starved a capital, and siege unrest almost never led to a revolt. Winning a sally had also cost every man too hungry to fight |
| Generals and armies | Real people for generals, arriving by dated events, for a price and wages. Armies can do without one, but hit less, lose heart sooner and can't besiege. Stars for generals and companies. Besiegers stand in the province they besiege, shut-in armies can't leave, and nobody else can take the city meanwhile (R-342 to R-354) | Owner's requests, to make generals matter more. Star bonuses were halved from the first try and supplies added, because a realm that got ahead ran away with the game |
| Dearer arms and slower building | Arms and armour cost three to four times as much and are bought one company at a time. Buildings, walls and city growth cost about 15 to 20% more and take a season longer | Owner's request: arms and armour make a big difference, so they should be a choice. |
| People before growth | Each development level needs a number of people. Storms take 15% of a city's people, up from 8%, and sieges 4% a season | Owner's request, so that provinces torn by war are harder to build up |
| Holding a city | Losses last, captives fill gaps, two companies wait in reserve and can be sent in (R-360 to R-362) | Owner's request. |
| A city taken | It is set back, not reset (R-363) | Owner's request: a city's growth seemed to be lost each time it changed hands. |
| Second thoughts | Work can be stopped and armies split (R-358, R-359) | Owner's requests. |
| Normal made gentler | The other realms collect 15% less (R-365) | The new rules favour whoever defends, and outright wins had almost gone. |
| Five playtesters | Developing pays more, refills take people, true upkeep on every offer, sieges keep their general, empty armies leave the map (R-363 to R-370) | One round with a UI critic, a historian, a min-maxer, a gamer and a QA tester. |
| Eleven playtesters | True figures for silver everywhere, a tap on your own city only looks, a general can't fight twice in a season, walls in the picture, a gentler sixth province (R-372 to R-386) | One round with all eleven reviewers. |
| A game designer's review | Approved: one notice at five provinces, governors, one oath for each prisoner, three events with a choice, harder starts named (R-387 to R-391). Turned down: winning with 7 provinces for 2 seasons, a crown only for 6 or more in 1170, a steward who sets every tax | Owner's choice from eight suggestions. The review is in `04-mechanics.md`. |
| Events with a choice | The castles of 1153, the shield money of 1159 and Clarendon in 1164. What happened is told first; the bargains, and the lords who ask, are ours. Only the player is asked | The Treaty of 1153 did order castles built in the war to come down, lords did pay instead of serving in 1159, and Clarendon did set out the crown's claims over priests who broke the law. Church courts and royal courts both kept a part; the game makes it one or the other. |
| Ready for more maps | Britain moved to a file of its own, checked by a test map only the tests use (R-392 to R-395). No second map yet | Owner's request was to prepare. 48 replayed campaigns ended exactly as before the move. |
| A journal | Written by the game from its own news, with room for the player's own lines (R-396 to R-398) | Owner's request. |
| Sieges go on by themselves | One order starts a siege, and it lasts until the army storms or leaves (R-399) | Owner's request. |
| Fit soldiers | Every figure and portrait redrawn with broader shoulders, a waist, a neck and longer legs (R-400) | Owner's request; proportions checked by an art critic with an eye for Greek sculpture. |
| New companies wait | A company can't march in the season it is raised; an army can leave it behind (R-401). Rivals now raise after they march | Owner's request. |
| Besiegers in a crowd | With four armies or more in a province, a small besieging army was hidden behind the count and couldn't be chosen (R-402) | Owner's bug report. |
| Healing every turn | Heal no longer rests a turn (R-403) | Owner's request. In even fights a line with a chaplain beat one with a fourth shooter 41% of the time, up from 19%. |
| Rivals make good their losses | A beaten army that fell back had already marched, and that made its whole realm skip refills, levies and building for a season (R-404) | Owner's report. |
| Work ends with the old ruler | Unfinished work is lost when a city changes hands (R-405) | Owner's request; it used to go on a season behind. |
| Whose spears | A company's page names the spears covering it (R-406) | Owner's report. The mark never outlived its spears in 6,678 looks at the screen, but a second set often covered the same company. |
| The whole island | Holding all the provinces for 3 seasons wins even with riots (R-407) | Owner's report: one riot set the count back to nothing, with nobody left to beat. |
| How it began | A page of real history before the kingdom is chosen (R-408) | Owner's request: more historical background, in the intro. |
| Two whole arms | Every pose redrawn: shoulder, elbow and fist, upper arm 9 and forearm 8.5 (R-409) | Owner: the arms look weird. An art critic went through every model: the front arm was a stub from the chest, and many figures had only one. |
| Four reviewers | The journal tells each battle and leaves out building work; damaged saves and faulty maps are caught; about 800 words cut across the game | Reviews by a QA tester, two simplicity critics and a Total War veteran. The owner finds the game over-explained: show what a thing does, not why. |
| A changelog | Version 1.0, and "What's new" on the title page, read from `CHANGELOG.md` (R-437) | Owner: the campaign is ready for v1; keep a changelog from now on. Add its lines, and raise the version in `package.json`, with every publish. |
| Phones | One stylesheet section for a phone upright, one for a phone on its side; the panel slides over the map (R-438 to R-441) | Owner: playable on mobile, like an iPhone 13. The iPad layout is untouched. |
| Installing | Steps on screen, a copied campaign, an icon and a manifest (R-449 to R-452) | Owner: an install button for the iPad, and links back to the portfolio. Safari has no install prompt, and a Home Screen app doesn't share Safari's saves. Offline play is still later. |
| Offline | A worker written with each build, and no library for it (R-453) | Owner's request. The page is asked for online first, so nobody is left on an old version. |
| Tidying | The campaign screen, one file of 100,000 characters, became twelve; long lines were broken; five test files were renamed | Owner's request, from the review of how the game was made. 31 saved games were played with random taps on the old and new screens, and every page matched. Reformatting left the built game byte for byte the same. |
