// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SIEGED, campAt, relieve, relievers, armiesAt, armyOf, askOath, autoFight, balance, besiege, buyTruce, callOff, callUp, citiesOf, defenders, endTurn, equip, equipCost, feast, fightJourney, finish, income, jobs, lordName, playOn, march, might, newCampaign, order, raise, raises, ransom, refillOne,
  run, setTax, startWork, transfer, truceLeft, unrestCauses, trucePrice, unrestChange, walls, whenOf, yearOf, yieldCity, letGo, slip, leaving, prospects, shutIn, raising, holding, chances, feastCost, watch, exposed, brewing, fame, marchLoss, strain, militia, MOST, RAISE_MEN, type Campaign } from "../src/core/campaign";
import { rival } from "../src/core/rivals";
import { autoBattle, begin, lineProblem } from "../src/core/journey";
import { CHRONICLE, END_TURN, HAPPENINGS, HOUSE_IDS, PROVINCES, PROVINCE_IDS, REALM_IDS, TO_WIN, chronicle, realRulers, turnAt, type RealmId } from "../src/data/realm";
import { UNITS, unitOf } from "../src/data/units";
import { brink, createBattle, damage, restOf, typeOf } from "../src/core/battle";
import { company, scene as ground, setColours } from "../src/art/figures";
import { KEY, loadCampaign } from "../src/storage";
import { play } from "../src/ui/campaign";
import { saveCampaign } from "../src/storage";
import { mount } from "../src/ui/app";

const start = (you: RealmId = "england", seed = 5) => newCampaign(seed, you);
const led = (c: Campaign, who: string) => c.armies.find((a) => a.companies.some((u) => u.type === who))!;
/** Ends a turn, with any battle fought by the captains. */
const turn = (d: Campaign) => { endTurn(d); while (d.fight) finish(d, autoBattle(begin(fightJourney(d)))); };
const calm = (d: Campaign) => { for (const r of REALM_IDS) if (r !== d.you) for (const a of d.armies) if (a.owner === r) a.companies.length = 1; };

describe("campaign", () => {
  it("R-200: three realms to choose from, a summer and a winter turn a year, from 1138 to 1170", () => {
    for (const you of REALM_IDS) { const c = start(you); expect(yearOf(c)).toBe(1138); expect(citiesOf(c, you).length).toBeGreaterThanOrEqual(2); expect(c.armies.filter((a) => a.owner === you)).toHaveLength(2); }
    const d = start(); turn(d); expect(whenOf(d)).toBe("winter 1138–39"); turn(d); expect(whenOf(d)).toBe("summer 1139"); expect(whenOf(d, END_TURN)).toBe("winter 1170–71");
  });
  it("R-201: eleven provinces, and every border works both ways", () => {
    expect(PROVINCE_IDS).toHaveLength(11);
    for (const p of PROVINCE_IDS) for (const q of PROVINCES[p].near) expect(PROVINCES[q].near).toContain(p);
  });
  it("R-202: the same seed and orders give the same campaign, and orders leave the old state alone", () => {
    const go = () => { const d = start("scotland", 9); for (let i = 0; i < 8 && !d.over; i++) turn(d); return JSON.stringify(d); };
    expect(go()).toBe(go());
    const c = start(), was = JSON.stringify(c); order(c, (d) => raise(d, "england", led(d, "hild").id, "archers")); expect(JSON.stringify(c)).toBe(was);
  });
  it("R-203: an army marches once a turn, next door, with a general", () => {
    const d = start(), a = led(d, "hild");
    expect(() => march(d, "england", a.id, "london")).toThrow(/Too far/);
    march(d, "england", a.id, "northumbria"); expect(a.at).toBe("northumbria");
    expect(() => march(d, "england", a.id, "york")).toThrow(/already/);
    const b = led(d, "aldith"); transfer(d, "england", a.id, a.companies.find((u) => u.type === "spearmen")!.id, b.id); expect(b.companies).toHaveLength(5);
    expect(() => transfer(d, "england", a.id, a.companies.find((u) => u.type === "hild")!.id, b.id)).toThrow(/lead/);
    d.silver.england = 9999; b.acted = false; d.cities.northumbria.raised = -9;
    while (b.companies.length < MOST) raise(d, "england", b.id, "archers");
    expect(() => raise(d, "england", b.id, "archers")).toThrow(/full army/);
  });
  it("R-204: entering another's province is a battle, and winning it takes the city", () => {
    const d = start(), a = led(d, "hild"); a.companies.forEach((u) => { u.arms = u.armour = 2; }); d.silver.england = 999; raise(d, "england", a.id, "archers"); raise(d, "england", a.id, "spearmen");
    march(d, "england", a.id, "mercia"); expect(d.fight?.side).toBe("att"); expect(a.at).toBe("york");
    const j = fightJourney(d); expect(lineProblem(j)).toBeNull(); expect(j.custom!.enemy.length).toBe(defenders(d, "mercia").length);
    const over = autoBattle(begin(j)); expect(over.battle!.outcome).toBe("win");
    finish(d, over); expect(d.cities.mercia.owner).toBe("england"); expect(led(d, "hild").at).toBe("mercia"); expect(d.fight).toBeNull();
    const e = start(); march(e, "england", led(e, "hild").id, "mercia"); callOff(e); expect(e.cities.mercia.owner).toBe("free"); expect(led(e, "hild").acted).toBe(true);
  });
  it("R-205: rivals' battles are settled without the player", () => {
    const d = start("england"); march(d, "scotland", led(d, "wymond").id, "cumbria"); expect(d.fight).toBeNull();
    march(d, "anjou", led(d, "voss").id, "mercia"); expect(d.fight!.side).toBeNull(); autoFight(d); expect(d.fight).toBeNull();
  });
  it("R-206: losses last until refilled, and better kit needs a smithy", () => {
    const d = start(), a = led(d, "aldith"), u = a.companies[1]; u.men = 60; d.silver.england = 500;
    refillOne(d, "england", a.id, u.id); expect(u.men).toBe(100); expect(d.silver.england).toBeLessThan(500);
    expect(() => equip(d, "england", a.id, u.id, "armour")).toThrow(/smithy/);
    d.cities.northumbria.buildings.push("smithy"); const n = d.silver.england, cost = equipCost(d, "england", u, "armour")!; equip(d, "england", a.id, u.id, "armour"); expect(u.armour).toBe(1); expect(d.silver.england).toBe(n - cost);
    march(d, "england", led(d, "hild").id, "mercia"); const j = autoBattle(begin(fightJourney(d))), men = led(d, "hild").companies.reduce((x, k) => x + k.men, 0); finish(d, j);
    expect(d.armies.filter((x) => x.companies.some((k) => k.type === "hild")).reduce((x, k) => x + k.companies.reduce((y, z) => y + z.men, 0), 0)).toBeLessThan(men);
  });
});

