import { GOODS, MAP, PROVINCES, PROVINCE_IDS, REALMS, type Owner, type ProvinceId } from "../data/realm";
import { good } from "./goods";

const INK = "#17141f";
type P = [number, number];
/** A realm's colour thinned with paper, and paler still under snow. */
const mix = (hex: string, to: string, by: number) => "#" + [1, 3, 5].map((i) => { const n = (h: string) => parseInt(h.slice(i, i + 2), 16); return Math.round(n(hex) + (n(to) - n(hex)) * by).toString(16).padStart(2, "0"); }).join("");
const TINT: Record<string, [string, string]> = { "#c8382c": ["#f4a396", "#f6c9c0"], "#2b6cb5": ["#9ec9ef", "#c6e0f5"], "#7b3f98": ["#cfa9e2", "#e0cbec"] };
const land = (o: Owner, winter: boolean) => (o === "free" ? ["#e9ddb6", "#f1ecdc"] : TINT[REALMS[o].colour] ?? [mix(REALMS[o].colour, "#ffffff", 0.55), mix(REALMS[o].colour, "#ffffff", 0.75)])[+winter];
/** A straight edge made ragged. It depends only on the two ends, so neighbours get the same line. */
function ragged(a: P, b: P): P[] {
  const flip = a[0] > b[0] || (a[0] === b[0] && a[1] > b[1]), [p, q] = flip ? [b, a] : [a, b], dx = q[0] - p[0], dy = q[1] - p[1], far = Math.hypot(dx, dy), n = Math.max(1, Math.round(far / 15));
  const l = Array.from({ length: n - 1 }, (_, i): P => { const t = (i + 1) / n, h = Math.sin(p[0] * 12.9 + p[1] * 78.2 + q[0] * 3.7 + i * 47.1) * 43758.5, off = ((h - Math.floor(h)) - 0.5) * 11; return [Math.round(p[0] + dx * t - (dy / far) * off), Math.round(p[1] + dy * t + (dx / far) * off)]; });
  return flip ? l.reverse() : l;
}
const path = (l: P[]) => `M${l.flatMap((p, i) => [p, ...ragged(p, l[(i + 1) % l.length])]).map((p) => p.join(" ")).join("L")}z`;
/** The coast of the map in play, worked out once for each. */
const SHAPES: Record<string, Record<ProvinceId, string>> = {};
const shapes = () => (SHAPES[MAP.id] ??= Object.fromEntries(Object.entries(MAP.art.land).map(([p, l]) => [p, path(l)])));
const ship = (x: number, y: number, colour: string) => `<g transform="translate(${x} ${y})" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"><path d="M0 4v-46"/><path d="M-20-38q20 8 40 0q5 15 0 30q-20-7-40 0q5-15 0-30z" fill="#fff6df"/><path d="M-5-35.500q5 1 10 0v29q-5-1.500-10 0z" fill="${colour}"/><path d="M-32 2q32 9 64 0q-3 18-14 20h-36q-11-2-14-20z" fill="#a8683a"/><path d="M-38 24q10-8 19 0t19 0t19 0t19 0" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/></g>`;

/** A town with as much wall as it has. */
export const town = (fort: number, colour: string) => {
  const wall = fort >= 3 ? "#c9cdd6" : "#c08a4e", house = (x: number) => `<path d="M${x} 6v-8l6-6 6 6v8z" fill="#fff6df"/><path d="M${x - 1} -2l7-7 7 7z" fill="#c2562f"/>`;
  return `<g stroke="${INK}" stroke-width="2" stroke-linejoin="round">${fort >= 1 ? `<path d="M-24 8q24-10 48 0l3 5h-54z" fill="#7fae4b"/>` : ""}${fort < 4 ? house(-20) : ""}${house(8)}
    ${fort >= 2 ? `<path d="M-8 6v-24h3v3h4v-3h4v3h4v-3h3v24z" fill="${wall}"/><path d="M-2 6v-7q3-4 6 0v7z" fill="${INK}"/>` : house(-6)}
    ${fort >= 4 ? `<path d="M-26 8v-13h4v3h4v-3h4v13zM12 8v-13h4v3h4v-3h4v13z" fill="${wall}"/>` : ""}<path d="M1 ${fort >= 2 ? -18 : -8}v-17" /><path d="M1 ${fort >= 2 ? -35 : -25}l16 5-16 5z" fill="${colour}"/></g>`;
};
export type Token = { id: number; owner: Owner; at: ProvinceId; size: number; spent: boolean; mine: boolean; /** It is besieging the city. */ camped?: boolean };
export type MapView = { cities: Record<ProvinceId, { owner: Owner; fort: number; mood: string; /** Whether unrest is on its way up or down. */ trend?: number; siege: Owner | null; /** Companies of townsfolk, for cities that aren't yours. */ folk: number }>; tokens: Token[]; chosen: ProvinceId | null; army: number | null; reach: ProvinceId[]; winter: boolean; /** Goods the player has. */ goods: ProvinceId[]; /** R-320: roads that carry the player's trade. */ trade: ProvinceId[][] };
const colour = (o: Owner) => (o === "free" ? "#8c7a4d" : REALMS[o].colour);

