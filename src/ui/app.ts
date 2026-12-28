import {
  adrift, DRILL, STAR, covers, restOf, brink, yielded, type Action, type Battle, type Event, type Placement, type Unit, WAVER,
  waiting as inReserve, gaps, newcomers, alive, current, exposed, forecast, mends, tending, openings, sheltered, spearCover,
  spearsBy, label, targets, typeOf, unit, wading, FREE, canSwap, breaks, canWait, columns, forced, loadState, reloading
} from "../core/battle";
import {
  startAt, ours, width, act, autoBattle, captainAction, begin, captured, choose, enemyAction, feedbackText, isPlayersTurn,
  lineProblem, newJourney, next, rate, arrange, company as companyOf, hire, improve, kitCost, refill, refillAll, refillCost, spent,
  bare, crowded, spoiled, numbers, waiting, thinned, weak, wages, takeBack, GREEN, type Kit, scenario, scene, setLine, aftermath,
  fragile, idle, whyLost, type Journey
} from "../core/journey";
import { LATER } from "../data/battles";
import { AWAY, DUNCAN_FLED, LATE_CLOSING, TAKEN, WON, closing, type Choice } from "../data/story";
import {
  EDGE, beaten, fears, again, COMMANDS, KIT, KIT_TEXT, SKILLS, STATES, UNITS, WAYS, unitOf, folkOf, WAGE, EFFECTS, inPeriod,
  type TypeId, type Folk, type UnitType
} from "../data/units";
import { burst, company, icon, impact, portrait, scene as view, setColours, setEra, shot, smoke } from "../art/figures";
import { cues, player } from "./sounds";
import { type Store, load, loadPrefs, save, savePrefs } from "../storage";

type Mode = "attack" | "skill" | "command" | "rally";
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const newSeed = () => Math.floor(Math.random() * 2 ** 31);

