import { GOODS, MAP, PROVINCES, PROVINCE_IDS, REALMS, type Owner, type ProvinceId } from "../data/realm";
import { good } from "./goods";

const INK = "#17141f";
type P = [number, number];
/** A realm's colour thinned with paper, and paler still under snow. */
const mix = (hex: string, to: string, by: number) => "#" + [1, 3, 5].map((i) => { const n = (h: string) => parseInt(h.slice(i, i + 2), 16); return Math.round(n(hex) + (n(to) - n(hex)) * by).toString(16).padStart(2, "0"); }).join("");
const TINT: Record<string, [string, string]> = { "#c8382c": ["#f4a396", "#f6c9c0"], "#2b6cb5": ["#9ec9ef", "#c6e0f5"], "#7b3f98": ["#cfa9e2", "#e0cbec"] };
const land = (o: Owner, winter: boolean) => (o === "free" ? ["#e9ddb6", "#f1ecdc"] : TINT[REALMS[o].colour] ?? [mix(REALMS[o].colour, "#ffffff", 0.55), mix(REALMS[o].colour, "#ffffff", 0.75)])[+winter];
/** A border made a little ragged. It depends only on the two ends, so neighbours get the same line. */
function ragged(a: P, b: P): P[] {
  const flip = a[0] > b[0] || (a[0] === b[0] && a[1] > b[1]), [p, q] = flip ? [b, a] : [a, b], dx = q[0] - p[0], dy = q[1] - p[1], far = Math.hypot(dx, dy), n = Math.max(1, Math.round(far / 15));
  const l = Array.from({ length: n - 1 }, (_, i): P => { const t = (i + 1) / n, h = Math.sin(p[0] * 12.9 + p[1] * 78.2 + q[0] * 3.7 + i * 47.1) * 43758.5, off = ((h - Math.floor(h)) - 0.5) * 6; return [Math.round(p[0] + dx * t - (dy / far) * off), Math.round(p[1] + dy * t + (dx / far) * off)]; });
  return flip ? l.reverse() : l;
}
/** A coast is a curve through its points. Where it meets a border it stops curving, so the shared corners stay put. */
const path = (l: P[], coast: (a: P, b: P) => boolean) => `M${l[0].join(" ")}${l.map((p, i) => {
  const n = l.length, q = l[(i + 1) % n]; if (!coast(p, q)) return [...ragged(p, q), q].map((k) => `L${k.join(" ")}`).join("");
  const before = l[(i + n - 1) % n], after = l[(i + 2) % n], o = coast(before, p) ? before : p, r = coast(q, after) ? after : q, most = 0.3 * Math.hypot(q[0] - p[0], q[1] - p[1]);
  const lean = (a: P, b: P) => { const x = (b[0] - a[0]) / 6, y = (b[1] - a[1]) / 6, k = Math.min(1, most / (Math.hypot(x, y) || 1)); return [x * k, y * k]; }, [u, v] = lean(o, q), [s, t] = lean(p, r);
  return `C${[p[0] + u, p[1] + v, q[0] - s, q[1] - t].map((k) => k.toFixed(1)).join(" ")} ${q.join(" ")}`; }).join("")}z`;
