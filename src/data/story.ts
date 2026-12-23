import type { TypeId } from "./units";

export type Flag = "hild" | "horses" | "duncan" | "ransom";
export type Choice = { flag: Flag; label: string; reply: { who: TypeId; text: string }; effect: string };
export type Scene = { title: string; lines: { who: TypeId; text: string }[]; choices: Choice[] };

/** R-42: feeding the dale wins Hild; keeping the grain wins knights instead. */
export const HILD: Scene = {
  title: "The grain wagons",
  lines: [
    { who: "wymond", text: "Four wagons of grain they'd lifted, and a horse dealer at Yarm who'd trade a company of remounts for it." },
    { who: "hild", text: "That's our grain. Forty farms. I'm not asking as a favour, I'm telling you whose it is." },
  ],
  choices: [
    { flag: "hild", label: "Give the grain back to the dale", reply: { who: "hild", text: "Well. That's new. I've sixty bows and nobody worth pointing them for. Till now, maybe." },
      effect: "Hild Ravensworth joins you." },
    { flag: "horses", label: "Trade it for warhorses", reply: { who: "hild", text: "Then you're the third army this year. Mind the road." },
      effect: "A second company of knights joins you. Hild does not." },
  ],
};

/** R-43: only when Duncan was captured. */
export const DUNCAN: Scene = {
  title: "The singer",
  lines: [
    { who: "duncan", text: "You kept hitting me until there was nobody left to hide behind. I respect that. My mother would've liked you." },
    { who: "aldith", text: "He burned six barns." },
    { who: "duncan", text: "Five. The sixth was already on fire." },
  ],
  choices: [
    { flag: "duncan", label: "Give him back his axe and ask for his oath", reply: { who: "duncan", text: "Six barns, then. I'll build them back. After the fighting; I'm better at one than the other." },
      effect: "Duncan mac Raith joins you." },
    { flag: "ransom", label: "Ransom him and hire axemen", reply: { who: "duncan", text: "They'll pay. They'll moan about it, but they'll pay." },
      effect: "Two more companies of axemen join you. Duncan goes home." },
  ],
};
export const DUNCAN_FLED = "Duncan mac Raith ran when his men ran. Nobody took him, so nobody can ask him to stay.";
