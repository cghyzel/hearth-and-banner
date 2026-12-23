import type { TypeId } from "../data/units";

/** Wool colours. Yours are woad blue and weld yellow, theirs madder red and walnut. */
export const WOOL = { ink: "#2b2a33", linen: "#ece6d8", woad: "#2d5a7b", weld: "#d6a22a", madder: "#a5382f", walnut: "#6b4a35", moss: "#5d7446", skin: "#e2b48e", steel: "#8d99a3" };
type Dye = { coat: string; trim: string };
export const dye = (side: "player" | "enemy"): Dye => side === "player" ? { coat: WOOL.woad, trim: WOOL.weld } : { coat: WOOL.madder, trim: WOOL.walnut };

const path = (d: string, fill: string, extra = "") => `<path d="${d}" fill="${fill}" ${extra}/>`;
const line = (d: string, colour: string = WOOL.ink, w = 1.6) => `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${w}"/>`;

const legs = (c: string) => path("M-5 0l-2 12h4l2-10 3 10h4l-3-12z", c);
const body = (c: string) => path("M-7 2q-1-15 7-16 8 1 7 16z", c);
const face = path("M-4-19q0-5 4-5t4 5q0 5-4 5t-4-5z", WOOL.skin);
const helm = path("M-5-20q1-9 5-11 4 2 5 11z", WOOL.steel) + line("M0-20v4", WOOL.ink, 1.2);
const hood = (c: string) => path("M-6-14q-2-12 6-13 8 1 6 13l-3-2q1-7-3-7t-3 7z", c);
const shield = (c: string, t: string, x = 5) => path(`M${x - 6}-11h12q1 13-6 19-7-6-6-19z`, c) + line(`M${x}-10v16M${x - 5}-4h10`, t, 1.8);

function foot(type: TypeId, d: Dye): string {
  const base = (c = d.coat) => legs(WOOL.walnut) + body(c);
  switch (type) {
    case "menatarms": case "aldith": return base() + face + helm + line("M-9-4l-5-14", WOOL.steel, 2.4) + shield(d.trim, d.coat);
    case "spearmen": return base() + face + helm + line("M-9 12V-32", WOOL.walnut, 2) + path("M-9-40l3 8h-6z", WOOL.steel) + `<circle cx="5" cy="-3" r="7" fill="${d.trim}"/><circle cx="5" cy="-3" r="2" fill="${WOOL.steel}"/>`;
    case "axemen": case "duncan": return base() + face + path("M-5-20q0-6 5-6t5 6z", WOOL.walnut) + path("M-3-15h6l-3 7z", WOOL.walnut) + line("M10 6L4-24", WOOL.walnut, 2.2) + path("M3-26q9-4 11 4-5-1-9 3z", WOOL.steel);
    case "archers": case "hild": return base() + face + hood(d.trim) + line("M7-24q11 14 0 30", WOOL.walnut, 2.2) + line("M7-24V6", WOOL.ink, 0.9) + line("M-3-9h15", WOOL.ink, 1.2);
    case "billmen": return base() + face + helm + line("M-9 12V-30", WOOL.walnut, 2.2) + path("M-11-28v-12q9 0 8 8l-5 4z", WOOL.steel) + line("M-10-40v-6M-12-34h-4", WOOL.steel, 2) + path("M-1-9h8v9h-8z", d.trim);
    case "longbowmen": return base() + face + path("M-6-19q6-7 12 0l3 1h-16z", WOOL.walnut) + line("M8-34q15 23 0 46", WOOL.walnut, 2.6) + line("M8-34V12", WOOL.ink, 0.9) + line("M-3-9h17", WOOL.ink, 1.2) + path("M-9-10l4-2v12h-4z", d.trim);
    case "handgunners": case "maud": return base() + face + hood(d.trim) + line("M-7-3L5-8", WOOL.walnut, 3.6) + line("M3-7L18-13", WOOL.ink, 4.2) + `<circle cx="20" cy="-15" r="2.6" fill="${WOOL.weld}"/>`;
    case "crossbows": return base() + face + helm + line("M-2-7h17", WOOL.walnut, 3) + line("M11-15q6 8 0 16", WOOL.ink, 2);
    default: return legs(WOOL.ink) + path("M-8 8q0-21 8-22 8 1 8 22z", WOOL.linen) + face + path("M-5-20q0-5 5-5t5 5l-2-2h-6z", WOOL.walnut) + line("M10 12V-26M5-20h10", d.trim, 2.4);
  }
}
/** A cannon on its bed, with a gunner beside it. */
const cannon = (d: Dye) => `<g transform="translate(-20 0) scale(.9)">${legs(WOOL.walnut) + body(d.coat) + face + helm + line("M8 12L14-24", WOOL.walnut, 2)}</g>`
  + path("M-10 12l6-12h32l4 12z", WOOL.walnut) + path("M-8-2q-3-9 4-10l36-7 2 9-36 10z", WOOL.ink) + line("M4-12l2 9M18-15l2 9", d.trim, 2.4)
  + `<circle cx="0" cy="11" r="7" fill="${WOOL.steel}"/><circle cx="24" cy="11" r="7" fill="${WOOL.steel}"/><circle cx="0" cy="11" r="2" fill="${WOOL.ink}"/><circle cx="24" cy="11" r="2" fill="${WOOL.ink}"/>`;