/** The coast of the map in play, worked out once for each. An edge that two provinces share is a border; any other is coast. */
const SHAPES: Record<string, Record<ProvinceId, string>> = {};
const shapes = () => (SHAPES[MAP.id] ??= (() => {
  const edge = (a: P, b: P) => [a, b].map((p) => p.join()).sort().join("|"), seen: Record<string, number> = {};
  for (const l of Object.values(MAP.art.land)) l.forEach((p, i) => { const k = edge(p, l[(i + 1) % l.length]); seen[k] = (seen[k] ?? 0) + 1; });
  return Object.fromEntries(Object.entries(MAP.art.land).map(([p, l]) => [p, path(l, (a, b) => seen[edge(a, b)] === 1)]));
})());
/** A winding road from one city to another, through any bends it has to take. It is worked out from the same end both ways, so goods follow the road that is drawn. */
export function winding(from: ProvinceId, to: ProvinceId): P[] {
  const [a, b] = [from, to].sort(), { at, bends = {} } = MAP.art, stops: P[] = [at[a], ...(bends[`${a}-${b}`] ?? []), at[b]], l: P[] = [stops[0]];
  let side = (at[a][0] + at[b][1]) % 2 ? 1 : -1;
  for (let i = 1; i < stops.length; i++) {
    const [p, q] = [stops[i - 1], stops[i]], dx = q[0] - p[0], dy = q[1] - p[1], far = Math.hypot(dx, dy), n = Math.max(1, Math.round(far / 32));
    for (let k = 1; k < n; k++) { const h = Math.sin(p[0] * 12.9 + q[1] * 78.2 + k * 47.1) * 43758.5, t = (k + (h - Math.floor(h) - 0.5) * 0.3) / n, off = side * (6 + (h - Math.floor(h)) * 5); side = -side; l.push([p[0] + dx * t - (dy / far) * off, p[1] + dy * t + (dx / far) * off]); }
    l.push(q);
  }
  return from === a ? l : l.reverse();
}
/** The curve through a road's points. */
const curve = (l: P[]) => l.slice(1).map((q, i) => { const p = l[i], o = l[i - 1] ?? p, r = l[i + 2] ?? q; return `C${[p[0] + (q[0] - o[0]) / 6, p[1] + (q[1] - o[1]) / 6, q[0] - (r[0] - p[0]) / 6, q[1] - (r[1] - p[1]) / 6, ...q].map((k) => k.toFixed(1)).join(" ")}`; }).join("");
/** One mast, a square sail, high ends, and an oar over the side to steer with. */
const ship = (x: number, y: number, colour: string) => `<g transform="translate(${x} ${y})" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"><path d="M0 4v-50"/><path d="M-20-38q20 6 40 0q5 14 0 29q-20-6-40 0q5-15 0-29z" fill="#fff6df"/><path d="M-5-35.500q5 1 10 0v28q-5-1-10 0z" fill="${colour}"/><path d="M-23-39H23" stroke-width="3.4"/><path d="M-37-12Q-31 1-22 3Q0 8 22 3Q31 1 37-12Q36 14 18 21H-18Q-36 14-37-12z" fill="#a8683a"/><path d="M-31 6Q0 16 31 6M-26 13Q0 21 26 13" fill="none" stroke-width="1.4"/><path d="M27-6L33 22" stroke-width="5"/><path d="M27-6L33 22" stroke="#d6a06a" stroke-width="2"/><path d="M-38 24q10-8 19 0t19 0t19 0t19 0" fill="none" stroke="#fff" stroke-width="4"/></g>`;

/** A town with as much wall as it has. */
export const town = (fort: number, colour: string) => {
  const house = (x: number) => `<path d="M${x} 6v-8l6-6 6 6v8z" fill="#fff6df"/><path d="M${x - 1} -2l7-7 7 7z" fill="#c2562f"/>`, tower = (x: number) => `<path d="M${x} 9v-16h4v3h4v-3h4v16z" fill="#c9cdd6"/>`;
  const mast = (y: number) => `<path d="M1 ${y}v-17"/><path d="M1 ${y - 17}l16 5-16 5z" fill="${colour}"/>`, grass = `<path d="M-24 8q24-10 48 0l3 5h-54z" fill="#7fae4b"/>`, keep = `<path d="M-8 6v-24h3v3h4v-3h4v3h4v-3h3v24z" fill="#c9cdd6"/><path d="M-2 6v-7q3-4 6 0v7z" fill="${INK}"/>`;
  const draw = [
    () => mast(-8) + house(-20) + house(8) + house(-6),
    () => grass + mast(-8) + house(-20) + house(8) + house(-6) + `<path d="M-24 11v-7l3-3 3 3 3-3 3 3 3-3 3 3 3-3 3 3 3-3 3 3 3-3 3 3 3-3 3 3 3-3 3 3v7z" fill="#a8743f"/><path d="M-18 4v7M-12 4v7M-6 4v7M0 4v7M6 4v7M12 4v7M18 4v7" stroke-width="1.3"/>`,
    () => grass + mast(-26) + house(-25) + house(13) + `<path d="M-15 11L-8-5H9L16 11z" fill="#8fb95a"/><path d="M-6-5v-14H8v14z" fill="#b98247"/><path d="M-6-14H8M-6-9.500H8" stroke-width="1.3"/><path d="M-9-18L1-27 11-18z" fill="#8a5230"/>`,
    () => grass + mast(-18) + house(-20) + house(8) + keep,
    () => grass + mast(-18) + `<path d="M-24 8V-2H24V8z" fill="#c9cdd6"/>` + keep + tower(-28) + tower(16),
  ];
  return `<g stroke="${INK}" stroke-width="2" stroke-linejoin="round">${draw[Math.min(fort, 4)]()}</g>`;
};
export type Token = { id: number; owner: Owner; at: ProvinceId; size: number; spent: boolean; mine: boolean; /** It is besieging the city. */ camped?: boolean };
export type MapView = { cities: Record<ProvinceId, { owner: Owner; fort: number; mood: string; /** Whether unrest is on its way up or down. */ trend?: number; siege: Owner | null; /** Companies of townsfolk, for cities that aren't yours. */ folk: number }>; tokens: Token[]; chosen: ProvinceId | null; army: number | null; reach: ProvinceId[]; winter: boolean; /** Goods the player has. */ goods: ProvinceId[]; /** R-320: roads that carry the player's trade. */ trade: ProvinceId[][] };
const colour = (o: Owner) => (o === "free" ? "#8c7a4d" : REALMS[o].colour);

