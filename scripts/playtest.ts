// Text version for AI playtesters (R-53). Usage: npm run playtest <session> [command]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { type Action, type Battle, alive, current, exposed, sheltered, spearCover, forecast, label, typeOf, unit, wading } from "../src/core/battle";
import { act, actions, autoBattle, begin, aftermath, choose, fragile, idle, enemyAction, isPlayersTurn, lineProblem, newJourney, next, outcomeText, pool, scenario, scene, whyLost, type Journey } from "../src/core/journey";
import { COMMANDS, SKILLS, UNITS, type TypeId } from "../src/data/units";
import { DUNCAN_FLED, closing } from "../src/data/story";

const args = process.argv.slice(2).filter((a) => a !== "--" && !a.endsWith("playtest.ts"));
const [session, cmd, ...rest] = args;
if (!session || !/^[\w-]+$/.test(session)) { console.log("Give a session name, e.g. npm run playtest scrub"); process.exit(1); }
mkdirSync(".playtest", { recursive: true });
const file = `.playtest/${session}.json`;
let j: Journey = existsSync(file) && cmd !== "restart" ? JSON.parse(readFileSync(file, "utf8")) : newJourney([...session].reduce((n, c) => n * 31 + c.charCodeAt(0), 7) >>> 0);

const name = (b: Battle, id: string) => `${label(unit(b, id))}[${id}]`;
function describe(b: Battle, a: Action): string {
  const t = typeOf(current(b));
  const f = forecast(b, a).map((x) => `${name(b, x.target)} ${x.min >= unit(b, x.target).troops ? "certain to beat them" : `-${x.min}..${x.max}`}${x.counter ? " (it strikes back)" : ""}`).join(", ");
  switch (a.kind) {
    case "attack": return `Attack: ${f}`;
    case "skill": return `${SKILLS[t.skill!].name}: ${f || name(b, a.target)}`;
    case "command": return `Command "${COMMANDS[t.general!.command].name}": ${f || (t.general!.command === "hold" ? "your whole front row guards; free, you still act" : "whole side; free, you still act")}`;
    case "rally": return `Rally ${name(b, a.target)} (+20 morale; free, you still act)`;
    case "guard": return "Guard (45% less damage until next turn)";
    case "swap": {
      if (a.col !== undefined) return `Step forward into empty front column ${a.col + 1}`;
      const u = current(b), o = alive(b, u.side).find((x) => x.col === u.col && x.row !== u.row);
      return `${u.row ? "Step forward (arrives guarding)" : "Fall back"}${o ? `, swapping with ${name(b, o.id)}` : ""}`;
    }
    case "retreat": return "Retreat (lose the battle)";
  }
}
function board(b: Battle) {
  const cell = (side: "player" | "enemy", row: number, col: number) => {
    const u = alive(b, side).find((x) => x.row === row && x.col === col);
    if (!u) return "·".padEnd(34);
    const flags = [u.guard && "guard", u.wall && "wall", u.brace && "braced", u.fury && "fury", row === 1 && exposed(b, u) && "EXPOSED", wading(b, u) && "wading", sheltered(b, u) && "shielded -20%", spearCover(b, u) && "spears cover"].filter(Boolean).join(",");
    return `${typeOf(u).name}[${u.id}] ${u.troops}t ${u.morale}m ${flags}`.padEnd(34);
  };
  const rows: ["player" | "enemy", number, string][] = [["enemy", 1, "enemy back "], ["enemy", 0, "enemy front"], ["player", 0, "YOUR front "], ["player", 1, "YOUR back  "]];
  console.log(`\nRound ${b.round}/15${b.field.rain ? " · rain" : ""}${b.field.ford ? " · ford" : ""}   (t = troops of 100, m = morale; under 40 wavers, 0 flees; shielded = general with 2 companies directly beside, behind or in front, 20% less damage; spears cover = set spears strike back for it; wall/guard = 45% less; fury = next attack +20%)`);
  for (const [s, r, n] of rows) console.log(`${n} | ${[0, 1, 2, 3].map((c) => cell(s, r, c)).join("| ")}`);
  console.log(`Turn order: ${b.order.map((id) => name(b, id)).join(" > ")}`);
}
function runEnemies() { while (j.stage === "battle" && !isPlayersTurn(j)) j = act(j, enemyAction(j)).journey; }