describe("cities", () => {
  it("R-210, R-211: one project at a time, paid at once, finished in its time", () => {
    const d = start(); calm(d); d.silver.england = 1000;
    startWork(d, "england", "york", "develop"); expect(d.silver.england).toBe(830); expect(() => startWork(d, "england", "york", "build", "market")).toThrow(/busy/);
    turn(d); expect(d.cities.york.dev).toBe(2); turn(d); expect(d.cities.york.dev).toBe(3); expect(d.cities.york.work).toBeNull();
    for (const p of PROVINCE_IDS) { const x = d.cities[p]; expect(x.unrest).toBeGreaterThanOrEqual(0); expect(x.unrest).toBeLessThanOrEqual(100); expect(x.dev).toBeLessThanOrEqual(5); expect(x.fort).toBeLessThanOrEqual(4); }
  });
  it("R-212: people, tax and markets pay, unrest takes away, and companies cost wages", () => {
    const d = start(), fair = income(d, "york"); setTax(d, "england", "york", 2); expect(income(d, "york")).toBeGreaterThan(fair); setTax(d, "england", "york", 1);
    d.cities.york.unrest = 60; expect(income(d, "york")).toBeLessThan(fair); d.cities.york.unrest = 10; d.cities.york.buildings.push("market"); expect(income(d, "york")).toBeGreaterThan(fair);
    const b = balance(d, "england"), a = led(d, "hild"); a.companies.push({ id: 999, type: "archers", men: 80, arms: 0, armour: 0 }); expect(balance(d, "england")).toBe(b - 7); a.companies.at(-1)!.armour = 2; expect(balance(d, "england")).toBe(b - 13);
  });
  it("R-213: every cause of unrest is named, and adds up", () => {
    const d = start(), names = (p: "york" | "london") => unrestCauses(d, p).map(([n]) => n);
    expect(names("york")).toContain("An army keeps order"); expect(names("london")).not.toContain("An army keeps order");
    setTax(d, "england", "london", 2); d.cities.london.held = 0; d.cities.london.raised = 2; d.cities.london.buildings.push("church");
    expect(names("london")).toEqual(expect.arrayContaining(["High taxes", "Back under old rulers", "Men taken for the army", "Abbey", "Fortress"]));
    expect(unrestCauses(d, "london").reduce((n, [, x]) => n + x, 0)).toBe(unrestChange(d, "london"));
  });
  it("R-214: a city in riot pays nothing, and at 100 throws its ruler out unless an army is there", () => {
    const d = start(); calm(d); d.cities.london.unrest = 80; expect(income(d, "london")).toBe(0);
    for (const p of ["london", "york"] as const) { d.cities[p].unrest = 99; d.cities[p].tax = 2; d.cities[p].held = 0; }
    turn(d); expect(d.cities.london.owner).toBe("free"); expect(d.cities.york.owner).toBe("england"); expect(d.news.some((n) => /London throws you out/.test(n.title))).toBe(true);
  });
  it("R-215: buildings decide who can be raised", () => {
    const d = start(); expect(raises(d, "york")).toEqual(["spearmen", "archers"]); d.cities.york.buildings.push("stables", "barracks"); expect(raises(d, "york")).toEqual(expect.arrayContaining(["knights", "menatarms", "axemen"]));
    d.silver.england = 500; raise(d, "england", led(d, "hild").id, "knights"); expect(led(d, "hild").companies.at(-1)).toMatchObject({ type: "knights", men: RAISE_MEN });
  });
  it("R-216, R-222: crafts need their building and a big enough city, and serve the whole realm", () => {
    const d = start(), x = d.cities.london, why = (k: string, p: "london" | "york" = "london") => jobs(d, p).find((j) => j.what === k)!.why; d.silver.england = 5000;
    expect(why("engines")).toMatch(/smithy/); x.buildings.push("smithy", "church"); expect(why("engines")).toBeNull(); expect(why("mail", "york")).toMatch(/smithy/); expect(why("clerks")).toBeNull();
    const fort = () => jobs(d, "london").find((j) => j.kind === "fortify")!.why; expect(fort()).toMatch(/stone/); d.crafts.england.push("masons"); expect(fort()).toBeNull();
    const u = led(d, "hild"); u.at = "london"; const c = u.companies[1]; equip(d, "england", u.id, c.id, "arms"); expect(() => equip(d, "england", u.id, c.id, "arms")).toThrow(/master smiths/); d.crafts.england.push("mail"); equip(d, "england", u.id, c.id, "arms"); expect(c.arms).toBe(2);
    const pays = income(d, "york"); d.crafts.england.push("clerks"); expect(income(d, "york")).toBeGreaterThan(pays);
  });
  it("R-254: winter costs an army men on the way to an attack, and more outside a besieged city", () => {
    const lost = (turn: number, siege: boolean) => { const d = start(), a = led(d, "aldith"); d.cities.mercia.owner = "anjou"; d.turn = turn; if (siege) besiege(d, "england", a.id, "lothian"); else march(d, "england", a.id, "lothian"); return 100 - a.companies[1].men; };
    expect(lost(0, false)).toBe(0); expect(lost(1, false)).toBe(8); expect(lost(0, true)).toBe(7); expect(lost(1, true)).toBe(14);
    const d = start(), a = led(d, "hild"); d.turn = 1; march(d, "england", a.id, "northumbria"); expect(a.companies[1].men).toBe(100);
  });
  it("R-217: walls protect, a siege wears both sides down, and siege engines count against walls", () => {
    const d = start(), a = led(d, "hild"); expect(defenders(d, "mercia").every((u) => u.armour >= 1)).toBe(true);
    const men = a.companies[0].men, before = might(defenders(d, "mercia")); besiege(d, "england", a.id, "mercia"); expect(a.companies[0].men).toBeLessThan(men); d.turn++; expect(might(defenders(d, "mercia"))).toBeLessThan(before); expect(walls(d, "mercia")).toBe(0); d.turn--;
    expect(walls(d, "lothian")).toBe(2); expect(walls(d, "lothian", true)).toBe(1);
    calm(d); turn(d); expect(d.cities.mercia.siege).not.toBeNull(); turn(d); expect(d.cities.mercia.siege).toBeNull();
  });
});

describe("knowing in time", () => {
  it("R-243: a siege or a defiant city is in the news", () => {
    const d = start(); calm(d); const a = led(d, "wymond"); a.at = "lothian"; d.cities.northumbria.siege = { army: a.id, turns: 1, on: 0 }; d.cities.london.unrest = 49; d.cities.london.tax = 2; d.cities.london.held = 3; endTurn(d); run(d);
    const all = d.news.map((n) => n.title); expect(all).toContain("Durham is besieged"); expect(all).toContain("London is defiant");
  });
  it("R-245: a stormed fortress is breached until repaired, and a feast calms a city once a turn", () => {
    const d = start(); calm(d); d.cities.london.breach = true; expect(walls(d, "london")).toBe(0); d.silver.england = 400; expect(jobs(d, "london").find((j) => j.kind === "fortify")!.cost).toBe(35);
    startWork(d, "england", "london", "fortify"); d.cities.york.unrest = 60; feast(d, "england", "york"); expect(d.cities.york.unrest).toBe(45); expect(() => feast(d, "england", "york")).toThrow(/One feast/);
    turn(d); expect(d.cities.london).toMatchObject({ breach: false, fort: 2 }); expect(d.cities.york.feast).toBe(false);
  });
});

describe("sieges and storms", () => {
  it("R-246: a siege ends with its army, or with a truce", () => {
    const camp = () => { const d = start(); const a = led(d, "wymond"); d.cities.northumbria.siege = { army: a.id, turns: 1, on: 0 }; return { d, a }; };
    const m = camp(); march(m.d, "scotland", m.a.id, "alba"); expect(m.d.cities.northumbria.siege).toBeNull();
    const t = camp(); t.d.silver.england = 900; buyTruce(t.d, "england", "scotland"); expect(t.d.cities.northumbria.siege).toBeNull();
    const s = camp(); expect(() => besiege(s.d, "england", led(s.d, "aldith").id, "lothian")).toThrow(/shut in/);
    const price = trucePrice(t.d, "england", "anjou"); expect(trucePrice(t.d, "england", "scotland")).toBeGreaterThan(price);
  });
  it("R-247: a city can be yielded, and the army gets away", () => {
    const d = start(), a = led(d, "aldith"), men = a.companies.reduce((n, u) => n + u.men, 0); d.fight = { at: "northumbria", from: "lothian", army: led(d, "wymond").id, side: "def", seed: 1, rain: false }; d.todo = [];
    yieldCity(d); expect(d.cities.northumbria).toMatchObject({ owner: "scotland", breach: true }); expect(a.at).toBe("york"); expect(a.companies.reduce((n, u) => n + u.men, 0)).toBe(men);
  });
  it("R-247: a stormed city isn't lost before it starts", () => {
    let held = 0, all = 0;
    for (let s = 1; s <= 8; s++) { const d = newCampaign(s, REALM_IDS[s % 3]); const go = () => { while (d.fight) { const def = d.fight.side === "def" && d.fight.camp === undefined, j = autoBattle(begin(fightJourney(d))); if (def) { all++; held += +(j.battle!.outcome === "win"); } finish(d, j); } }; while (!d.over) { while (!d.over && rival(d, d.you)) go(); if (!d.over) { endTurn(d); go(); } } }
    /* About 0.09 over 72 campaigns since sieges stop repairs (R-332), 0.13 before. Eight campaigns wander by 0.03. */ expect(held / all).toBeGreaterThan(0.04); expect(held / all).toBeLessThan(0.6);
  }, 40_000);
  it("R-248: the count and its breaking are told", () => {
    const d = start(); calm(d); PROVINCE_IDS.slice(0, TO_WIN).forEach((q) => { d.cities[q].owner = "england"; }); for (const q of PROVINCE_IDS) d.cities[q].unrest = 0; turn(d); expect(d.hold).toBe(1); expect(d.news.some((n) => /2 more seasons/.test(n.text))).toBe(true);
    Object.assign(d.cities.york, { unrest: 90 }); turn(d); expect(d.hold).toBe(0); expect(d.news.some((n) => n.title === "The count is broken")).toBe(true);
  });
});

