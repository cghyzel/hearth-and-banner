// Text version for AI playtesters (R-53). Usage: npm run playtest <session> [command]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import {
  covers, breaks, type Action, type Battle, alive, current, exposed, sheltered, spearCover, forecast, mends, label, typeOf, unit,
  wading, columns, forced, loadState
} from "../src/core/battle";
import {
  startAt, width, act, actions, autoBattle, begin, aftermath, choose, fragile, idle, enemyAction, arrange, company,
  describe as sheet, hire, improve, kitCost, refill, refillAll, refillCost, spent, bare, crowded, spoiled, numbers, waiting, weak,
  wages, takeBack, whyLost, type Company, isPlayersTurn, lineProblem, newJourney, next, outcomeText, scenario, scene, type Journey
} from "../src/core/journey";
import { EDGE, beaten, fears, again, COMMANDS, KIT_TEXT, SKILLS, STATES, UNITS, type TypeId } from "../src/data/units";
import { LATER } from "../src/data/battles";
import { DUNCAN_FLED, LATE_CLOSING, closing } from "../src/data/story";

const args = process.argv.slice(2).filter((a) => a !== "--" && !a.endsWith("playtest.ts"));
const [session, cmd, ...rest] = args;
if (!session || !/^[\w-]+$/.test(session)) { console.log("Give a session name, e.g. npm run playtest scrub"); process.exit(1); }
mkdirSync(".playtest", { recursive: true });
const file = `.playtest/${session}.json`;
let j: Journey = existsSync(file) && cmd !== "restart"
  ? JSON.parse(readFileSync(file, "utf8")) as Journey
  : newJourney([...session].reduce((n, c) => n * 31 + c.charCodeAt(0), 7) >>> 0);

