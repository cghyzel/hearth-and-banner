# 04 — Key mechanics, laid out for review

*This is how the game stood when a game designer reviewed it. What changed since is at the end.*

What the game asks the player to decide, how each part works, what we know about it, and what we'd like a designer to judge.
The rules in full are in `01-requirements.md`; the reasons and the balance record are in `02-design.md`. Numbers here were read from the code on 26 December 2026.

## What the game is for
A small, complete strategy game for someone who loves Medieval 2: Total War, played on an iPad in sittings, 4 to 6 hours a campaign.
Armies of 8 companies fight like a party in a role-playing game; the map is about holding cities. Few words, plain screens, real history.

**The loop.** A season (65 in all, 1138 to 1170): read the news → give cities work → move armies → fight → end the turn.
Win by holding 8 of 11 provinces for 3 seasons, or be the largest realm in 1170. Lose with no provinces.

## The mechanics

### 1. Battle: rows, matchups and cover
- 4 front, 4 back. Foot reach the enemy opposite and one column either side; riders reach the whole front and anyone uncovered; spears strike from the back; bows reach either row.
- Damage = attack × men left × 100 / (100 + 4 × armour). +35% against one kind: spears > riders > bows > axes > shields > spears.
- Guard, locked shields and set spears each take 45% off, and don't add up. After any of them the next blow is +50%.
- One skill for each kind, ready again in 1 to 3 turns. 15 rounds at most. Round 1 blows are 20% weaker.
- **Choices:** whom to strike, when to take cover, when to give up a turn to change place.

### 2. Morale and generals in battle
- Under 40 morale a company hits 20% less hard; at none it runs. A side without a general hits 10% less hard and loses 25% more morale.
- Each general is one of the 8, with one order and one trait. Stars at 2, 4 and 7 wins: +3% damage each for the whole side.
- **Choices:** risking the general in front, when to spend the order.

### 3. Four peoples
- England: 14% less damage beside a neighbour. Scotland: first blow +25%. Angevins: skills ready a turn sooner. Independents: 7% less damage, 15% less morale lost.
- **Choices:** made once, when the kingdom is picked.

### 4. Raising and keeping an army
- A company costs 55 to 100 silver and 7 a season. Raising takes 10,000 people and adds 3 unrest. Two a turn in each city.
- Arms +25% damage (60, then 140 silver); armour +12 (70, then 160); 3 more a season for each step. Company stars at 3, 7 and 12 points: +3% damage, −6% morale loss.
- An army costs 4 a season, and each one past the second 16 more. Losses last; refills are cheaper than new companies, but thin experience.
- **Choices:** more companies, better companies or more armies.

### 5. Cities
- One job at a time. Income = people × 2 × tax × (1 + 25% a level) × market 1.4 × other bonuses, less up to half for unrest.
- Work: develop (115 to 415 silver, 3 seasons, needs people), walls (70 to 300), six buildings (110 to 145), four crafts (90 to 260).
- **What things pay back**, in a typical city of 240,000 people at level 2, which pays 60 a season when calm:

| Spend | Silver | Brings | Paid back in |
|---|---|---|---|
| Market | 130 | +24 a season | about 5 seasons |
| Level 2 to 3 | 195 | +12 a season, and room for 100,000 more people | about 16 seasons, sooner as people come |
| Clerks | 220 | +10% everywhere (about +18 on three cities) | about 12 seasons, not counting the abbey (110) and level 3 it needs |
| Taking a city like it | men lost in the storm, and some calming | up to +60 a season once calm | not measured |

- **Choices:** what to build first, and whether to build at all.

### 6. Unrest
- Causes add up each season: +4 always, high tax +9, low −6, new rulers +16 falling to 0 over 4 seasons, +2 for each step from the capital past the first, more for each city past 4, sieges +6/9/12. Calmed by an army (3 a company, up to 9, and 3 for a general), an abbey (−5), walls and time (−4).
- At 75 the city pays nothing; at 100 it throws you out. A feast takes 15 off, once a turn.
- **Choices:** where armies stand, tax, feasts, and how fast to expand.

### 7. Sieges and storming
- Storm now, or besiege: 5 companies of 40 men or more, one of them a general. A second army next door can join, up to 8 companies. Each season outside weakens defenders by 15% and walls by a step, up to 3 seasons, and costs the besieger 7% in summer or 14% in winter. The townsfolk make good no losses meanwhile.
- Defenders are the armies inside and the townsfolk: 8 in the line, 2 in reserve. Relief from outside or inside is a battle without walls. Riders get round nobody while walls stand.
- A stormed city loses 15% of its people and its newest building, not everything.
- **Choices:** storm or starve, relieve or let go, yield or fight.