describe("round three", () => {
  it("R-249: beaten townsfolk are at half strength for one turn", () => {
    const d = start(), full = militia(d, "northumbria")[0].men; d.fight = { at: "northumbria", from: "lothian", army: led(d, "wymond").id, side: "def", seed: 1, rain: false }; d.todo = [];
    yieldCity(d); d.cities.northumbria.held = 1; const now = militia(d, "northumbria")[0].men; expect(now).toBeLessThan(full * 0.6);
    d.cities.northumbria.held = 2; expect(militia(d, "northumbria")[0].men).toBeGreaterThan(now * 1.7);
  });
  it("R-249: yielding asks first, and the retreat says what it costs", () => {
    const d = start(); d.fight = { at: "northumbria", from: "lothian", army: led(d, "wymond").id, side: "def", seed: 1, rain: false };
    const el = document.createElement("div"); document.body.append(el); let left = 0; const tap = (q: string) => el.querySelector<HTMLElement>(q)!.click();
    const stop = mount(el, localStorage, { battle: fightJourney(d), leave: () => { left++; }, leaving: "Yield the city", sure: "Durham will be theirs." });
    tap("[data-do=leave]"); expect(left).toBe(0); expect(el.textContent).toContain("Durham will be theirs."); tap("[data-do=leave-stay]"); expect(el.querySelector("[data-do=leave-yes]")).toBeNull();
    tap("[data-do=leave]"); tap("[data-do=leave-yes]"); expect(left).toBe(1); stop(); el.remove();
  });
  const fought = (d: Campaign, rain: boolean) => { d.fight = { at: "cumbria", from: "northumbria", army: led(d, "aldith").id, side: "att", seed: 3, rain }; return fightJourney(d); };
  const shown = (battle: ReturnType<typeof fightJourney>, look: (el: HTMLElement) => void) => { const el = document.createElement("div"); document.body.append(el); const stop = mount(el, localStorage, { battle }); look(el); stop(); el.remove(); };
  it("R-291: rain is explained before the battle and beside every company that shoots", () => {
    shown(fought(start(), true), (el) => { expect(el.textContent).toMatch(/It's raining\. .*30% weaker/); el.querySelector<HTMLElement>('.slot.player[data-slot="10"]')!.click(); });
    shown(fought(start(), false), (el) => expect(el.textContent).not.toMatch(/raining/));
    const j = begin(fought(start(), true)), B = j.battle!; const bow = B.units.find((u) => u.side === "player" && typeOf(u).reach === "ranged")!, foot = B.units.find((u) => u.side === "player" && typeOf(u).reach === "melee")!;
    for (const [u, says] of [[bow, true], [foot, false]] as const) { const k = structuredClone(j); k.battle!.order = [u.id, ...k.battle!.order.filter((i) => i !== u.id)]; shown(k, (el) => { expect(/Rain shots 30% weaker/.test(el.querySelector(".fx")?.textContent ?? "")).toBe(says); expect(el.querySelector("header")!.textContent).toMatch(/Rain: shots 30% weaker/); }); }
  });
  it("R-293: when the enemy gives up, the result says so and lists all of them", () => {
    let seen = 0;
    for (let s = 1; s < 60 && seen < 3; s++) { const d = start("england", s), j = autoBattle(begin(fought(d, false))), B = j.battle!, foes = B.units.filter((u) => u.side === "enemy"), left = foes.filter((u) => !u.gone); if (B.outcome !== "win" || !left.length) continue; seen++;
      shown(j, (el) => { expect(el.textContent).toMatch(/They gave up the field/); expect(el.textContent!.split("Theirs")[1].match(/yielded/g)).toHaveLength(left.length); expect(el.textContent!.split("Theirs")[1].match(/fallen|fled|captured|yielded/g)).toHaveLength(foes.length); }); }
    expect(seen).toBeGreaterThan(0);
  });
  it("R-301: the result shows both sides' losses side by side", () => {
    const j = autoBattle(begin(fought(start(), false))), B = j.battle!, down = (side: string) => B.units.filter((u) => u.side === side).reduce((n, u) => n + Math.max(0, u.max - u.troops), 0);
    shown(j, (el) => expect([...el.querySelectorAll(".toll section .lost b")].map((e) => Number(e.textContent))).toEqual([down("player"), down("enemy")]));
  });
  it("R-250: cities with only townsfolk beside an enemy army are named", () => {
    const d = start(), a = led(d, "aldith"); d.armies = d.armies.filter((x) => x.owner !== "england" || x === a);
    a.at = "northumbria"; led(d, "wymond").at = "lothian"; expect(exposed(d)).not.toContain("northumbria");
    a.at = "london"; expect(exposed(d)).toContain("northumbria"); d.cities.lothian.owner = "scotland"; buyTruce(d, "england", "scotland"); expect(exposed(d)).not.toContain("northumbria");
    expect(strain(8)).toBeGreaterThan(strain(5));
  });
  it("R-203: an army with no front-line troops can still line up", () => {
    const d = start(), a = led(d, "aldith"), few = (types: string[]) => types.map((type, i) => ({ id: 900 + i, type: type as never, men: 100, arms: 0 as const, armour: 0 as const }));
    for (const l of [["mabel"], ["mabel", "chaplain"], ["mabel", ...Array(7).fill("archers")]]) {
      a.companies = few(l); d.fight = { at: "lothian", from: a.at, army: a.id, side: "att", seed: 1, rain: false }; const j = fightJourney(d);
      expect(lineProblem(j)).toBeNull(); expect(j.line.length).toBe(l.length); expect(autoBattle(begin(j)).battle!.outcome).toBeTruthy();
    }
  });
  it("R-252: rivals learn crafts, and don't leave every threatened city empty", () => {
    let front = 0, empty = 0, ends = 0, learned = 0;
    for (let s = 1; s <= 12; s++) { const d = newCampaign(s, REALM_IDS[s % 3]); const go = () => { while (d.fight) finish(d, autoBattle(begin(fightJourney(d)))); };
      while (!d.over) { while (!d.over && rival(d, d.you)) go(); if (!d.over) { endTurn(d); go(); }
        for (const r of REALM_IDS) if (r !== d.you) for (const p of citiesOf(d, r)) if (d.armies.some((a) => a.owner === d.you && PROVINCES[p].near.includes(a.at))) { front++; empty += +!armiesAt(d, p, r).length; } }
      ends++; learned += +REALM_IDS.some((r) => r !== d.you && d.crafts[r].length > 1); }
    expect(empty / front).toBeLessThan(0.42); expect(learned / ends).toBeGreaterThan(0.5);
  }, 60_000);
  it("R-256: a city about to riot is named before the turn ends", () => {
    const d = start(); Object.assign(d.cities.york, { unrest: 74, tax: 2, held: 0 }); d.armies = d.armies.filter((a) => a.at !== "york"); expect(brewing(d)).toEqual(["york"]); d.cities.york.unrest = 20; expect(brewing(d)).toEqual([]);
  });
  it("R-259: generals earn names in the field, and the names help", () => {
    const d = start(); calm(d); const a = led(d, "hild"), storm = (to: "mercia" | "gwynedd") => { a.acted = false; d.cities[to].fort = 0; for (const u of a.companies) Object.assign(u, { men: 100, arms: 2, armour: 2 }); march(d, "england", a.id, to); d.armies = d.armies.filter((x) => x.owner !== "free"); autoFight(d); expect(d.cities[to].owner).toBe("england"); };
    d.silver.england = 2000; for (let i = 0; i < 2; i++) { d.cities.york.raised = 0; for (const t of ["spearmen", "archers"] as const) raise(d, "england", a.id, t); }
    storm("mercia"); expect(fame(d, "hild")).toEqual([]); storm("gwynedd"); expect(fame(d, "hild")).toEqual(["Taker of Bangor"]); expect(d.news.some((n) => /Taker of Bangor/.test(n.title))).toBe(true);
    d.turn = 1; expect(marchLoss(d, a)).toBe(0); expect(marchLoss(d, led(d, "aldith"))).toBeCloseTo(0.08 * 2 / 3);
    d.lords.hild.kept = "york"; expect(unrestCauses(d, "gwynedd").find(([w]) => /held a city/.test(w))![1]).toBe(-5);
  });
  it("R-261: the words on the attack page come from fighting it out, and leave the dice alone", () => {
    const d = start(), a = led(d, "aldith"), was = JSON.stringify(d); for (const u of defenders(d, "cumbria")) expect(u.men).toBeGreaterThan(0);
    const full = chances(d, a.id, "cumbria"); expect(JSON.stringify(d)).toBe(was); expect(full).toBeGreaterThanOrEqual(0); for (const u of a.companies) u.men = 25; const weak = chances(d, a.id, "cumbria");
    a.companies.push(...["menatarms", "archers", "archers", "spearmen"].map((type, i) => ({ id: 700 + i, type: type as "archers", men: 100, arms: 1 as const, armour: 1 as const }))); const strong = chances(d, a.id, "cumbria"); expect(strong).toBeGreaterThan(weak); expect(strong).toBeGreaterThan(0.6);
  });
  it("R-262: a realm with nobody left to lead gets its generals back", () => {
    let home = 0;
    for (let s = 1; s <= 20; s++) { const d = newCampaign(s, "england"); d.armies = d.armies.filter((a) => a.owner !== "scotland"); d.turn = 9; for (const h of HOUSE_IDS) if (d.lords[h].owner === "scotland") Object.assign(d.lords[h], { state: "captive", holder: h === "duncan" ? "anjou" : "england", asked: 9, since: 0 });
      d.silver.scotland = 500; rival(d, "scotland"); expect(d.lords.duncan.state).not.toBe("captive"); if (d.lords.wymond.state !== "captive") home++; }
    expect(home).toBeLessThan(20);
  });
  it("R-264, R-265: feasts get dearer and wear off, companies keep order, and a city let go stays angry", () => {
    const d = start(); calm(d); d.silver.england = 5000; d.cities.london.unrest = 90; const first = feastCost(d, "london"); feast(d, "england", "london"); expect(feastCost(d, "london")).toBeGreaterThan(first * 1.4);
    for (let i = 0; i < 5; i++) turn(d); expect(feastCost(d, "london")).toBeLessThan(first * 1.35);
    const a = led(d, "hild"); a.at = "york"; a.companies = a.companies.slice(0, 1); d.armies = d.armies.filter((x) => x === a || x.at !== "york"); expect(watch(d, "york")).toBe(3);
    a.at = "london"; d.cities.york.unrest = 90; d.cities.york.siege = null; letGo(d, "england", "york"); expect(d.cities.york.unrest).toBe(90);
  });
  it("R-266: each people has its own troops, and its own way of fighting", () => {
    const kinds = ["menatarms", "spearmen", "axemen", "archers", "knights"] as const, folk = ["england", "scotland", "anjou", "free"] as const;
    for (const k of kinds) { const l = folk.map((f) => unitOf(k, f)); expect(new Set(l.map((u) => u.name)).size).toBe(4); expect(new Set(l.map((u) => [u.attack, u.armour, u.speed, u.morale, u.skill].join())).size).toBeGreaterThanOrEqual(3); expect(unitOf(k)).toBe(UNITS[k]);
      setColours("free", "free"); const looks = folk.map((f) => { setColours("free", f); return company(k, "enemy", 100, 100, false).replace(/#[0-9a-f]{3,6}/g, ""); }); expect(new Set(looks).size).toBeGreaterThanOrEqual(k === "knights" ? 2 : 4); }
    setColours();
    const at = (type: "spearmen", col: number) => ({ type, row: 0 as const, col }), pair = (you: typeof folk[number], them: typeof folk[number], n = 2) => createBattle([at("spearmen", 0), at("spearmen", 1)].slice(0, n), [at("spearmen", 0), at("spearmen", 1)], { ford: false, rain: false, folk: { player: you, enemy: them } }, 5);
    const blow = (b: ReturnType<typeof pair>) => { const [from] = b.units.filter((u) => u.side === "player"), to = b.units.find((u) => u.side === "enemy" && u.col === 0)!; to.guard = false; return { b, n: damage(b, { from, to, power: 1 }), from, to }; };
    const e = blow(pair("free", "england")), apart = e.n; e.b.units.find((u) => u.side === "enemy" && u.col === 1)!.col = 3; expect(apart).toBeCloseTo(damage(e.b, { from: e.from, to: e.to, power: 1 }) * 0.86);
    const s = blow(pair("scotland", "scotland")); expect(s.from.rush).toBe(true); s.from.rush = false; expect(s.n).toBeCloseTo(damage(s.b, { from: s.from, to: s.to, power: 1 }) * 1.25);
    const w = { type: "menatarms" as const, row: 0 as const, col: 0 }, x = createBattle([w], [w], { ford: false, rain: false, folk: { player: "anjou", enemy: "england" } }, 5); expect(x.units.map(restOf)).toEqual([1, 2]);
  });
  it("R-266: a fight over a city sets one people against the other", () => {
    const d = start(), a = led(d, "aldith"); march(d, "england", a.id, "lothian"); const b = begin(fightJourney(d)).battle!; expect(b.units.find((u) => u.side === "player")!.folk).toBe("england"); expect(b.units.filter((u) => u.side === "enemy").every((u) => u.folk === "scotland")).toBe(true); expect(typeOf(b.units.find((u) => u.side === "enemy" && u.type === "spearmen")!).name).toBe("Town spears");
    const n = d.silver.scotland = 500; d.fight = null; const k = led(d, "wymond"); d.cities.lothian.buildings.push("barracks"); raise(d, "scotland", k.id, "axemen"); expect(d.silver.scotland).toBe(n - unitOf("axemen", "scotland").price);
  });
  it("R-268, R-269: winter battles are fought on snow, and nobody sells peace to a near-king", () => {
    const d = start(); d.turn = 1; march(d, "england", led(d, "aldith").id, "lothian"); expect(fightJourney(d).custom!.field.snow).toBe(true); expect(ground(false, true)).not.toBe(ground(false)); d.fight = null; d.turn = 2; led(d, "aldith").acted = false; march(d, "england", led(d, "aldith").id, "lothian"); expect(fightJourney(d).custom!.field.snow).toBe(false); d.fight = null;
    for (const a of d.armies) if (a.owner === "scotland") a.companies = a.companies.slice(0, 1); d.silver.england = 5000; for (const p of PROVINCE_IDS.filter((p) => p !== "alba").slice(0, TO_WIN)) d.cities[p].owner = "england"; expect(() => buyTruce(d, "england", "scotland")).toThrow(/Nobody will sell/); for (const p of citiesOf(d, "england").slice(TO_WIN - 1)) d.cities[p].owner = "free"; buyTruce(d, "england", "scotland");
  });
  it("R-271: an army that has fought can't be refilled until next turn", () => {
    const d = start(), a = led(d, "hild"); calm(d); d.silver.england = 2000; for (const u of a.companies) u.men = 60; refillOne(d, "england", a.id, a.companies[1].id); expect(a.companies[1].men).toBe(100);
    besiege(d, "england", a.id, "mercia"); expect(() => refillOne(d, "england", a.id, a.companies[0].id)).toThrow(/next turn/); turn(d); const b = led(d, "hild"); if (d.cities[b.at].owner === "england") expect(() => refillOne(d, "england", b.id, b.companies[0].id)).not.toThrow();
  });
  it("R-262: a realm with no general at large turns out more townsfolk", () => {
    const d = start(), n = militia(d, "alba").length; d.armies = d.armies.filter((a) => a.owner !== "scotland"); expect(militia(d, "alba").length).toBe(n + 2); d.armies = d.armies.filter((a) => a.owner !== "england"); expect(militia(d, "york").length).toBe(n);
  });
  it("R-275, R-276: storms wear down townsfolk, sieges stop refills and end in the news, and old rulers are remembered", () => {
    const d = start(), a = led(d, "aldith"); calm(d); d.cities.cumbria.fort = 4; for (const u of a.companies) u.men = 40; const full = militia(d, "cumbria")[0].men; march(d, "england", a.id, "cumbria"); autoFight(d); expect(d.cities.cumbria.owner).toBe("scotland"); const worn = militia(d, "cumbria")[0].men; expect(worn).toBeLessThan(full); for (let i = 0; i < 4; i++) turn(d); if (d.cities.cumbria.owner === "scotland" && d.cities.cumbria.held > 3) expect(militia(d, "cumbria")[0].men).toBeGreaterThan(worn);
    const e = start(), h = led(e, "hild"), w = led(e, "wymond"); h.companies[1].men = 50; w.at = "northumbria"; e.cities.northumbria.owner = "scotland"; e.cities.york.siege = { army: w.id, turns: 1, on: 0 }; expect(() => refillOne(e, "england", h.id, h.companies[1].id)).toThrow(/shut in/);
    e.cities.gwynedd.knew = ["england"]; Object.assign(e.cities.gwynedd, { owner: "england", held: 0 }); expect(unrestCauses(e, "gwynedd")).toContainEqual(["Back under old rulers", 8]);
    e.silver.england = 5000; for (const x of e.armies) if (x.owner === "scotland") x.companies = x.companies.slice(0, 1); e.news = []; buyTruce(e, "england", "scotland"); expect(e.cities.york.siege).toBeNull(); expect(e.news.some((n) => /siege of York is lifted/.test(n.title))).toBe(true);
  });
  it("R-272: a defence comes with the captains' opinion", () => {
    const d = start(), w = led(d, "wymond"); w.at = "cumbria"; d.cities.mercia.owner = "england"; march(d, "scotland", w.id, "mercia"); expect(d.fight!.side).toBe("def"); const weak = holding(d); w.companies.push(...["knights", "axemen", "menatarms", "archers"].map((type, i) => ({ id: 600 + i, type: type as "knights", men: 100, arms: 2 as const, armour: 2 as const }))); expect(holding(d)).toBeLessThanOrEqual(weak); expect(holding(d)).toBeLessThan(0.2);
  });
  it("R-273: a battle on the brink says so", () => {
    const at = (col: number, row: 0 | 1 = 0) => ({ type: "spearmen" as const, row, col }), b = createBattle([at(0), at(1), at(2)], [at(0), at(1), at(2), at(3)], { ford: false, rain: false }, 3); expect(brink(b, "player")).toBe(false); b.units[0].gone = "fallen"; b.units[1].troops = b.units[2].troops = 40; expect(brink(b, "player")).toBe(true);
  });
  it("R-277: townsfolk have their own names and strength, and building news uses the realm's troops", () => {
    const d = start(), a = led(d, "aldith"); a.companies[1].men = 100; march(d, "england", a.id, "lothian"); const b = begin(fightJourney(d)).battle!, foes = b.units.filter((u) => u.side === "enemy"), names = foes.map((u) => typeOf(u).name);
    expect(names).toContain("Town spears"); expect(foes.filter((u) => u.town).every((u) => u.folk === "scotland" && /^Town/.test(typeOf(u).name))).toBe(true); expect(typeOf(foes.find((u) => u.town && u.type === "archers")!).skill).toBe(UNITS.archers.skill);
    expect(raising(d, "barracks")).toBe("Raises Foot knights and Shire axes."); expect(raising(d, "church")).toMatch(/Unrest −5 a turn.* Raises Parish priest/);
  });
  it("R-278: nobody gives their own capital away", () => {
    const d = start(); d.armies = d.armies.filter((a) => a.at !== "london"); expect(() => letGo(d, "england", "london")).toThrow(/capital/); expect(d.cities.london.owner).toBe("england");
  });
  it("R-279, R-280: help arrives fresh, slipping out costs men, and a beaten storm leaves the city hungry this turn", () => {
    const d = start(), h = led(d, "hild"), a = led(d, "aldith"), w = led(d, "wymond"); w.at = "northumbria"; d.turn = 5; d.cities.york.siege = { army: w.id, turns: 2, on: 4 }; expect(shutIn(d, h)).toBeCloseTo(0.3); a.at = "london"; d.cities.mercia.owner = "england"; a.at = "mercia"; march(d, "england", a.id, "york"); expect(shutIn(d, a)).toBe(0); expect(a.companies[1].men).toBe(100);
    expect(slip(d, a)).toBe(0.1); march(d, "england", h.id, "mercia"); expect(h.companies[1].men).toBe(85);
    const e = start(), x = led(e, "aldith"); e.turn = 1; e.cities.cumbria.siege = { army: x.id, turns: 2, on: 0 }; e.cities.cumbria.fort = 4; for (const u of x.companies) u.men = 30; const n = militia(e, "cumbria").length; march(e, "england", x.id, "cumbria"); autoFight(e); expect(n).toBeGreaterThan(2); expect(e.cities.cumbria.owner).toBe("scotland"); expect(e.cities.cumbria.siege).toBeNull(); expect(walls(e, "cumbria")).toBe(0);
  });
  it("R-281: soldiers stand before townsfolk", () => {
    const d = start(), h = led(d, "hild"); h.companies.push(...(["archers", "archers", "archers"] as const).map((type, i) => ({ id: 700 + i, type, men: 60, arms: 0 as const, armour: 0 as const }))); const l = defenders(d, "york"); for (const u of h.companies.slice(0, 8)) expect(l.some((k) => k.id === u.id)).toBe(true); expect(l).toHaveLength(8);
  });
  it("R-282: a rival storms a city it has starved", () => {
    const d = start("scotland"), a = led(d, "aldith"); a.companies = a.companies.slice(0, 1).concat(["menatarms", "knights", "axemen", "menatarms", "crossbows", "crossbows", "archers"].map((type, i) => ({ id: 800 + i, type: type as "knights", men: 100, arms: 1 as const, armour: 1 as const }))); d.armies = d.armies.filter((x) => x === a); d.silver.england = 0; d.cities.lothian.siege = { army: a.id, turns: 3, on: 0 };
    let n = 0; while (!d.fight && n++ < 30 && rival(d, "england")); expect(d.fight).toBeTruthy();
  });
  it("R-283: the odds come with what a win would cost", () => {
    const d = start(), a = led(d, "aldith"); a.companies.push(...["knights", "menatarms", "crossbows", "crossbows"].map((type, i) => ({ id: 900 + i, type: type as "knights", men: 100, arms: 2 as const, armour: 2 as const }))); d.armies = d.armies.filter((x) => x.owner !== "scotland"); const { odds, cost } = prospects(d, a.id, "cumbria"), all = a.companies.reduce((n, u) => n + u.men, 0); expect(odds).toBeGreaterThan(0.5); expect(cost).toBeGreaterThan(0); expect(cost).toBeLessThan(all); expect(chances(d, a.id, "cumbria")).toBe(odds);
  });
  it("R-284: a city about to throw you out is named, and only armies that can come are offered", () => {
    const d = start(); d.armies = d.armies.filter((a) => a.at !== "london"); Object.assign(d.cities.london, { unrest: 97, tax: 2 }); expect(leaving(d)).toContain("london"); led(d, "hild").at = "london"; expect(leaving(d)).not.toContain("london");
  });
  it("R-287: Hard is chosen, and only makes the player's life harder", () => {
    const d = newCampaign(7, "england", true), n = newCampaign(7, "england"); expect(n.hard).toBeUndefined(); expect(watch(d, "york")).toBeLessThan(watch(n, "york")); expect(watch(d, "severn")).toBe(watch(n, "severn")); for (const c of [d, n]) { c.cities.york.unrest = 60; c.silver.england = 900; feast(c, "england", "york"); } expect(d.cities.york.unrest).toBeGreaterThan(n.cities.york.unrest);
  });
  it("R-288, R-289: a truce ends in the news, and six cities bring one piece of advice", () => {
    const d = start(); calm(d); d.silver.england = 5000; buyTruce(d, "england", "scotland"); let said = 0; for (let i = 0; i < 6 && !d.over; i++) { const left = truceLeft(d, "england", "scotland"); turn(d); if (d.news.some((n) => /truce with Scotland is over/.test(n.title))) { said++; expect(left).toBe(1); } } expect(said).toBe(1);
    const e = start(); calm(e); for (const p of ["mercia", "wessex", "cumbria"] as const) e.cities[p].owner = "england"; turn(e); expect(e.news.some((n) => /Six cities/.test(n.title)) || citiesOf(e, "england").length < 6).toBe(true); turn(e); if (e.warned) expect(e.news.some((n) => /Six cities/.test(n.title))).toBe(false);
  });
  /** Scotland camped outside Durham, with Aldith inside and Hild next door at York. */
  const shut = (you: RealmId = "england") => { const d = start(you); if (you === "england") calm(d); const camp = led(d, "wymond"); d.cities.northumbria.siege = { army: camp.id, turns: 1, on: d.turn }; return { d, camp, in: led(d, "aldith"), near: led(d, "hild"), x: d.cities.northumbria }; };
  it("R-332, R-333: a siege stops the builders and stirs up the city", () => {
    const { d, camp, x } = shut(); d.silver.england = 5000; const calmly = structuredClone(d); calmly.cities.northumbria.siege = null;
    expect(unrestCauses(d, "northumbria")).toContainEqual(["Under siege", SIEGED]); expect(unrestChange(d, "northumbria")).toBe(unrestChange(calmly, "northumbria") + SIEGED);
    expect(() => startWork(d, "england", "northumbria", "develop")).toThrow(/besieged/); expect(x.work).toBeNull();
    const held = (d: Campaign) => { d.cities.northumbria.work = { kind: "develop", left: 2 }; for (const a of d.armies) a.acted = true; d.todo = ["close"]; run(d); return d; };
    expect(held(d).cities.northumbria.work!.left).toBe(2); expect(held(calmly).cities.northumbria.work!.left).toBe(1); expect(d.cities.northumbria.unrest).toBe(calmly.cities.northumbria.unrest + SIEGED);
    // A camp nobody came back to is gone, and so is the harm it does.
    expect(d.cities.northumbria.siege!.army).toBe(camp.id); const was = d.cities.northumbria.unrest, by = unrestChange(d, "northumbria"); held(d); expect(d.cities.northumbria.siege).toBeNull(); expect(d.cities.northumbria.work!.left).toBe(1); expect(d.cities.northumbria.unrest).toBe(Math.max(0, was + by - SIEGED));
  });
  it("R-334: the besiegers can be beaten in their camp, from inside or from next door", () => {
    for (const who of ["in", "near"] as const) {
      const s = shut(), { d, camp, x } = s, a = s[who]; for (const u of camp.companies) u.men = 12; expect(relievers(d, "england", "northumbria")).toContain(a);
      relieve(d, "england", a.id, "northumbria"); const j = fightJourney(d); expect(j.custom!.name).toBe("The camp outside Durham"); expect(j.custom!.enemy).toHaveLength(camp.companies.length); expect(j.custom!.enemy.every((u) => !u.armour)).toBe(true); expect(j.custom!.field.ford).toBe(false);
      autoFight(d); expect(d.fight).toBeNull(); expect(x.siege).toBeNull(); expect(a.at).toBe("northumbria"); expect(x.owner).toBe("england"); expect(d.news.at(-1)!.title).toBe("The siege of Durham is broken"); expect(a.acted).toBe(true); expect(camp.at).toBe("lothian");
      if (d.armies.includes(camp)) expect(() => besiege(d, "scotland", camp.id, "northumbria")).toThrow(/driven out/);
    }
    const { d, camp, in: a, x } = shut(); for (const u of a.companies) u.men = 10; relieve(d, "england", a.id, "northumbria"); autoFight(d); expect(x.siege!.army).toBe(camp.id); expect(d.news.at(-1)!.title).toMatch(/goes on/); expect(x.owner).toBe("england");
    const e = shut(); e.near.at = "london"; expect(() => relieve(e.d, "england", e.near.id, "northumbria")).toThrow(/can't reach/); e.in.acted = true; expect(relievers(e.d, "england", "northumbria")).toHaveLength(0); expect(campAt(e.d, "scotland", "northumbria")).toBeUndefined();
  });
  it("R-334: rivals break the player's sieges, who may go home instead", () => {
    const { d, camp, in: a, x } = shut("scotland"); for (const u of camp.companies) u.men = 15; const men = camp.companies.map((u) => u.men);
    d.todo = ["england", "close"]; run(d); expect(d.fight).toMatchObject({ side: "def", camp: camp.id, at: "northumbria" }); expect(fightJourney(d).custom).toMatchObject({ camp: true, attacking: false }); expect(a.acted || led(d, "hild").acted).toBe(true);
    yieldCity(d); expect(x.owner).toBe("england"); expect(x.siege).toBeNull(); expect(camp.companies.map((u) => u.men)).toEqual(men.map((n) => Math.round(n * 0.85)));
  });
  it("R-337: a siege takes three companies, gets worse each season, and costs a quarter of what the city pays", () => {
    const { d, x } = shut(), free = structuredClone(d); free.cities.northumbria.siege = null; expect(income(d, "northumbria") / income(free, "northumbria")).toBeCloseTo(0.75, 1);
    const by = () => unrestCauses(d, "northumbria").find(([w]) => w === "Under siege")![1]; expect(by()).toBe(6); x.siege!.turns = 2; expect(by()).toBe(9); x.siege!.turns = 3; expect(by()).toBe(12);
    const e = start(), a = led(e, "aldith"); a.companies.length = 2; expect(() => besiege(e, "england", a.id, "lothian")).toThrow(/3 companies/);
  });
  it("R-338: men too hungry to fight come home after a win, and a fresh army isn't hungry", () => {
    for (const who of ["in", "near"] as const) {
      const s = shut(), { d, camp, x } = s, a = s[who]; d.turn = 6; x.siege = { army: camp.id, turns: 3, on: 5 }; for (const u of camp.companies) u.men = 5; const men = () => a.companies.reduce((n, u) => n + u.men, 0), was = men();
      if (who === "in") expect(shutIn(d, a)).toBeCloseTo(0.45); relieve(d, "england", a.id, "northumbria"); const e = structuredClone(d); autoFight(d); /* Fought by the player, it comes to the same. */ finish(e, autoBattle(begin(fightJourney(e)))); expect(led(e, who === "in" ? "aldith" : "hild").companies.reduce((n, u) => n + u.men, 0)).toBeGreaterThan(was * 0.85); expect(x.siege).toBeNull(); expect(men()).toBeGreaterThan(was * 0.85); expect(shutIn(d, a)).toBeCloseTo(who === "in" ? 0.45 : 0);
    }
  });
  it("R-339: changing captains gets nobody round hunger, tiredness or a defeat", () => {
    const { d, camp, in: a, near: b, x } = shut(); d.turn = 6; x.siege = { army: camp.id, turns: 3, on: 5 }; b.at = "northumbria"; b.came = 6; b.companies.length = 1; a.spent = a.acted = true; a.beat = 6; transfer(d, "england", a.id, a.companies[1].id, b.id);
    expect(shutIn(d, b)).toBeCloseTo(0.45); expect(b.spent).toBe(true); x.siege = null; expect(() => refillOne(d, "england", b.id, b.companies[0].id)).toThrow(/next turn/); expect(b.beat).toBe(6);
    b.acted = false; x.siege = { army: camp.id, turns: 1, on: 5 }; expect(relievers(d, "england", "northumbria")).not.toContain(b);
  });
  it("R-276: every siege that ends is told", () => {
    const { d, camp } = shut(); d.todo = ["scotland"]; march(d, "scotland", camp.id, "alba"); expect(d.news.map((n) => n.title)).toEqual(["The siege of Durham is lifted"]);
    const m = start(), a = led(m, "hild"); calm(m); besiege(m, "england", a.id, "mercia"); turn(m); expect(m.news.some((n) => n.title === "You are besieging Chester")).toBe(true); turn(m); expect(m.news.some((n) => n.title === "The siege of Chester is over")).toBe(true);
  });
  it("R-334: rivals go for a camp sooner once the city is starving", () => {
    const goes = (turns: number) => { let n = 0; for (let s = 1; s <= 12; s++) { const { d, camp, in: a, x } = shut("scotland"); d.rng = s; d.turn = 6; x.siege = { army: camp.id, turns, on: 5 }; led(d, "hild").acted = true; a.came = 5; const k = might(a.companies) / might(camp.companies) / 1.25; for (const u of camp.companies) u.men = Math.min(100, Math.round(u.men * k)); d.todo = ["england"]; run(d); n += +(d.fight?.camp !== undefined); } return n; };
    expect(goes(3)).toBeGreaterThan(goes(1));
  });
  it("R-290: a siege laid this turn helps nobody storm this turn, and merging the besiegers away ends it", () => {
    const d = start(), a = led(d, "aldith"), h = led(d, "hild"), men = () => defenders(d, "cumbria").reduce((n, u) => n + u.men, 0), was = men(), w = walls(d, "cumbria"); besiege(d, "england", a.id, "cumbria"); expect(men()).toBe(was); expect(walls(d, "cumbria")).toBe(w); d.turn++; expect(men()).toBeLessThan(was); expect(walls(d, "cumbria")).toBeLessThan(w);
    h.at = a.at; h.companies = h.companies.slice(0, 1); a.companies = a.companies.slice(0, 1); transfer(d, "england", a.id, a.companies[0].id, h.id); expect(d.cities.cumbria.siege).toBeNull();
  });
  it("R-253: a city can be let go, once its army has left", () => {
    const d = start(); expect(() => letGo(d, "england", "northumbria")).toThrow(/army out/);
    d.armies = d.armies.filter((a) => a.at !== "northumbria"); letGo(d, "england", "northumbria"); expect(d.cities.northumbria.owner).toBe("free");
    d.armies = d.armies.filter((a) => a.at !== "york"); letGo(d, "england", "york"); expect(() => letGo(d, "england", "london")).toThrow(/only city/);
  });
  it("R-251: the real rulers are named, and a captive king is said to be one", () => {
    const who = (t: number) => realRulers(t).map((x) => `${x.land}: ${x.who}`).join(". ");
    expect(who(0)).toBe("England: Stephen. Scotland: David I"); expect(who(turnAt("summer", 1141))).toMatch(/a prisoner/);
    expect(who(turnAt("summer", 1154))).toMatch(/Stephen/); expect(who(turnAt("winter", 1154))).toMatch(/Henry II\. .*Malcolm IV/); expect(who(64)).toMatch(/William I$/);
  });
  it("R-331: every season has its real history, two entries at most, and none out of its time", () => {
    for (let t = 0; t < END_TURN; t++) { const l = chronicle(t); expect(l.length, `turn ${t}`).toBeGreaterThan(0); expect(l.length).toBeLessThanOrEqual(2); }
    for (const x of CHRONICLE) { const year = Number(/1\d{3}/.exec(x.date)![0]), [season, y] = x.when; expect([y, y + +(season === "winter")], x.title).toContain(year); expect(x.text.split(" ").length, x.title).toBeLessThanOrEqual(36); }
    for (const h of HAPPENINGS) expect(chronicle(turnAt(...h.when)).map((x) => x.title)).toContain(h.title);
  });
  it("R-255: a campaign from when a turn was five years goes on", () => {
    const d = start() as Campaign & { lords: Record<string, unknown> }, a = led(d, "hild"); d.turn = 41; (d as { version: number }).version = 3; d.lords.maud = { ...d.lords.hild, state: "army" }; (d.crafts as Record<string, string[]>).england = ["longbow", "powder"];
    a.companies.push({ id: 700, type: "cannon", men: 90, arms: 1, armour: 0 }, { id: 701, type: "maud", men: 90, arms: 0, armour: 0 }); d.armies.push({ id: 702, owner: "england", at: "london", acted: false, companies: [{ id: 703, type: "maud", men: 90, arms: 0, armour: 0 }] });
    const c = loadCampaign({ getItem: () => JSON.stringify({ campaign: d, battle: null }), setItem: () => {} })!.campaign; expect(c.version).toBe(4); expect(whenOf(c)).toBe("winter 1158–59"); expect(c.crafts.england).toEqual([]);
    expect(c.armies.some((x) => x.id === 702)).toBe(false); expect(led(c, "hild").companies.find((u) => u.id === 700)!.type).toBe("crossbows"); expect(Object.keys(c.lords)).toHaveLength(HOUSE_IDS.length); turn(c); expect(c.turn).toBe(42);
  });
});

describe("houses", () => {
  it("R-220: an heir takes over with the same face and company", () => {
    const d = start(); calm(d); d.lords.hild.age = 300; turn(d);
    expect(d.lords.hild.gen).toBe(2); expect(d.lords.hild.age).toBeLessThan(35); expect(lordName(d, "hild")).toBe("Hild Ravensworth the younger"); expect(led(d, "hild")).toBeTruthy(); expect(d.news.some((n) => n.who === "hild" && /dead/.test(n.title))).toBe(true);
  });
  it("R-221: generals come by capture and oath, never for silver alone", () => {
    const d = start(); for (const p of PROVINCE_IDS) expect(raises(d, p).some((t) => UNITS[t].general)).toBe(false);
    Object.assign(d.lords.wymond, { state: "captive", holder: "england", asked: 9 }); d.armies = d.armies.filter((a) => !a.companies.some((u) => u.type === "wymond"));
    expect(() => callUp(d, "england", "wymond", "london")).toThrow(/court/);
    for (let i = 0; i < 20 && d.lords.wymond.state === "captive"; i++) { d.lords.wymond.askedOn = -1; askOath(d, "england", "wymond"); }
    expect(d.lords.wymond).toMatchObject({ owner: "england", state: "court" }); d.silver.england = 300; callUp(d, "england", "wymond", "london"); expect(led(d, "wymond").owner).toBe("england");
    const e = start(); Object.assign(e.lords.voss, { state: "captive", holder: "england" }); e.silver.anjou = 200; const s = e.silver.england; ransom(e, "voss"); expect(e.silver.england).toBe(s + 120); expect(e.lords.voss).toMatchObject({ state: "court", owner: "anjou" });
  });
});

describe("rivals and endings", () => {
  it("R-230: rivals pay for what they do, and never cheat the limits", () => {
    const d = start("england", 3);
    for (let i = 0; i < 25 && !d.over; i++) { turn(d); for (const r of REALM_IDS) expect(d.silver[r]).toBeGreaterThanOrEqual(0); for (const a of d.armies) { expect(a.companies.length).toBeLessThanOrEqual(MOST); expect(a.companies.filter((u) => UNITS[u.type].general).length).toBeGreaterThan(0); expect(a.companies.filter((u) => UNITS[u.type].general).length).toBeLessThanOrEqual(2); }
      const all = d.armies.flatMap((a) => a.companies.filter((u) => UNITS[u.type].general).map((u) => u.type)); expect(new Set(all).size).toBe(all.length); for (const h of HOUSE_IDS) expect(d.lords[h].state === "army").toBe(all.includes(h)); }
    expect(PROVINCE_IDS.some((p) => d.cities[p].owner !== "england" && d.cities[p].buildings.length > 1)).toBe(true);
  });
  it("R-231: a truce is bought, binds both sides, and isn't sold by somebody much stronger", () => {
    const d = start(); buyTruce(d, "england", "scotland"); expect(truceLeft(d, "scotland", "england")).toBe(4); expect(() => march(d, "england", led(d, "aldith").id, "lothian")).toThrow(/truce/); expect(() => march(d, "scotland", led(d, "wymond").id, "northumbria")).toThrow(/truce/);
    d.silver.england = 500; for (const u of led(d, "voss").companies) u.arms = u.armour = 2; for (const a of armiesAt(d, "york")) a.companies.length = 1; led(d, "aldith").companies.length = 1; expect(() => buyTruce(d, "england", "anjou")).toThrow(/think they can win/);
  });
  it("R-232: enough provinces win, none lose, and winter 1170 is judged", () => {
    const d = start(); calm(d); PROVINCE_IDS.slice(0, TO_WIN).forEach((p) => { d.cities[p].owner = "england"; }); for (let i = 0; i < 3; i++) { expect(d.over).toBeNull(); for (const p of PROVINCE_IDS) d.cities[p].unrest = 0; turn(d); } expect(d.over).toBe("win"); playOn(d); for (const p of PROVINCE_IDS) d.cities[p].unrest = 0; turn(d); expect(d.over).toBeNull();
    const u = start(); calm(u); PROVINCE_IDS.slice(0, TO_WIN).forEach((p) => { u.cities[p].owner = "england"; }); Object.assign(u.cities[PROVINCE_IDS[0]], { unrest: 73, held: 3 }); turn(u); expect(u.hold).toBe(0);
    const l = start(); for (const p of citiesOf(l, "england")) l.cities[p].owner = "scotland"; endTurn(l); run(l); expect(l.over).toBe("loss");
    const j = start(); calm(j); j.truce = { "anjou+england": 99, "england+scotland": 99, "anjou+scotland": 99 }; j.turn = END_TURN - 1; turn(j); expect(j.over).toMatch(/judged/);
    const r = start(); calm(r); PROVINCE_IDS.filter((p) => p !== "london").slice(0, TO_WIN).forEach((p) => { r.cities[p].owner = "scotland"; }); r.truce = { "england+scotland": 9, "anjou+england": 9 }; turn(r); expect(r.over).toBeNull();
  });
  it("R-233: no realm wins more than six campaigns in ten", () => {
    const wins: Record<string, number> = {}, N = 45;
    for (let s = 1; s <= N; s++) {
      const d = newCampaign(s, REALM_IDS[s % 3]); let top: RealmId | undefined;
      while (!d.over && !top) { while (rival(d, d.you) && !d.over) if (d.fight) autoFight(d); if (d.over) break; endTurn(d); for (let n = 0; d.fight && n < 50; n++) { autoFight(d); run(d); } top = REALM_IDS.find((r) => citiesOf(d, r).length >= TO_WIN); }
      expect(d.fight).toBeNull(); top ??= [...REALM_IDS].sort((a, b) => citiesOf(d, b).length - citiesOf(d, a).length)[0]; wins[top] = (wins[top] ?? 0) + 1;
    }
    for (const r of REALM_IDS) { expect(wins[r] ?? 0).toBeGreaterThan(0); expect(wins[r]).toBeLessThanOrEqual(N * 0.6); }
  }, 60_000);
  it("R-242: real events arrive in their time, and the game says what they changed", () => {
    for (const e of HAPPENINGS) { expect(turnAt(...e.when)).toBeGreaterThan(0); expect(turnAt(...e.when)).toBeLessThan(END_TURN); }
    const d = start(); calm(d); d.turn = turnAt("winter", 1140) - 1; const was = d.cities.york.unrest + unrestChange(d, "york"); turn(d); expect(d.cities.york.unrest).toBe(Math.max(0, was) + 10); expect(d.news.find((n) => n.title === "Every city of England: unrest +10")?.text).toMatch(/The king is taken/); expect(chronicle(d.turn)[0].title).toBe("The king is taken");
  });
});

describe("campaign screens", () => {
  let root: HTMLElement, map: Map<string, string>;
  const store = () => ({ getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v) });
  const hit = (q: string) => { const e = root.querySelector(q); if (!e) throw new Error(`no ${q}`); e.dispatchEvent(new MouseEvent("click", { bubbles: true })); };
  const open = () => { root = document.createElement("div"); document.body.replaceChildren(root); play(root, store()); };
  const now = () => loadCampaign(store())!;
  beforeEach(() => { map = new Map(); vi.useFakeTimers(); vi.stubGlobal("matchMedia", () => ({ matches: true })); open(); });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
  const begun = () => { hit("[data-do=pick]"); hit("[data-side=england]"); };
  it("R-201: all eleven provinces and every army can be tapped, and what an army can reach lights up", () => {
    begun(); expect(root.querySelectorAll(".land")).toHaveLength(11); expect(root.querySelectorAll(".army")).toHaveLength(7);
    hit(`g[data-army="${led(now().campaign, "hild").id}"]`); expect([...root.querySelectorAll<HTMLElement>(".land.can")].map((e) => e.dataset.at).sort()).toEqual(["mercia", "northumbria"]);
  });
  it("R-211, R-213, R-244: the city page gives costs, years and causes, and orders can be undone", () => {
    begun(); hit("g[data-at=york]"); expect(root.querySelector("aside")!.textContent).toMatch(/An army keeps order/); expect(root.querySelector("aside")!.textContent).toMatch(/Defenders/);
    hit("[data-go=work]"); expect(root.querySelector("[data-what=market]")!.textContent).toMatch(/110 silver.*1 season.*\+\d+ silver a turn/); hit("[data-what=market]"); expect(now().campaign.cities.york.work?.what).toBe("market");
    hit("[data-do=undo]"); expect(now().campaign.cities.york.work).toBeNull();
  });
  it("R-296, R-297: a company's figures come before its price is paid, and sending one says what it costs the other army", () => {
    begun(); const id = led(now().campaign, "hild").id; hit(`g[data-army="${id}"]`); hit("[data-go=raise]"); for (const e of root.querySelectorAll(".hire")) expect(e.textContent).toMatch(/(Front|Back) row · attack \d+ · armour \d+ · speed \d+/);
    const s = now(), a = led(s.campaign, "hild"), b = led(s.campaign, "aldith"); b.at = a.at; b.companies.length = 2; a.companies.length = 3;
    for (const spent of [true, false]) { a.acted = spent; saveCampaign(store(), s); open(); hit("[data-do=resume]"); hit(`g[data-army="${a.id}"]`); if (!root.querySelector("[data-company]")) hit(`[data-army="${a.id}"]`); [...root.querySelectorAll<HTMLElement>("[data-company]")].at(-1)!.click(); expect(/can't march this turn/.test(root.querySelector(`[data-to="${b.id}"]`)!.textContent!)).toBe(spent); }
  });
  it("R-294, R-295, R-298: attack choices stay together, causes have no triangles, and city work keeps its order", () => {
    begun(); hit("g[data-at=york]"); expect(root.querySelector(".causes")).toBeTruthy(); hit("[data-go=work]"); const names = () => [...root.querySelectorAll<HTMLElement>(".job")].map((e) => e.dataset.what), was = names();
    const s = now(); s.campaign.silver.england = 60; saveCampaign(store(), s); open(); hit("[data-do=resume]"); hit("g[data-at=york]"); hit("[data-go=work]"); expect(names()).toEqual(was);
    expect(root.querySelector("[data-what=market]")!.textContent).toMatch(/110 silver.*50 silver short/); expect(root.querySelector(".job .locked")!.textContent).toMatch(/^Needs/);
    hit(`g[data-army="${led(now().campaign, "aldith").id}"]`); hit(".land.can"); if (root.querySelector("[data-do=attack]")) expect(root.querySelectorAll(".stay button")).toHaveLength(3);
  });
  it("R-267: the screens say what sets a people's troops apart", () => {
    hit("[data-do=pick]"); expect(root.textContent).toMatch(/First rush/); expect(root.textContent).toMatch(/Galwegians/); expect(root.textContent).toMatch(/Gwent bows/); hit("[data-side=england]"); const id = led(now().campaign, "hild").id;
    hit(`g[data-army="${id}"]`); hit("[data-go=raise]"); expect(root.querySelector("aside")!.textContent).toMatch(/Shire spears/); expect(root.querySelector("aside")!.textContent).toMatch(/Close order/);
    hit(`g[data-army="${id}"]`); hit("g[data-at=mercia]"); expect(root.querySelector("aside")!.textContent).toMatch(/Local spears.*Home ground/); hit("[data-do=attack]"); expect(root.querySelector(".ways")!.textContent).toMatch(/You: Close order.*They: Home ground/);
  });
  it("R-270: riot advice leaves out what has been done", () => {
    begun(); const s = now(); Object.assign(s.campaign.cities.london, { unrest: 74, tax: 0, held: 0, feast: true }); saveCampaign(store(), s); open(); hit("[data-do=resume]"); hit("[data-do=end]"); const t = root.querySelector("aside")!.textContent!; expect(t).toMatch(/London will riot/); expect(t).toMatch(/^End the turn\?London will riot(More companies there would stop it|It would take|Nothing will stop it now)/); expect(t).not.toMatch(/feast|low taxes/);
  });
  it("R-284, R-285: the end of the turn names an army that could stop a riot, and the map shows which way unrest is going", () => {
    begun(); const s = now(), d = s.campaign, h = led(d, "hild"); h.at = "mercia"; d.cities.mercia.owner = "england"; Object.assign(d.cities.london, { unrest: 74, tax: 0, held: 0, feast: true }); d.armies = d.armies.filter((a: { at: string }) => a.at !== "london"); saveCampaign(store(), s); open(); hit("[data-do=resume]"); expect(root.querySelector(".map")!.textContent).toMatch(/Defiant ▲/); hit("[data-do=end]"); expect(root.querySelector("aside")!.textContent).toMatch(/Hild's army from Chester/);
    h.acted = true; saveCampaign(store(), s); open(); hit("[data-do=resume]"); hit("[data-do=end]"); expect(root.querySelector("aside")!.textContent).not.toMatch(/Hild's army from Chester/);
  });
  it("R-287: the choice is on the screen where you pick a side", () => {
    hit("[data-do=pick]"); expect(root.querySelector("[data-do=normal]")!.getAttribute("aria-pressed")).toBe("true"); hit("[data-do=hard]"); expect(root.textContent).toMatch(/earn a quarter more/); hit("[data-side=scotland]"); expect(now().campaign.hard).toBe(true); expect(root.querySelector("header")!.textContent).toMatch(/Hard/);
  });
  it("R-299: the main choice and the way back sit in one bar at the bottom", () => {
    begun(); const bar = () => { const side = root.querySelector("aside")!; expect(side.lastElementChild!.className).toMatch(/^stay/); return [...side.lastElementChild!.querySelectorAll("button")].map((e) => e.textContent); };
    hit("g[data-at=york]"); expect(bar()).toEqual(["Give the city work"]); hit("[data-go=work]"); expect(bar()).toEqual(["Back to the city"]);
    hit(`g[data-army="${led(now().campaign, "aldith").id}"]`); hit("[data-go=raise]"); expect(bar()).toEqual(["Back to the army"]); hit("[data-go=army]"); hit("g[data-at=cumbria]"); expect(bar()).toHaveLength(3); hit("[data-go=army]"); hit("[data-do=end]"); expect(bar()).toEqual(["End the turn", "Not yet"]);
  });
  it("R-300: detail is folded until it matters, and stays as the player leaves it", () => {
    begun(); const why = () => root.querySelector<HTMLDetailsElement>("[data-fold=why]")!, who = () => root.querySelector<HTMLDetailsElement>("[data-fold=defend]")!;
    hit("g[data-at=york]"); expect(why().open).toBe(false); expect(why().querySelectorAll(".causes li").length).toBeGreaterThan(3); hit("g[data-at=mercia]"); expect(who().open).toBe(true);
    const s = now(); s.campaign.cities.york.unrest = 60; saveCampaign(store(), s); open(); hit("[data-do=resume]"); hit("g[data-at=york]"); expect(why().open).toBe(true); expect(who().open).toBe(false);
    hit("[data-fold=why] summary"); hit("[data-tax='0']"); expect(why().open).toBe(false); hit("[data-fold=defend] summary"); hit("[data-tax='1']"); expect(who().open).toBe(true);
  });
  it("R-302: what is left undone can be seen to from the end of the turn", () => {
    begun(); const s = now(); Object.assign(s.campaign.cities.london, { unrest: 74, tax: 0, held: 0, feast: true }); saveCampaign(store(), s); open(); hit("[data-do=resume]"); hit("[data-do=end]"); expect(root.querySelector(".item [data-at=london]")).toBeTruthy();
    hit(".chips [data-at=york]"); expect(root.querySelector(".job")).toBeTruthy(); hit("[data-do=end]"); hit(".item [data-at=london]"); expect(root.querySelector("aside h2")!.textContent).toMatch(/London/); expect(root.querySelector(".causes")).toBeTruthy();
  });
  it("R-274: the realm page explains the numbers on the map", () => { begun(); hit("[data-go=realm]"); expect(root.querySelector(".legend")!.textContent).toMatch(/Companies in an army.*townsfolk who.d fight.*Unrest rising, falling/); });
  it("R-263: one tap arms a whole army", () => {
    begun(); const s = now(), a = led(s.campaign, "hild"); s.campaign.cities.york.buildings.push("smithy"); s.campaign.silver.england = 5000; saveCampaign(store(), s); open(); hit("[data-do=resume]"); hit(`g[data-army="${a.id}"]`); hit("[data-all=armour]"); expect(led(now().campaign, "hild").companies.every((u) => u.armour === 1)).toBe(true);
  });
  it("R-332, R-334: a besieged city says what has stopped, and offers the way out", () => {
    const d = start(); calm(d); const camp = led(d, "wymond"), a = led(d, "hild"); d.cities.northumbria.siege = { army: camp.id, turns: 1, on: 0 }; d.cities.northumbria.work = { kind: "develop", left: 2 };
    map = new Map(); saveCampaign(store(), { campaign: d, battle: null }); open(); hit("[data-do=resume]"); hit("[data-at=northumbria]");
    expect(root.querySelector("aside")!.textContent).toMatch(/No building, a quarter less silver, and unrest \+6/); expect(root.querySelector<HTMLButtonElement>("[data-go=work]")!.disabled).toBe(true); expect(root.querySelector("[data-go=work]")!.textContent).toMatch(/stopped by the siege/);
    hit("[data-relieve]"); expect(root.querySelector("aside")!.textContent).toMatch(/Break the siege of Durham\?/); hit("[data-go=army]");
    // An army next door is asked whether to fight or only to march in.
    hit("[data-go=realm]"); hit(`[data-army="${a.id}"]`); hit("[data-at=northumbria]"); expect(root.querySelector("[data-do=march-in]")).toBeTruthy(); hit("[data-do=relieve]"); expect(root.textContent).toMatch(/The camp outside Durham/); hit("[data-do=skip-battle]"); hit("[data-do=next]"); expect(root.querySelector(".island")).toBeTruthy(); expect(root.querySelector("aside")!.textContent).toMatch(/The siege of Durham/);
  });
  it("R-340: turning back is free even after the page has been reloaded", () => {
    begun(); const was = now().campaign, id = led(was, "hild").id; hit(`g[data-army="${id}"]`); hit("g[data-at=mercia]"); hit("[data-do=attack]"); open(); hit("[data-do=resume]"); [...root.querySelectorAll("button")].find((b) => /Turn back/.test(b.textContent!))!.click();
    expect(now().campaign).toEqual(was); expect(root.querySelector("[role=status]")!.textContent).toMatch(/can still march/);
  });
  it("R-340: a win can still be played on after a reload", () => {
    begun(); const s = now(); s.campaign.over = "win"; saveCampaign(store(), s); open(); expect(root.querySelector("[data-do=resume]")!.textContent).toMatch(/victory/); hit("[data-do=resume]"); hit("[data-do=play-on]"); expect(root.querySelector(".island")).toBeTruthy();
  });
  it("R-340: undo on an attack page goes back to the army", () => {
    begun(); const d = now().campaign, a = led(d, "aldith"); hit("g[data-at=york]"); hit("[data-tax='0']"); hit(`g[data-army="${a.id}"]`); hit("g[data-at=cumbria]"); expect(root.querySelector("[data-do=attack]")).toBeTruthy(); hit("[data-do=undo]"); expect(root.querySelector("[data-do=attack]")).toBeNull(); expect(root.querySelector("aside h2")!.textContent).toMatch(/army/);
  });
  it("R-341: a siege of the player's shows on the map, the army, the news and the realm page", () => {
    const d = start(); calm(d); const a = led(d, "hild"); besiege(d, "england", a.id, "mercia"); turn(d); map = new Map(); saveCampaign(store(), { campaign: d, battle: null }); open(); hit("[data-do=resume]"); const side = () => root.querySelector("aside")!.textContent!;
    expect(root.querySelectorAll(".tent")).toHaveLength(1); expect(side()).toMatch(/You are besieging Chester/); hit("[data-go=realm]"); expect(side()).toMatch(/besieging Chester/); hit(`.chips [data-army="${a.id}"]`); expect(side()).toMatch(/Besieging Chester, 1 season so far/);
  });
  it("R-341: a besieged city isn't called idle, and says a truce would do", () => {
    const d = start(); calm(d); d.cities.northumbria.siege = { army: led(d, "wymond").id, turns: 1, on: 0 }; d.silver.england = 900; map = new Map(); saveCampaign(store(), { campaign: d, battle: null }); open(); hit("[data-do=resume]"); hit("[data-go=realm]"); expect(root.querySelector(".chips [data-at=northumbria][data-tab=work]")).toBeNull();
    hit("[data-at=northumbria]"); expect(root.querySelector("[data-with=scotland]")!.textContent).toMatch(/truce ends the siege/);
  });
  it("R-331: the first season has its history too", () => { begun(); expect(root.querySelector(".chronicle")!.textContent).toMatch(/1138/); });
  it("R-258, R-260: each realm wears its colours, and turning back costs nothing", () => {
    begun(); const id = led(now().campaign, "hild").id; hit(`g[data-army="${id}"]`); hit("g[data-at=mercia]"); expect(root.querySelector<HTMLElement>(".roster")!.dataset.us).toBe("free"); hit("[data-do=attack]");
    expect(root.querySelector<HTMLElement>("[data-us=england][data-them=free]")).toBeTruthy(); expect(root.querySelector(".player")!.innerHTML).toContain("#d0392c"); hit("[data-do=leave]"); expect(now().campaign.armies.find((a) => a.id === id)!.acted).toBe(false); expect(now().campaign.fight).toBeNull();
  });
  it("R-257: whoever is shown as a prisoner is one", () => {
    let shown = 0;
    for (let s = 1; s <= 30; s++) { const d = newCampaign(s, "england"), a = led(d, "aldith"); a.companies.push(...["menatarms", "knights", "knights", "archers"].map((type, i) => ({ id: 800 + i, type: type as "knights", men: 100, arms: 2 as const, armour: 2 as const }))); d.cities.cumbria.owner = d.cities.alba.owner = s % 2 ? "england" : "scotland"; march(d, "england", a.id, "lothian");
      const j = autoBattle(begin(fightJourney(d))), el = document.createElement("div"), stop = mount(el, null, { battle: j }); const names = [...el.querySelectorAll(".taken b")].map((e) => e.textContent!.split(" ")[0].toLowerCase()); stop(); finish(d, j);
      const held = HOUSE_IDS.filter((h) => d.lords[h].holder === "england" && j.custom!.enemy.some((p) => p.type === h)); expect(names.filter((n) => n !== "sir").sort()).toEqual([...held].sort()); shown += names.length; }
    expect(shown).toBeGreaterThan(0);
  });
  it("R-240: a campaign battle is saved, resumed, and brought back to the map", () => {
    begun(); hit(`g[data-army="${led(now().campaign, "hild").id}"]`); hit("g[data-at=mercia]"); hit("[data-do=attack]"); expect(root.querySelector("[data-do=refill-all], [data-hire], [data-do=restart]")).toBeNull();
    hit("[data-do=fight]"); expect(now().battle?.stage).toBe("battle");
    open(); hit("[data-do=resume]"); expect(root.querySelector(".battle")).toBeTruthy();
    hit("[data-do=auto]"); hit("[data-do=auto-skip]"); hit("[data-do=next]"); expect(root.querySelector(".island")).toBeTruthy(); expect(now().battle).toBeNull(); expect(now().campaign.fight).toBeNull();
    expect(armyOf(now().campaign, led(now().campaign, "hild")?.id ?? -1)?.acted ?? true).toBe(true);
  });
  it("R-240: the single battles are still there, and keep their own save", () => {
    begun(); hit("[data-go=realm]"); hit("[data-do=title]"); hit("[data-do=single]"); expect(root.querySelector(".muster")).toBeTruthy(); hit("[data-do=restart]"); hit("[data-start='3']"); expect(map.has(KEY)).toBe(true); expect(now().campaign.you).toBe("england");
    hit("[data-do=restart]"); hit("[data-do=leave]"); expect(root.querySelector("[data-do=resume]")).toBeTruthy();
    map.set(`${KEY}-campaign`, '{"campaign":{"version":1}}'); open(); expect(root.querySelector("[data-do=resume]")).toBeNull();
  });
  it("R-240: a whole campaign can be played through the screens", () => {
    begun(); let n = 0;
    while (!now().campaign.over && n++ < 400) {
      if (root.querySelector(".muster")) { hit("[data-do=fight]"); hit("[data-do=auto]"); hit("[data-do=auto-skip]"); hit("[data-do=next]"); continue; }
      for (const q of ["[data-go=realm]", ".chips [data-tab=work]", ".job:not(:disabled)", "[data-do=end]", ".big[data-do=end]"]) if (root.querySelector(q)) hit(q);
    }
    expect(now().campaign.over).toBeTruthy(); expect(root.querySelector(".page [data-do=pick]")).toBeTruthy();
  }, 40_000);
});