const foeName = (p: {
  type: TypeId;
  troops?: number;
  arms?: number;
  armour?: number
}) => `${p.type}${[UNITS[p.type].general && `${({ blades: "an axe", riders: "a rider", shields: "a shield", shooters: "a shooting", spears: "a spear", clergy: "a" })[UNITS[p.type].kind]} company`, p.troops && `${p.troops} strong`, p.arms && `arms +${p.arms}`, p.armour && `armour +${p.armour}`].filter(Boolean).map((x, i) => `${i ? ", " : " ("}${x}`).join("")}${UNITS[p.type].general || p.troops || p.arms || p.armour ? ")" : ""}`;
const name = (b: Battle, id: string) => `${label(unit(b, id))}[${id}]`;
const menu = (j: Journey) => actions(j).filter((a) => a.kind !== "retreat" && a.kind !== "rally");
function describe(b: Battle, a: Action): string {
  const t = typeOf(current(b));
  const f = forecast(b, a).map((x) => `${name(b, x.target)}${t.beats.includes(typeOf(unit(b, x.target)).kind) ? " [+35% edge]" : ""} ${breaks(unit(b, x.target), x.min) ? "certain to beat them" : `-${x.min}..${x.max}`}${x.counter && x.cost[1] ? ` (it strikes back: you lose ${x.cost[0]}..${x.cost[1]})` : ""}`).join(", ");
  switch (a.kind) {
    case "attack": return `Attack: ${f}`;
    case "skill":
      return `${SKILLS[t.skill!].name}: ${t.skill === "wall" ? `covers ${covers(b, current(b)).map((x) => name(b, x.id)).join(", ")}` : f || name(b, a.target)}${t.skill === "tend" ? ` (+${mends(b, a.target)} men)` : ""}`;
    case "command":
      return `Command "${COMMANDS[t.general!.command].name}": ${f || (t.general!.command === "hold" ? "your whole front row guards, +12 morale; uses the turn" : t.general!.command === "relight" ? "all your guns loaded; free, you still act" : "whole side; free, you still act")}`;
    case "rally": return `Rally ${name(b, a.target)} (+20 morale; free, you still act)`;
    case "guard": return "Guard (45% less damage until this company's next turn, and its next blow lands 50% harder)";
    case "swap": {
      if (a.col !== undefined && current(b).row === 0)
        return `Step across to empty front column ${a.col + 1} (arrives guarding; leaves this column open)`;
      if (a.col !== undefined) return `Step forward into empty front column ${a.col + 1} (arrives guarding, without a harder next blow)`;
      const u = current(b), o = alive(b, u.side).find((x) => x.col === u.col && x.row !== u.row);
      return `${u.row ? "Step forward (arrives guarding, without a harder next blow)" : `Fall back${o ? "" : " (nobody takes the slot, so they stay exposed)"}`}${o ? `, swapping with ${name(b, o.id)}` : ""}`;
    }
    case "wait": return "Wait (act last this round instead of now; once a round)";
    case "retreat": return "Retreat (lose the battle)";
  }
}
function board(b: Battle) {
  const cell = (side: "player" | "enemy", row: number, col: number) => {
    const u = alive(b, side).find((x) => x.row === row && x.col === col);
    if (!u) return "·".padEnd(34);
    const flags = [
      u.guard && "guard", u.wall && "wall", u.brace && "braced", u.fury && "fury", u.ready && "READY", loadState(b, u)?.toUpperCase(),
      u.dragged && "DRAGGED OUT", row === 1 && exposed(b, u) && "EXPOSED", wading(b, u) && "wading", sheltered(b, u) && "shielded -20%",
      u.ward && "aldith stands in for it", spearCover(b, u) && "spears cover"
    ].filter(Boolean).join(",");
    return `${typeOf(u).name}[${u.id}]${u.arms ? ` a+${u.arms}` : ""}${u.armour ? ` m+${u.armour}` : ""} ${u.troops}t ${u.morale}m ${flags}`.padEnd(34);
  };
  const rows: ["player" | "enemy", number, string][] = [
    ["enemy", 1, "enemy back "], ["enemy", 0, "enemy front"], ["player", 0, "YOUR front "], ["player", 1, "YOUR back  "]
  ];
  console.log(`\nRound ${b.round}/15${b.field.rain ? " · rain" : ""}${b.field.ford ? " · ford" : ""}   (t = troops, a+ = better arms, m+ = better armour, m = morale; under 40 wavers, 0 flees; shielded = general with 2 companies directly beside, behind or in front, 20% less damage; spears cover = set spears strike back for it; wall/guard = 45% less; fury = next attack +20%)`);
  const seen = [
    b.units.some((u) => !u.gone && u.row === 1 && exposed(b, u)) && "Exposed",
    b.units.some((u) => !u.gone && u.morale < 40) && "Wavering", b.units.some((u) => !u.gone && u.ready) && "Ready",
    b.units.some((u) => !u.gone && loadState(b, u) === "Reloading") && "Reloading",
    b.units.some((u) => !u.gone && loadState(b, u) === "Nearly loaded") && "Nearly loaded",
    b.units.some((u) => !u.gone && wading(b, u)) && "Wading"
  ].filter(Boolean) as string[];
  for (const s of seen) console.log(`${s.toUpperCase()}: ${STATES[s]}`);
  for (const [s, r, n] of rows) console.log(`${n} | ${columns(b.field).map((c) => cell(s, r, c)).join("| ")}`);
  if (b.round === 1) console.log("Round 1: the lines are still closing, so every blow does 20% less.");
  console.log(`Turn order: ${b.order.map((id) => name(b, id)).join(" > ")}`);
}
function runEnemies() {
  while (j.stage === "battle"
    && (!isPlayersTurn(j) || forced(j.battle!))) j = act(j, isPlayersTurn(j) ? { kind: "guard" } : enemyAction(j)).journey;
}