### 8. Generals on the map
- 15 real people: 7 serve from the start, 8 arrive with a real event and ask for silver. One of seven talents each (calmer city, richer city, cheaper troops, weaker walls, hardier march, half the hunger, plunder).
- Beaten generals are captured, asked for an oath, ransomed, or sent home.
- **Choices:** whom to pay for, where to station them, what to do with prisoners.

### 9. Goods and trade
- One good in each province, for the whole realm that has it, stronger the more remote it is. Independent cities sell to whoever holds two provinces beside them.
- One trade partner at a time. Goods travel by roads that a third realm, a siege or a riot can cut. Attacking a partner costs trust for 8 seasons.
- **Choices:** which partner, and which city to take next for its good.

### 10. Holding the leader back
- From 6 provinces: nobody trades with you, city pay falls 20%, then 30% and 40%, and the other two can swear a league: peace, trade and one more company in each of their cities.
- **Choices:** stop at 5, or push through quickly.

### 11. The rivals and the ending
- Rivals play by the same rules and prices, 15% poorer on Normal. They attack at about even strength, more warily when it leaves a city empty, in winter, or against a dying realm.
- At the end of 1170 the largest realm is judged the winner.

## What we have measured
The computer played one side carefully, letting captains fight. Fresh numbers from 48 campaigns on the live version; older ones are in `02-design.md`.

| What | Result |
|---|---|
| How campaigns end | judged in 1170: 39 of 48. Won outright: 7. Lost early: 2 |
| Ahead at the end | 25 of 48: Scotland 14 of 16, the Angevins 6 of 16, England 5 of 16 |
| Battles for the player | about 22 a campaign, one every 3 turns |
| Turns with no battle for the player and no city changing hands | 64% |
| Provinces changing hands | 0.34 a turn at the start, 0.28 in the 1160s: it neither builds nor calms |
| When the final leader takes the lead for good | turn 44 of 65 in the middle campaign; in a quarter of campaigns, in the last tenth |
| Silver unspent by the player, three quarters through | 470, about six companies' worth |

*Limits:* a script plays plainly, never feints and doesn't get bored. 16 campaigns for each kingdom is few, so read the gap between kingdoms as a warning and not a figure.

## What people have said
- The owner: finished a campaign, "It was fun!" Battles are "fine now". Asked for generals who matter more, stakes that last, and trade that slows runaway leaders without replacing map control.
- Eleven reviewers: fun about 4 of 5, all would play again. Most find building weaker than conquest. Some miss a choice to occupy or sack a city. England is timid.
- Tried and dropped, because leaders ran away more often: cheaper growth, softer penalties at 6 provinces, bolder rivals.

## Questions for the designer
1. **Quiet turns.** Two turns in three have no battle and no change of owner. Do they hold enough of a decision? If not, fewer turns, or more to do?
2. **The ending.** Most campaigns end on a date, not a victory. Is 1170 a satisfying finish? Does the 6-province penalty make stopping at 5 and waiting the best plan?
3. **Building against conquest.** Can building be a real alternative without feeding the leader?
4. **Depth against rules.** Which mechanics earn their place, and which could be cut or joined? The owner values simple screens and few words.
5. **Battle variety.** After 20 battles, are decisions still fresh?
6. **Arc.** Does the game build toward anything? Do the early, middle and late game feel different?
7. **Generals.** Do they create stories the player will retell?

## What the review changed
The designer liked the honest gamble of attacking and the stories generals make. The weakness: stopping at five provinces and waiting for 1170 does as well as fighting on.

| Suggestion | Owner's decision |
|---|---|
| Win with 7 provinces held for 2 seasons | No |
| Crown nobody with fewer than 6 provinces in 1170 | No |
| A steward sets taxes for the whole realm | No |
| One notice at five provinces about everything the sixth brings | Yes (R-289) |
| Generals at court can govern a city | Yes (R-388, R-389) |
| Ask a prisoner for an oath once | Yes (R-387) |
| Three real events with a choice, 1150 to 1165 | Yes (R-390) |
| Say which kingdoms are a harder start | Yes (R-391) |
