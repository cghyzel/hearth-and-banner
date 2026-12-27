import { UNITS, type TypeId, type UnitType } from "../data/units";

/** Printer's colours. Yours are blue and gold, theirs red and bone. Every shape carries an ink line. */
export const INK = "#17141f";
const C = { steel: "#b9c6d3", leather: "#8a5230", wood: "#a4703c", skin: "#f3bd8f", bone: "#fff3d6", gold: "#ffc928", hose: "#4b4560" };
type Dye = { coat: string; trim: string };
const PLAIN: Record<"player" | "enemy", Dye> = { player: { coat: "#2476c4", trim: C.gold }, enemy: { coat: "#dc3a2c", trim: "#f0dcae" } };
/** R-258: in the campaign each realm wears its own colours, on the map and in the field. */
const LIVERY: Record<string, Dye> = { england: { coat: "#d0392c", trim: C.gold }, scotland: { coat: "#2476c4", trim: "#f3ead0" }, anjou: { coat: "#7d43a0", trim: "#f0dcae" }, free: { coat: "#94804a", trim: "#efe3c0" } };
let worn = PLAIN, folk: Record<"player" | "enemy", string> = { player: "", enemy: "" };
export const setColours = (player?: string, enemy?: string) => { folk = { player: player ?? "", enemy: enemy ?? "" }; worn = { player: LIVERY[player ?? ""] ?? PLAIN.player, enemy: LIVERY[enemy ?? ""] ?? PLAIN.enemy }; };
export const dye = (side: "player" | "enemy"): Dye => worn[side];

/** An inked shape. */
const S = (d: string, fill: string, w = 1.7) => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${w}" stroke-linejoin="round"/>`;
/** A hard shadow, no outline. */
const shade = (d: string, o = 0.3) => `<path d="${d}" fill="${INK}" opacity="${o}"/>`;
const ink = (d: string, w = 1.4) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
/** A pole or limb: a coloured line with ink round it. */
const L = (d: string, colour: string, w: number) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w + 2.6}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${colour}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const hand = (x: number, y: number, c = C.skin) => `<circle cx="${x}" cy="${y}" r="2.6" fill="${c}" stroke="${INK}" stroke-width="1.3"/>`;
/** R-409: shoulder, elbow, fist. Upper arm about 9, forearm about 8.5, a little thinner at the wrist. All the ink goes down first, so no line cuts the elbow. */
type Joints = [sx: number, sy: number, ex: number, ey: number, hx: number, hy: number];
type Hold = { far: Joints; near: Joints; at: [number, number, number] };
let mantled = false;
const limb = ([a, b, x, y, h, k]: Joints, colour: string, g = 0.42) => { const l = (q: string, c: string, w: number) => `<path d="${q}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`, d = `M${a} ${b}L${x} ${y}L${h} ${k}`;
  // Plate, and an arm over a mantle, is a piece of its own and keeps its edge all round.
  if (mantled || colour === C.steel) return l(d, INK, 6.8) + l(d, colour, 4.3);
  // Otherwise the sleeve grows out of the coat: ink on the outside of the shoulder, and none across it.
  const m = Math.hypot(x - a, y - b), u = (x - a) / m, v = (y - b) / m, s = v * Math.sign(a) - -u > 0 ? 1 : -1, nx = v * s * 2.8, ny = -u * s * 2.8, r = (n: number) => +n.toFixed(2);
  return l(`M${a} ${b}L${r(a + (x - a) * g)} ${r(b + (y - b) * g)}`, colour, 5.6) + l(`M${r(a + (x - a) * g)} ${r(b + (y - b) * g)}L${x} ${y}L${h} ${k}`, INK, 6.8)
    + l(`${nx * a > 0 ? `M${r(a + Math.sign(a) * 1.4)} ${r(b - 2.42)}A2.8 2.8 0 0 ${a > 0 ? 1 : 0}` : `M${a} ${r(b - 2.8)}L`} ${r(a + nx)} ${r(b + ny)}L${r(x + nx)} ${r(y + ny)}`, INK, 1.25) + l(d, colour, 4.3); };
/** R-143: what people wore. 0 is 1138, 1 is 1432, 2 is 1464. */
let era: 0 | 1 | 2 = 0;
export const setEra = (battle: number) => { era = battle < 3 ? 0 : battle === 3 ? 1 : 2; };
let pose = 0;
/** Whatever swings, thrusts or looses when the company strikes. Each figure holds it a little differently. */
const arm = (s: string, move = "swing") => { const two = move === "loose" || move === "kick", tilt = [0, -7, 6, 4, -5, 8][pose % 6] / (two ? 2 : 1); return `<g transform="rotate(${tilt} 7.8 -8.2)"><g class="arm ${move}">${s}</g></g>`; };
/** R-400: heads are drawn full size and set smaller, on a real neck, so a soldier stands about five heads tall. */
const head = (...p: string[]) => `${S("M-2-15.5H3.8L5.6-9.6Q1-8-4.2-9.6z", C.skin, 1.5)}<g transform="translate(1.2 -13) scale(.74) translate(-1 12)">${p.join("")}</g>`;
/** R-400: how far the body stands above the old one, so the legs can be long. */
const TALL = 5.5, tall = (s: string) => `<g transform="translate(0 ${-TALL})">${s}</g>`;

const RINGS = "#8e9aa8", BRIGHT = "#eef4f8", IRON = "#59606e";
/** Weapons are drawn upright with the leading hand at 0,0, about 28 units to the metre, then turned into place. */
const pole = (from: number, to: number, w = 1.7) => L(`M0 ${from}V${to}`, C.wood, w);
export const weapons = {
  /** An arming sword: broad fullered blade, straight guard, nut-shaped pommel. */
  sword: L("M0-1.6V3", C.leather, 1.7) + S("M-1.6-4.6L-1.2-25Q-.9-28 0-30 .9-28 1.2-25L1.6-4.6z", BRIGHT, 1.3) + ink("M0-6.5V-18", 0.9) + S("M-4-5.2H4v2H-4z", C.steel, 1.2) + S("M-1.9 4.2Q0 2.8 1.9 4.2 1.8 6.2 0 6.2T-1.9 4.2z", C.gold, 1.1),
  spear: pole(25, -29) + S("M-1.3-27L-1-30.4Q-3.6-33.6 0-42 3.6-33.6 1-30.4L1.3-27z", BRIGHT, 1.3) + ink("M0-31V-38", 0.8),
  /** A broad axe: a thin plate flaring from the socket to a long curved edge. */
  axe: pole(17, -28, 1.9) + S("M-2-26.6H2Q5-27 7.6-31 11-25 8.2-18 5.4-21 2-21.4H-2z", BRIGHT, 1.4) + ink("M7-28.4Q8.8-25 7.4-20.6", 0.8) + ink("M2-26.4v5", 0.9),
  /** An English bill: hooked blade, top spike and back spike on one long socket. */
  bill: pole(28, -24) + S("M-1.5-20L-1.9-28.4-6.4-29.6-1.9-31.6-1.4-34 0-44 1.6-34.6 4.6-35.4Q9.6-35.2 10.6-29.8 7-32 5-29.4L4.8-23.4 1.5-20z", BRIGHT, 1.3) + ink("M.4-24V-35", 0.8),
  /** A poleaxe: axe blade, hammer and top spike, with iron strips down the haft. */
  poleaxe: pole(18, -28) + ink("M0-27V-14", 3) + `<path d="M0-27V-14" stroke="${C.steel}" stroke-width="1.2"/>` + S("M1.4-32.6L6.6-36Q9.6-30.4 6.6-24.6L1.4-28.4z", BRIGHT, 1.3) + S("M-1.4-32.4H-5V-33.6H-7.6V-27H-5V-28.4H-1.4z", C.steel, 1.3) + S("M-1.6-34.4L0-45 1.6-34.4z", BRIGHT, 1.2) + S("M-1.9-34.8H1.9V-26H-1.9z", C.steel, 1.2),
};
/** Puts a weapon in the hand at x, y, tipped a degrees to the right. */
const held = (w: keyof typeof weapons, x: number, y: number, a: number, k = 1) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${k})">${weapons[w]}</g>`;
/** The bow at full draw. The string is a part of its own, since it runs behind the head. */
const LINE = -12;
const string = (len: number) => { const a = LINE - len / 2, z = LINE + len / 2; return arm(`<g class="drawn">${ink(`M14 ${a}L-2 ${LINE} 14 ${z}`, 0.9)}</g><g class="slack">${ink(`M14 ${a}V${z}`, 0.9)}</g>`, "loose"); };
/** Hung at the hip, with the feathers showing. */
const QUIVER = S("M-12.8-1.6l-1-4 1.8-.5 1 4z", "#fff", 0.8) + S("M-10.4-2.2l-1-4 1.8-.5 1 4z", "#fff", 0.8) + S("M-14.4-2l5.4-1.6 2.6 12-5 1.6z", C.leather, 1.4);
/** The upper arm that draws the bow goes behind the body; the forearm comes back across it. */
const drawing = (coat: string) => arm(`<g class="let">${L("M-7.8-8.2L-12-12.6", coat, 4.2)}</g>`, "loose");
const bow = (len: number, coat: string) => { const y = LINE, a = y - len / 2, z = y + len / 2;
  return arm(L(`M14 ${a}Q${18 + len / 9} ${y - len / 4} 23 ${y}Q${18 + len / 9} ${y + len / 4} 14 ${z}`, C.wood, 1.8) + `<path d="M14 ${a}l-1.4-2.4M14 ${z}l-1.4 2.4" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>`
    + limb([7.8, -8.2, 15.4, -7.6, 22.5, y + 3.4], coat, 0.28) + hand(22.8, y + 3.4)
    + `<g class="drawn">${L(`M-1.6 ${y}H25.6`, C.bone, 0.9)}${S(`M25 ${y - 1.8}l5 1.8-5 1.8z`, C.steel, 1)}${S(`M1 ${y - .5}l-1.4-1.9h5l1.8 1.9zM1 ${y + .5}l-1.4 1.9h5l1.8-1.9z`, "#fff", 0.7)}</g>`
    + `<g class="let">${L(`M-12-12.6L-2.6 ${y}`, coat, 4.2)}${hand(-2.6, y)}</g>`, "loose"); };