const horse = (d: Dye, coat: string) =>
  path("M-19-2q-2-9 8-9h14q4-8 9-13l2-3 2 4q6 3 7 8l-4 2-5-2q-2 9-6 13l2 15h-4l-3-12h-13l-3 12h-4l2-13q-4 0-4-2z", coat) + path("M-9-11h14l1 11q-8 4-16 0z", d.trim)
  + path("M-19-5q-6 3-4 12 3-3 5-9z", WOOL.ink)
  + `<g transform="translate(-2 -10)">${body(d.coat)}${face}${helm}${line("M6-4L26-20", WOOL.walnut, 2)}${path("M-2-9h8q1 9-4 13-5-4-4-13z", d.trim)}</g>`;

/** One company: figures thin out as troops are lost. */
export function company(type: TypeId, side: "player" | "enemy", troops: number, max: number, general: boolean): string {
  const mounted = type === "knights" || type === "wymond" || type === "voss";
  const spots = type === "cannon" ? [[42, 34], [98, 34], [66, 60]] : mounted ? [[34, 40], [82, 40], [58, 58], [108, 58]] : [[20, 38], [48, 38], [76, 38], [104, 38], [34, 60], [62, 60], [90, 60], [118, 60]];
  const n = Math.max(1, Math.ceil(troops / max * spots.length));
  const d = dye(side);
  const one = (x: number, y: number, i: number) => `<g transform="translate(${x} ${y})${side === "enemy" ? " scale(-1 1)" : ""}">${type === "cannon" ? cannon(d) : mounted ? horse(d, i % 2 ? WOOL.walnut : WOOL.moss) : foot(type, d)}</g>`;
  const banner = general ? `<g>${line("M66 70V2", WOOL.walnut, 2.4)}${path("M67 3h30l-7 7 7 7H67z", d.trim)}${path("M71 7h9v6h-9z", d.coat)}</g>` : "";
  return `<svg viewBox="0 0 136 76" aria-hidden="true" class="company">${banner}${spots.slice(0, n).map(([x, y], i) => one(x, y, i)).join("")}</svg>`;
}

