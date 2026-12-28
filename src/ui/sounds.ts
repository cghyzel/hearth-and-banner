import type { Battle, Event } from "../core/battle";
import { typeOf, unit } from "../core/battle";
import { COMMANDS, SKILLS } from "../data/units";
import arrows from "../audio/clips/arrows.mp3";
import bow from "../audio/clips/bow.mp3";
import build from "../audio/clips/build.mp3";
import cannon from "../audio/clips/cannon.mp3";
import crossbow from "../audio/clips/crossbow.mp3";
import general from "../audio/clips/general.mp3";
import handgun from "../audio/clips/handgun.mp3";
import heal from "../audio/clips/heal.mp3";
import hook from "../audio/clips/hook.mp3";
import lost from "../audio/clips/lost.mp3";
import march from "../audio/clips/march.mp3";
import order from "../audio/clips/order.mp3";
import sword from "../audio/clips/sword.mp3";
import turn from "../audio/clips/turn.mp3";
import won from "../audio/clips/won.mp3";

const CLIPS = { arrows, bow, build, cannon, crossbow, general, handgun, heal, hook, lost, march, order, sword, turn, won };
export type Clip = keyof typeof CLIPS;
/** R-371: what the campaign map uses. The rest belong to battles. */
export const REALM_CLIPS: Clip[] = ["turn", "march", "build"];
const BATTLE_CLIPS = (Object.keys(CLIPS) as Clip[]).filter((c) => !REALM_CLIPS.includes(c));
/** A sound, and how many seconds after the turn is drawn it starts. */
export type Cue = { clip: Clip; at: number };

/** R-304: what a turn sounds like. The times follow the drawing: shots leave at .26 s and blows land at .52 s, or .1 and .24 when fast. */
export function cues(b: Battle, events: Event[], fast: boolean, fallen: boolean): Cue[] {
  const out: Cue[] = [], word = events.find((e) => e.kind === "word"), said = word?.kind === "word" ? word.text : "";
  const loosed = fast ? 0.1 : 0.26,
    lands = fast ? 0.24 : 0.52,
    add = (clip: Clip, at: number) => { if (!out.some((c) => c.clip === clip)) out.push({ clip, at }); };
  if (Object.values(COMMANDS).some((c) => c.name === said)) add("order", 0);
  for (const e of events) {
    if (e.kind === "heal") add("heal", 0);
    if (e.kind !== "hit" || e.counter || e.shared) continue;
    const t = typeOf(unit(b, e.from));
    if (t.id === "cannon") add("cannon", loosed);
    else if (t.gun) add("handgun", loosed);
    else if (t.skill === "aimed") add("crossbow", loosed);
    else if (t.reach === "ranged") { add("bow", loosed); add("arrows", lands); }
    else if (said === SKILLS.hook.name) add("hook", loosed);
    else add("sword", lands - 0.05);
  }
  if (fallen) add("general", fast ? 0.8 : 1.5);
  return out;
}

export type Player = {
/** Call from a tap: a tablet only lets sound start there. */ wake: () => Promise<void>;
  play: (list: Cue[]) => void;
  hush: () => void;
  close: () => void
};
/** Plays the clips, or does nothing where the browser has no sound. */
export function player(wanted = BATTLE_CLIPS): Player {
  let ctx: AudioContext | null = null, out: GainNode, live: { src: AudioBufferSourceNode; gain: GainNode }[] = [], turn = 0;
  const ready = new Map<Clip, Promise<AudioBuffer | null>>();
  const get = (c: Clip) => {
    let p = ready.get(c);
    if (!p)
      ready.set(c, (p = fetch(CLIPS[c]).then((r) => (r.ok
        ? r.arrayBuffer()
        : Promise.reject(new Error(String(r.status))))).then((d) => ctx!.decodeAudioData(d)).catch(() => {
          ready.delete(c);
          return null;
        })));
    return p;
  };
  async function wake() {
    if (typeof AudioContext === "undefined") return;
    if (!ctx) {
      ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = 0.94;
      const cap = ctx.createDynamicsCompressor();
      cap.threshold.value = -4;
      cap.ratio.value = 20;
      cap.knee.value = 0;
      cap.attack.value = 0.002;
      cap.release.value = 0.12;
      out.connect(cap).connect(ctx.destination);
      for (const c of wanted) void get(c);
    }
    if (ctx.state !== "running" && !document.hidden) await ctx.resume().catch(() => { /* the next tap tries again */ });
  }
  /** The last turn fades as the next begins, so blows never pile up. */
  function hush() {
    turn++; if (!ctx) return; const t = ctx.currentTime;
    for (const { src, gain } of live) { gain.gain.setTargetAtTime(0, t, 0.09); try { src.stop(t + 0.5); } catch { /* already over */ } }
    live = [];
  }
  function play(list: Cue[]) {
    if (!list.length || !ctx || ctx.state !== "running") return;
    hush(); const mine = turn, start = ctx.currentTime;
    for (const { clip, at } of list) void get(clip).then((buf) => {
      // Too late to match what is on screen: better silent than wrong.
      if (!buf || !ctx || mine !== turn || ctx.currentTime > start + at + 0.25) return;
      const src = ctx.createBufferSource(), gain = ctx.createGain();
      src.buffer = buf;
      src.connect(gain).connect(out);
      src.start(Math.max(ctx.currentTime, start + at));
      live.push({ src, gain });
    });
  }
  const seen = () => {
    if (!ctx) return;
    if (document.hidden) void ctx.suspend(); else void ctx.resume().catch(() => { /* the next tap tries again */ });
  };
  document.addEventListener("visibilitychange", seen);
  return {
    wake,
    play,
    hush,
    close: () => {
      document.removeEventListener("visibilitychange", seen);
      hush();
      const old = ctx;
      ctx = null;
      if (old) window.setTimeout(() => void old.close().catch(() => { /* closed already */ }), 600);
    }
  };
}