/** R-201: the whole island. Provinces, cities and armies are all things to tap. */
const west = (p: ProvinceId) => MAP.art.west.includes(p);
/** R-385: at most two shields and a count, so that a crowd doesn't climb over the next city. R-402: besiegers and the player's own armies come first. */
const crowd = (l: MapView["tokens"], on: number | null) => { if (l.length < 4) return l.map((t) => ({ ...t, more: 0 })); const s = [...l].sort((a, b) => +(b.id === on) - +(a.id === on) || +!!b.camped - +!!a.camped || +b.mine - +a.mine || b.size - a.size); return [...s.slice(0, 2).map((t) => ({ ...t, more: 0 })), { ...s[2], more: l.length - 2 }]; };
export function map(v: MapView): string {
  const { at: AT, view, ships, seas, waves, isles = [], hills = [], woods = [], rivers = [] } = MAP.art, SHAPE = shapes(), W = v.winter;
  /** Straight from one city to the next, or round the water in between. */
  const road = (l: ProvinceId[]) => `M${AT[l[0]].join(" ")}${l.slice(1).map((p, i) => curve(winding(l[i], p))).join("")}`;
  const roads = PROVINCE_IDS.flatMap((p) => PROVINCES[p].near.filter((q) => p < q).map((q) => `<path d="${road([p, q])}"/>`)).join("");
  const wave = waves.map(([x, y]) => `<path d="M${x} ${y}q9-9 18 0t18 0t18 0"/>`).join("");
  const isle = isles.map((k) => ({ d: path(k.shape, () => true), fill: k.of ? land(v.cities[k.of].owner, W) : W ? "#ebe9e1" : "#d8d2bd" })), all = [...PROVINCE_IDS.map((p) => SHAPE[p]), ...isle.map((k) => k.d)].join("");
  const hill = `<path d="M-9 5Q-3-7 1-6Q5-5 9 5"/><path d="M1-6Q0-1 3 2"/>`, peaks = hills.map(([x, y]) => `<g transform="translate(${x} ${y})">${W ? `<path d="M-5-1.500Q-2-6.500 1-6Q4-5.500 6-1L3-2.500 1 0-1.500-2.500z" fill="#fff" stroke="none"/>` : ""}${hill}<g transform="translate(-14 7) scale(.8)">${hill}</g><g transform="translate(13 8) scale(.7)">${hill}</g></g>`).join("");
  const wood = woods.map(([x, y]) => [[-9, 2], [9, 3], [0, -4]].map(([a, b]) => `<path d="M${x + a} ${y + b + 4}v5"/><circle cx="${x + a}" cy="${y + b}" r="5.500" fill="${W ? "#dfe8dc" : "#8fb95a"}"/>`).join("")).join("");
  const order = [...PROVINCE_IDS].sort((a, b) => +v.reach.includes(a) - +v.reach.includes(b) || +(v.chosen === a) - +(v.chosen === b));
  return `<svg class="map" viewBox="${view}" role="group" aria-label="Map of ${MAP.name}">
    <path d="M-400-200h1700v1300h-1700z" fill="${W ? "#8dbbd6" : "#8fd0f3"}"/>
    <g fill="none" stroke-linejoin="round" pointer-events="none"><path d="${all}" stroke="${W ? "#a3cbe0" : "#a9dcf5"}" stroke-width="38"/><path d="${all}" stroke="${W ? "#bcdbe9" : "#c3e8f8"}" stroke-width="24"/></g>
    <g fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" pointer-events="none">${wave}</g>
    <path d="${all}" fill="${INK}" stroke="${INK}" stroke-width="9" stroke-linejoin="round"/>
    <g class="isles" pointer-events="none">${isle.map((k) => `<path d="${k.d}" fill="${k.fill}"/>`).join("")}</g>
    ${order.map((p) => { const c = v.cities[p], can = v.reach.includes(p); return `<g class="land${can ? " can" : ""}${v.chosen === p ? " on" : ""}" data-at="${p}" role="button" tabindex="0" aria-label="${PROVINCES[p].city}, ${c.owner === "free" ? "independent" : REALMS[c.owner].name}, ${c.mood}${c.siege ? `, besieged by ${c.siege === "free" ? "nobody" : REALMS[c.siege].name}` : ""}${can ? ", in reach" : ""}"><path d="${SHAPE[p]}" fill="${land(c.owner, W)}"/><path class="edge-line" d="${SHAPE[p]}" fill="none"/></g>`; }).join("")}
    <g class="scenery" fill="none" stroke-linecap="round" stroke-linejoin="round" pointer-events="none"><g stroke="${W ? "#8dbbd6" : "#6fbbe6"}" stroke-width="3.5">${rivers.map((l) => `<path d="${l}"/>`).join("")}</g><g stroke="${INK}" stroke-width="2" opacity=".45">${peaks}</g><g stroke="${INK}" stroke-width="1.6" opacity=".7">${wood}</g></g>
    <g pointer-events="none">${ships.map((s) => ship(...s)).join("")}${seas.map(([x, y, name]) => `<text x="${x}" y="${y}" class="sea">${name}</text>`).join("")}</g>
    <g class="roads" fill="none" stroke="${W ? "#566b80" : "#7a6a48"}" stroke-width="4" stroke-dasharray="2 9" stroke-linecap="round" pointer-events="none">${roads}</g>
    <g class="wagons" fill="none" stroke-linecap="round" stroke-linejoin="round" pointer-events="none">${v.army !== null ? "" : v.trade.map((l) => `<path d="${road(l)}" stroke="${INK}" stroke-width="9"/>`).join("")}${v.army !== null ? "" : v.trade.map((l) => `<path d="${road(l)}" stroke="#f2b632" stroke-width="5"/>`).join("")}</g>
    <g pointer-events="none">${PROVINCE_IDS.map((p) => { const [x, y] = AT[p], c = v.cities[p]; return `<g transform="translate(${x} ${y})">${town(c.fort, colour(c.owner))}<text y="29" class="town">${PROVINCES[p].city}</text><g class="ware${v.goods.includes(p) ? "" : " lacking"}" transform="translate(0 48)">${good(GOODS[p].kind, v.goods.includes(p) ? "#ffe9a3" : "#fff6df")}</g>${c.siege ? `<g class="tent" transform="translate(${(MAP.art.camps?.[p] ?? [west(p) ? 35 : -35, 52]).join(" ")}) scale(.8)" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"><path d="M0-19v-9"/><path d="M0-28l11 4l-11 4z" fill="${colour(c.siege)}"/><path d="M-17 9l17-28l17 28z" fill="#fff6df"/><path d="M-17 9l17-28l-5 28z" fill="${colour(c.siege)}"/><path d="M-1 9l3-12l5 12z" fill="${INK}"/></g>` : ""}${c.folk ? `<g transform="translate(-37 -8)"><path d="M-12 11v-14l12-10l12 10v14z" fill="#fff6df" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><text y="8" class="folk">${c.folk}</text></g>` : ""}</g>`; }).join("")}</g>
    ${PROVINCE_IDS.map((p) => crowd(v.tokens.filter((t) => t.at === p), v.army).map((t, i, l) => `<g class="army n${i}${MAP.art.column?.includes(p) ? " tall" : ""}${v.army === t.id && !t.more ? " on" : ""}${t.spent && !t.more ? " spent" : ""}" ${t.mine && !t.more ? `data-army="${t.id}" role="button" tabindex="0"` : `data-at="${p}"`} aria-label="${t.more ? `${t.more} more armies: ` : ""}${t.owner === "free" ? "Independent" : REALMS[t.owner].name} army, ${t.size} companies" transform="translate(${MAP.art.column?.includes(p) ? `${AT[p][0] + 48} ${AT[p][1] - 6 - 42 * i}` : `${AT[p][0] + 48 + 34 * i} ${AT[p][1] - 6}`})"><circle r="25" fill="#0000"/><path d="M-16-19h32v18q0 13-16 21q-16-8-16-21z" fill="${colour(t.owner)}" stroke="${INK}" stroke-width="3"/><path d="M-12-15h24v5h-24z" fill="#fff9"/><text y="8" class="size">${t.more ? `+${t.more}` : t.size}</text></g>`).join("")).join("")}
    <g pointer-events="none">${PROVINCE_IDS.map((p) => { /* Words go on last, so that no castle or shield covers them. */ const [x, y] = AT[p], c = v.cities[p], up = west(p), side = up ? 'x="22" style="text-anchor:end"' : 'x="20"', riot = c.mood === "Riot" && c.owner !== "free"; return `<g transform="translate(${x} ${y})">${c.siege ? `<text ${side} y="${up ? (riot ? -66 : -48) : riot ? 71 : 54}" class="flagged">Besieged</text>` : ""}${(c.siege ? c.mood === "Riot" : c.mood !== "Calm") && c.owner !== "free" ? `<text ${side} y="${up ? -48 : 54}" class="flagged ${c.mood.toLowerCase()}">${c.mood}${c.trend ? (c.trend > 0 ? " ▲" : " ▼") : ""}</text>` : ""}</g>`; }).join("")}</g>
  </svg>`;
}