/** Both hands on one haft: at rest, raised, and landing the blow. The shoulders stay where they are; only the elbows, the hands and the haft move. The far arm goes behind the body. */
const wield = (w: keyof typeof weapons, c: string, body: string, k = 1, fist = C.skin) => {
  const jab = w === "spear", rest: Hold = { far: [7.8, -8.2, 16, -5.2, 14.9, -13.6], near: [-7.8, -8.2, -3.7, -1.1, 4.5, 1.2], at: [9.1, -5.4, 35] };
  const poses: Record<string, Hold> = { rest, raised: jab ? rest : { far: [7.8, -8.2, 16.1, -11.7, 9.9, -17.5], near: [-7.8, -8.2, -2.3, -1.1, 6, -3], at: [8, -10.2, 15] },
    lands: jab ? { far: [7.8, -8.2, 12.5, -.5, 19.5, -5.4], near: [-7.8, -8.2, -3.4, -.3, 5, -1.5], at: [12.2, -3.4, 75] } : { far: [7.8, -8.2, 10.3, .4, 17.8, -3.6], near: [-7.8, -8.2, -5.4, .5, 3, -1], at: [10.4, -2.3, 80] } };
  const each = (f: (h: Hold) => string) => `<g class="arm two">${Object.entries(poses).map(([n, h]) => `<g class="${n}">${f(h)}</g>`).join("")}</g>`, fistAt = (j: Joints) => hand(j[4], j[5], fist);
  return each((h) => limb(h.far, c)) + body + each((h) => held(w, ...h.at, k) + limb(h.near, c) + fistAt(h.far) + fistAt(h.near)); };
/** Stock at the shoulder, seen a little from the front so the bow across it reads as a bow. */
const crossbow = (coat: string) => arm(`<g transform="translate(4 0)">${L("M11-22Q18.6-19 18.6-12T13-2", C.leather, 2.3)}<g class="drawn">${ink("M4-13.6L12-3.4", 0.9)}</g><g class="slack">${ink("M11-22L13-2", 0.9)}</g></g>` + limb([7.8, -8.2, 13, -2, 17.5, -9.2], coat) + L("M1-10L-4-5.4", IRON, 1) + S("M-9-14.4L24-13.4V-10.4L10-9.8-9-8.6z", C.wood, 1.4)
  + `<g transform="translate(4 0)"><g class="drawn">${ink("M11-22L4-13.6", 0.9)}${era ? L("M5-14H14.5", C.bone, 0.8) + S("M13.6-15.8l5 1.8-5 1.8z", C.steel, 1) : L("M5-14H19", C.bone, 0.8) + S("M18-15.8l5 1.8-5 1.8z", C.steel, 1)}</g>${era ? ink("M20-13.6h3.4v3.4H20", 1.6) : ""}</g>` + L("M-7.8-8.2L-7-.6 0-7.6", coat, 4.2) + hand(17.5, -9.2) + hand(0, -7.6), "kick");
/** A short iron tube strapped to a long stock clamped under the arm; the other hand holds it up, with the match lit at the touch-hole. */
const handgun = (coat: string) => arm(limb([7.8, -8.2, 9.2, .2, 16, -4.4], coat) + `<g transform="translate(4 2)">` + L("M-17 3L9-7.4", C.wood, 2.8) + `<g transform="translate(7 -7) rotate(-21)">${S("M-1-2.4H10V2.4H-1z", IRON, 1.5)}${S("M9-3.2h3v6.4h-3z", IRON, 1.4)}${shade("M-1 0H11V2.4H-1z", 0.35)}${ink("M3-2.4v4.8", 1.3)}</g></g>` + limb([-7.8, -8.2, -9, 0.3, -1, -0.2], coat) + hand(-1, -0.2) + `${L("M12-7.8q-.6-3.4 2.4-3.6", C.bone, 0.8)}<circle cx="14.6" cy="-11.4" r="1.8" fill="#ff7a2f" stroke="${INK}" stroke-width=".8"/>` + hand(16, -4.4), "kick");
/** The far arm holds a weapon out; the near one is behind the shield, so only its shoulder shows. */
const near = (c: string) => limb([-7.8, -8.2, -11.5, -1.5, -10, 1], c);
const sword = (c: string) => arm(limb([7.8, -8.2, 11, -1, 18.5, -6], c) + held("sword", 18.5, -6, 25) + hand(18.5, -6)) + near(c);
const spearArm = (c: string, k = 1) => arm(limb([7.8, -8.2, 11.5, -1, 17.5, -7.5], c) + held("spear", 17.5, -7.5, 17, k) + hand(17.5, -7.5), "thrust") + near(c);
/** A plain ash lance with a small leaf head and a pennon; later ones have a hand guard. */
/** Couched under the arm in front when there is no shield, and behind the body when there is. */
const lance = (d: Dye) => L("M-17 7L43-20", "#ead9b0", era ? 2.2 : 1.6) + S("M30-16.6L37-19.4 36-10 31.6-11.4 27-6.4z", d.trim, 1.3) + `<g transform="translate(42 -19.6) rotate(66)">${S("M-1.2 1L-1-2Q-3-4.6 0-11 3-4.6 1-2L1.2 1z", BRIGHT, 1.2)}</g>` + (era ? `<g transform="translate(5.5 -3.1) rotate(-24) scale(.75)">${S("M-2-5.6Q2-3.8 5.4-1.6V1.6Q2 3.8-2 5.6z", C.steel, 1.3)}</g>` : "");

/** Hips, thigh, knee, calf and ankle, with the weight on the back leg. Feet stand at 21.5, which `tall` brings to the ground. */
const legs = (c = C.hose) => S("M-6 3Q-9 8-8.2 12.4-10.6 15.6-9.4 19.6H-5.6Q-4.6 15.6-4 12.6-1 8.6 .6 4z", c) + shade("M-6 3Q-9 8-8.2 12.4-10.6 15.6-9.4 19.6H-7.8Q-7.4 14-5.8 11-4.4 7-3.6 3.6z") + ink("M-7.6 12.8q1.6 1 3.2 0", 0.9)
  + S("M-.8 4Q1.4 9 3.8 12.4 3.2 16 5.4 19.6H9.2Q10.2 15.2 8.2 11.8 8.8 7 6 3z", c) + ink("M4.2 12.6q1.8 .8 3.8-.4", 0.9) + S("M-10 18.4H-5.2L-4.8 21.6H-12Q-12 19.6-10 18.4z", C.leather, 1.5) + S("M5 18.4H9.6L13.6 20.2V21.6H5z", C.leather, 1.5);
/** Broad at the shoulder, belted in at the waist, with a short hem. Half-widths, so that builds can differ. */
type Build = { sh: number; waist: number };
const MAN: Build = { sh: 10.4, waist: 6.8 }, WOMAN: Build = { sh: 9.4, waist: 6.3 }, THICK: Build = { sh: 10.4, waist: 7.7 }, BOWMAN: Build = { sh: 10.8, waist: 6.6 };
const BUILD: Partial<Record<TypeId, Build>> = { aldith: WOMAN, hild: WOMAN, maud: WOMAN, mabel: WOMAN, matilda: WOMAN, espec: THICK, gloucester: THICK, archers: BOWMAN, longbowmen: BOWMAN };
const belt = (c = C.leather, w = 6.8) => L(`M${.4 - w} 1.6Q0 2.8 ${w - .4} 1.6`, c, 1.4);
const trunk = (c: string, { sh, waist: w }: Build, hem: number, low: number) => S(`M${-sh}-8.6Q${.6 - sh}-12.6-4-13.6H4Q${sh - .6}-12.6 ${sh}-8.6L${w} 1.6 ${hem} ${low}Q0 ${low + 2.2} ${-hem} ${low}L${-w} 1.6z`, c)
  + shade(`M${-sh}-8.6Q${.6 - sh}-12.6-4-13.6H-3.4L${2.6 - sh}-7 ${2.6 - w} 1.6 ${3 - hem} ${low + 1.4}L${-hem} ${low}L${-w} 1.6z`);
