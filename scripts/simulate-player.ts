/** A careful player: runs a realm the way the computer does, and lets the captains fight. How often, and when, do they win?
 *  npx vite-node scripts/simulate-player.ts -- <first seed> <how many> */
import { autoBattle, begin } from "../src/core/journey";
import { endTurn, finish, fightJourney, newCampaign, yearOf, type Campaign } from "../src/core/campaign";
import { rival } from "../src/core/rivals";
import { REALM_IDS } from "../src/data/realm";
const [first, many] = process.argv.slice(-2).map(Number), ends: Record<string, number> = {}, years: number[] = [];
let fights = 0, won = 0;
const fight = (d: Campaign) => {
  while (d.fight) { const j = autoBattle(begin(fightJourney(d))); fights++; if (j.battle!.outcome === "win") won++; finish(d, j); }
};
for (let s = first; s < first + many; s++) {
  const you = REALM_IDS[s % 3], d = newCampaign(s, you, process.env.HARD === "1");
  while (!d.over) { while (!d.over && rival(d, you)) fight(d); if (!d.over) { endTurn(d); fight(d); } }
  ends[`${you} ${d.over}`] = (ends[`${you} ${d.over}`] ?? 0) + 1; if (d.over === "win") years.push(yearOf(d));
}
console.log(JSON.stringify(ends), "won outright in", years.sort((a, b) => a - b).join(" "), `| battles a campaign ${(fights / many).toFixed(1)}, won ${(won / fights).toFixed(2)}`);