type Look = { hair: string; skin: string; cloth: string; ground: string; extra: string; brow: string; mouth: string };
const LOOKS: Partial<Record<TypeId, Look>> = {
  aldith: { hair: "", skin: "#dfae87", cloth: WOOL.woad, ground: "#c9b06a", brow: "M43 53h12M65 53h12", mouth: "M52 79h16",
    extra: path("M29 104q-7-78 31-80 38 2 31 80l-13-6q9-56-18-57-27 1-18 57z", WOOL.linen) + line("M37 46q23-15 46 0", WOOL.weld, 3) },
  wymond: { hair: path("M33 58q-6-34 27-34 32 0 27 30-10-14-28-14-19 1-26 18z", "#7a4524"), skin: "#d79f78", cloth: WOOL.moss, ground: "#9fb3a3", brow: "M43 51l12-3M65 52h12", mouth: "M50 77q12 7 19-3",
    extra: path("M41 74q19 26 38 0l-4 16q-15 14-30 0z", "#7a4524") + line("M52 80q9 5 16-2", WOOL.linen, 2.4) + line("M75 58l5 12", "#a5583f", 2) },
  hild: { hair: path("M31 86Q22 24 60 24t29 62l-10-4q5-34-9-40-17 9-28 5-4 14-2 36z", "#c6952f"), skin: "#e6b892", cloth: "#7b3f55", ground: "#7f9a8c", brow: "M43 52l12 2M65 54l12-2", mouth: "M53 79h14",
    extra: line("M84 82l5 38M89 86l-6 8 8 6-5 9", "#c6952f", 6) + path("M26 122l-8-62 5-1 9 60z", WOOL.walnut) + line("M17 60l-4-14M21 59l2-15", WOOL.linen, 3) },
  duncan: { hair: path("M30 66q-8-46 30-44 38-2 30 44l-6-16q-10-12-24-10-16-2-24 10z", "#b4461f"), skin: "#e0a982", cloth: WOOL.walnut, ground: "#6f8799", brow: "M41 52l14-2M65 50l14 2", mouth: "M50 76q10 7 20 0",
    extra: path("M36 66q4 48 24 54 20-6 24-54-6 10-12 9-12-6-24 0-6 1-12-9z", "#b4461f") + path("M50 77q10 9 20 0-10-3-20 0z", "#6e2520") + line("M52 100v14M68 100v14", WOOL.weld, 3) },
  maud: { hair: path("M34 60q-4-34 26-34t26 34q-8-14-26-15-18 1-26 15z", "#4a4038"), skin: "#c98f68", cloth: "#6b4a35", ground: "#b98d5a", brow: "M43 52h12M65 51l12 2", mouth: "M50 77q10 6 20-1",
    extra: path("M32 50q2-28 28-28t28 28q-28-13-56 0z", WOOL.madder) + line("M33 50q27-12 54 0", WOOL.linen, 2.4) + path("M70 70q8-2 8 6-6 3-8-6z", "#4a4038", 'opacity=".55"') + path("M44 108h32v32H44z", "#8a6a45") },
  voss: { hair: path("M35 54q-2-28 25-28t25 28q-12-12-25-12T35 54z", "#33303a"), skin: "#dcb497", cloth: WOOL.madder, ground: "#8a7f92", brow: "M43 50l12 3M65 50l12-4", mouth: "M52 78q9 3 17-3",
    extra: path("M55 88h10l-5 12z", "#33303a") + line("M48 73q12-5 24 0", "#33303a", 3) + line("M40 118q20-12 40 0", WOOL.steel, 5) },
};
export function portrait(type: TypeId): string {
  const l = LOOKS[type];
  if (!l) return "";
  return `<svg viewBox="0 0 120 140" class="portrait" aria-hidden="true"><path d="M0 0h120v140H0z" fill="${l.ground}"/>
${path("M8 140q2-34 34-38h36q32 4 34 38z", l.cloth)}${path("M48 86h24v20q-12 10-24 0z", l.skin)}${path("M37 56q0-26 23-26t23 26q0 40-23 40T37 56z", l.skin)}${l.hair}
<path d="M46 60q4-4 8 0-4 3-8 0zM66 60q4-4 8 0-4 3-8 0z" fill="${WOOL.ink}"/>${line(l.brow, WOOL.ink, 2.6)}${line("M60 58l-3 12h5", "#8a5a42", 1.8)}${l.extra}${line(l.mouth, "#7d3b32", 2.4)}
<path d="M4 4h112v132H4z" fill="none" stroke="${WOOL.linen}" stroke-width="2.5" stroke-dasharray="7 4"/></svg>`;
}