const torso = (c: string, b = MAN) => trunk(c, b, b.waist + 1.4, 7.2) + belt(C.leather, b.waist);
const cape = (c: string) => S("M-7-13Q-13-5-15 16q5 2.6 8 1 4-4 7-2L5-12z", c) + shade("M-9-7q-5 9-6 23l4 1q0-12 5-20z", 0.28);
const face = (skin = C.skin, nasal = false) => `<path d="M-5.8-21Q-5.8-28 1-28T7.8-21L7.2-15.6 4.2-11.8H-1L-4.8-15.2z" fill="${skin}" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>` + ink(nasal ? "M.2-22l3 1.2" : "M.2-22l3 1.2M8-22l-2.4 1.2", 1.3) + `<circle cx="${nasal ? 1.8 : 2.4}" cy="-19.4" r="1" fill="${INK}"/>${nasal ? "" : `<circle cx="6" cy="-19.4" r="1" fill="${INK}"/>`}` + ink("M2.4-15.2h3", 1.1);
const helm = S("M-7-19Q-8-32 1-33.5 10-32 9.4-19L6-21.2Q-1-23-7-19z", C.steel) + S("M3.8-22.4H5.5V-16H3.8z", C.steel, 1.1) + shade("M-7-19Q-8-32 1-33.5-3-29-3-21.6q-2 .8-4 2.6z") + ink("M3.6-30.6q2.6 1.6 3 5", 1);
const kettle = S("M-5-23Q-5-33 1-33t6 10z", C.steel) + S("M-11-22Q1-28 13-22 1-17.5-11-22z", C.steel) + shade("M-5-24q0-8 4-9-1 4-1 8.4z");
const hood = (c: string) => S("M-7-13Q-12-31 1-32.5 12-31 8.6-19 8-26 1.6-26-4.4-26-4.4-12z", c) + shade("M-7-13Q-11-29-2-32q-4 5-3.4 12l.6 7z");
const beard = (c: string) => S("M-5.4-18.6Q-5-8 2.4-7.6 8.4-8.4 7.6-18l-2.6 2.4h-4z", c, 1.4) + ink("M2-14.6h3", 1.2);
const mop = (c: string) => S("M-7-17Q-10-30 1-30 11-30 8.6-20 5-25-1-24q-3 2-3 7z", c, 1.5);
/** 1138: round at the top, a long point to the shin. No crosses: both sides would look like crusaders. */
const kite = (d: Dye, x = 0) => `<g transform="translate(${x - 6} 3.5) scale(.88 .92)">${S("M-15-6Q-14-15-6-15T3-6Q2 6-6 17-14 6-15-6z", d.trim, 1.9)}<path d="M-14.4-2q4-5 8.4-1t8.4-1v5q-4 4-8.4 0t-7.8 1z" fill="${d.coat}"/><circle cx="-6" cy="-6" r="2.4" fill="${C.steel}" stroke="${INK}" stroke-width="1.3"/>${shade("M-15-6Q-14-15-6-15-11-6-6 17-14 6-15-6z", 0.2)}</g>`;
const mailHood = S("M-7-11Q-10-32 1-32.5 12-32 9.5-11 5-8 1-8.4-4-8-7-11zM-4.6-19q0 7 5.6 7t5.6-7-5.6-7-5.6 7z", "#8e9aa8", 1.5).replace("<path", '<path fill-rule="evenodd"');
/** 1432: a pointed bascinet with mail to the shoulders. */
const bascinet = S("M-9-9Q-9-19-7-22L9-22Q11-14 11-9 1-4-9-9z", "#8e9aa8", 1.6) + face() + S("M-7.4-19Q-8-32-1-38 9-31 9.6-19L7.4-23Q1-27-4-23.6L-5-15z", C.steel) + shade("M-7.4-19Q-8-32-1-38-4-30-4-23.6L-5-15z") + ink("M2-34q4 3 5 8", 1);
/** 1464: a sallet, a smooth bowl with a tail and one slit. */
const sallet = S("M-6-15.4Q-9.6-9-9.6-4.6 1 .6 11.6-4.6 11.6-9 8-15.4z", "#8e9aa8", 1.6) + face() + S("M-15-14Q-8-18-7.6-24-7-33 1.4-33 10-32.6 10.4-20L9-17-3-17.6Q-9-12-15-14z", C.steel) + shade("M-15-14Q-8-18-7.6-24-7-33 0-33-5-28-4-18-9-12-15-14z") + ink("M1-22h9", 2.2) + ink("M3-30.6q3 1.4 4 4", 1);
const plate = () => (era === 1 ? bascinet : sallet);

const HERO: Partial<Record<TypeId, TypeId>> = { aldith: "menatarms", hild: "archers", duncan: "axemen", maud: "handgunners", wymond: "knights", voss: "knights", ...Object.fromEntries(Object.values(UNITS).filter((u) => u.household).map((u) => [u.id, ({ shields: "menatarms", light: "knights", knights: "knights", bows: "archers", crossbows: "crossbows", axes: "axemen", spears: "spearmen" } as Record<string, TypeId>)[u.household!]])) };
/** R-344: how each real general looks. Nobody painted them, so all of it is ours. */
const DRESS: Partial<Record<TypeId, { cloak: string; hair: string; beard?: string; band?: string; skin?: string }>> = {
  espec: { cloak: "#33465e", hair: "#2e2a33", beard: "#2e2a33" }, aumale: { cloak: "#7a3b52", hair: "#9a6a35" }, ypres: { cloak: "#c79a2b", hair: "#a87a3c", beard: "#a87a3c" }, henry: { cloak: "#2b6cb5", hair: "#e0b04a", band: C.gold },
  fitzduncan: { cloak: "#4f7a4a", hair: "#a5482a", beard: "#a5482a" }, somerled: { cloak: "#2f6f78", hair: "#d9a94a", beard: "#d9a94a" }, gloucester: { cloak: "#8f2f3f", hair: "#7d746d", beard: "#7d746d", band: C.gold }, baldwin: { cloak: "#a4703c", hair: "#6d4326", beard: "#6d4326" },
  miles: { cloak: "#3c4a63", hair: "#3b2f2a", beard: "#3b2f2a" }, ranulf: { cloak: "#4a4658", hair: "#2b2737" }, cadwaladr: { cloak: "#3f6b4c", hair: "#2e2a33", beard: "#2e2a33", band: C.gold }, strongbow: { cloak: "#7b3f98", hair: "#c4632a" },
};
const bare = (t: TypeId) => { const g = DRESS[t]!; return head(face(g.skin), mop(g.hair), g.beard ? beard(g.beard) : "", g.band ? L("M-6-26Q1-29 8-26", g.band, 1.5) : ""); };