/** R-201: the whole island. Provinces, cities and armies are all things to tap. */
const west = (p: ProvinceId) => MAP.art.west.includes(p);
/** R-385: at most two shields and a count, so that a crowd doesn't climb over the next city. R-402: besiegers and the player's own armies come first. */
const crowd = (l: MapView["tokens"], on: number | null) => { if (l.length < 4) return l.map((t) => ({ ...t, more: 0 })); const s = [...l].sort((a, b) => +(b.id === on) - +(a.id === on) || +!!b.camped - +!!a.camped || +b.mine - +a.mine || b.size - a.size); return [...s.slice(0, 2).map((t) => ({ ...t, more: 0 })), { ...s[2], more: l.length - 2 }]; };
export function map(v: MapView): string {
  const { at: AT, view, ships, seas, waves } = MAP.art, SHAPE = shapes();
  const roads = PROVINCE_IDS.flatMap((p) => PROVINCES[p].near.filter((q) => p < q).map((q) => `<path d="M${AT[p].join(" ")}L${AT[q].join(" ")}"/>`)).join("");
  const wave = waves.map(([x, y]) => `<path d="M${x} ${y}q9-9 18 0t18 0t18 0"/>`).join("");
  const order = [...PROVINCE_IDS].sort((a, b) => +v.reach.includes(a) - +v.reach.includes(b) || +(v.chosen === a) - +(v.chosen === b));
  return `<svg class="map" viewBox="${view}" role="group" aria-label="Map of ${MAP.name}">
    <defs><pattern id="sea" width="9" height="9" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1.5" fill="#5aa9dc"/></pattern><pattern id="dots" width="8" height="8" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1.3" fill="#0002"/></pattern><pattern id="snow" width="22" height="19" patternUnits="userSpaceOnUse"><g fill="#fff"><circle cx="5" cy="5" r="2.6"/><circle cx="16" cy="13" r="2"/><circle cx="13" cy="3" r="1.3"/><circle cx="3" cy="15" r="1.5"/></g></pattern></defs>
    <path d="M-400-200h1700v1300h-1700z" fill="${v.winter ? "#8dbbd6" : "#8fd0f3"}"/><path d="M-400-200h1700v1300h-1700z" fill="url(#sea)"/><g fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round">${wave}</g><g pointer-events="none">${ships.map((s) => ship(...s)).join("")}${seas.map(([x, y, name]) => `<text x="${x}" y="${y}" class="sea">${name}</text>`).join("")}</g>
    <g fill="${INK}" stroke="${INK}" stroke-width="13" stroke-linejoin="round">${PROVINCE_IDS.map((p) => `<path d="${SHAPE[p]}"/>`).join("")}</g>
    ${order.map((p) => { const c = v.cities[p], can = v.reach.includes(p); return `<g class="land${can ? " can" : ""}${v.chosen === p ? " on" : ""}" data-at="${p}" role="button" tabindex="0" aria-label="${PROVINCES[p].city}, ${c.owner === "free" ? "independent" : REALMS[c.owner].name}, ${c.mood}${c.siege ? `, besieged by ${c.siege === "free" ? "nobody" : REALMS[c.siege].name}` : ""}${can ? ", in reach" : ""}"><path d="${SHAPE[p]}" fill="${land(c.owner, v.winter)}"/><path class="edge-line" d="${SHAPE[p]}" fill="url(#${v.winter ? "snow" : "dots"})"/></g>`; }).join("")}
    <g class="roads" fill="none" stroke="${v.winter ? "#7d93a8" : "#fff"}" stroke-width="4" stroke-dasharray="2 9" stroke-linecap="round" pointer-events="none">${roads}</g>
    <g class="wagons" fill="none" stroke-linecap="round" stroke-linejoin="round" pointer-events="none">${v.trade.map((l) => `<path d="M${l.map((p) => AT[p].join(" ")).join("L")}" stroke="${INK}" stroke-width="9"/>`).join("")}${v.trade.map((l) => `<path d="M${l.map((p) => AT[p].join(" ")).join("L")}" stroke="#f2b632" stroke-width="5"/>`).join("")}</g>
    <g pointer-events="none">${PROVINCE_IDS.map((p) => { const [x, y] = AT[p], c = v.cities[p]; return `<g transform="translate(${x} ${y})">${town(c.fort, colour(c.owner))}<text y="29" class="town">${PROVINCES[p].city}</text><g class="ware${v.goods.includes(p) ? "" : " lacking"}" transform="translate(0 48)">${good(GOODS[p].kind, v.goods.includes(p) ? "#ffe9a3" : "#fff6df")}</g>${c.siege ? `<g class="tent" transform="translate(${west(p) ? 35 : -35} 52) scale(.8)" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"><path d="M0-19v-9"/><path d="M0-28l11 4l-11 4z" fill="${colour(c.siege)}"/><path d="M-17 9l17-28l17 28z" fill="#fff6df"/><path d="M-17 9l17-28l-5 28z" fill="${colour(c.siege)}"/><path d="M-1 9l3-12l5 12z" fill="${INK}"/></g>` : ""}${c.folk ? `<g transform="translate(-37 -8)"><path d="M-12 11v-14l12-10l12 10v14z" fill="#fff6df" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><text y="8" class="folk">${c.folk}</text></g>` : ""}</g>`; }).join("")}</g>
    ${PROVINCE_IDS.map((p) => crowd(v.tokens.filter((t) => t.at === p), v.army).map((t, i, l) => `<g class="army${v.army === t.id && !t.more ? " on" : ""}${t.spent && !t.more ? " spent" : ""}" ${t.mine && !t.more ? `data-army="${t.id}" role="button" tabindex="0"` : `data-at="${p}"`} aria-label="${t.more ? `${t.more} more armies: ` : ""}${t.owner === "free" ? "Independent" : REALMS[t.owner].name} army, ${t.size} companies" transform="translate(${AT[p][0] + 48 + 34 * (l.length > 2 ? i : i % 2)} ${AT[p][1] - 6})"><circle r="25" fill="#0000"/><path d="M-16-19h32v18q0 13-16 21q-16-8-16-21z" fill="${colour(t.owner)}" stroke="${INK}" stroke-width="3"/><path d="M-12-15h24v5h-24z" fill="#fff9"/><text y="8" class="size">${t.more ? `+${t.more}` : t.size}</text></g>`).join("")).join("")}
    <g pointer-events="none">${PROVINCE_IDS.map((p) => { /* Words go on last, so that no castle or shield covers them. */ const [x, y] = AT[p], c = v.cities[p], side = west(p) ? 'x="-20" style="text-anchor:end"' : 'x="20"'; return `<g transform="translate(${x} ${y})">${c.siege ? `<text ${side} y="${c.mood === "Riot" && c.owner !== "free" ? 71 : 54}" class="flagged">Besieged</text>` : ""}${(c.siege ? c.mood === "Riot" : c.mood !== "Calm") && c.owner !== "free" ? `<text ${side} y="54" class="flagged ${c.mood.toLowerCase()}">${c.mood}${c.trend ? (c.trend > 0 ? " ▲" : " ▼") : ""}</text>` : ""}</g>`; }).join("")}</g>
  </svg>`;
}