function show() {
  const s = scenario(j);
  if (j.stage === "muster") {
    console.log(`\nBATTLE ${j.index + 1}: ${s.name} (${s.place})${s.field.rain ? " · rain: ranged -30%" : ""}${s.field.ford ? " · ford: charges -30% all battle; your front hits 20% weaker for the first 2 rounds" : ""}`);
    for (const l of s.intro) console.log(`  ${UNITS[l.who].name}: "${l.text}"`);
    for (const r of [1, 0]) console.log(`Enemy ${r ? "back " : "front"}, columns 1 to ${width(j)}: ${columns(s.field).map((c) => { const p = s.enemy.find((x) => x.row === r && x.col === c); return p ? foeName(p) : "-"; }).join(" | ")}`);
    console.log(`\nSILVER ${j.silver}${spent(j) ? ` (${spent(j)} spent here)` : ""}. ${s.prize ? `After a win your present army draws ${wages(j.army)} in wages from the prize of ${s.prize} (15 a company, none for generals).` : "This is the last battle: no prize and no wages."} One or two generals must lead; empty slots are normal.\nYour army:`);
    const facts = (id: TypeId) => {
      const u = UNITS[id];
      return `${u.job.toUpperCase()}. ${u.beats.length ? `+${EDGE * 100}% against ${beaten(u, j.index >= LATER).join(" and ")}. ` : ""}${fears(u, j.index >= LATER).length ? `Beware ${fears(u, j.index >= LATER).join(", ")}.` : ""} ${u.reach}, attack ${u.attack}, armour ${u.armour}, speed ${u.speed}, morale ${u.morale}. ${u.note}${u.skill ? ` ${SKILLS[u.skill].name}: ${SKILLS[u.skill].text}${again(SKILLS[u.skill].rest)}` : ""}${u.general ? ` Command, ${COMMANDS[u.general.command].name}: ${COMMANDS[u.general.command].text}${again(COMMANDS[u.general.command].rest)} Trait: ${u.general.trait}` : ""}`;
    };
    const told = new Set<TypeId>();
    for (const c of j.army) {
      const price = (k: "arms" | "armour") => { const n = kitCost(c, k, j); return n === null ? `${k} at best` : `${k} +1 for ${n}`; };
      console.log(`  #${c.id} ${c.type}: ${sheet(c)} (of 100 men), now attack ${numbers(c).attack}, armour ${numbers(c).armour}, speed ${numbers(c).speed}. ${price("arms")}, ${price("armour")}${c.men < 100 ? `, refill for ${refillCost(c).cost}` : ""}${told.has(c.type) ? "" : `\n       ${facts(c.type)}`}`);
      told.add(c.type);
    }
    console.log(`Each step of arms: ${KIT_TEXT.arms}. Each step of armour: ${KIT_TEXT.armour}. Kit stays with a company, and is lost if the company is destroyed.`);
    console.log("For hire (they arrive 80 strong):");
    for (const id of [...new Set(j.forHire)]) console.log(`  ${id} x${j.forHire.filter((x) => x === id).length}: ${UNITS[id].price} silver${told.has(id) ? "" : `. ${facts(id)}`}${crowded(j, id) ? " NOTE: your front row is full, so one of your companies would wait in reserve." : ""}${spoiled(j, id) ? ` NOTE: ${spoiled(j, id)}` : ""}`);
    const r = (n: number) => columns(s.field).map((c) => j.line.find((p) => p.row === n && p.col === c)?.type ?? "-").join(",");
    if (weak(j).length) console.log(`Warning: ${weak(j).map((c) => `${c.type}#${c.id} goes in with only ${c.men} men`).join(", ")}.`);
    if (bare(j.line).length) console.log(`Warning: ${bare(j.line).join(", ")} will stand EXPOSED, behind an empty front slot.`);
    for (const w of waiting(j)) console.log(`Waiting in camp: ${w}.`);
    if (idle(j.line).length) console.log(`Note: ${idle(j.line).join(", ")} can't strike from the back row.`);
    if (fragile(j.line).length)
      console.log(`Note: ${fragile(j.line).join(", ")}: lightly armoured for the front row, most at risk at the ends of the line.`);
    const out = j.army.filter((c) => !j.line.some((p) => p.id === c.id));
    console.log(`Current line (${j.line.length} of ${2 * width(j)} slots): ${r(0)} / ${r(1)}${out.length ? `   NOT in the line: ${out.map((c) => `${c.type}#${c.id}`).join(", ")}` : ""}`);
    console.log("Commands: hire <type> | arms <#> | armour <#> | refill <#|all> | undo (hands back the last purchase) | suggest (let captains arrange the line)\n  line <front a,b,c,d> <back a,b,c,d> (types or type#number, - for empty) | fight");
  } else if (j.stage === "battle") {
    board(j.battle!);
    console.log(`\n${name(j.battle!, current(j.battle!).id)} to act:`);
    menu(j).forEach((a, i) => console.log(`  ${i + 1}. ${describe(j.battle!, a)}`));
    const cheer = actions(j).flatMap((a) => (a.kind === "rally" ? [a.target] : []));
    if (cheer.length) console.log(`  rally <id>: +20 morale to one of ${cheer.join(", ")} (free; you still act)`);
    const u = current(j.battle!), t = typeOf(u);
    const resting = [
      t.skill && u.rest.skill && `${SKILLS[t.skill].name} ready in ${u.rest.skill}`,
      t.general && u.rest.command && `${COMMANDS[t.general.command].name} ready in ${u.rest.command}`,
      t.general && u.rest.rally && `Rally ready in ${u.rest.rally}`
    ].filter(Boolean);
    if (resting.length) console.log(`Resting: ${resting.join(", ")} (turns)`);
    console.log("Commands: do <number> | auto | retreat (gives up the battle)");
  } else if (j.stage === "result")
    console.log(`\nRESULT: ${outcomeText(j)}${j.index === 1 && j.battle!.outcome === "win" && !scene(j) ? `\n${DUNCAN_FLED}` : ""}${aftermath(j).filter((l) => !/rode away/.test(l)).map((l) => `\n${l}`).join("")}${j.battle!.outcome === "win" ? "" : `\nWhat went wrong: ${whyLost(j).replace("“Arrange for me”", "`suggest`")}`}\nCommand: next`);
  else if (j.stage === "story") {
    const c = scene(j)!;
    console.log(`\n${c.title}`);
    for (const l of c.lines) console.log(`  ${UNITS[l.who].name}: "${l.text}"`);
    c.choices.forEach((x) => console.log(`  choose ${x.flag}: ${x.label} (${x.hint})`));
  } else console.log(`\n${j.index >= LATER ? "THE TOWER STANDS" : "THE FORD IS OPEN"}\n${(j.index >= LATER ? LATE_CLOSING : closing(j.flags)).map((l) => `  ${UNITS[l.who].name}: "${l.text}"`).join("\n")}\nThat war is done. Commands: restart | start <1|4|5> <3|4> (battle, line width)`);
}

try {
  const from = j.battle?.log.length ?? 0;
  if (cmd === "start") j = startAt(j.seed, Number(rest[0] ?? 1) - 1, rest[1] === "3");
  else if (cmd === "line") {
    const used = new Set<number>();
    const parse = (t: string | undefined, row: 0 | 1) => (t ?? "").split(",").flatMap((x, col) => {
      if (!x || x === "-") return [];
      const [type, n] = x.split("#");
      // Without a number, the best company of that kind steps up.
      const c = n
        ? company(j, Number(n))
        : j.army.filter((k) => k.type === type
          && !used.has(k.id)).sort((p, q) => q.men - p.men || q.arms + q.armour - p.arms - p.armour)[0];
      if (!c || (type && c.type !== type)) throw new Error(`You have no ${n ? "" : "more "}${x}`);
      used.add(c.id);
      return [{ id: c.id, type: c.type, row, col }];
    });
    if (rest.length !== 2)
      throw new Error("Give both rows, e.g. line -,aldith,-,- archers,-,-,- (if a row vanished, run: npm run -s playtest -- <session> line ...)");
    const line = [...parse(rest[0], 0), ...parse(rest[1], 1)];
    if (j.stage !== "muster") throw new Error("Only before a battle");
    if (line.some((p) => !UNITS[p.type] || p.col >= width(j))) throw new Error(`Unknown unit, or more than ${width(j)} in a row`);
    const problem = lineProblem(j, line);
    if (problem) throw new Error(problem);
    j = { ...j, line };
  } else if (cmd === "hire") {
    j = hire(j, rest[0] as TypeId);
    console.log(`Hired. ${sheet(j.army.at(-1) as Company)}: number #${j.army.at(-1)!.id}, ${j.line.some((p) => p.id === j.army.at(-1)!.id) ? "placed in an open slot" : "not in the line yet"}.`);
  }
  else if (cmd === "arms"
    || cmd === "armour") {
    const id = Number(rest[0]?.replace("#", ""));
    j = improve(j, id, cmd);
    if (!j.line.some((p) => p.id === id)) console.log("Note: they are not in the line. `undo` hands this back.");
  }
  else if (cmd === "refill") j = rest[0] === "all" ? refillAll(j) : refill(j, Number(rest[0]?.replace("#", "")));
  else if (cmd === "undo") j = takeBack(j);
  else if (cmd === "suggest") {
    if (j.stage !== "muster") throw new Error("Only before a battle");
    j = { ...j, line: arrange(j.army, j.wary, width(j)) };
  }
  else if (cmd === "fight") { if (j.stage !== "muster") throw new Error("Not at muster"); j = begin(j); runEnemies(); }
  else if (cmd === "do") {
    const a = j.stage === "battle" ? menu(j)[Number(rest[0]) - 1] : undefined;
    if (!a || a.kind === "retreat") throw new Error("No such action");
    j = act(j, a).journey; runEnemies();
  } else if (cmd === "retreat") {
    if (j.stage !== "battle") throw new Error("Not in battle"); j = act(j, { kind: "retreat" }).journey;
  } else if (cmd === "rally") {
    const a = j.stage === "battle" ? actions(j).find((x) => x.kind === "rally" && x.target === `p${rest[0]?.replace("p", "")}`) : undefined;
    if (!a)
      throw new Error("No such rally: only a general whose turn it is, and whose Rally is ready, can rally a company under 100 morale");
    j = act(j, a).journey;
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
