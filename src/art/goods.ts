import type { GoodKind } from "../data/realm";

/** R-319: a small picture for each good, drawn about its middle, 24 across. */
const ART: Record<GoodKind, string> = {
  cattle: `<path d="M-6-3q-5-1-5-6q3 3 6 3h10q3 0 6-3q0 5-5 6l-1 6q-1 6-5 6t-5-6z" fill="#a8683a"/><path d="M-4 5q4-3 8 0q0 4-4 4t-4-4z" fill="#f3c9a8"/><path d="M-3 0v1M3 0v1" stroke-width="2.4"/>`,
  herring: `<path d="M-10 0q8-9 15 0l6-5v10l-6-5q-7 9-15 0z" fill="#8fb8d4"/><path d="M-6-1v.5M-1-4q2 4 0 8" />`,
  ore: `<path d="M-10 7l1-6l5-6l5-1l6 5l2 8z" fill="#8a8078"/><path d="M-7 4L-3-1L1 2L6-2" stroke-width="3.600"/><path d="M-7 4L-3-1L1 2L6-2" stroke="#fff" stroke-width="1.800"/><path d="M5-11q.5 3.500 4 4q-3.500 .5-4 4q-.5-3.500-4-4q3.500-.5 4-4z" fill="#fff" stroke-width="1.2"/>`,
  lead: `<path d="M-4-1q-1-6 4-6t4 6z" fill="#8994a8"/><path d="M-11 7q-1-7 5-7t5 7zM1 7q-1-7 5-7t5 7z" fill="#6b7587"/><path d="M-1.500-4.500h2M-8 2.500h2.500M4 2.500h2.500" stroke="#d3d9e3" stroke-width="1.6"/>`,
  wool: `<path d="M-4 5v5M5 5v5" stroke-width="2.6"/><path d="M-5 6a4 4 0 0 1-3-6a4 4 0 0 1 4-6a4.500 4.500 0 0 1 7-1a4 4 0 0 1 6 4a4 4 0 0 1-1 7a4 4 0 0 1-6 2a5 5 0 0 1-7 0z" fill="#fffaf0"/><path d="M-6-4q-5-1-6 4q1 4 4 3q3-2 2-7z" fill="#3d3a48"/>`,
  salt: `<path d="M-7-2l3-5l3-1l2-2l2 2l3 1l2 5z" fill="#fff"/><path d="M-7 1q-4 4-1 8h16q3-4-1-8z" fill="#c99a5b"/><path d="M-8-2h16q2 1.500 0 3h-16q-2-1.500 0-3z" fill="#e6c890"/><path d="M-2-5v.1M2-5.500v.1" stroke="#8fa3bd" stroke-width="1.8"/>`,
  oak: `<path d="M-3 9l1-6h4l1 6z" fill="#8a5a34"/><path d="M-9 0q-1-6 4-6q2-5 7-3q6 0 6 5q3 6-4 7h-9q-4 0-4-3z" fill="#6f9e42"/>`,
  iron: `<path d="M-6 3H5v8h-11z" fill="#a06a3a"/><path d="M-9-7H6l6 2.500-6 3v4.500h-14v-4.500h-1z" fill="#565f70"/><path d="M-5-4H3" stroke="#a9b2c2" stroke-width="1.6"/>`,
  grain: `<path d="M0 10v-15" /><path d="M0-10q4 4 0 7q-4-3 0-7zM0 0q0-6 6-6q0 6-6 6zM0 0q0-6-6-6q0 6 6 6zM0 6q0-6 6-6q0 6-6 6zM0 6q0-6-6-6q0 6 6 6z" fill="#f0c03a"/>`,
  tin: `<circle cx="-2" cy="-1" r="8.500" fill="#d5dbe4"/><circle cx="-2" cy="-1" r="4.800" fill="#eef1f6" stroke-width="1.4"/><path d="M4 10L9 1" stroke-width="4.400"/><ellipse cx="9.500" cy="-2" rx="2.600" ry="3.800" transform="rotate(28 9.500 -2)" fill="#aeb7c5"/><path d="M4 10L9 1" stroke="#aeb7c5" stroke-width="1.6"/>`,
  wine: `<path d="M-1.500 1h3v7h-3z" fill="#d9a22e"/><path d="M-6 10q1-3 6-3t6 3z" fill="#d9a22e"/><path d="M-8-7q0 10 8 10t8-10z" fill="#e8b93c"/><ellipse cy="-7" rx="8" ry="2.800" fill="#a3203f"/>`,
};
export const good = (p: GoodKind, back = "#fff6df") => `<g stroke="#17141f" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" fill="none"><circle r="15" fill="${back}" stroke-width="2.4"/>${ART[p]}</g>`;
export const goodIcon = (p: GoodKind) => `<svg class="good-icon" viewBox="-17 -17 34 34" aria-hidden="true">${good(p)}</svg>`;
