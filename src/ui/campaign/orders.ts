import {
  appoint, armyOf, askOath, besiege, buyTruce, callUp, type Campaign, court, decide, dismiss, endTurn, equip, feast, FULL, hire,
  type Job, join, letGo, lordName, march, muster, newCampaign, newIn, order, penned, playOn, putAway, raise, ransom, recall,
  refillOne, refillPrice, reinforce, relieve, relievers, rest, sendHome, setTax, split, startWork, stopWork, transfer, write, yearOf
} from "../../core/campaign";
import { type Kit } from "../../core/journey";
import { endTrade, sign as shake, swear } from "../../core/trade";
import { type AnswerId, DILEMMAS, type House, HOUSES, type ProvinceId, PROVINCES, type RealmId } from "../../data/realm";
import { type TypeId } from "../../data/units";
import { loadCampaign, loadPrefs } from "../../storage";
import { install, pack, unpack } from "../install";
import { reach } from "./army";
import { foeOf, the } from "./news";
import { loose } from "./pages";
import { draw, fight, settled, single } from "./screen";
import { game, keep, newSeed } from "./shared";
import { hear, heard, ring } from "./sound";

export function press(d: DOMStringMap) {
  if (d.do === "sound") return hear();
  if (loadPrefs(game.store).sound) void game.audio.wake();
  const was = game.campaign; tap(d); const clip = heard(was, d); if (clip && loadPrefs(game.store).sound) ring(clip);
}

/** One order. A refusal is shown, and changes nothing. */
export function give(f: (d: Campaign) => void, undo = true) {
  try {
    const next = order(game.campaign!, f);
    /* An order that changes nothing leaves nothing to undo. */
    game.past = !undo ? [] : JSON.stringify(next) === JSON.stringify(game.campaign) ? game.past : [...game.past, game.campaign!].slice(-20);
    game.campaign = next;
    keep();
  } catch (e) { game.note = (e as Error).message; }
}