/** R-266: what each people wears, in the 1100s. Nobody has kilts or tartan yet. */
const HAIR = ["#6d4326", "#b5522a", "#3b2f2a", "#8e4a1f", "#c98a3a", "#54362a"];
const bareLegs = () => legs(C.skin), skirt = (c: string) => S("M-6.8 1.6Q0 3.4 6.8 1.6L9.2 9.6Q0 12-9.2 9.6z", c) + ink("M-3 4L-4 10M2.6 4L3.6 10", 0.9) + belt();
const padded = (c: string) => trunk(c, { sh: 10.4, waist: 7.3 }, 8.8, 8.8) + ink("M-5.4-11.4L-3.4 1.6-4.4 9M5.4-11.4L3.4 1.6 4.4 9", 0.9) + belt(C.leather, 7.3);
const mail = (b = MAN) => trunk("#8e9aa8", b, b.waist + 2, 9) + ink("M-7-6.6q2.3 2 4.6 0t4.6 0 4.6 0M-7 6.2q2.4 1.8 4.8 0t4.8 0 4.8 0", 1);
const round = (face: string, rim: string, r = 9) => `<circle cx="-9" cy="1" r="${r * .92}" fill="${face}" stroke="${INK}" stroke-width="1.9"/><circle cx="-9" cy="1" r="${r * 0.57}" fill="none" stroke="${rim}" stroke-width="1.8"/><circle cx="-9" cy="1" r="2.4" fill="${C.steel}" stroke="${INK}" stroke-width="1.3"/>`;
const cap = (c: string) => S("M-7.4-20Q-8-31 1-31.4t8.4 11.4Q1-24.6-7.4-20z", c);
const cloak = (c: string) => cape(c) + "", pin = `<circle cx="7" cy="-7.6" r="2" fill="${C.gold}" stroke="${INK}" stroke-width="1.1"/>`;
function native(type: TypeId, d: Dye, who: string): string | null {
  const h = HAIR[pose % HAIR.length], red = HAIR[[1, 0, 3, 4, 1, 2][pose % 6]], dark = ["#2e2a33", "#3b2f2a", "#2e2a33", "#54362a", "#2e2a33", "#3b2f2a"][pose % 6];
  if (who === "england") switch (type) {
    case "menatarms": return legs("#8e9aa8") + mail() + belt() + head(face(C.skin, true), mailHood, helm) + sword(RINGS) + kite({ coat: d.trim, trim: d.coat });
    case "spearmen": return legs() + torso(d.coat) + head(face(C.skin, true), helm) + spearArm(d.coat) + `<g transform="translate(-1 1) scale(.94)">${kite(d)}</g>`;
    case "axemen": return wield("axe", d.coat, legs() + padded(d.coat) + head(face(C.skin, true), helm, beard(h)));
    default: return null;
  }
  if (who === "scotland") switch (type) {
    case "menatarms": return cloak(d.trim) + legs() + torso(d.coat) + skirt(d.coat) + head(face(C.skin, true), helm, beard(red)) + sword(d.coat) + kite(d);
    case "spearmen": return bareLegs() + torso("#ead9ae") + skirt("#ead9ae") + S("M-10-10Q1-18 10-10L4-4Q-4-4-10-10z", d.coat, 1.5) + pin + head(face(), mop(red), pose % 2 ? "" : beard(red)) + spearArm("#ead9ae") + round(d.coat, d.trim, 7.4);
    case "axemen": return wield("axe", "#ead9ae", cloak(d.coat) + bareLegs() + torso("#ead9ae") + skirt("#ead9ae") + S("M-10-10Q1-18 10-10L4-5Q-4-5-10-10z", d.coat, 1.5) + pin + head(face(), mop(red), beard(red)), 1.06);
    case "archers": return cloak(d.coat) + drawing("#ead9ae") + bareLegs() + torso("#ead9ae") + skirt("#ead9ae") + string(33) + head(face(), mop(red)) + bow(33, "#ead9ae");
    case "crossbows": return bareLegs() + torso(d.coat) + skirt(d.coat) + head(face(), cap(C.leather), beard(red)) + crossbow(d.coat);
    default: return null;
  }
  if (who === "anjou") switch (type) {
    case "menatarms": return legs("#3a3548") + padded(d.trim) + S("M-9.6-10.8l4-2.2L7 1 5.6 3.2z", d.coat, 1.4) + head(face(), mailHood, cap(C.steel)) + sword(d.trim) + kite({ coat: d.trim, trim: d.coat });
    case "spearmen": return cloak("#4b6b45") + bareLegs() + torso(d.coat) + skirt(d.coat) + head(face(), mop(dark)) + spearArm(d.coat) + round("#b9854c", d.trim, 7.8);
    case "axemen": return wield("axe", d.trim, legs("#3a3548") + padded(d.trim) + S("M-9.6-10.8l4-2.2L7 1 5.6 3.2z", d.coat, 1.4) + head(face(), mailHood, cap(C.steel)));
    case "archers": return QUIVER + drawing(d.coat) + bareLegs() + torso(d.coat) + skirt(d.coat) + string(50) + head(face(), mop(dark)) + bow(50, d.coat);
    case "crossbows": return legs("#3a3548") + padded(d.coat) + head(face(C.skin, true), mailHood, helm) + crossbow(d.coat);
    default: return null;
  }
  if (who === "free" || who === "town") { const shirt = ["#b89c6a", "#8f9a5e", "#a87f5a", "#9a8f7c", "#b08a4a", "#7f8a6a"][pose % 6]; switch (type) {
    case "menatarms": return legs() + padded(shirt) + head(face(), cap(C.steel), pose % 2 ? beard(h) : "") + sword(shirt) + round("#b9854c", d.coat, 10);
    case "spearmen": return legs() + torso(shirt) + head(face(), pose % 2 ? hood(d.coat) : cap(C.leather), pose % 3 ? "" : beard(h)) + spearArm(shirt) + round("#b9854c", "#7c5630", 8);
    case "axemen": return wield("axe", shirt, legs() + torso(shirt) + head(face(), cap(C.leather), beard(h)), .94);
    case "archers": return drawing(shirt) + legs() + torso(shirt) + string(36) + head(face(), pose % 2 ? hood(d.coat) : mop(h)) + bow(36, shirt);
    default: return null;
  } }
  return null;
}
function foot(type: TypeId, d: Dye, who = ""): string {
  mantled = type === "duncan" || type === "fergus" || (!era && who === "scotland" && (type === "spearmen" || type === "axemen"));
  const own = era ? null : native(type, d, who);
  if (own) return own;
  const man = legs(era && type === "menatarms" ? C.steel : C.hose) + torso(d.coat, BUILD[type]), g = DRESS[type];
  if (g) { const like = HERO[type], all = cape(g.cloak) + (like === "archers" ? drawing(d.coat) : "") + legs() + (like === "menatarms" ? mail(BUILD[type]) + belt(C.leather, BUILD[type]?.waist) : torso(d.coat, BUILD[type])) + (like === "archers" ? string(44) : "") + bare(type);
    return all + (like === "menatarms" ? sword(RINGS) + `<g transform="translate(-1 0) scale(1.08)">${kite(d)}</g>` : like === "archers" ? bow(44, d.coat) : like === "crossbows" ? crossbow(d.coat) : spearArm(d.coat, .86) + round(d.trim, d.coat, 9.6)); }
  switch (type) {
    case "menatarms": return era ? wield("poleaxe", C.steel, man + head(plate()), .94, C.steel) : man + head(face(C.skin, true), helm) + sword(d.coat) + kite(d);
    case "aldith": return cape(d.trim) + man + head(face("#f0b98c"), S("M-7-10Q-13-31 1-34 14-31 9-10L6-14Q9-27 1-27.4-6-27-4-13z", C.bone), L("M-5.6-27Q1-31 8-27", C.gold, 1.5)) + sword(d.coat) + `<g transform="translate(-1 0) scale(1.08)">${kite(d)}</g>`;
    case "spearmen":
      return era ? wield("spear", d.coat, man + S("M-5.2-10.8H5.2L4.4 1.6 5.8 7.6Q0 9.2-5.8 7.6L-4.4 1.6z", d.trim, 1.4) + belt() + head(face(), kettle), .96, C.skin) : man + head(face(C.skin, true), helm) + spearArm(d.coat) + `<circle cx="-9" cy="1" r="8.2" fill="${d.trim}" stroke="${INK}" stroke-width="1.9"/><circle cx="-9" cy="1" r="2.8" fill="${C.steel}" stroke="${INK}" stroke-width="1.4"/>` + ink("M-15 3q1 4.6 5.4 5.4", 1.2);
    case "axemen": case "duncan": case "fergus": { const red = type !== "axemen"; return wield("axe", d.coat, (red ? cape("#4f7a4a") : "") + man + (red ? S("M-10-10Q1-18 10-10 2-3-10-4z", "#4f7a4a") + `<circle cx="7.4" cy="-7.4" r="2.2" fill="${C.gold}" stroke="${INK}" stroke-width="1.2"/>` : "") + (red ? head(face(), mop("#e8591c"), beard("#e8591c")) : head(face(), S("M-7-20Q-8-31 1-31t8 11Q1-25-7-20z", C.leather), beard("#6d4326"))), red ? 1.06 : 1); }
    case "archers": return QUIVER + drawing(d.coat) + man + string(38) + head(face(), hood(d.trim)) + bow(38, d.coat);
    case "hild": return cape(d.coat) + S("M-6-15q-8 6-6 18l4-1q-1-9 5-14z", C.gold, 1.4) + drawing(d.coat) + man + string(42) + head(face("#f7c79c"), mop(C.gold)) + bow(42, d.coat);
    case "billmen": return wield("bill", d.coat, man + S("M-5.2-10.8H5.2L4.4 1.6 5.8 7.6Q0 9.2-5.8 7.6L-4.4 1.6z", d.trim, 1.4) + belt() + head(face(), kettle), .92);
    case "longbowmen": return drawing(d.coat) + man + S("M-5.2-10.8H5.2L4.4 1.6 5.8 7.6Q0 9.2-5.8 7.6L-4.4 1.6z", d.trim, 1.4) + belt() + string(52) + head(face(), kettle) + bow(52, d.coat);
    case "handgunners": case "maud": return (type === "maud" ? cape("#8a4b2c") : "") + man + (type === "maud" ? head(face("#d99a6c"), S("M-7-13Q-11-32 1-33.6 12-32 9-20 6-27.4 1-27.4-5-27-4.4-13z", C.bone), ink("M-4-30q5-2 9 0", 1)) : head(face(), hood(d.trim))) + handgun(d.coat);
    case "mabel": return cape("#5b3a78") + man + S("M-7-12Q1-17 9-12L8-7Q1-10-6-7z", C.gold, 1.4) + head(face("#e3a981"), S("M-7-13Q-11-32 1-33 12-32 9-19 6-26 1-26.4-5-26-4.4-13z", "#5a2d1c"), L("M-6-26Q1-30 8-26", C.steel, 1.6)) + crossbow(d.coat);
    case "matilda": return cape("#c8382c") + man + head(face("#f0c39c"), S("M-7-10Q-13-31 1-34 14-31 9-10L6-14Q9-27 1-27.4-6-27-4-13z", C.bone), L("M-5.6-27Q1-31 8-27", C.gold, 2)) + crossbow(d.coat);
    case "crossbows": return man + head(face(C.skin, !era), era ? kettle : helm) + crossbow(d.coat);
    default: return S("M-8.4-9Q-8-13 0-13.4T8.4-9L6.8 1.6 9.6 21.6H-9.6L-6.8 1.6z", C.bone) + shade("M-8.6-9Q-8-13-3-13.2L-5 1.8-5.6 21.6H-9.6L-7 1.8z", 0.2) + S("M-2.6-12h5.2l.8 33.6h-6.8z", d.trim, 1.3) + belt() + head(face(), S("M-7-19Q-9-30 1-30t8 11q-3-5-8-5t-8 5z", C.leather, 1.5)) + arm(limb([6.6, -8.2, 9.5, -1, 15, -7], C.bone) + L("M15 15V-32", C.wood, 1.8) + L("M9-26h12", C.gold, 2) + L("M15-34v14", C.gold, 2) + hand(15, -7), "thrust") + limb([-6.6, -8.2, -6.5, -.5, 1, -3.5], C.bone) + hand(1, -3.5);
  }
}
/** One big wheel on the axle, and a timber trail to the ground. */
const cannon = (d: Dye) => `<g transform="translate(-27 -5.5)">${legs() + torso(d.coat) + head(face(), kettle) + limb([-7.8, -8.2, -13, -1.5, -6, 2], d.coat) + hand(-6, 2) + arm(limb([7.8, -8.2, 14.5, -3, 13.5, -11], d.coat) + `<g transform="translate(1.5 0)">` + L("M9 4L15-26", C.wood, 1.7) + S("M12.6-31l2.6 5 3.4-4.6-1.6 7h-3.4z", IRON, 1.2) + `<circle cx="17.8" cy="-32" r="1.7" fill="#ff7a2f" stroke="${INK}" stroke-width="1"/>` + "</g>" + hand(13.5, -11), "light")}</g>`
  + `<g class="arm recoil">${S("M-20 14L8-8l10 4-6 8-28 15z", C.wood)}${shade("M-16 19L12 4l6-8-3-1-9 7-24 14z", 0.28)}${`<g transform="translate(13 -15) rotate(-12)">${S("M-24 3H20V8.4H-24z", C.wood, 1.8)}${S("M-20-3.8H-7V3.8H-20z", IRON, 1.8)}${S("M-8-6H28V6H-8z", IRON, 2)}${shade("M-20 .6H-8V1.4H28V6H-8V3.8H-20z", 0.35)}${S("M27-7.2h3.4v14.4H27z", IRON, 1.7)}${ink("M-1-6V6M6-6V6M13-6V6M20-6V6M-14-3.8V3.8", 1.5)}${L("M-4-6.6V8.6M17-6.6V8.6", "#c9a86a", 1.6)}</g>`}</g>`
  + `<circle cx="13" cy="5" r="13" fill="${C.wood}" stroke="${INK}" stroke-width="2.4"/><circle cx="13" cy="5" r="8.6" fill="#ead9b0" stroke="${INK}" stroke-width="1.6"/>${ink("M13-4v18M4 5h18M6.6-1.4l12.8 12.8M19.4-1.4L6.6 11.4", 2)}<circle cx="13" cy="5" r="3" fill="${C.steel}" stroke="${INK}" stroke-width="1.5"/>`;