function show() {
  const s = scenario(j);
  if (j.stage === "muster") {
    console.log(`\nBATTLE ${j.index + 1}: ${s.name} (${s.place})${s.field.rain ? " · rain: ranged -30%" : ""}${s.field.ford ? " · ford: charges -30% all battle; your front hits 20% weaker for the first 2 rounds" : ""}`);
    for (const l of s.intro) console.log(`  ${UNITS[l.who].name}: "${l.text}"`);
    console.log(`Enemy: front ${s.enemy.filter((p) => !p.row).map((p) => p.type).join(", ")} / back ${s.enemy.filter((p) => p.row).map((p) => p.troops ? `${p.type} (${p.troops} strong)` : p.type).join(", ")}`);
    console.log(`Room for ${s.limit}, with one or two generals. Available:`);
    for (const id of [...new Set(pool(j))]) {
      const u = UNITS[id];
      console.log(`  ${id} x${pool(j).filter((x) => x === id).length}: ${u.reach}, attack ${u.attack}, armour ${u.armour}, speed ${u.speed}, morale ${u.morale}. ${u.note}${u.skill ? ` ${SKILLS[u.skill].name}: ${SKILLS[u.skill].text}` : ""}${u.general ? ` Command, ${COMMANDS[u.general.command].name}: ${COMMANDS[u.general.command].text} Trait: ${u.general.trait}` : ""}`);
    }
    const r = (n: number) => [0, 1, 2, 3].map((c) => j.line.find((p) => p.row === n && p.col === c)?.type ?? "-").join(",");
    if (idle(j.line).length) console.log(`Note: ${idle(j.line).join(", ")} can't strike from the back row.`);
    if (fragile(j.line).length) console.log(`Note: ${fragile(j.line).join(", ")}: lightly armoured for the front row, most at risk at the ends of the line.`);
    console.log(`Current line: ${r(0)} / ${r(1)}\nCommands: line <front a,b,c,d> <back a,b,c,d> (use - for empty) | fight`);
  } else if (j.stage === "battle") {
    board(j.battle!);
    console.log(`\n${name(j.battle!, current(j.battle!).id)} to act:`);
    actions(j).forEach((a, i) => console.log(`  ${i + 1}. ${describe(j.battle!, a)}`));
    const u = current(j.battle!), t = typeOf(u);
    const resting = [t.skill && u.rest.skill && `${SKILLS[t.skill].name} ready in ${u.rest.skill}`, t.general && u.rest.command && `${COMMANDS[t.general.command].name} ready in ${u.rest.command}`, t.general && u.rest.rally && `Rally ready in ${u.rest.rally}`].filter(Boolean);
    if (resting.length) console.log(`Resting: ${resting.join(", ")} (turns)`);
    console.log("Commands: do <number> | auto");
  } else if (j.stage === "result") console.log(`\nRESULT: ${outcomeText(j)}${j.index === 1 && j.battle!.outcome === "win" && !scene(j) ? `\n${DUNCAN_FLED}` : ""}${aftermath(j).map((l) => `\n${l}`).join("")}${j.battle!.outcome === "win" ? "" : `\nWhat went wrong: ${whyLost(j)}`}\nCommand: next`);
  else if (j.stage === "story") {
    const c = scene(j)!;
    console.log(`\n${c.title}`);
    for (const l of c.lines) console.log(`  ${UNITS[l.who].name}: "${l.text}"`);
    c.choices.forEach((x) => console.log(`  choose ${x.flag}: ${x.label}`));
  } else console.log(`\nTHE FORD IS OPEN\n${closing(j.flags).map((l) => `  ${UNITS[l.who].name}: "${l.text}"`).join("\n")}\nAll three battles are done. Command: restart`);
}

try {
  const from = j.battle?.log.length ?? 0;
  if (cmd === "line") {
    const parse = (t: string | undefined, row: 0 | 1) => (t ?? "").split(",").flatMap((x, col) => (x && x !== "-" ? [{ type: x as TypeId, row, col }] : []));
    if (rest.length !== 2) throw new Error("Give both rows, e.g. line -,aldith,-,- archers,-,-,- (if a row vanished, run: npm run -s playtest -- <session> line ...)");
    const line = [...parse(rest[0], 0), ...parse(rest[1], 1)];
    if (j.stage !== "muster") throw new Error("Only before a battle");
    if (line.some((p) => !UNITS[p.type] || p.col > 3)) throw new Error("Unknown unit, or more than 4 in a row");
    const problem = lineProblem(j, line);
    if (problem) throw new Error(problem);
    j = { ...j, line };
  } else if (cmd === "fight") { if (j.stage !== "muster") throw new Error("Not at muster"); j = begin(j); runEnemies(); }
  else if (cmd === "do") {
    const a = j.stage === "battle" ? actions(j)[Number(rest[0]) - 1] : undefined;
    if (!a) throw new Error("No such action");
    j = act(j, a).journey; runEnemies();
  } else if (cmd === "auto") { if (j.stage !== "battle") throw new Error("Not in battle"); j = autoBattle(j); }
  else if (cmd === "next") j = next(j);
  else if (cmd === "choose") {
    const c = scene(j)?.choices.find((x) => x.flag === rest[0]);
    j = choose(j, rest[0] as "hild");
    console.log(`  ${UNITS[c!.reply.who].name}: "${c!.reply.text}"\n  ${c!.effect}`);
  } else if (cmd && cmd !== "restart" && cmd !== "show") throw new Error("Unknown command");
  if (j.battle && j.battle.log.length) console.log(j.battle.log.slice(cmd === "fight" ? 0 : from).join("\n"));
} catch (e) { console.log(`! ${(e as Error).message}`); }
writeFileSync(file, JSON.stringify(j));
show();