export function tap(d: DOMStringMap) {
  if (d.go === "split") game.parting = [];
  game.note = "";
  const wanted = game.sure;
  game.sure = null;
  const r = game.campaign?.you as RealmId,
    sel = game.view.at === "army" || game.view.at === "target" ? game.view.id : game.view.at === "city" ? game.view.march ?? null : null;
  if (d.side && game.campaign && !game.campaign.over && game.campaign.turn && wanted !== `side ${d.side}`) game.sure = `side ${d.side}`;
  else if (d.side) {
    game.draft = "";
    game.reading = false;
    game.campaign = newCampaign(newSeed(), d.side, game.hard, game.mapId);
    game.battle = null;
    game.past = [];
    game.page = "map";
    game.view = { at: "news" };
    game.spot = null;
    keep();
  }
  else if (d.map) game.mapId = d.map;
  else if (d.sure) game.sure = d.sure;
  else if (d.relieve) {
    const id = Number(d.relieve);
    game.view = { at: "target", id, to: game.view.at === "city" ? game.spot! : armyOf(game.campaign!, id)!.at };
  }
  else if (d.army) {
    const id = Number(d.army);
    game.view = game.view.at === "army" && game.view.id === id && !game.view.company && game.view.tab === "army"
      ? (game.still = true, { at: "realm" })
      : { at: "army", id, tab: "army" };
    game.spot = null;
  }
  else if (d.at) {
    const p = d.at as ProvinceId, a = sel === null ? undefined : armyOf(game.campaign!, sel);
    if (a && (p !== a.at || a.base) && !d.tab && reach(a).includes(p)) {
      // R-379: a tap on a city of your own only looks. The button there, or a second tap, marches.
      const again = game.view.at === "city" && game.spot === p;
      if (relievers(game.campaign!, r, p).includes(a)) game.view = { at: "target", id: a.id, to: p };
      else if (game.campaign!.cities[p].owner === r && !again) { game.spot = p; game.view = { at: "city", tab: "city", march: a.id }; }
      else if (game.campaign!.cities[p].owner === r) {
        give((x) => march(x, r, a.id, p));
        game.view = { at: "army", id: a.id, tab: "army" };
      }
      else game.view = { at: "target", id: a.id, to: p };
    } else {
      if (a
        && !a.acted
        && a.owner === r
        && newIn(game.campaign!, a).length
        && !d.tab
        && PROVINCES[a.at].near.includes(p)
        && !penned(game.campaign!, a))
        game.note = "New companies can't march until next season.";
      game.spot = p;
      game.view = { at: "city", tab: d.tab === "work" ? "work" : "city" };
    }
  } else if (d.go)
    game.view = d.go === "city" || d.go === "work" || d.go === "muster" || d.go === "govern"
      ? { at: "city", tab: d.go }
      : d.go === "army" || d.go === "raise" || d.go === "split"
        ? { at: "army", id: sel!, tab: d.go }
        : { at: d.go as "realm" };
  else if (d.tax) give((x) => setTax(x, r, game.spot!, Number(d.tax) as 0));
  else if (d.job) {
    give((x) => startWork(x, r, game.spot!, d.job as Job["kind"], (d.what || undefined) as Job["what"]));
    if (!game.note) game.view = { at: "city", tab: "city" };
  }
  else if (d.company
    && game.view.at === "army"
    && game.view.tab === "split") {
    const id = Number(d.company);
    game.parting = game.parting.includes(id) ? game.parting.filter((k) => k !== id) : [...game.parting, id];
  }
  else if (d.company) { const id = Number(d.company); game.view = { at: "army", id: sel!, tab: "army", company: id }; }
  else if (d.raise) give((x) => raise(x, r, sel!, d.raise as TypeId));
  else if (d.muster) {
    give((x) => muster(x, r, game.spot!, d.muster as TypeId));
    if (!game.note) { game.view = { at: "army", id: game.campaign!.armies.at(-1)!.id, tab: "army" }; game.spot = null; }
  }
  else if (d.hire) {
    give((x) => hire(x, r, d.hire as House, court(x, r)!));
    if (!game.note) {
      game.note = `“${HOUSES[d.hire as House].oath}”`;
      game.view = { at: "army", id: game.campaign!.armies.at(-1)!.id, tab: "army" };
    }
  }
  else if (d.join) { const to = Number(d.join); give((x) => join(x, r, to, sel!)); }
  else if (d.kit) give((x) => equip(x, r, sel!, (game.view as { company: number }).company, d.kit as Kit));
  else if (d.to) {
    const id = (game.view as { company: number }).company;
    give((x) => transfer(x, r, sel!, id, Number(d.to)));
    if (!game.note)
      game.view = armyOf(game.campaign!, sel!) ? { at: "army", id: sel!, tab: "army" } : { at: "army", id: Number(d.to), tab: "army" };
  }
  else if (d.govern) { give((x) => appoint(x, r, d.govern as House, game.spot!)); if (!game.note) game.view = { at: "city", tab: "city" }; }
  else if (d.decide) {
    const o = DILEMMAS.find((k) => k.id === d.decide)!.answers.find((k) => k.id === d.answer)!;
    give((x) => decide(x, d.decide!, d.answer as AnswerId));
    if (!game.note) game.note = `${o.name}: it is done.`;
  }
  else if (d.call) {
    give((x) => callUp(x, r, d.call as House, court(x, r)!));
    if (!game.note) game.view = { at: "army", id: game.campaign!.armies.at(-1)!.id, tab: "army" };
  }
  else if (d.oath) {
    let yes = false;
    give((x) => { yes = askOath(x, r, d.oath as House); }, false);
    game.note = yes
      ? `${lordName(game.campaign!, d.oath as House)} swears to you: “${game.campaign!.lords[d.oath as House].gen > 1 ? "What my house swore, I swear." : HOUSES[d.oath as House].oath}”`
      : "“No,” they say. “And don't ask me twice.”";
  }
  else if (d.ransom) give((x) => ransom(x, d.ransom as House));
  else if (d.with) game.view = { at: "talk", with: d.with as RealmId };
  else if (d.trade) {
    const o = d.trade as RealmId;
    give((x) => shake(x, r, o));
    if (!game.note) game.note = `You trade with ${the(o)} now.`;
  }
  else if (d.league) {
    const o = d.league as RealmId;
    give((x) => swear(x, r, o));
    if (!game.note) game.note = `You and ${the(o)} are sworn against ${the(foeOf(o))}.`;
  }
  else if (d.accept) {
    const o = d.accept as RealmId, kind = game.campaign!.offers.find((k) => k.from === o)?.kind;
    give((x) => (kind === "league" ? swear : shake)(x, r, o));
    if (!game.note)
      game.note = kind === "league" ? `You and ${the(o)} are sworn against ${the(foeOf(o))}.` : `You trade with ${the(o)} now.`;
  }
  else if (d.truce) give((x) => buyTruce(x, r, d.truce as RealmId));
  else switch (d.do) {
    case "title": game.page = "title"; game.reading = false; break;
    case "open-journal": game.reading = true; break;
    case "close-journal": game.reading = false; break;
    case "write":
      give((x) => write(x, game.draft));
      if (!game.note) {
        game.draft = "";
        game.folds.set("write", false);
        game.folds.set(`year ${yearOf(game.campaign!)}`, true);
        game.wrote = true;
      }
      break;
    case "story": game.page = "story"; break;
    case "changes": game.page = "changes"; break;
    case "install": game.copied = ""; if (install()) return; game.page = "install"; break;
    case "pack":
      {
        const said = (t: string) => { game.copied = t; if (game.page === "install") draw(); };
        if (!navigator.clipboard) return said("Can't copy");
        navigator.clipboard.writeText(pack(game.store)).then(() => said("Copied"), () => said("Can't copy"));
        return;
      }
    case "unpack": {
      const none = () => {
        game.note = "No campaign to bring. In Safari, tap Install, then Copy.";
        if (game.page === "title") draw();
        game.note = "";
      };
      if (!navigator.clipboard?.readText) return none();
      navigator.clipboard.readText().then((t) => {
        if (game.campaign || game.page !== "title") return;
        if (!unpack(game.store, t)) return none();
        const s = loadCampaign(game.store)!;
        game.campaign = s.campaign;
        game.battle = s.battle;
        game.before = s.before ?? null;
        game.past = [];
        draw();
      }, none);
      return;
    }
    case "pick": game.page = "pick"; break;
    case "normal": game.hard = false; break;
    case "hard": game.hard = true; break;
    case "single": return single();
    case "resume": game.page = "map"; game.view = { at: "news" }; if (game.campaign!.fight && !game.campaign!.over) return fight(); break;
    case "undo":
      {
        game.still = true;
        const pen = game.campaign!.journal?.at(-1), was = sel === null ? null : armyOf(game.campaign!, sel)?.at;
        game.campaign = game.past.at(-1)!;
        game.past = game.past.slice(0, -1);
        keep();
        if (pen?.by === "pen"
          && !game.campaign.journal?.some((k) => k.by === "pen" && k.title === pen.title && k.turn === pen.turn)
          && !game.draft)
          game.draft = pen.title;
        if (sel !== null && !armyOf(game.campaign, sel)) game.view = { at: "realm" };
        if (game.view.at === "army")
          game.view = { at: "army", id: game.view.id, tab: game.view.tab };
        else if (game.view.at === "target") game.view = { at: "army", id: game.view.id, tab: "army" };
        /* A march taken back leaves nobody chosen, or the next tap would march them again. */
        if (sel !== null && armyOf(game.campaign, sel)?.at !== was) game.view = { at: "realm" };
        break;
      }
    case "stay": break;
    case "end-trade":
      {
        const o = (game.view as { with: RealmId }).with;
        give((x) => endTrade(x, r, o));
        if (!game.note) game.note = "The trade is over.";
        break;
      }
    case "recall": give((x) => recall(x, r, game.spot!)); break;
    case "feast": give((x) => feast(x, r, game.spot!)); break;
    case "play-on": game.campaign = order(game.campaign!, playOn); game.past = []; game.view = { at: "realm" }; keep(); break;
    case "refill": give((x) => refillOne(x, r, sel!, (game.view as { company: number }).company)); break;
    case "refill-all":
      give((x) => {
        for (const u of [...armyOf(x, sel!)!.companies].sort((m, n) => m.men - n.men)) if (u.men < FULL
          && refillPrice(x, r, u, x.silver[r]).men > 0)
          refillOne(x, r, sel!, u.id);
      });
      break;
    case "let-go":
      {
        const p = game.spot!;
        give((x) => letGo(x, r, p));
        if (game.campaign!.cities[p].owner === "free") game.note = `${PROVINCES[p].city} looks after itself now.`;
        break;
      }
    case "unburden": give((x) => split(x, r, sel!, newIn(x, armyOf(x, sel!)!).map((u) => u.id))); break;
    case "split":
      {
        give((x) => split(x, r, sel!, game.parting));
        if (!game.note) game.view = { at: "army", id: game.campaign!.armies.at(-1)!.id, tab: "army" };
        break;
      }
    case "rest":
      {
        const id = (game.view as { company: number }).company,
          h = armyOf(game.campaign!, sel!)!.companies.find((u) => u.id === id)!.type as House;
        give((x) => rest(x, r, sel!, h));
        game.view = armyOf(game.campaign!, sel!) ? { at: "army", id: sel!, tab: "army" } : { at: "realm" };
        break;
      }
    case "stopwork": give((x) => stopWork(x, r, game.spot!)); break;
    case "disband":
      give((x) => sendHome(x, r, sel!));
      if (!game.note) game.note = "They have gone home.";
      game.view = { at: "realm" };
      break;
    case "dismiss":
      give((x) => dismiss(x, r, sel!, (game.view as { company: number }).company));
      game.view = armyOf(game.campaign!, sel!) ? { at: "army", id: sel!, tab: "army" } : { at: "realm" };
      break;
    case "attack":
      {
        const to = (game.view as { to: ProvinceId }).to;
        game.before = game.campaign;
        give((x) => { putAway(x); march(x, r, sel!, to); }, false);
        if (game.campaign!.fight) return fight();
        break;
      }
    case "relieve":
      {
        const to = (game.view as { to: ProvinceId }).to;
        game.before = game.campaign;
        give((x) => { putAway(x); relieve(x, r, sel!, to); }, false);
        if (game.campaign!.fight) return fight();
        break;
      }
    case "march-here":
      {
        const id = sel!, to = game.spot!;
        give((x) => march(x, r, id, to));
        if (!game.note) { game.view = { at: "army", id, tab: "army" }; game.spot = null; }
        break;
      }
    case "march-in":
      {
        const to = (game.view as { to: ProvinceId }).to;
        give((x) => march(x, r, sel!, to));
        game.view = { at: "army", id: sel!, tab: "army" };
        break;
      }
    case "reinforce":
      {
        const to = (game.view as { to: ProvinceId }).to, id = game.campaign!.cities[to].siege!.army;
        give((x) => reinforce(x, r, sel!, to));
        if (!game.note) game.view = { at: "army", id, tab: "army" };
        break;
      }
    case "besiege":
      {
        const to = (game.view as { to: ProvinceId }).to;
        give((x) => besiege(x, r, sel!, to));
        if (!game.note) {
          game.note = `The siege of ${PROVINCES[to].city} begins. It goes on until you storm the city or march away.`;
          game.view = { at: "army", id: sel!, tab: "army" };
        }
        break;
      }
    case "end": game.fought = null;
      if (wanted !== "end" && loose()) { game.sure = "end"; break; }
      give(endTurn, false); return settled("");
  }
  draw();
}