function horse(type: TypeId, d: Dye, coat: string, who = ""): string {
  const boss = type === "voss" || type === "ranulf", light = !era && type === "knights" && (who === "scotland" || who === "free"), iron = era ? C.steel : RINGS, open = !!era || type === "wymond", sleeve = light ? d.coat : iron, fist = era ? C.steel : C.skin;
  const plume = era ? S("M-1-33q-11-8-18 1 8 0 14 5z", d.coat, 1.5) : "";
  const rider = DRESS[type] ? bare(type) : type === "wymond" ? head(face(), mop("#8e4a1f"), beard("#8e4a1f")) : era ? head(plate(), boss ? plume : "") : light ? head(face(C.skin, who !== "free"), who === "free" ? cap(C.leather) : helm, beard(HAIR[(pose + 1) % 6])) : head(face(C.skin, true), mailHood, helm);
  return S("M-13 0l-11 9 3 4L-4 3z", coat) + S("M9 0l14 5-1 5L5 4z", coat) + shade("M-13 0l-11 9 3 4L-4 3zM9 0l14 5-1 5L5 4z", 0.35)
    + S("M-19-10q-10 1-10 13 6-2 11-8z", INK, 1)
    + S("M-20-4Q-20-13-8-13H8Q13-14 17-24L19-30 22-25Q30-22 32-14L28-11.6 22-14Q20-4 14 0L20 13h-6L7 3H-8L-15 14h-6L-17 1Q-20 0-20-4z", coat, 1.9)
    + S("M17-25Q9-20 7-12L13-14Q16-18 18-24z", INK, 1) + `<circle cx="24" cy="-19" r="1.2" fill="${INK}"/>` + L("M28-14Q18-9 8-11", C.leather, 1)
    + S("M-17-12q-3-7 0-12l3.4 1q-1.4 5 .6 11zM5-12q1.6-4 .6-8l3.4-1.4q2 5 .6 9.4z", C.leather, 1.5)
    + S("M-13-13H8l3 15q-13 6-26 0z", d.trim, 1.7) + shade("M-13-13h5L-9 4q-4-.6-6-2z", 0.25) + S("M-3-10l5 6-5 6-5-6z", d.coat, 1.3)
    + `<g transform="translate(-3 -13)">${HERO[type] ? cape(d.coat) : ""}${open ? limb([7.8, -8.2, 9.5, -1, 14.5, 1.5], sleeve) + hand(14.5, 1.5, fist) : arm(lance(d), "couch")}${light || era ? torso(d.coat) : mail()}${S("M0 2l7 8 -3 5 5 1 3-6L8 0z", light ? C.hose : iron, 1.4)}${rider}`
    + (open ? arm(`<g transform="translate(-2 -3.4)">${lance(d)}</g>` + limb([-7.8, -8.2, -9, -1, -1.2, -5.3], sleeve) + hand(-1.2, -5.3, fist), "couch") : arm(limb([7.8, -8.2, 11, -1, 16.5, -8], sleeve) + hand(16.5, -8), "couch") + near(sleeve) + (light ? round(who === "free" ? "#b9854c" : d.trim, d.coat, 7.4) : `<g transform="translate(3 2) scale(.9)">${kite(who === "anjou" ? { coat: d.trim, trim: d.coat } : d)}</g>`)) + "</g>";
}

const RIDERS: TypeId[] = ["knights", ...Object.keys(HERO).filter((t) => HERO[t as TypeId] === "knights") as TypeId[]];
/** Where each figure stands: x, y, size. The first is the last to fall. */
const FOOT = [[64, 58, 1.02], [24, 58, 1.02], [104, 58, 1.02], [44, 42, .8], [84, 42, .8], [122, 42, .8]];
const HORSE = [[50, 58, .95], [104, 58, .95], [30, 41, .74], [82, 41, .74]];
const LED = [[62, 57, 1.3], [22, 58, .9], [106, 58, .9], [38, 42, .76], [92, 42, .76]];
const LED_HORSE = [[60, 58, 1.18], [104, 42, .74], [24, 42, .74]];
/** Bows need room for their arrows. */
const BOWS = [[46, 58, 1.02], [98, 58, 1.02], [22, 42, .8], [70, 42, .8], [118, 42, .8]], LED_BOWS = [[62, 57, 1.3], [16, 58, .9], [114, 58, .9], [38, 42, .76], [92, 42, .76]];
const GUNS = [[52, 58, 1.02], [106, 44, .74]];

/** One company: figures thin out as troops are lost, and a general stands in front of theirs. */
export function company(type: TypeId, side: "player" | "enemy", troops: number, max: number, general: boolean, was = troops, people?: string | null): string {
  const who = people ?? folk[side];
  const riders = RIDERS.includes(type), led = general && !!HERO[type];
  const spots = type === "cannon" ? GUNS : riders ? (led ? LED_HORSE : HORSE) : ["archers", "longbowmen"].includes(led ? HERO[type]! : type) ? (led ? LED_BOWS : BOWS) : led ? LED : FOOT;
  const many = (t: number) => Math.max(1, Math.ceil(t / max * spots.length)), n = many(troops), d = dye(side);
  const one = ([x, y, s]: number[], i: number) => {
    const t = led && i ? HERO[type]! : type;
    pose = led && !i ? 0 : i;
    return `<g${i >= n ? ` class="down"` : ""} transform="translate(${x} ${y}) scale(${side === "enemy" ? -s : s} ${s})"><ellipse cx="0" cy="16" rx="${riders ? 23 : 13}" ry="3.4" fill="${INK}" opacity=".3"/><g class="fig" style="--f:${i}">${t === "cannon" ? cannon(d) : riders ? horse(t, d, i % 2 ? "#a4643a" : i ? "#6f6a7c" : ["voss", "ranulf"].includes(type) ? "#4c4757" : "#c8823f", who) : tall(foot(t, d, who))}</g></g>`;
  };
  const banner = general ? `<g class="flag">${L("M88 60V4", C.wood, 1.8)}${S("M89 4Q100 0 108 5t18-1l-7 7 7 8q-10 4-18 0t-19 1z", d.trim, 1.8)}${S("M95 7.6h9v7h-9z", d.coat, 1.2)}</g>` : "";
  return `<svg viewBox="0 0 136 78" aria-hidden="true" class="company">${banner}${spots.slice(0, Math.max(n, many(was))).map((s, i) => [s, one(s, i)] as const).sort((a, b) => a[0][1] - b[0][1] || a[0][2] - b[0][2]).map((x) => x[1]).join("")}</svg>`;
}

