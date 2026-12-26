import type { ProvinceId } from "../data/realm";

/** R-319: a small picture for each province's good, drawn about its middle, 24 across. */
const ART: Record<ProvinceId, string> = {
  alba: `<path d="M-6-3q-5-1-5-6q3 3 6 3h10q3 0 6-3q0 5-5 6l-1 6q-1 6-5 6t-5-6z" fill="#a8683a"/><path d="M-4 5q4-3 8 0q0 4-4 4t-4-4z" fill="#f3c9a8"/><path d="M-3 0v1M3 0v1" stroke-width="2.4"/>`,
  lothian: `<path d="M-10 0q8-9 15 0l6-5v10l-6-5q-7 9-15 0z" fill="#8fb8d4"/><path d="M-6-1v.5M-1-4q2 4 0 8" />`,
  cumbria: `<path d="M-10 7l1-6l5-6l5-1l6 5l2 8z" fill="#5d6472"/><path d="M-6 4l2-4l3-1l1 3l-3 3zM3 4l1-3l2 1v2z" fill="#f4f8ff" stroke-width="1.4"/><path d="M5-11q.5 3.500 4 4q-3.500 .5-4 4q-.5-3.500-4-4q3.500-.5 4-4z" fill="#fff" stroke-width="1.2"/>`,
  northumbria: `<path d="M-5 0l2-7h6l2 7z" fill="#8994a8"/><path d="M-11 8l2-7h6l2 7zM1 8l2-7h6l2 7z" fill="#6b7587"/><path d="M-1-4h2M-7 4h2M5 4h2" stroke="#d3d9e3" stroke-width="1.6"/>`,
  york: `<path d="M-4 5v5M5 5v5" stroke-width="2.6"/><path d="M-5 6a4 4 0 0 1-3-6a4 4 0 0 1 4-6a4.500 4.500 0 0 1 7-1a4 4 0 0 1 6 4a4 4 0 0 1-1 7a4 4 0 0 1-6 2a5 5 0 0 1-7 0z" fill="#fffaf0"/><path d="M-6-4q-5-1-6 4q1 4 4 3q3-2 2-7z" fill="#3d3a48"/>`,
  mercia: `<path d="M-7-2l3-5l3-1l2-2l2 2l3 1l2 5z" fill="#fff"/><path d="M-7 1q-4 4-1 8h16q3-4-1-8z" fill="#c99a5b"/><path d="M-8-2h16q2 1.500 0 3h-16q-2-1.500 0-3z" fill="#e6c890"/><path d="M-2-5v.1M2-5.500v.1" stroke="#8fa3bd" stroke-width="1.8"/>`,
  gwynedd: `<path d="M-3 9l1-6h4l1 6z" fill="#8a5a34"/><path d="M-9 0q-1-6 4-6q2-5 7-3q6 0 6 5q3 6-4 7h-9q-4 0-4-3z" fill="#6f9e42"/>`,
  severn: `<path d="M-5 5h11v5h-11z" fill="#a06a3a"/><path d="M-11-6q4-1 7-1h13v5q-5 0-5 3l1 4h-9l1-4q-2-4-8-7z" fill="#565f70"/>`,
  wessex: `<path d="M0 10v-15" /><path d="M0-10q4 4 0 7q-4-3 0-7zM0 0q0-6 6-6q0 6-6 6zM0 0q0-6-6-6q0 6 6 6zM0 6q0-6 6-6q0 6-6 6zM0 6q0-6-6-6q0 6 6 6z" fill="#f0c03a"/>`,
  devon: `<path d="M3-5q7-1 6 5t-5 5" /><path d="M-4-10h7l-1 5q5 3 4 8q-1 4-3 6h-7q-3-2-3-6q0-5 4-8z" fill="#d5dbe4"/><path d="M-3-5h5" stroke-width="1.6"/><path d="M-4 1q-1 2 0 4" stroke="#fff" stroke-width="2"/>`,
  london: `<path d="M-1.500 1h3v7h-3z" fill="#d9a22e"/><path d="M-6 10q1-3 6-3t6 3z" fill="#d9a22e"/><path d="M-8-7q0 10 8 10t8-10z" fill="#e8b93c"/><ellipse cy="-7" rx="8" ry="2.800" fill="#a3203f"/>`,
};
export const good = (p: ProvinceId, back = "#fff6df") => `<g stroke="#17141f" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" fill="none"><circle r="15" fill="${back}" stroke-width="2.4"/>${ART[p]}</g>`;
export const goodIcon = (p: ProvinceId) => `<svg class="good-icon" viewBox="-17 -17 34 34" aria-hidden="true">${good(p)}</svg>`;
