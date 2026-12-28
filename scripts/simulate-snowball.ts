/** Does whoever gets ahead stay ahead? The computer plays all three realms to 1170, win or no win.
 *  npx vite-node scripts/simulate-snowball.ts -- <first seed> <how many> */
import { autoFight, citiesOf, endTurn, newCampaign, run, type Campaign } from "../src/core/campaign";
import { rival } from "../src/core/rivals";
import { REALM_IDS, TO_WIN, type RealmId } from "../src/data/realm";
const [first, many] = process.argv.slice(-2).map(Number), n = (d: Campaign, r: RealmId) => citiesOf(d, r).length;
const lead = (d: Campaign) => { const l = [...REALM_IDS].sort((a, b) => n(d, b) - n(d, a)); return n(d, l[0]) > n(d, l[1]) ? l[0] : null; };
const t = { led: 0, kept: 0, five: 0, won: 0, changes: 0, eight: 0, gone: 0, fights: 0, gap: 0, meanGap: 0, turns: 0 },
  ends: Record<string, number> = {};
for (let s = first; s < first + many; s++) {
  const d = newCampaign(s, REALM_IDS[s % 3]); d.crowned = true;
  let early: RealmId | null = null, five: RealmId | null = null, was: RealmId | null = null, eight = false;
  const settle = () => { while (d.fight) { t.fights++; autoFight(d); } };
  while (!d.over) {
    while (!d.over && rival(d, d.you)) settle();
    if (d.over) break;
    endTurn(d); while (d.fight && !d.over) { settle(); run(d); }
    const now = lead(d), held = REALM_IDS.map((r) => n(d, r)).sort((a, b) => b - a); t.meanGap += held[0] - held[1]; t.turns++;
    if (now && was && now !== was) t.changes++;
    was = now ?? was; if (d.turn === 16) early = now;
    five ??= REALM_IDS.find((r) => n(d, r) >= 5) ?? null; eight ||= REALM_IDS.some((r) => n(d, r) >= TO_WIN);
  }
  const top = lead(d); ends[top ?? "level"] = (ends[top ?? "level"] ?? 0) + 1;
  if (early) { t.led++; if (early === top) t.kept++; } if (five) { t.five++; if (five === top) t.won++; } if (eight) t.eight++;
  const l = REALM_IDS.map((r) => n(d, r)).sort((a, b) => b - a); t.gap += l[0] - l[1]; if (!l[2]) t.gone++;
}
console.log(JSON.stringify({ many, ends, ...t, gap: +(t.gap / many).toFixed(2), meanGap: +(t.meanGap / t.turns).toFixed(2) }));