type Look = { skin: string; cloth: string; sky: string; jaw?: "soft" | "broad"; back?: string; hair: string; brow: string; mouth: string; extra: string; mail?: boolean };
const RED = "#e2541b", GOLD = "#ffcf3a", BROWN = "#8e4a1f";
const LOOKS: Partial<Record<TypeId, Look>> = {
  aldith: { skin: "#f2bd92", cloth: "#2476c4", sky: "#ffc928", jaw: "soft", brow: "M42 50l15 1-1 3-13-.6zM78 50l-13 1 1 3 11-.6z", mouth: "M52 79q8 2 15-1",
    back: S("M22 122Q14 20 60 16q46 4 38 106l-16 6H36z", "#fff3d6", 3), hair: S("M30 78Q24 22 60 20q36 2 30 58l-8-6Q88 38 60 36 32 38 38 72z", "#fff3d6", 3) + shade("M82 72Q88 38 60 36q30-4 30 42z", 0.18),
    extra: S("M36 84q24 26 48 0l6 22q-30 20-60 0z", "#fff3d6", 3) + ink("M46 98q12 8 26 1M42 106q16 9 34 2", 1.8) + S("M32 42Q60 26 88 42l-1 7Q60 34 33 49z", "#ffc928", 2.4) + S("M60 31l5 6-5 6-5-6z", "#dc3a2c", 2) },
  wymond: { skin: "#eaa877", cloth: "#5a9a3c", sky: "#7fd0ec", brow: "M40 51l16-5 1 4-15 4zM80 52l-14-2v-3l14 1z", mouth: "",
    hair: S("M34 60Q22 20 58 18q36-2 29 38l-4 2q-2-12-9-18-8 6-20 2 4 4 0 5-10-1-14 5z", BROWN, 3) + ink("M44 28q14-6 28 1M40 36q6-6 12-7", 1.8),
    extra: S("M37 62q0 34 24 42 23-8 22-42l-4 6q-8 4-18 2-12 2-20-2z", BROWN, 3) + S("M49 77q11 8 22-1-2 9-11 9-8 0-11-8z", "#fff", 2) + ink("M45 88l4 7M55 93l2 6M67 92l-1 6M76 86l-4 6", 1.8) + ink("M74 56l5 10M73 61l4-2M75 65l4-2", 1.8) },
  hild: { skin: "#f8cba2", cloth: "#8b3f78", sky: "#8fd3a4", jaw: "soft", brow: "M42 49l15 3-1 3-14-3zM79 49l-14 3 1 3 13-3z", mouth: "M52 80l14-2",
    back: S("M20 126L8 50l7-2 16 74z", "#8a5230", 2.6) + S("M9 50L2 34l8 3 3-7 5 17z", "#fff3d6", 2) + S("M30 96Q16 20 60 16q44 4 30 80z", GOLD, 3),
    hair: S("M35 72Q24 24 60 20q36 4 25 50-1-20-12-30-12 14-32 14-5 6-6 18z", GOLD, 3) + ink("M46 30q10-6 22-2M70 32q8 8 10 20", 1.8),
    extra: S("M82 74q12 4 9 16l5 10-7 8 5 9-7 10-9-4 2-10-6-9 6-9-4-10z", GOLD, 2.8) + ink("M83 90l8 1M81 107l10 0", 2) },
  duncan: { skin: "#efb185", cloth: "#8a5a35", sky: "#b9a2e0", jaw: "broad", brow: "M38 47l18 5-1 5-17-5zM82 47l-17 5 1 5 16-5z", mouth: "",
    hair: S("M32 64Q14 20 44 16q34-10 46 14 6 14-2 34l-6-18q-8 2-12-4-8 6-16 2-8 8-15 4z", RED, 3) + ink("M42 26q8-6 16-5M66 24q10 2 14 10", 1.8),
    extra: S("M33 60Q28 104 60 118 92 104 87 60l-6 12q-8-3-20-2-12-1-20 2z", RED, 3) + S("M48 78q12-7 25 0-3 10-12 10-10 0-13-10z", "#7a1c1c", 2.2) + S("M51 77.6q10-4 19 0l-1 3H52z", "#fff", 1.4) + ink("M42 90l5 9M53 99l3 9M68 99l-2 9M80 88l-5 10", 2) + S("M4 134Q20 104 44 106 70 122 92 118L70 142H4z", "#4f7a4a", 2.8) + ink("M22 122q10 8 12 18M42 116q12 8 16 24", 2) + `<circle cx="90" cy="120" r="7" fill="${C.gold}" stroke="${INK}" stroke-width="2.6"/><circle cx="90" cy="120" r="2.4" fill="${INK}"/>` },
  maud: { skin: "#d28f60", cloth: "#7a4a2c", sky: "#ffa04d", jaw: "soft", brow: "M41 50l16-1v4l-15 1zM79 47l-14 3 1 3 14-2z", mouth: "",
    hair: S("M36 66q-3-14 2-22l8 4-5 22zM84 66q3-14-2-22l-8 4 6 22z", "#3b3038", 2.4) + S("M28 78Q20 18 60 17q40 1 32 61l-8-4Q90 40 60 36 30 40 36 74z", "#fff3d6", 3) + shade("M80 72Q88 40 60 36q32-6 32 42z", 0.16) + ink("M44 26q8-4 14-3M74 26q6 5 8 11M36 48Q58 30 84 48", 1.8),
    extra: S("M49 77q12 6 23-3-1 10-11 11-8 0-12-8z", "#fff", 2.2) + shade("M70 64q9-2 9 6-6 3-9-6zM40 74q5-1 7 4-4 2-7-4zM54 30q4 0 4 4-4 0-4-4z", 0.45) + S("M42 108h36v32H42z", "#a4703c", 2.6) + ink("M46 113h28", 1.6) },
  mabel: { skin: "#dca27a", cloth: "#5b3a78", sky: "#9fd8cf", jaw: "soft", brow: "M42 49l15 2v3l-15-1zM79 48l-14 3v3l14-3z", mouth: "M52 80q7 1 13-2",
    back: S("M28 104Q16 24 60 17q44 7 32 87z", "#5a2d1c", 3), hair: S("M34 70Q24 22 60 19q36 3 26 51-2-22-14-30Q60 33 50 40 36 48 34 70z", "#5a2d1c", 3) + ink("M60 21v13M46 27q-7 8-8 20M75 27q7 8 8 20", 1.7),
    extra: S("M34 45Q60 27 86 45l-1 6Q60 36 35 51z", C.steel, 2.4) + `<circle cx="60" cy="37" r="4" fill="#dc3a2c" stroke="${INK}" stroke-width="2"/>` + S("M34 104l26 12 26-12 5 9-31 16-31-16z", "#ffc928", 2.6) + ink("M47 72q2 3 5 3", 1.5) },
  cadwaladr: { skin: "#e2a878", cloth: "#3f6b4c", sky: "#a9cf7a", jaw: "broad", brow: "M39 48l18 4-1 4-17-3zM81 48l-16 4 1 4 15-3z", mouth: "",
    hair: S("M32 62Q18 18 58 16q40-2 32 46l-5-4q-1-14-9-19-6 5-14 2-6 6-14 3-9 5-11 20z", "#2e2a33", 3) + ink("M42 26q8-5 14-4M66 22q9 2 14 10", 1.6),
    extra: S("M35 64q0 28 26 34 25-6 24-34l-5 8q-9-4-19-2-12-2-21 2z", "#2e2a33", 3) + S("M50 79q10 5 21-1-3 6-10 6-7 0-11-5z", "#c98a6a", 1.8) + S("M33 44Q60 28 87 44l-1 6Q60 35 34 50z", C.gold, 2.4) + S("M4 126Q12 112 30 109L46 106Q60 116 74 106L90 109Q108 112 116 126L114 142H6z", "#8a6a48", 2.8) + ink("M24 126l6 8M40 118l4 9M78 118l-3 9M94 125l-5 9", 2) },
  voss: { skin: "#ecc6a6", cloth: "#4a4658", sky: "#e2685c", brow: "M41 50l16 4-1 3-15-3zM80 46l-15 8 1 3 14-6z", mouth: "M50 79q8 4 18-3",
    hair: S("M34 60Q24 18 60 17t26 43l-4-2-2-14Q60 38 40 44l-2 14z", "#2b2737", 3) + ink("M48 24q-6 6-7 17M60 21v17M72 24q6 6 7 17", 1.6) + `<path d="M50 24q8-4 16-2-8 1-14 6z" fill="#7a7396"/>`,
    extra: ink("M46 66q2 4 5 5M50 88q9 3 17 0", 1.6) },
};
/** R-344: the real generals, put together from the same hands and pens. */
const dyed = (s: string, from: string, to: string) => s.replaceAll(from, to);
{ const A = LOOKS as Record<string, Look>, { wymond: w, duncan: r, voss: v, cadwaladr: k } = A, DARK = "#2b2737", COAL = "#2e2a33";
  const COIF = `<path d="M26 112Q18 20 60 14q42 6 34 98l-14-4Q92 84 87 58 82 32 60 31 38 32 33 58 28 84 40 108z" fill="#8e9aa8" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><g fill="none" stroke="${INK}" stroke-width="1.3">${[24, 40, 60, 80].map((y, i) => `<path d="M${[44, 30, 27, 28][i]} ${y}q4 5 8 0${i ? "" : "q4 5 8 0 4 5 8 0 4 5 8 0"}M${[60, 84, 86, 85][i]} ${y}q4 5 8 0"/>`).join("")}</g>`;
  const BONE = shade("M41 70q5 3 7 11-6-3-8-9zM79 70q-5 3-7 11 6-3 8-9z", 0.3);
  const TACHE = (c: string) => S("M42 82Q50 70 61 75 72 70 80 80 71 81 61 79 51 83 42 82z", c, 2.4), LIP = "M53 86q7 2 13-1", SMILE = "M49 79q10 7 21-2", CIRCLET = S("M33 44Q60 28 87 44l-1 6Q60 35 34 50z", C.gold, 2.4);
  const big = (c: string, cloak: string) => dyed(dyed(r.extra, RED, c), "#4f7a4a", cloak), full = (c: string) => dyed(w.extra.slice(0, w.extra.indexOf(ink("M74 56l5 10M73 61l4-2M75 65l4-2", 1.8))), BROWN, c), short = (c: string) => dyed(k.extra.slice(0, k.extra.indexOf(CIRCLET)), COAL, c);
  Object.assign(A, {
    fergus: r, ranulf: { ...v, mail: true, sky: "#d98a5c" }, matilda: { ...A.aldith, skin: "#f3c8a4", cloth: "#c8382c", sky: "#9cc9e6", mouth: "M52 80q7 1 13-2", extra: A.aldith.extra + S("M36 32l4-13 8 8 11-13 11 13 9-8 4 13Q60 24 36 32z", C.gold, 2.4) },
    espec: { ...r, skin: "#e8b088", cloth: "#33465e", sky: "#8fc0dd", hair: dyed(v.hair, DARK, COAL), extra: big(COAL, "#33465e") },
    aumale: { ...k, jaw: "plain", skin: "#efbf95", cloth: "#7a3b52", sky: "#c9d87a", hair: "", extra: COIF + BONE, mouth: LIP.replace("86", "81"), mail: true },
    ypres: { ...w, skin: "#e9b58c", cloth: "#c79a2b", sky: "#b7b2c6", hair: dyed(w.hair, BROWN, "#a87a3c"), extra: full("#a87a3c") },
    henry: { ...w, skin: "#f4c79e", cloth: "#2b6cb5", sky: "#ffd56a", jaw: "plain", hair: dyed(w.hair, BROWN, "#e9bd55"), extra: CIRCLET, mouth: SMILE, mail: true },
    fitzduncan: { ...r, skin: "#eab38a", cloth: "#4f7a4a", sky: "#e8b98a", hair: dyed(r.hair, RED, "#a5482a"), extra: short("#a5482a"), mouth: "" },
    somerled: { ...r, skin: "#e6a87c", cloth: "#2f6f78", sky: "#8fd0d6", hair: dyed(r.hair, RED, "#dcae50"), extra: big("#dcae50", "#2f6f78") },
    gloucester: { ...v, skin: "#e9bb95", cloth: "#8f2f3f", sky: "#c6b0e0", jaw: "broad", hair: dyed(v.hair, DARK, "#7d746d"), extra: short("#8a817a") + S("M34 104l26 12 26-12 5 9-31 16-31-16z", "#ffc928", 2.6), mouth: "", brow: k.brow },
    baldwin: { ...k, jaw: "plain", skin: "#dda376", cloth: "#a4703c", sky: "#a9cf9a", hair: "", extra: COIF + BONE + TACHE("#7a4a28"), mouth: LIP },
    miles: { ...w, skin: "#dba47c", cloth: "#3c4a63", sky: "#f0a46a", hair: "", extra: COIF + full("#3b2f2a"), brow: v.brow, mail: true },
    strongbow: { ...w, skin: "#f7cfae", cloth: "#7b3f98", sky: "#b9dc8c", jaw: "soft", hair: dyed(k.hair, COAL, "#c4632a"), extra: [[44, 70], [50, 74], [46, 77], [74, 71], [78, 75], [72, 77]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.4" fill="#b5642f"/>`).join(""), mouth: "M53 82q6 2 13 0" },
  }); }
const PLATE = S("M8 142L11 126Q14 118 28 114L44 108Q60 118 76 108L92 114Q106 118 109 126L112 142z", C.steel, 3) + shade("M76 108L92 114Q106 118 109 126L112 142H86Q88 122 76 108z") + ink("M44 112q-2 14 2 28", 2) + `<circle cx="30" cy="126" r="2.4" fill="${INK}"/><circle cx="92" cy="126" r="2.4" fill="${INK}"/>`;
const MAIL = S("M8 142L11 126Q14 118 28 113L43 106Q60 118 77 106L92 113Q106 118 109 126L112 142z", "#8e9aa8", 3) + `<g fill="none" stroke="${INK}" stroke-width="1.5">${[118, 126, 134].map((y, r) => Array.from({ length: 11 }, (_, i) => `<path d="M${22 + i * 7 + (r % 2) * 3} ${y}q3 5 6 0"/>`).join("")).join("")}</g>`;
const JAW = { soft: "M37 52Q37 30 60 30t23 22L81 70Q76 86 60 95 44 86 39 70z", broad: "M34 52Q34 28 60 28t26 24L85 76Q78 92 60 96 42 92 35 76z", plain: "M36 52Q36 29 60 29t24 23L83 73 78 86 67 95H53L42 86 37 73z" };
const WOMEN = new Set<TypeId>(["aldith", "hild", "maud", "mabel", "matilda"]);
export function portrait(type: TypeId): string {
  const l = LOOKS[type];
  if (!l) return "";
  const eye = (x: number, s: number) => S(`M${x - 7} 60q7-7 14 0-7 5-14 0z`, "#fff", 1.2) + `<circle cx="${x + s}" cy="59.4" r="2.9" fill="${INK}"/><circle cx="${x + s + 1}" cy="58.4" r=".9" fill="#fff"/>` + ink(`M${x - 8} 60.4q8-8.6 16-.6`, 2.8);
  const rays = Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6, p = (r: number, t: number) => `${(60 + r * Math.cos(t)).toFixed(0)} ${(64 + r * Math.sin(t)).toFixed(0)}`; return `M60 64L${p(130, a)}L${p(130, a + .24)}z`; }).join("");
  const dots = Array.from({ length: 60 }, (_, i) => { const r = Math.floor(i / 12), y = 138 - r * 9; return `<circle cx="${(i % 12) * 11 + (r % 2 ? 5 : 0)}" cy="${y}" r="${(3.6 - r * .62).toFixed(1)}"/>`; }).join("");
  return `<svg viewBox="0 0 120 140" class="portrait" aria-hidden="true"><path d="M0 0h120v140H0z" fill="${l.sky}"/><path d="${rays}" fill="#fff" opacity=".38"/><g fill="${INK}" opacity=".22">${dots}</g>
${l.back ?? ""}${S("M3 142L6 122Q9 113 24 109L45 100H75L96 109Q111 113 114 122L117 142z", l.cloth, 3)}${shade("M75 100L96 109Q111 113 114 122L117 142H90Q92 118 75 100z")}${WOMEN.has(type) ? S("M46 82h28l2 20q-16 10-32 0z", l.skin, 2.6) + shade("M46 87q14 11 28 2l2 13q-7 4-14 5 4-9-16-14z", 0.34) : S("M43 80h34l3 22q-20 12-40 0z", l.skin, 2.6) + shade("M43 88q18 13 34 1l3 13q-8 5-17 6 5-10-20-14z", 0.34) + ink("M50 98l5 6M70 98l-4 6", 1.5)}
${S(JAW[l.jaw ?? "plain"], l.skin, 3)}${shade("M72 32q11 6 11 20l-2 20q-5 15-20 22 10-12 11-26-3-4 0-8 3-14 0-28z", 0.24)}${eye(49, 1)}${eye(72, 0)}<path d="${l.brow}" fill="${INK}"/>${ink("M61 59l4 11q-1 3-6 2", 2.1)}${l.mouth ? ink(l.mouth, 2.8) + ink("M57 85h7", 1.6) : ""}${l.hair}${l.extra}${type === "voss" || l.mail ? (era ? PLATE : MAIL) : ""}
<path d="M2 2h116v136H2z" fill="none" stroke="${INK}" stroke-width="5"/></svg>`;
}

