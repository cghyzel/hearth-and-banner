/** Whole campaigns, with the computer playing all three realms. npx vite-node scripts/simulate-campaign.ts -- <first seed> <how many> */
import { autoFight, citiesOf, endTurn, newCampaign, run, yearOf, type Campaign } from "../src/core/campaign";
import { rival } from "../src/core/rivals";
import { MAP, REALM_IDS, PROVINCE_IDS, TO_WIN, useMap } from "../src/data/realm";
if (process.env.MAP) useMap(process.env.MAP);
const [first, many] = process.argv.slice(-2).map(Number), wins: Record<string, number> = {}, years: number[] = [];
let revolts = 0, fights = 0, turns = 0, crafts = 0, stuck = 0;
const began = Date.now();
for (let s = first; s < first + many; s++) {
  const d: Campaign = newCampaign(s, REALM_IDS[s % 3], process.env.HARD === "1", MAP.id), you = d.you;
  const track: string[] = [];
  const lead = () => REALM_IDS.find((r) => citiesOf(d, r).length >= TO_WIN);
  while (!d.over && !lead() && d.turn < 70) {
    while (rival(d, you) && !d.over) if (d.fight) { fights++; autoFight(d); }
    if (d.over || lead()) break;
    endTurn(d);
    for (let n = 0; d.fight && n < 50; n++) { fights++; autoFight(d); run(d); }
    revolts += d.news.filter((n) => /throws/.test(n.title)).length; turns++;
    if (d.turn % 10 === 0)
      track.push(`${yearOf(d)} ${REALM_IDS.map((r) => `${r[0]}${citiesOf(d, r).length}/${d.armies.filter((a) => a.owner === r).reduce((n, a) => n + a.companies.length, 0)}/${d.silver[r]}`).join(" ")}`);
  }
  if (!d.over && !lead()) stuck++;
  const best = [...REALM_IDS].sort((a, b) => citiesOf(d, b).length - citiesOf(d, a).length)[0];
  wins[best] = (wins[best] ?? 0) + 1; years.push(yearOf(d)); crafts += REALM_IDS.reduce((n, r) => n + d.crafts[r].length, 0);
  if (many <= 4)
    console.log(s, d.over, best, yearOf(d), "\n  "
      + track.join("\n  "), "\n  pop", PROVINCE_IDS.map((p) => `${p} ${d.cities[p].owner[0]} p${d.cities[p].pop} d${d.cities[p].dev} f${d.cities[p].fort} u${d.cities[p].unrest} b${d.cities[p].buildings.length}`).join("; "));
}
years.sort((a, b) => a - b);
console.log(JSON.stringify({
  many,
  wins,
  medianEnd: years[many >> 1],
  early: years.filter((y) => y < 1300).length,
  full: years.filter((y) => y >= 1463).length,
  fightsEach: +(fights / many).toFixed(1),
  revoltsEach: +(revolts / many).toFixed(1),
  turnsEach: turns / many,
  craftsEach: crafts / many,
  stuck,
  ms: Math.round((Date.now() - began) / many)
}));