/** What a campaign, or the title page, needs from the battle screen. */
/** Said after a campaign battle is won: the attack, then the defence. */
const CHEERS = [
  [
    "The gates are open. Go gently: these are your people now.", "It's ours. Somebody find whoever keeps the keys.",
    "Quiet, now. They've had a worse day than we have.", "Put the ladders away. We live here now.",
    "Somebody feed the prisoners. Then somebody feed us."
  ],
  [
    "They're going. Let them. Nobody chases anybody past the ditch.", "They'll be back. But not this season.",
    "Count everybody. Then count them again, and then sleep.", "Tell the bakers they can light the ovens again.",
    "Leave the gate shut till morning. Just in case."
  ],
  [
    "The road is open. Get the bread carts moving.", "They left their supper. It's better than ours.",
    "Take the tents. We've earned them.", "Somebody ring the bells. They'll want to know in there.",
    "That's the end of that. Fill in the ditches."
  ],
  [
    "The camp holds. So does the siege.", "Back they go. Put the kettle on again.", "They're no nearer to breakfast than they were.",
    "Mend the tents. We're staying.", "That was their best try. Count everybody."
  ]
];
export type Host = {
/** A battle to fight instead of the saved one. */ battle?: Journey;
  keep?: (j: Journey) => void;
  done?: (j: Journey) => void;
/** Leaves without a battle. */ leave?: () => void;
/** What the way out is called. */ leaving?: string;
/** Asked before leaving, when it can't be taken back. */ sure?: string
};
/** Returns what stops it, for a host that takes the screen back. */
export function mount(root: HTMLElement, store: Store | null, host: Host = {}): () => void {
  let j: Journey = host.battle ?? load(store) ?? newJourney(newSeed());
  /** R-240: a battle out of the campaign. */
  const away = !!host.battle;
  /** R-362: choosing a reserve, then the company chosen. */
  let bringing: "who" | number | null = null, gap: string | null = null;
  let mode: Mode = "attack", target: string | null = null, looking: string | null = null;
  let picked: { id: number } | { hire: TypeId } | null = null;
  let reply: { choice: Choice; then: Journey } | null = null;
  const prefs = loadPrefs(store), audio = player();
  /** R-305: the horn at the end, once the result is on screen. */
  const horn = () => {
    if (prefs.sound && j.stage === "result" && j.battle?.outcome)
      audio.play([{ clip: j.battle.outcome === "win" ? "won" : "lost", at: 0.1 }]);
  };
  let marks: Event[] = [],
    prior: Battle | null = null,
    moment: { who: TypeId; title: string; text: string } | null = null,
    auto = false,
    fast = prefs.fast,
    confirmLeave: "auto" | "retreat" | null = null,
    askLeave = false,
    timer = 0,
    acted = 0,
    last = false,
    askRestart = false,
    narrow = !!j.narrow;
  let ratings: { fun?: number; hard?: number; clear?: number } = {}, note = "", sent = "";

  const set = (n: Journey) => { j = n; if (away) host.keep?.(j); else save(store, j); };
  const b = () => j.battle!;

  // ---- Battle ----
  const firstMode = (): Mode => ([
    "attack", "skill", "command", "rally"
  ] as const).find((m) => knows(m) && targets(b(), m).length) ?? "attack";
  /** R-146: the first battle brings in orders over three rounds. */
  const level = () => (prefs.taught || j.custom || j.index || j.tries ? 3 : Math.min(3, b().round));
  const SINCE = { attack: 1, guard: 1, skill: 2, swap: 2, command: 3, rally: 3, wait: 3 };
  const knows = (k: keyof typeof SINCE) => SINCE[k] <= level() || (k === "swap" && !targets(b(), "attack").length);
  /** R-147: while the captains fight, the player only watches. */
  const mine = () => isPlayersTurn(j) && !auto;
  const quick = () => fast || auto;
  function ready() {
    target = looking = null; confirmLeave = null;
    if (mine()) mode = firstMode();
  }
  function commit(a: Action) {
    if (mine()) acted = Date.now();
    bringing = null;
    prior = b();
    const r = act(j, a);
    set(r.journey); marks = r.events; moment = turning(prior, b()); ready();
    if (j.stage === "result") { auto = false; prefs.taught = true; savePrefs(store, prefs); }
    // R-142: the last blow is shown before the result.
    last = j.stage === "result" && marks.some((e) => e.kind === "hit");
    draw(); schedule();
    if (prefs.sound) audio.play(cues(b(), marks, quick(), !!moment));
    if (!last && !moment) horn();
  }
  /** R-144: a general taken, driven off or hurt gets a moment to themselves. */
  function turning(was: Battle, now: Battle): typeof moment {
    const u = now.units.find((x) => typeOf(x).general && x.gone && !unit(was, x.id).gone);
    if (!u) return null;
    const n = typeOf(u).name;
    return u.gone === "captured" ? { who: u.type, title: `${n} is taken!`, text: TAKEN[u.type] ?? "Enough. I yield." }
      : u.gone === "fled" ? { who: u.type, title: `${n} gets away`, text: AWAY[u.type] ?? "Another day!" }
        : { who: u.type, title: `${n} is carried off, hurt`, text: "I'll live. Hold them. Don't stand about looking at me." };
  }
  /** R-139: long enough to see who did what before the next company acts. */
  const pause = () => (marks.some((e) => e.kind === "hit")
    ? (!quick() ? 2400 : unit(b(), (marks.find((e) => e.kind === "hit") as { from: string }).from).side === "enemy" ? 1500 : 1000)
    : deed()
      ? (quick() ? 1000 : 1900)
      : quick()
        ? 450
        : 1300);
  /** An enemy deed that hurt nobody, such as locking shields, still gets a caption. */
  const deed = () => {
    const w = marks.find((e) => e.kind === "word");
    return w?.kind === "word" && !marks.some((e) => e.kind === "hit") && !["Guard", "Wait"].includes(w.text) ? w : undefined;
  };
  function schedule() {
    clearTimeout(timer);
    if (last || moment) { timer = window.setTimeout(settle, (quick() ? 1500 : 2600) + (moment ? 2400 : 0)); return; }
    const waits = mine() && forced(b());
    if (j.stage !== "battle" || confirmLeave || (mine() && !waits)) return;
    timer = window.setTimeout(() => commit(waits ? { kind: "guard" } : isPlayersTurn(j) ? captainAction(j) : enemyAction(j)), pause());
  }
  /** The last blow or a general's moment is over. */
  function settle() {
    clearTimeout(timer); last = false; moment = null; marks = []; draw(); schedule(); horn();
  }

  const pct = (n: number) => `${Math.max(0, Math.min(100, n))}%`;
  /** One stitch for each improvement: gold for arms, blue for armour. */
  const pips = (k: { arms?: number; armour?: number }) => (k.arms || k.armour
    ? `<span class="pips" aria-hidden="true">${"<i></i>".repeat(k.arms ?? 0)}${"<i class=\"mail\"></i>".repeat(k.armour ?? 0)}</span>`
    : "");
  const kitWords = (k: { arms?: number; armour?: number }) => [k.arms
    && `${KIT[k.arms]} arms`, k.armour && `${KIT[k.armour]} armour`].filter(Boolean).join(", ");
  /** R-384: somebody in reserve could come in now. */
  const waits = () => newcomers(b(), "player").length > 0 && gaps(b(), "player").length > 0;
  const states = (u: Unit): string[] => {
    const B = b();
    return [
      u.morale < WAVER && "Wavering", B.units.some((x) => !x.gone && x.ward === u.id) && "Defending", u.ward && "Defended",
      u.guard && "Guarding", u.wall && "Shields locked", u.brace && "Spears set", u.fury && "Fired up", loadState(B, u),
      u.ready && "Ready", u.tended === B.round && "Healed", u.dragged && "Dragged out", u.row === 1 && exposed(B, u) && "Exposed",
      wading(B, u) && "Wading", sheltered(B, u) && "Shielded", spearCover(B, u) && "Spears near",
      !!u.rush && u.folk === "scotland" && u.row === 0 && typeOf(u).reach !== "ranged" && "First rush"
    ].filter((x): x is string => !!x);
  };
  /** R-406: whose spears they are. */
  const whose = (u: Unit, k: string) => (k === "Spears near"
    ? `${esc(and([...new Set(spearsBy(b(), u).map((x) => typeOf(x).name))]))} strike back for it`
    : null);
  /** R-141: the mark a blow leaves on each company it lands on. */
  const struck = (id: string) => {
    const e = marks.find((x) => x.kind === "hit" && !x.counter && !x.shared && x.to === id);
    return e?.kind === "hit" ? impact(typeOf(unit(b(), e.from))) : "";
  };
  function tile(u: Unit | undefined, side: string, row: number, col: number): string {
    // R-141: a beaten company falls where it stood.
    const lost = u
      ? undefined
      : marks.flatMap((e) => (e.kind === "hit" && unit(b(), e.to).gone
        ? [e]
        : [])).find((e) => { const x = unit(b(), e.to); return x.side === side && x.row === row && x.col === col; });
    const ghost = lost
      ? `<span class="ghost" aria-hidden="true">${(() => { /* R-355: the very company that stood there, as it last looked. */ const x = unit(b(), lost.to), n = prior?.units.find((k) => k.id === x.id)?.troops || x.troops || 1; return company(x.type, x.side, n, x.max, !!typeOf(x).general, n, x.town ? "town" : x.folk); })()}${burst(`−${lost.troops}`)}${struck(lost.to)}<b class="fate">${{ fallen: "Destroyed", fled: "Routed", captured: "Taken", wounded: "Carried off" }[unit(b(), lost.to).gone!]}</b></span>`
      : "";
    if (!u
      && side === "player"
      && mine()
      && typeof bringing === "number"
      && gaps(b(), "player").some((g) => g.row === row && g.col === col))
      return `<button class="slot player open" data-bring="${row}${col}">Here${ghost}</button>`;
    if (!u
      && side === "player"
      && bringing === null
      && mine()
      && waits()
      && gaps(b(), "player").some((g) => g.row === row && g.col === col))
      return `<button class="slot player open" data-gap="${row}${col}">Fill this gap${ghost}</button>`;
    if (!u
      && side === "player"
      && row === 0
      && (bringing === null || (bringing === "who" && gap === `${row}${col}`))
      && mine()
      && knows("swap")
      && openings(b(), current(b())).includes(col))
      return `<button class="slot player open" data-step="${col}">Move here${ghost}</button>`;
    if (!u) return `<div class="slot ${side}" aria-hidden="true">${ghost}</div>`;
    const B = b(), t = typeOf(u), own = mine(), then = (marks.length && prior?.units.find((x) => x.id === u.id)) || u;
    const can = own && targets(B, mode).some((x) => x.id === u.id);
    const f = own && target ? forecast(B, { kind: mode, target }).find((x) => x.target === u.id) : undefined;
    const hits = marks.filter((e) => "to" in e && e.to === u.id);
    const sum = hits.reduce((n, e) => n + (e.kind === "hit" ? e.troops : 0), 0),
      healed = hits.reduce((n, e) => n + (e.kind === "heal" ? e.amount : 0), 0);
    const pops = (sum ? `<b class="pop">${burst(`−${sum}`)}</b>` : "")
      + (healed ? `<b class="pop good" style="--i:1">${burst(`+${healed}`, true)}</b>` : "");
    const word = marks.find((e) => e.kind === "word" && e.from === u.id);
    const tags = states(u);
    const cls = [
      side, "unit", !B.outcome && current(B).id === u.id && "now",
      marks.some((e) => e.kind === "hit" && !e.counter && e.from === u.id) && "striker", typeOf(u).reach === "ranged" && "ranged",
      typeOf(u).mounted && "mounted", u.type === "cannon" && "still", word?.kind === "word" && word.text === SKILLS.hook.name && "hooks",
      can && "can", target === u.id && "aim", looking === u.id && "look", f && "struck", hits.some((e) => e.kind === "hit") && "hurt",
      u.morale < WAVER && "wavers",
      (tags.some((k) => /^Defend/.test(k))
        || (own && mode === "skill" && typeOf(current(B)).skill === "wall" && covers(B, current(B)).some((x) => x.id === u.id)))
      && "linked"
    ].filter(Boolean).join(" ");
    return `<button class="slot ${cls}" data-unit="${u.id}" aria-label="${esc(`${label(u)}, ${u.troops} troops, morale ${u.morale}${tags.length ? `, ${tags.join(", ")}` : ""}`)}">
      ${company(u.type, u.side, u.troops, u.max, !!t.general, then.troops, u.town ? "town" : u.folk)}
      <span class="name">${t.short ?? t.name}</span>
      <span class="bars"><i class="troops" style="--v:${pct(100 * u.troops / u.max)};--w:${pct(100 * then.troops / u.max)}"></i><i class="morale" style="--v:${pct(u.morale)};--w:${pct(then.morale)}"></i></span>
      <span class="count">${then.troops === u.troops ? u.troops : `<s aria-hidden="true">${then.troops}</s><b>${u.troops}</b>`}</span>${pips(u)}${!B.outcome && B.order.includes(u.id) ? `<span class="turn${B.order.indexOf(u.id) > 3 ? " later" : ""}" aria-hidden="true">${B.order.indexOf(u.id) + 1}</span>` : ""}
      ${tags.length ? `<span class="tags" aria-hidden="true">${tags.map((k, i) => `<span class="tag ${EFFECTS[k][0] ? "helps" : "hurts"}${/^Defend/.test(k) ? " ward" : ""}">${icon(k)}${i ? "" : k}</span>`).join("")}</span>` : ""}
      ${(() => {
        const me = typeOf(current(B)), x = can && side === "enemy" && !f ? forecast(B, { kind: mode, target: u.id }).find((y) => y.target === u.id) : undefined;
        return x ? `<span class="edge${me.beats.includes(t.kind) ? " gold" : ""}">${breaks(u, x.min) ? "Beats them" : `−${x.min}–${x.max}`}</span>` : can && mode === "skill" && typeOf(current(B)).skill === "tend" && mends(B, u.id) ? `<span class="edge heals">+${mends(B, u.id)}</span>` : "";
      })()}${f ? `<span class="cast">${breaks(u, f.min) ? "Beaten" : `−${f.min}–${f.max}`}</span>` : ""}${pops}${struck(u.id)}${word?.kind === "word" ? `<span class="shout">${esc(word.text)}</span>` : ""}
    </button>`;
  }

  const and = (l: string[]) => (l.length > 2 ? `${l.slice(0, -1).join(", ")} and ${l.at(-1)}` : l.join(" and "));
  const late = () => j.index >= LATER;
  /** R-135: every unit screen has the same three parts. What it is, what is working for or against it, and what it can do. */
  const part = (name: string, body: string, cls = "") => (body ? `<section class="part ${cls}"><h3>${name}</h3>${body}</section>` : "");
  const effect = (good: boolean, name: string, text: string) => `<li class="${good ? "good" : "bad"}"><b>${name}</b> ${text}</li>`;
  /** R-131: what a company beats and what beats it. */
  const edges = (t: UnitType) => (t.beats.length ? effect(true, "Strong", `+${EDGE * 100}% against ${and(beaten(t, late()))}`) : "")
    + (fears(t, late()).length ? effect(false, "Weak", `against ${and(fears(t, late()))}`) : "");
  const wayOf = (f?: string) => (f && Object.hasOwn(WAYS, f) ? effect(true, WAYS[f as Folk].name, WAYS[f as Folk].text) : "");
  /** R-347, R-349: what stars are worth. */
  const skilled = (t: UnitType, n = 0) => (n
    ? effect(true, "★".repeat(n), t.general
      ? `Their whole side hits ${Math.round(n * STAR * 100)}% harder`
      : `Hits ${Math.round(n * DRILL.hits * 100)}% harder, loses ${Math.round(n * DRILL.morale * 100)}% less morale`)
    : "");
  const effects = (t: UnitType, more = "") => { const l = edges(t) + more; return l && `<ul class="effects">${l}</ul>`; };
  const reach = (t: UnitType) => (t.reach === "ranged"
    ? "Shoot anyone, in either row."
    : t.reach === "reach"
      ? "Strike whoever is opposite or next to that, even from behind your own front."
      : t.mounted && !scenario(j).field.walled
        ? "Ride at anyone in front, or anyone with nobody in front of them."
        : "Strike whoever is opposite, or next to that.");
  /** What a company can do, to read rather than to tap. */
  const deeds = (t: UnitType) => `<dl class="deeds"><dt>Attack</dt><dd>${reach(t)}</dd>${t.skill ? `<dt>${SKILLS[t.skill].name}</dt><dd>${SKILLS[t.skill].text}</dd>` : ""}${t.general ? `<dt>${COMMANDS[t.general.command].name}</dt><dd>${COMMANDS[t.general.command].text}</dd>` : ""}</dl>`;
  /** R-133: why the company whose turn it is can't strike this one. */
  const outOfReach = (u: Unit) => {
    const B = b(), me = current(B), t = typeOf(me);
    if (!mine() || u.side === "player" || t.reach === "ranged" || targets(B, "attack").some((x) => x.id === u.id)) return "";
    return effect(false, "Out of reach", !exposed(B, u)
      ? `${t.name} can't get past the company in front.`
      : me.row === 1 && t.reach === "melee"
        ? `${t.name} can't strike from the back row.`
        : `too far along the line for ${t.name}. Only riders and bows reach that far.`);
  };
  const TIPS = [
    "Tap an enemy to see what the blow would do. Tap it again to strike. Gold means 35% more.",
    "The lower bar is morale. Under 40 a company wavers; at nothing it runs.",
    "Riders can reach anyone with nobody in front of them.",
  ];

  function panel(): string {
    const B = b();
    // R-291
    const wet = (x: UnitType) => (B.field.rain && x.reach === "ranged" ? effect(false, "Rain", "shots 30% weaker, all battle.") : "")
      + (B.field.walled && x.mounted ? effect(false, "Walls", "riders can't get round them.") : "");
    if (confirmLeave === "auto") return `<h2>Let your captains fight?</h2>
      <p>You can take over again.${j.index === 1 && B.units.some((u) => u.type === "duncan" && !u.gone) ? " They won't go out of their way to take Duncan." : ""}</p>
      <button class="big" data-do="auto-yes">Watch them fight</button><button data-do="auto-skip">Skip to the result</button><button data-do="leave-no">Keep fighting</button>`;
    if (confirmLeave)
      return `<h2>Sound the retreat?</h2><p>${!away ? "This counts as a defeat. You can muster and try again." : j.custom!.attacking ? "The attack is over, and the army goes back to where it started." : j.custom!.camp ? "The siege is over, and the army goes home with the men it has left." : "The city falls. The army inside gets away with the men it has left."}</p>
      <button class="big" data-do="retreat-yes">Retreat</button><button data-do="leave-no">Keep fighting</button>`;
    if (looking) {
      const u = unit(B, looking), t = typeOf(u);
      const now = [...states(u), ...(adrift(B, u)
        ? ["No general"]
        : [])].map((k) => effect(EFFECTS[k][0], k, whose(u, k) ?? STATES[k])).join("")
        + skilled(t, u.rank);
      return `<h2>${esc(label(u))} <small>${u.troops} of ${u.max} troops · morale ${u.morale}</small></h2>
        ${part("Description", `<p>${t.job}. ${t.general ? `${esc(t.general.epithet)}. ` : ""}${esc(t.note)}</p>`, "about")}
        ${part("Effects", effects(t, wet(t) + outOfReach(u) + now + (u.folk === "scotland" && !u.rush ? effect(false, "First rush", "already made.") : wayOf(u.folk)) + (t.general ? effect(true, "Leader", t.general.trait) : "") + (kitWords(u) ? effect(true, "Kit", kitWords(u)) : "")))}
        ${part("Actions", deeds(t), "acts")}
        <button data-do="look-no">Back to orders</button>`;
    }
    if (B.outcome)
      return `<h2>${B.outcome === "win" ? "They break!" : "Your line breaks!"}</h2><ol class="log">${B.log.slice(-6).map((l) => `<li>${esc(l)}</li>`).join("")}</ol>`;
    const u = current(B), t = typeOf(u);
    if (!mine())
      return `<h2>${esc(label(u))}</h2><p class="wait">is choosing…</p><ol class="log">${B.log.slice(-5).map((l) => `<li>${esc(l)}</li>`).join("")}</ol>`;
    const back = inReserve(B, "player"), room = gaps(B, "player").length > 0 && newcomers(B, "player").length > 0;
    if (bringing !== null && back.length)
      return `<h2>Reserve</h2><p class="prompt">${bringing === "who" ? "Who comes in? It's free." : "Tap a lit place."}</p>
      <div class="orders">${newcomers(B, "player").map((p) => `<button data-who="${p.id}" class="${bringing === p.id ? "on" : ""}">${company(p.type, "player", p.troops ?? 100, 100, !!UNITS[p.type].general, p.troops ?? 100, folkOf(p, ours(j)))}${unitOf(p.type, folkOf(p, ours(j))).name}<small>${p.troops ?? 100} men${kitWords(p) ? ` · ${kitWords(p)}` : ""}</small></button>`).join("")}${gap && canSwap(B, u) && openings(B, u).includes(Number(gap[1])) ? `<button data-step="${gap[1]}">${t.name}<small>steps in, and ends its turn</small></button>` : ""}</div><button data-do="bring-no">Not now</button>`;
    const fresh = (k: keyof typeof SINCE) => (!prefs.taught && !j.index && !j.tries && SINCE[k] > 1 && SINCE[k] === B.round
      ? `<em class="new">New</em>`
      : "");
    const self = targets(B, mode).length === 1 && targets(B, mode)[0].id === u.id;
    const chosen = target ?? (self ? u.id : null);
    const f = chosen ? forecast(B, { kind: mode, target: chosen }) : [];
    /** R-446: on a phone the order itself says what the blow would do, and gives it. */
    const blow = () => {
      const x = f[0];
      return f.length > 1
        ? `${f.length} companies hit`
        : x
          ? `${breaks(unit(B, x.target), x.min) ? "beats them" : `${x.min}–${x.max} lost`}${x.counter && x.cost[1] ? `, you lose ${x.cost[0]}–${x.cost[1]}` : ""}`
          : mode === "skill" && t.skill === "tend" && chosen
            ? `+${mends(B, chosen)} men`
            : mode === "skill" && t.skill === "wall"
              ? `covers ${covers(B, u).length}`
              : mode === "skill" && t.skill === "ward"
                ? "takes half of any blow"
                : "tap to do it";
    };
    const button = (m: Mode, name: string, rest: number) => {
      if (!knows(m)) return "";
      const off = !targets(B, m).length;
      if (m === mode && chosen)
        return `<button data-mode="${m}" class="on aimed">${name}</button><button class="on strike" data-do="commit">${name}<small>${blow()}</small></button>`;
      return `<button data-mode="${m}" class="${m === mode && !off ? "on" : ""}" ${off ? "disabled" : ""}>${name}${fresh(m)}${rest ? `<small>ready in ${rest}</small>` : !off && (m === "rally" || (m === "command" && FREE.includes(t.general!.command))) ? "<small>free, then act</small>" : off ? `<small>${reloading(u) && t.gun && m !== "rally" && m !== "command" ? "reloading" : m === "command" && t.general?.command === "relight" ? "guns are loaded" : "no target"}</small>` : ""}</button>`;
    };
    const text = mode === "attack" ? reach(t)
      : mode === "skill"
        ? (t.skill === "tend" ? SKILLS.tend.text.replace("25 men", `${tending(u, false)} men`) : SKILLS[t.skill!].text) + again(restOf(u))
        : mode === "command"
          ? COMMANDS[t.general!.command].text + again(COMMANDS[t.general!.command].rest)
          : `Raise one company's morale by 20.${again(3)}`;
    const tipped = j.index === 0 && !j.tries && !prefs.taught && B.round <= 3 && !target && mode === "attack",
      verb = mode === "attack"
        ? "Attack"
        : mode === "skill"
          ? SKILLS[t.skill!].name
          : mode === "command"
            ? COMMANDS[t.general!.command].name
            : "Rally";
    return `<div class="who">${t.general ? portrait(t.id) : ""}<div><h2>${t.name}</h2><p>${u.troops} troops · morale ${u.morale}</p></div></div>
      ${part("Effects", effects(t, wet(t) + [...states(u), ...(adrift(B, u) ? ["No general"] : [])].map((k) => effect(EFFECTS[k][0], k, whose(u, k) ?? EFFECTS[k][1])).join("") + nerve(u) + skilled(t, u.rank)), "fx")}
      ${brink(B, "player") ? `<p class="brink"><b>One more company lost, and the rest may give up.</b></p>` : ""}<section class="part acts"><h3>Actions</h3><div class="orders">${button("attack", "Attack", 0)}${t.skill ? button("skill", SKILLS[t.skill].name, u.rest.skill) : ""}
        ${t.general ? button("command", COMMANDS[t.general.command].name, u.rest.command) + button("rally", "Rally", u.rest.rally) : ""}
        <button data-do="guard" ${u.dragged ? "disabled" : ""}>Guard<small>${u.ready ? "45% less damage" : "45% less damage, next blow +50%"}</small></button>${knows("swap") ? `<button data-do="swap" ${canSwap(B, u) ? "" : "disabled"}>${(() => { if (!canSwap(B, u)) return "Change row<small>a cannon can't move</small>"; const o = alive(B, "player").find((x) => x.col === u.col && x.row !== u.row); return o ? `Swap with ${typeOf(o).name}` : u.row ? "Step forward" : "Fall back<small>stays exposed</small>"; })()}</button>` : ""}${knows("wait") && canWait(B) ? `<button data-do="wait">Wait${fresh("wait")}<small>${u.kept?.walled.length || u.kept?.warded.length ? "keeps the cover up" : "act last this round"}</small></button>` : ""}${back.length ? `<button data-do="bring" class="${room ? "ready" : ""}" ${room ? "" : "disabled"}>${room ? "Send in a reserve" : "Reserve"}<small>${room ? `${back.length} left, free` : `${back.length}, when somebody falls`}</small></button>` : ""}${level() < 3 ? `<button data-do="all-orders">Show every order</button>` : ""}</div></section>
      <p class="help${target ? " aimed" : ""}">${targets(B, mode).length ? text : reloading(u) ? "Reloading. Guard now, and the next shot lands 50% harder." : "Nobody is in reach. Guard, or change row."}</p>
      ${chosen ? `<div class="aiming"><div class="fore">${f.map((x) => `<p>${esc(label(unit(B, x.target)))}: ${breaks(unit(B, x.target), x.min) ? "<b>beaten</b>" : `<b>${x.min}–${x.max}</b> lost`}${x.counter && x.cost[1] ? `<br>They will strike back: you lose <b>${x.cost[0]}–${x.cost[1]}</b>.` : ""}</p>`).join("") || (mode === "skill" && t.skill === "wall" ? `<p>Covers ${and(covers(B, u).map((x) => typeOf(x).name))}.</p>` : chosen !== u.id ? `<p>${esc(label(unit(B, chosen)))}${mode === "skill" && t.skill === "tend" ? `: <b>${mends(B, chosen)}</b> men back` : mode === "skill" && t.skill === "ward" ? `: <b>${t.name}</b> takes half of any blow aimed at them` : ""}</p>` : "")}</div>
        <button class="big" data-do="commit">${verb}</button></div>` : targets(B, mode).length ? `<p class="prompt">${mode === "rally" || (t.skill === "tend" || t.skill === "ward") && mode === "skill" ? "Tap one of your companies" : tipped ? "Tap an enemy" : "Tap an enemy, then again to strike"}.</p>` : ""}
      ${tipped ? `<p class="tip">${TIPS[B.round - 1]}</p>` : ""}`;
  }

  /** R-354: what each side's general does for its morale, on screen for the whole battle. */
  const heads = (side: "player" | "enemy") => {
    const B = b(),
      l = alive(B, side),
      g = l.filter((u) => typeOf(u).general),
      steady = g.some((u) => typeOf(u).general!.gift === "steady"),
      lost = !g.length && l.some((u) => adrift(B, u));
    if (!g.length && !lost) return "";
    return `<span class="head ${side} ${lost ? "worse" : steady ? "better" : ""}"><b>${g.length ? esc(and(g.map((u) => typeOf(u).short ?? typeOf(u).name))) : "No general"}${g.length && !steady ? "" : ":"}</b> ${lost ? "morale losses +25%" : steady ? "morale losses −25%" : g.length > 1 ? "lead" : "leads"}</span>`;
  };
  /** R-354: the same, in the words on one company's page. */
  const nerve = (u: Unit) => {
    const g = alive(b(), u.side).find((x) => typeOf(x).general?.gift === "steady");
    return g ? effect(true, `${typeOf(g).short ?? typeOf(g).name} is here`, "Loses 25% less morale") : "";
  };
  /** R-139: who hit whom, in words. */
  const heart = () => {
    const l = marks.flatMap((e) => (e.kind === "morale" ? [e] : [])),
      n = Math.max(0, ...l.map((e) => Math.abs(e.amount))),
      up = l.some((e) => e.amount > 0);
    return n ? ` · morale <b>${up ? "+" : "−"}${n}</b>${l.length > 1 ? " at most" : ""}` : "";
  };
  /** R-354: a general lost shakes everybody on that side. */
  const headless = () => {
    const e = marks.find((x) => x.kind === "gone" && typeOf(unit(b(), x.to)).general);
    if (e?.kind !== "gone") return "";
    const u = unit(b(), e.to),
      n = Math.max(0, ...marks.map((x) => (x.kind === "morale" && x.amount < 0 && x.to !== e.to && unit(b(), x.to).side === u.side
        ? -x.amount
        : 0)));
    return n
      ? ` · ${u.side === "player" ? "your" : "their"} side lost up to <b>${n}</b> morale with ${esc(typeOf(u).short ?? typeOf(u).name)} gone`
      : "";
  };
  function blows(): string {
    const hits = marks.flatMap((e) => (e.kind === "hit" ? [e] : [])), B = b();
    if (!hits.length) {
      const w = deed(),
        up = marks.reduce((n, e) => n + (e.kind === "heal" ? e.amount : 0), 0),
        to = marks.flatMap((e) => (e.kind === "heal" ? [e] : [])).sort((m, n) => n.amount - m.amount)[0];
      return w
        ? `<p class="blow quiet ${unit(B, w.from).side}">${to && to.to !== w.from ? `<b>${esc(typeOf(unit(B, w.from)).short ?? typeOf(unit(B, w.from)).name)}</b> heals ${esc(typeOf(unit(B, to.to)).short ?? typeOf(unit(B, to.to)).name)} <b>+${to.amount}</b></p>` : `<b>${esc(label(unit(B, w.from)))}</b>: ${esc(w.text)}${to ? ` · ${esc(typeOf(unit(B, to.to)).name)} <b>+${up}</b>` : ""}${heart()}</p>`}`
        : "";
    }
    const from = [...new Set(hits.filter((e) => !e.counter).map((e) => e.from))];
    const tell = (l: typeof hits) => {
      const lost = new Map<string, number>();
      for (const e of l) lost.set(e.to, (lost.get(e.to) ?? 0) + e.troops);
      return [...lost];
    };
    const main = tell(hits.filter((e) => !e.counter && !e.shared)),
      lostOnes = main.filter(([id]) => unit(B, id).gone).map(([id]) => typeOf(unit(B, id)).name);
    // Each company shows its own loss, so a blow on many is summed up on one line.
    const list = main.length > 2
      ? `${main.length} companies <b>−${main.reduce((n, [, x]) => n + x, 0)}</b> in all${lostOnes.length ? ` · ${esc(and(lostOnes))} beaten` : ""}`
      : main.map(([id, n]) => `${esc(typeOf(unit(B, id)).name)} <b>−${n}</b>${unit(B, id).gone ? " (beaten)" : ""}`).join(", ");
    const shared = tell(hits.filter((e) => !e.counter
      && e.shared)).map(([id, n]) => `${esc(typeOf(unit(B, id)).name)} took <b>${n}</b> of it${unit(B, id).gone ? " (beaten)" : ""}`).join(", ");
    const back = hits.filter((e) => e.counter).reduce((n, e) => n + e.troops, 0);
    return `<p class="blow ${unit(B, from[0]).side}"><b>${from.length > 2 ? `${unit(B, from[0]).side === "enemy" ? "Enemy" : "Your"} shooters` : from.map((id) => esc(label(unit(B, id)))).join(", ")}</b> hit ${list}${shared ? ` · ${shared}` : ""}${back ? ` · struck back <b>−${back}</b>` : ""}${headless()}</p>`;
  }
  /** R-139: whoever strikes steps up to whoever they hit. Shooters only step forward. Slots are used, so a beaten company still counts. */
  function lunge() {
    const B = b(), blows = marks.flatMap((e) => (e.kind === "hit" && !e.counter ? [e] : []));
    const spot = (id: string) => {
      const u = unit(B, id), r = root.querySelector(`.field .row.${u.side}.r${u.row}`)!.children[u.col].getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, h: r.height };
    };
    for (const id of new Set(blows.map((e) => e.from))) {
      const el = root.querySelector<HTMLElement>(`[data-unit="${id}"]`);
      if (!el) continue;
      const from = spot(id),
        to = spot(blows.find((e) => e.from === id)!.to),
        dx = to.x - from.x,
        dy = to.y - from.y,
        far = Math.hypot(dx, dy) || 1;
      const go = typeOf(unit(B, id)).reach === "ranged" ? from.h * 0.3 : Math.max(from.h * 0.3, far - from.h * 0.6);
      if (typeOf(unit(B, id)).reach === "ranged" && !matchMedia("(prefers-reduced-motion: reduce)").matches)
        for (const to of new Set(blows.filter((e) => e.from === id).map((e) => e.to))) fly(typeOf(unit(B, id)), from, spot(to));
      el.style.setProperty("--dx", `${dx / far * go}px`); el.style.setProperty("--dy", `${dy / far * go}px`);
    }
  }

  /** R-141: arrows and shot cross the field. */
  function fly(t: UnitType, from: { x: number; y: number; h: number }, to: { x: number; y: number }) {
    const field = root.querySelector<HTMLElement>(".field")!,
      box = field.getBoundingClientRect(),
      muzzle = (x: number) => ({ x: from.x + (from.y > to.y ? x : -x) * from.h, y: from.y - 0.12 * from.h });
    if (t.gun) from = { ...from, ...muzzle(t.id === "cannon" ? 0.42 : 0.3) };
    else { const k = from.y > to.y ? 1 : -1; from = { ...from, x: from.x + 0.12 * k * from.h, y: from.y - 0.12 * from.h }; }
    const turn = Math.atan2(to.y - from.y, to.x - from.x);
    if (t.gun) {
      const puff = document.createElement("i");
      puff.className = "shot"; puff.innerHTML = smoke(t.id === "cannon"); field.append(puff);
      const at = `translate(${from.x - box.left - field.clientLeft}px, ${from.y - box.top - field.clientTop}px)`;
      puff.animate([
        { transform: `${at} scale(.2)`, opacity: 1 }, { transform: `${at} scale(1)`, opacity: 1, offset: .25 },
        { transform: `${at} translateY(-14px) scale(1.25)`, opacity: 0 }
      ], { duration: quick() ? 700 : 1300, delay: quick() ? 100 : 260, easing: "ease-out" });
    }
    for (let i = 0; i < (t.id === "cannon" ? 1 : 3); i++) {
      const el = document.createElement("i"),
        off = (i - 1) * 16,
        at = (p: { x: number; y: number }) => `translate(${p.x - box.left - field.clientLeft + off}px, ${p.y - box.top - field.clientTop + off / 2}px) rotate(${turn}rad)`;
      el.className = "shot"; el.innerHTML = shot(t); field.append(el);
      el.animate([{ transform: at(from), opacity: 1 }, { transform: at(to), opacity: 1 }], {
        duration: quick() ? 200 : 380,
        delay: (quick() ? 100 : 260) + i * 45,
        easing: "ease-in",
        fill: "none"
      });
    }
  }

  const noise = () => `<button data-do="sound" aria-pressed="${prefs.sound}">Sound: ${prefs.sound ? "on" : "off"}</button>`;
  function battle(): string {
    const B = b(), s = scenario(j);
    const row = (side: "enemy" | "player", r: 0 | 1) => `<div class="row ${side} r${r}">${columns(B.field).map((c) => tile(alive(B, side).find((u) => u.row === r && u.col === c), side, r, c)).join("")}</div>`;
    return `<main class="battle${B.field.rain ? " rain" : ""}${B.field.ford ? " ford" : j.custom?.walls ? " walled" : ""}${j.narrow ? " narrow" : ""}${quick() ? " fast" : ""}">
      <header><div><h1>${s.name}</h1><span>Round ${B.round} of 15${B.round === 1 ? " · first blows −20%" : ""}${B.field.rain ? " · rain, shots −30%" : ""}</span></div>${heads("player") || heads("enemy") ? `<div class="leads" aria-label="Generals and morale">${heads("enemy")}${heads("player")}</div>` : ""}
        <nav>${auto ? `${noise()}<button data-do="take-over">Take over</button><button data-do="auto-skip">Skip to the result</button>` : `<button data-do="fast" aria-pressed="${fast}">Speed: ${fast ? "fast" : "normal"}</button>${noise()}<button data-do="auto">Auto</button><button data-do="retreat"${mine() ? "" : " disabled"}>Retreat</button>`}</nav></header>
      <div class="order${B.units.length > 11 ? " many" : ""}${B.units.length > 13 ? " tall" : ""}"><b>Attack order</b><ol aria-label="Attack order, next first">${B.order.map((id, n) => { const u = unit(B, id); return `<li class="${u.side}"><i>${n + 1}</i>${typeOf(u).short ?? (typeOf(u).general ? u.type[0].toUpperCase() + u.type.slice(1) : typeOf(u).name)}</li>`; }).join("")}</ol></div>
      <section class="field" aria-label="Battlefield">${view(B.field.ford, B.field.snow)}${row("enemy", 1)}${row("enemy", 0)}<div class="between">${blows()}</div>${row("player", 0)}${row("player", 1)}${moment ? `<div class="moment" role="status">${portrait(moment.who)}<div><h2>${esc(moment.title)}</h2><p>${esc(moment.text)}</p></div></div>` : ""}</section>
      <aside aria-live="polite"${looking && !confirmLeave ? ` class="look"` : ""}>${panel()}</aside></main>`;
  }

  // ---- Before and after ----
  const speech = (l: {
    who: TypeId;
    text: string;
    town?: boolean
  }) => `<div class="speech">${UNITS[l.who].general ? portrait(l.who) : ""}<p><b>${l.town && !UNITS[l.who].general ? "Town spears" : unitOf(l.who, ours(j)).name}</b>${esc(l.text)}</p></div>`;

  const silver = (n: number) => `<span class="cost">${n} silver</span>`;
  function sheet(): string {
    const c = picked && "id" in picked ? companyOf(j, picked.id) : undefined;
    const type = c?.type ?? (picked as { hire: TypeId }).hire, info = unitOf(type, folkOf(c ?? {}, ours(j)));
    const kit = (k: Kit) => {
      const cost = kitCost(c!, k, j);
      return `<button data-kit="${k}" ${cost === null || cost > j.silver ? "disabled" : ""}>${cost === null ? `${KIT[2]} ${k}` : `${KIT[c![k] + 1]} ${k} ${silver(cost)}`}<small>${cost === null ? "as good as it gets" : KIT_TEXT[k]}</small></button>`;
    };
    const fill = c && refillCost(c, j.silver);
    return `<div class="who">${info.general ? portrait(info.id) : ""}<div><h2>${info.name}</h2><p>${c ? `${c.men} of 100 men` : `${GREEN} men, for hire`}${c && kitWords(c) ? ` · ${kitWords(c)}` : ""}</p></div></div>
      ${c ? `<div class="orders">${away ? "" : kit("arms") + kit("armour")}${!away && c.men < 100 ? `<button data-do="refill" ${fill!.men > 0 ? "" : "disabled"}>Refill ${silver(fill!.men > 0 ? fill!.cost : refillCost(c).cost)}<small>${fill!.men > 0 ? `${fill!.men} men` : "not enough silver"}</small></button>` : ""}${j.line.some((p) => p.id === c.id) ? `<button data-do="stand-down">Stand down</button>` : ""}</div><p class="prompt">Tap a slot to place them.</p>${info.general && !j.line.some((p) => p.id === c.id) && j.line.filter((p) => UNITS[p.type].general).length >= 2 ? "<p>Two generals already lead, so they'll rest in camp and recover 20 men. Silver spent here won't help the next battle.</p>" : ""}`
        : `<button class="big" data-do="hire" ${info.price > j.silver ? "disabled" : ""}>Hire for ${info.price} silver</button>${scenario(j).prize ? `<p>They draw ${WAGE} silver in wages after each win. Your army draws ${wages(j.army)} now.</p>` : ""}${info.price > j.silver ? `<p class="prompt">You have ${j.silver}.</p>` : ""}`}
      ${spoiled(j, type) ? `<p><b>${spoiled(j, type)}</b></p>` : ""}${!c && crowded(j, type) ? "<p><b>Your front row is full.</b> One of your companies would wait behind it until a gap opens.</p>" : ""}<button data-do="unpick">Done</button>
      ${part("Description", `<p>${info.job}. ${esc(info.note)}</p><p>${(() => { const n = numbers(c ?? { type, arms: 0, armour: 0 }, ours(j)); return `Attack ${n.attack} · armour ${n.armour} · speed ${n.speed}`; })()}</p>`, "about")}
      ${part("Effects", effects(info, (j.custom?.sides ? wayOf(ours(j)) : "") + (info.general ? effect(true, "Leader", info.general.trait) : "") + skilled(info, c?.rank)))}
      ${part("Actions in battle", deeds(info))}${info.general ? `<details class="fold"><summary><b>Story</b></summary><div><p><em>${esc(info.general.bio)}</em></p></div></details>` : ""}`;
  }

  const mine0 = (t: TypeId, id = 0) => unitOf(t, folkOf({ id }, ours(j)));
  /** R-267: how each side fights, side by side. */
  const unled = (l: { type: TypeId; id?: number }[]) => l.some((p) => (p.id ?? -1) >= 0) && !l.some((p) => UNITS[p.type].general);
  const ways = () => {
    const w = j.custom?.sides;
    return w
      ? `<ul class="effects ways">${w.map((f, i) => { const k = WAYS[f as Folk]; return k ? effect(!i, `${k.name}.`, `${i ? "Their" : "Your"} companies ${k.side}.`) : ""; }).join("")}${unled(j.line) ? effect(false, "No general.", "Your soldiers hit 10% less hard, and lose 25% more morale.") : ""}${unled(j.custom!.enemy) ? effect(true, "They have no general.", "Their soldiers hit 10% less hard, and lose 25% more morale.") : ""}</ul>`
      : "";
  };
  function muster(): string {
    const s = scenario(j), problem = lineProblem(j), hurt = thinned(j);
    const out = j.army.filter((c) => !j.line.some((p) => p.id === c.id));
    const slot = (r: 0 | 1, c: number) => {
      const p = j.line.find((x) => x.row === r && x.col === c), own = p && companyOf(j, p.id);
      const on = own && picked && "id" in picked && picked.id === own.id;
      return `<button class="slot player${on ? " aim" : picked && "id" in picked ? " can" : ""}" data-slot="${r}${c}" aria-label="${r ? "Back" : "Front"} ${c + 1}: ${own ? `${mine0(own.type, own.id).name}, ${own.men} men${kitWords(own) ? `, ${kitWords(own)}` : ""}` : "empty"}">${own ? `${company(own.type, "player", own.men, 100, !!UNITS[own.type].general, own.men, folkOf(own, ours(j)))}<span class="name">${mine0(own.type, own.id).name}</span><span class="count">${own.men}</span>${pips(own)}` : `<span class="empty">${r ? "Back" : "Front"}</span>`}</button>`;
    };
    const cols = columns(s.field),
      foe = (r: number) => cols.map((c) => {
        const p = s.enemy.find((x) => x.row === r && x.col === c);
        return p
          ? `<div class="slot enemy">${company(p.type, "enemy", 100, 100, !!UNITS[p.type].general, 100, folkOf(p, j.custom?.sides?.[1]))}<span class="name">${unitOf(p.type, folkOf(p, j.custom?.sides?.[1])).name}</span><span class="count">${p.troops ?? 100}</span>${pips(p)}</div>`
          : `<div class="slot enemy"></div>`;
      }).join("");
    const chip = (type: TypeId, men: number, foot: string, data: string, on: boolean, off = false, id = 0) => `<button ${data} class="${on ? "aim" : ""}${off ? " dear" : ""}">${company(type, "player", men, 100, !!UNITS[type].general, men, folkOf({ id }, ours(j)))}<span>${UNITS[type].general ? esc(UNITS[type].name).replace(/^(Sir )?(\S+)(.*)$/, "$1$2<span class=\"sur\">$3</span>") : mine0(type, id).name}</span><i>${UNITS[type].beats.length ? `beats ${beaten(UNITS[type], late())[0]}` : UNITS[type].kind === "clergy" ? "heals" : "hits 2 rows"}</i><b>${foot}</b></button>`;
    return `<main class="muster${s.field.ford ? " ford" : j.custom?.walls ? " walled" : ""}${j.narrow ? " narrow" : ""}" data-line="${j.seed}"><header><div><h1>${s.name}</h1><span>${s.place}</span></div><nav>${away ? "" : `<span class="purse">${j.silver} silver</span>`}${spent(j) ? `<button data-do="take-back">Undo</button>` : ""}<button data-do="suggest">Arrange for me</button>${!away ? `<button data-do="restart">${j.index || j.tries ? "Start over" : "Other battles"}</button>` : host.leave ? `<button data-do="leave">${host.leaving ?? "Turn back"}</button>` : ""}</nav></header>
      <section class="lines">${view(s.field.ford, s.field.snow)}<div class="row enemy r1">${foe(1)}</div><div class="row enemy r0">${foe(0)}</div><div class="between"></div>
        <div class="row player r0">${cols.map((c) => slot(0, c)).join("")}</div><div class="row player r1">${cols.map((c) => slot(1, c)).join("")}</div></section>
      <aside>${askLeave ? `<h2>${host.leaving}?</h2><p>${host.sure}</p><button class="big" data-do="leave-yes">${host.leaving}</button><button data-do="leave-stay">Stay and fight</button>` : askRestart ? `<h2>Start somewhere else?</h2><p>This army and everything it has won will be gone.</p><button data-do="restart-no">Keep this army</button>${host.leave ? `<button data-do="leave">Back to the title page<small>this army will wait for you</small></button>` : ""}
          <button data-start="0">Start from the first battle<small>1138: shields, bows and horse</small></button><button data-start="3">Sorley Moor<small>1432: bills, longbows and the first guns</small></button><button data-start="4">The Guns at Thornbeck<small>1464: cannon on both sides</small></button>
          <p>How wide should the lines be?</p><div class="orders"><button data-wide="4" aria-pressed="${!narrow}">4 wide<small>up to 8 companies</small></button><button data-wide="3" aria-pressed="${narrow}">3 wide<small>up to 6 companies</small></button></div>` : picked ? sheet() : `${j.custom?.hope !== undefined ? `<p class="hope"><b>${j.custom.hope >= 0.7 ? "Your captains expect to hold." : j.custom.hope >= 0.4 ? "Your captains think it could go either way." : j.custom.hope >= 0.1 ? "Your captains don't expect to hold." : "Your captains see no way to hold this."}</b></p>` : ""}${s.intro.map(speech).join("")}${s.field.rain ? `<p><b>It's raining.</b> Shots are 30% weaker.</p>` : ""}${s.field.ford ? "<p><b>River:</b> charges 30% weaker. Your front row 20% weaker for two rounds.</p>" : ""}<p>${away ? "Tap a company, then a slot, to move it." : "Tap a company to improve or move it. Or hire one of those waiting."}</p>
          ${out.length && j.custom?.sides ? `<p><b>${out.length} in reserve.</b></p>` : ""}${j.custom?.spare?.length ? `<p><b>They have ${j.custom.spare.length} more in reserve.</b></p>` : ""}
          ${ways()}
          ${idle(j.line, ours(j)).length ? `<p>${idle(j.line, ours(j)).join(" and ")} can't strike from the back row.</p>` : ""}
          ${fragile(j.line, ours(j)).length ? `<p>${fragile(j.line, ours(j)).join(" and ")}: lightly armoured for the front row, with sturdier men behind.</p>` : ""}
          ${bare(j.line, ours(j)).length ? `<p>${bare(j.line, ours(j)).join(" and ")} will stand exposed, behind an empty front slot.</p>` : ""}
          ${(j.custom?.sides ? [] : waiting(j)).map((w) => `<p>${w}.</p>`).join("")}
          ${!away && weak(j).length ? `<p>Under strength: ${weak(j).map((c) => `${UNITS[c.type].name} (${c.men} men)`).join(", ")}.</p>` : ""}
          ${problem ? `<p class="prompt">${problem}</p>` : ""}<div class="go">${hurt.length && !away ? `<button data-do="refill-all" ${hurt.some((c) => refillCost(c, j.silver).men > 0) ? "" : "disabled"}>Refill the army ${silver(hurt.reduce((n, c) => n + refillCost(c).cost, 0))}</button>` : ""}<button class="big" data-do="fight" ${problem ? "disabled" : ""}>Give battle</button>${away ? `<button data-do="skip-battle" ${problem ? "disabled" : ""}>Let the captains fight it<small>straight to the result</small></button>` : ""}</div>`}</aside>
      <section class="reserve" data-label="${away ? "Reserve" : "For hire"}" aria-label="Waiting, and for hire">${out.map((c) => chip(c.type, c.men, j.custom?.sides ? `${c.men} men` : "Waiting", `data-own="${c.id}"`, !!picked && "id" in picked && picked.id === c.id, false, c.id)).join("")}${[...new Set(j.forHire)].map((t) => { const n = j.forHire.filter((x) => x === t).length; return chip(t, GREEN, `${UNITS[t].price} silver${n > 1 ? ` ×${n}` : ""}`, `data-hire="${t}"`, !!picked && "hire" in picked && picked.hire === t, UNITS[t].price > j.silver); }).join("") || (out.length || away ? "" : "<p>Nobody is left to hire.</p>")}</section></main>`;
  }

  const scale = (key: "fun" | "hard" | "clear", title: string, low: string, high: string) => `<fieldset><legend>${title}</legend><div class="scale"><span>${low}</span>${[1, 2, 3, 4, 5].map((n) => `<button data-rate="${key}${n}" aria-pressed="${ratings[key] === n}">${n}</button>`).join("")}<span>${high}</span></div></fieldset>`;
  const rated = () => rate(j, { ...ratings, ...(note.trim() ? { note: note.trim() } : {}) });
  const report = () => feedbackText(j.stage === "result" ? rated() : j);
  const sharing = () => `<div class="actions"><button data-do="copy">${sent.startsWith("Copied") ? "Copied" : "Copy feedback"}</button>${"share" in navigator ? `<button data-do="share">Share feedback</button>` : ""}<span role="status">${sent.startsWith("Copied") ? "" : sent}</span></div>`;

  function result(): string {
    const B = b(), win = B.outcome === "win";
    // In the campaign, whoever loses the field keeps no prisoners, and generals with nowhere to run are taken.
    const folkOnly = away && !j.army.some((c) => c.id >= 0),
      scattered = away && !win && !!j.custom!.attacking && !j.army.some((c) => UNITS[c.type].general);
    const cornered = away && win && !!j.custom!.attacking && !!j.custom!.cornered,
      taken = B.units.filter((u) => u.side === "enemy" && (cornered ? !!typeOf(u).general : u.gone === "captured" && (!away || win)));
    // R-293: whoever was still standing when their side gave up is counted too.
    const lost = yielded(B) ? (win ? "enemy" : B.outcome === "loss" ? "player" : "") : "";
    const fate = (u: Unit) => (!u.gone
      ? typeOf(u).general && !cornered ? "got away" : "yielded"
      : away && u.side === "enemy" && taken.includes(u)
        ? "captured"
        : away && !win && u.side === "enemy" && u.gone === "captured"
          ? "fled"
          : u.gone);
    /** R-301: each side's losses as figures and a list, side by side. */
    const tally = (side: "player" | "enemy", what: string) => {
      const l = B.units.filter((u) => u.side === side),
        gone = l.filter((u) => u.gone || side === lost),
        down = l.reduce((n, u) => n + Math.max(0, u.max - u.troops), 0),
        hurt = l.filter((u) => u.gone !== "fallen"
          || typeOf(u).general).reduce((n, u) => n + Math.floor(Math.max(0, u.max - u.troops) / (win ? 3 : 5)), 0);
      return `<section><h3>${what}</h3>${away ? `<p class="lost"><b>${down}</b> men down${side === "player" && hurt >= 3 && !scattered ? `<br>about ${hurt} will be back` : side === "player" && scattered ? "<br>The army is gone" : ""}</p>` : ""}<ul>${gone.map((u) => `<li>${typeOf(u).name} <i>${fate(u)}</i></li>`).join("") || "<li>No company broken</li>"}</ul></section>`;
    };
    return `<main class="page${win ? " won" : ""}"><h1>${win ? "The field is yours" : B.outcome === "retreat" ? "You withdraw" : "The line is broken"}</h1>${B.outcome === "loss" && yielded(B) ? `<p>${B.units.filter((u) => u.side === "player" && u.gone).length} of your ${B.units.filter((u) => u.side === "player").length} companies were gone. The rest gave up the field.</p>` : away && win && yielded(B) ? `<p>${B.units.filter((u) => u.side === "enemy" && u.gone).length} of their ${B.units.filter((u) => u.side === "enemy").length} companies were gone. They gave up the field.</p>` : ""}
      ${win ? `<div class="triumph${scenario(j).field.ford ? " ford" : ""}" aria-hidden="true">${view(scenario(j).field.ford, scenario(j).field.snow)}<div>${alive(B, "player").sort((x, y) => Number(!!typeOf(y).general) - Number(!!typeOf(x).general)).slice(0, 5).map((u) => company(u.type, "player", u.troops, u.max, !!typeOf(u).general, u.troops, u.town ? "town" : u.folk)).join("")}</div></div>` : ""}
      ${taken.map((u) => `<div class="taken">${portrait(u.type)}<p><b>${typeOf(u).name} is your prisoner.</b> ${u.gone === "captured" ? `“${esc(TAKEN[u.type] ?? "Enough. I yield.")}”` : "There was nowhere left to run."}</p></div>`).join("")}
      <div class="after">${speech({ who: j.army.find((c) => UNITS[c.type].general)?.type ?? (away ? folkOnly ? "spearmen" : [...j.army].filter((c) => c.id >= 0).sort((m, n) => n.men - m.men)[0].type : "aldith"), town: folkOnly, text: win && away ? CHEERS[+!j.custom!.attacking + (j.custom!.camp ? 2 : 0)][j.seed % 5] : win ? WON[j.index] : B.outcome === "retreat" ? "Better a long walk home than a short grave here. We'll come back." : scattered ? "That's the end of it. Run, whoever still can." : "Get them up. Get them all up, and away. We'll reckon with this tomorrow." })}</div>
      <div class="toll">${tally("player", "Your losses")}${tally("enemy", "Theirs")}</div><p class="key fought">${scenario(j).name}, round ${B.round}${B.nightfall ? ", at nightfall" : ""}</p>
      ${away ? "" : aftermath(j).map((l) => `<p>${l}</p>`).join("")}
      ${win || folkOnly ? "" : `<p><b>What went wrong.</b> ${whyLost(j)}</p>`}
      ${j.index === 1 && win && !captured(j, "duncan") ? `<p>${DUNCAN_FLED}</p>` : ""}
      ${away ? `<div class="foot"><button class="big" data-do="next">Back to the map</button></div></main>` : `<details class="fold"${Object.keys(ratings).length || note || sent ? " open" : ""}><summary><b>Feedback</b></summary><div><h2>How was that one?</h2>${scale("fun", "Fun", "Dull", "Great")}${scale("hard", "Difficulty", "Too easy", "Too hard")}${scale("clear", "Did you know what was going on?", "Lost", "Clear")}
      <label>Anything to add?<textarea rows="2" maxlength="600">${esc(note)}</textarea></label>${sharing()}</div></details>
      <div class="foot"><button class="big" data-do="next">${win ? "March on" : "Muster again"}</button></div></main>`}`;
  }
  function story(): string {
    const s = scene(j)!;
    return `<main class="page"><h1>${s.title}</h1>${reply ? `${speech(reply.choice.reply)}<p><b>${reply.choice.effect}</b></p><button class="big" data-do="march">March on</button>`
      : `${s.lines.map(speech).join("")}<div class="choices">${s.choices.map((c) => `<button data-flag="${c.flag}">${esc(c.label)}<small>${esc(c.hint)}</small></button>`).join("")}</div>`}</main>`;
  }
  const done = () => `<main class="page"><h1>${j.index >= LATER ? "The tower stands" : "The ford is open"}</h1>${(j.index >= LATER ? LATE_CLOSING : closing(j.flags)).map(speech).join("")}<p>${j.index >= LATER ? "That's the end of the later wars." : "That's the end of the first war. The later ones have longbows, handguns and cannon."}</p>
    <p>Send your feedback to whoever gave you this game. Nothing is sent unless you do it.</p>${sharing()}${j.index >= LATER ? "" : `<button class="big" data-start="3">On to 1432</button>`}<button data-start="0">Play again from the start</button></main>`;

  // ---- Drawing and tapping ----
  /** R-292: the attack order keeps the tallest it has been this battle, so the field never moves under a finger. */
  let held = { key: "", tall: 0 };
  function steady() {
    const list = root.querySelector<HTMLElement>(".order ol"); if (!list) { held = { key: "", tall: 0 }; return; }
    const key = `${innerWidth}x${innerHeight} ${j.seed}`; if (key !== held.key) held = { key, tall: 0 };
    held.tall = Math.max(held.tall, list.offsetHeight); if (held.tall) list.style.minHeight = `${held.tall}px`;
  }
  function draw() {
    setEra(j.index); setColours(...(j.custom?.sides ?? []));
    root.dataset.us = j.custom?.sides?.[0] ?? ""; root.dataset.them = j.custom?.sides?.[1] ?? "";
    // R-439: on a phone the line-up is taller than the screen, and stays where it was scrolled to.
    const slid = root.querySelector<HTMLElement>(".muster")?.dataset.line === `${j.seed}` ? root.querySelector(".muster")!.scrollTop : 0,
      along = root.querySelector(".reserve")?.scrollLeft ?? 0;
    const read = root.querySelector(".page"), title = read?.querySelector("h1")?.textContent, down = read?.scrollTop ?? 0;
    root.innerHTML = inPeriod(j.stage === "battle" || last
      ? battle()
      : j.stage === "muster"
        ? muster()
        : j.stage === "result"
          ? result()
          : j.stage === "story"
            ? story()
            : done(), late());
    if (j.stage === "battle" || last) lunge();
    /* A page that is only drawn again stays where it was. */
    if (down && title && root.querySelector(".page h1")?.textContent === title) root.querySelector(".page")!.scrollTop = down;
    if (slid) root.querySelector(".muster")?.scrollTo?.(0, slid); if (along) root.querySelector(".reserve")?.scrollTo?.(along, 0);
    steady();
  }

  function place(row: 0 | 1, col: number) {
    const here = j.line.find((p) => p.row === row && p.col === col);
    const own = picked && "id" in picked ? companyOf(j, picked.id) : undefined;
    // Whoever is chosen for hire goes straight to an empty place.
    if (!here
      && picked
      && "hire" in picked
      && UNITS[picked.hire].price <= j.silver) { set(hire(j, picked.hire)); picked = { id: j.army.at(-1)!.id }; return place(row, col); }
    if (!own) { picked = here ? { id: here.id! } : null; return; }
    if (here?.id === own.id) { picked = null; return; }
    const from = j.line.find((p) => p.id === own.id);
    const line = j.line.filter((p) => p !== here && p !== from);
    if (here && from) line.push({ ...here, row: from.row, col: from.col });
    const placed: Placement = { id: own.id, type: own.type, row, col };
    set(setLine(j, [...line, placed]));
    picked = null;
  }

  function tap(d: DOMStringMap) {
    // R-106: the second half of a double tap isn't an order.
    if (Date.now() - acted < 350 && ((d.unit && mine()) || d.step || d.kit || ["commit", "guard", "swap", "wait"].includes(d.do ?? "")))
      return;
    marks = [];
    if (last || moment) return settle();
    if (d.bring) return commit({ kind: "bring", id: bringing as number, row: Number(d.bring[0]) as 0 | 1, col: Number(d.bring[1]) });
    if (d.gap) { gap = d.gap; bringing = "who"; target = looking = null; }
    else if (d.who) {
      const id = Number(d.who), l = gaps(b(), "player"), g = l.find((x) => `${x.row}${x.col}` === gap);
      gap = null;
      if (g) return commit({ kind: "bring", id, ...g });
      if (l.length === 1) return commit({ kind: "bring", id, ...l[0] });
      bringing = id;
      target = looking = null;
    }
    else if (d.unit) {
      if (mine() && targets(b(), mode).some((t) => t.id === d.unit)) {
        if (target === d.unit) return commit({ kind: mode, target });
        target = d.unit; looking = null;
      } else { looking = looking === d.unit ? null : d.unit; target = null; }
    } else if (d.step) return commit({ kind: "swap", col: Number(d.step) });
    else if (d.mode) { mode = d.mode as Mode; target = looking = null; }
    else if (d.wide) narrow = d.wide === "3";
    else if (d.start) { askRestart = false; set(startAt(newSeed(), Number(d.start), narrow)); picked = null; sent = ""; }
    else if (d.slot) place(Number(d.slot[0]) as 0 | 1, Number(d.slot[1]));
    else if (d.own) picked = { id: Number(d.own) };
    else if (d.hire) picked = { hire: d.hire as TypeId };
    else if (d.kit) set(improve(j, (picked as { id: number }).id, d.kit as Kit));
    else if (d.rate) ratings = { ...ratings, [d.rate.slice(0, -1)]: Number(d.rate.slice(-1)) };
    else if (d.flag) { const c = scene(j)!.choices.find((x) => x.flag === d.flag)!; reply = { choice: c, then: choose(j, c.flag) }; }
    else switch (d.do) {
      case "commit": { const t = target ?? current(b()).id; return commit({ kind: mode, target: t }); }
      case "guard": case "swap": case "wait": return commit({ kind: d.do });
      case "all-orders": prefs.taught = true; savePrefs(store, prefs); break;
      case "fast": fast = prefs.fast = !fast; savePrefs(store, prefs); if (!confirmLeave) schedule(); break;
      case "auto": case "retreat":
        if (d.do === "retreat" && !mine()) break;
        clearTimeout(timer); confirmLeave = d.do; break;
      case "auto-yes": auto = true; ready(); set({ ...j, auto: true }); draw(); return schedule();
      case "take-over": auto = false; ready(); draw(); return schedule();
      case "auto-skip":
        clearTimeout(timer);
        confirmLeave = null;
        auto = false;
        prefs.taught = true;
        savePrefs(store, prefs);
        set(autoBattle(j));
        draw();
        return horn();
      case "retreat-yes": confirmLeave = null; return commit({ kind: "retreat" });
      case "leave-no": confirmLeave = null; schedule(); break;
      case "bring": bringing = "who"; gap = null; target = looking = null; break;
      case "bring-no": bringing = gap = null; break;
      case "look-no": looking = null; break;
      case "unpick": picked = null; break;
      case "stand-down":
        { const { id } = picked as { id: number }; set(setLine(j, j.line.filter((p) => p.id !== id))); picked = null; break; }
      case "hire": set(hire(j, (picked as { hire: TypeId }).hire)); picked = { id: j.army.at(-1)!.id }; acted = Date.now(); break;
      case "refill": set(refill(j, (picked as { id: number }).id)); break;
      case "refill-all": set(refillAll(j)); break;
      case "take-back": set(takeBack(j)); picked = null; break;
      case "suggest": set(setLine(j, arrange(j.army, j.wary, width(j)))); picked = null; break;
      case "fight": set(begin(j)); ready(); draw(); return schedule();
      case "leave": if (host.sure) { askLeave = true; picked = null; break; } clearTimeout(timer); return host.leave?.();
      case "skip-battle": set(autoBattle(begin(j))); draw(); return horn();
      case "leave-stay": askLeave = false; break;
      case "leave-yes": clearTimeout(timer); return host.leave?.();
      case "next": if (away) return host.done?.(j); set(next(rated())); ratings = {}; note = ""; sent = ""; picked = null; break;
      case "march": set(reply!.then); reply = null; break;
      case "restart": askRestart = true; picked = null; break;
      case "restart-no": askRestart = false; break;
      case "copy":
        navigator.clipboard.writeText(report()).then(() => {
          sent = "Copied.";
          draw();
        }, () => { sent = "This browser wouldn't copy."; draw(); });
        return;
      case "share": navigator.share({ text: report() }).catch(() => { /* closed the share sheet */ }); return;
    }
    draw();
  }
  /** R-303: changes the button alone, so the turn on screen plays on. The drums show that it works. */
  function hear() {
    prefs.sound = !prefs.sound; savePrefs(store, prefs);
    root.querySelectorAll("[data-do=sound]").forEach((e) => { e.outerHTML = noise(); });
    if (prefs.sound) void audio.wake().then(() => { if (prefs.sound) audio.play([{ clip: "order", at: 0 }]); }); else audio.hush();
  }
  const off = new AbortController(), { signal } = off;
  root.addEventListener("click", (e) => {
    const el = (e.target as Element).closest<HTMLElement>("button");
    if (el?.dataset.do === "sound") return hear();
    if (prefs.sound) void audio.wake();
    if (el && !(el as HTMLButtonElement).disabled) tap(el.dataset);
  }, { signal });
  root.addEventListener("input", (e) => { if (e.target instanceof HTMLTextAreaElement) note = e.target.value; }, { signal });

  // A save that passes the checks but still can't be shown is dropped.
  try { if (j.stage === "battle") ready(); draw(); } catch (e) { if (away) throw e; set(newJourney(newSeed())); draw(); }
  schedule();
  return () => { clearTimeout(timer); off.abort(); audio.close(); };
}