/** The number of men lost, on a blot of ink. */
export const burst = (text: string, good = false): string =>
  `<svg class="burst" viewBox="0 0 100 60"><path d="M9 31Q6 17 23 14 36 5 54 9 74 5 82 16 97 20 92 33 95 45 78 47 64 56 47 51 27 55 20 46 8 43 9 31z" fill="${good ? "#2f6b2a" : INK}"/><text x="50" y="41" text-anchor="middle" font-size="29" font-weight="700" fill="#fff">${text}</text></svg>`;
/** What a blow leaves where it lands: strokes of a blade, spent arrows, or dirt thrown up. No lettered sounds. */
export function impact(t: UnitType): string {
  const heavy = t.gun || t.mounted, cutAt = (d: string) => `<path d="${d}" fill="#fff" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>`;
  const clod = [[14, 40, 3.4, 20], [30, 26, 4.2, 50], [47, 36, 2.6, 10], [60, 16, 3.6, 70], [74, 32, 3, 30], [90, 22, 4.4, 15], [106, 40, 3.2, 60]].map(([x, y, q, a]) => `<path transform="translate(${x} ${y}) rotate(${a})" d="M${-q}-${q * .6}L${q * .5}-${q}L${q} ${q * .4}L-${q * .3} ${q}z" fill="#6d5033" stroke="${INK}" stroke-width="1.3" stroke-linejoin="round"/>`).join("");
  const dirt = `<path d="M4 62Q12 46 20 52L16 36 34 48 38 28 52 46 62 24 70 46 86 32 88 48 106 38 100 52Q112 50 118 62z" fill="#a98a5c" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><path d="M28 60L26 50M50 60L46 48M72 60l4-14M94 60l4-10" stroke="${INK}" stroke-width="1.4" stroke-linecap="round"/>${clod}`;
  const spent = [[26, 58, -24], [58, 60, -8], [92, 57, 18]].map(([x, y, a]) => `<g transform="translate(${x} ${y}) rotate(${90 + a})">${L("M-34 0H0", C.bone, 2.4)}${S("M-44-6l11 6-11 6 3-6z", "#fff", 1.6)}</g>`).join("");
  const cuts = t.reach === "reach" ? cutAt("M10 50L92 16 88 8 114 6 98 27 95 21z") : cutAt(t.kind === "blades" ? "M16 8Q66 14 106 57 52 48 16 8z" : "M16 10Q62 20 104 56 56 40 16 10z") + (t.kind === "blades" ? "" : cutAt("M100 12Q66 28 30 54 72 42 100 12z"));
  return `<svg class="mark${t.id === "cannon" ? " big" : ""}" viewBox="0 0 120 64" aria-hidden="true">${heavy ? dirt : t.reach === "ranged" ? spent : cuts}</svg>`;
}
export const shot = (t: UnitType): string => t.gun ? `<svg viewBox="-30 -10 40 20"><path d="M-28 0L0-5V5z" fill="#ffc928"/><circle r="${t.id === "cannon" ? 8 : 4}" fill="${INK}" stroke="#fff" stroke-width="1.4"/></svg>`
  : `<svg viewBox="-34 -10 44 20">${L("M-26 0H0", C.bone, 1.8)}${S("M-2-5L9 0-2 5z", C.steel)}${S("M-32-5l8 5-8 5 3-5z", "#fff", 1.3)}</svg>`;

const ICONS: Record<string, string> = { "First rush": "M3 3l7 7-7 7M10 3l7 7-7 7",
  Guarding: "M4 4Q10 1 16 4 16 13 10 18 4 13 4 4z", "Shields locked": "M1 5q4-2 8 0 0 8-4 12-4-4-4-12zM11 5q4-2 8 0 0 8-4 12-4-4-4-12z", "Spears set": "M5 19V9M5 1l2 4-2 4-2-4zM15 19V9M15 1l2 4-2 4-2-4z", "Ready": "M10 1l2 3v8H8V4zM5 13h10M10 13v5", "Fired up": "M10 1q7 6 5 12-1 5-5 5t-5-5q0-4 3-6 0 3 2 4 2-4 0-10z",
  Wavering: "M10 18l7-8h-4V2H7v8H3z", Exposed: "M3 3l14 14M17 3L3 17", "Dragged out": "M12 2v9q0 6-5 6-4 0-4-5M12 2l4 4M12 2L8 6", "Shielded": "M1.2 3v14M18.8 3v14M10 5l1.5 3 3.2.4-2.4 2.2.7 3.2-3-1.6-3 1.6.7-3.2-2.4-2.2 3.2-.4z", "Defending": "M1 4q5-3 10 0 0 9-5 13-5-4-5-13zM13 10h6M16 7l3 3-3 3", "Defended": "M3.2 3.8h1.6v1.6H3.2zM1.5 18v-5q0-2 2.5-2t2.5 2v5zM11 6q4-1.5 7.5 0 0 7.5-3.75 11.5-3.75-4-3.75-11.5z",
  Healed: "M7 2h6v5h5v6h-5v5H7v-5H2V7h5z", Reloading: "M4 2h12L4 18h12z", "Nearly loaded": "M6 2Q16 10 6 18M6 2L3 10l3 8M3 10h14", Wading: "M1 7q3-4 6 0t6 0 6 0M1 14q3-4 6 0t6 0 6 0", "Spears near": "M4 19V9M4 1l2 4-2 4-2-4zM11 7q4-2 7.5 0 0 7-3.75 11-3.75-4-3.75-11z",
};
/** A small picture for each effect; the words are in the side panel. */
export const icon = (state: string) => `<svg viewBox="0 0 20 20"><path d="${ICONS[state] ?? ICONS.Ready}" fill="${["Exposed", "Dragged out", "Wading", "First rush", "Nearly loaded"].includes(state) ? "none" : "currentColor"}" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
export const smoke = (big: boolean) => `<svg viewBox="-50 -40 100 80" style="width:${big ? 210 : 110}px;margin:${big ? "-84px 0 0 -105px" : "-44px 0 0 -55px"}"><path d="M-30 18q-18-2-14-18 2-12 15-11 2-19 19-19 13 0 18 11 12-7 21 3 8 10 0 19 10 9-1 17-10 8-19 0-8 12-21 7-7-3-8-10-6 4-10 1z" fill="#fff" stroke="${INK}" stroke-width="3.6"/><path d="M-22 4q8-12 20-6M6-8q12-4 16 8M-8 18q10 6 18-4" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>${big ? `<path d="M0-26l7 14 15-5-7 14 13 9-16 3 1 16-12-11-12 10 2-16-15-4 13-9-6-14 14 6z" fill="#ff7a2f" stroke="${INK}" stroke-width="3"/><path d="M0-12l4 8 8-1-5 7 4 7-8-2-5 6-2-8-7-3 6-5z" fill="#ffc928"/>` : ""}</svg>`;
/** The country behind the lines, drawn pale so the companies stand out. */
/** R-268: the same field under snow. */
const SNOWED: [string, string][] = [["#e4f1f5", "#c9d6e2"], ["#dfe6c4", "#e3ebf2"], ["#eee6c2", "#f6f9fc"], ["#cbbd93", "#a9b6c4"], ["#ddd0a4", "#d5dfe9"], ["#a9bd7c", "#b3a98c"], ["#f7eed3", "#eef1f4"], ["#a9dcf3", "#b9d3e4"], ["#6db7ea", "#8fb2cc"]];
export const scene = (ford: boolean, snow = false) => (snow ? SNOWED.reduce((s, [a, b]) => s.replaceAll(a, b), ground(ford)) : ground(ford));
function ground(ford: boolean): string {
  const l = "#cbbd93", tuft = (x: number, y: number) => `<path d="M${x} ${y}q-3-9-9-12M${x} ${y}V${y - 16}M${x} ${y}q3-9 9-12" fill="none" stroke="#a9bd7c" stroke-width="3" stroke-linecap="round"/>`;
  return `<svg class="scene" viewBox="0 0 800 600" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0h800v110H0z" fill="#e4f1f5"/><path d="M0 92Q90 40 200 78T420 60 620 82 800 48V170H0z" fill="#dfe6c4" stroke="${l}" stroke-width="3"/><path d="M0 128Q160 92 330 122T640 112 800 128V600H0z" fill="#eee6c2" stroke="${l}" stroke-width="3"/>
<path d="M596 112V58h34v54M592 58h42l-6-12h-30zM630 112V84h46v28M626 84l27-16 27 16" fill="#f7eed3" stroke="${l}" stroke-width="3.4" stroke-linejoin="round"/><path d="M606 74v10M618 74v10" stroke="${l}" stroke-width="4"/>
<g fill="none" stroke="#ddd0a4" stroke-width="3"><path d="M0 210Q200 170 420 200T800 180M0 270Q240 225 460 262T800 240M0 420Q260 380 480 410T800 392M0 500Q240 455 500 492T800 470M0 570Q260 535 520 565T800 545"/></g>
<g fill="none" stroke="#c2ab78" stroke-width="5" stroke-linecap="round"><path d="M20 150v34M70 144v34M120 141v34M170 140v34M8 158L182 148M8 172L182 162"/></g>
${ford ? `<path d="M0 272Q200 256 400 276T800 268V332Q600 344 400 326T0 336z" fill="#a9dcf3" stroke="#6db7ea" stroke-width="4"/>` : ""}${[[60, 260], [250, 236], [480, 240], [742, 262], [40, 420], [330, 436], [560, 400], [760, 440], [150, 566], [420, 548], [690, 570]].map(([x, y]) => tuft(x, y)).join("")}</svg>`;
}
