import type { TypeId } from "./units";

export type Flag = "hild" | "horses" | "duncan" | "ransom" | "voss";
export type Choice = { flag: Flag; label: string; hint: string; reply: { who: TypeId; text: string }; effect: string };
export type Scene = { title: string; lines: { who: TypeId; text: string }[]; choices: Choice[] };

/** R-42: feeding the dale wins Hild; keeping the grain wins knights instead. */
export const HILD: Scene = {
  title: "The grain wagons",
  lines: [
    { who: "wymond", text: "Four wagons of grain they'd lifted, and a horse dealer at Yarm who'd trade a company of remounts for it." },
    { who: "hild", text: "That's our grain. Forty farms. I'm not asking as a favour, I'm telling you whose it is." },
  ],
  choices: [
    { flag: "hild", label: "Give the grain back to the dale", hint: "Hild and her archers", reply: { who: "hild", text: "Well. That's new. I've my own company, sixty bows besides, and nobody worth pointing them for. Till now, maybe." },
      effect: "Hild Ravensworth joins you with her own company, and sixty archers of the dale." },
    { flag: "horses", label: "Trade it for warhorses", hint: "A company of knights", reply: { who: "hild", text: "Then you're the third army this year. Mind the road." },
      effect: "Eighty knights join you. Hild does not." },
  ],
};

/** R-43: only when Duncan was captured. */
export const DUNCAN: Scene = {
  title: "The singer",
  lines: [
    { who: "duncan", text: "You came looking for me in the middle of all that. I respect it. My mother would've liked you." },
    { who: "aldith", text: "He burned six barns." },
    { who: "duncan", text: "Five. The sixth was already on fire." },
  ],
  choices: [
    { flag: "duncan", label: "Give him back his axe and ask for his oath", hint: "Duncan and his axemen", reply: { who: "duncan", text: "Six barns, then. I'll build them back. After the fighting; I'm better at one than the other." },
      effect: "Duncan mac Raith joins you, with eighty axemen." },
    { flag: "ransom", label: "Ransom him to his people", hint: "160 silver", reply: { who: "duncan", text: "They'll pay. They'll moan about it, but they'll pay." },
      effect: "160 silver. Duncan goes home." },
  ],
};
export const DUNCAN_FLED = "Too many of his men had gone, and Duncan mac Raith slipped away with the rest. Nobody took him, so nobody can ask him to stay. He left his camp behind, though: 90 silver and most of a song.";

/** R-144: what a general says when taken, or when getting away. */
export const TAKEN: Partial<Record<TypeId, string>> = {
  duncan: "Right. That's me sat on. Is there any of that pig left?",
  voss: "I yield! Somebody write down how well I did it.",
};
export const AWAY: Partial<Record<TypeId, string>> = {
  duncan: "Not today, Thorne! I've another verse yet!",
  voss: "Fall back! I'll go first, and show you how it's done.",
};
/** R-144: the general's words after each win. */
export const WON = [
  "That's the cattle back. Count them. Then count them again, Wymond's been near them.",
  "They came with a song and left without one. See to the wounded, theirs as well.",
  "The ford's ours. Get a fire lit, before we lose more to the wet than we did to Voss.",
  "The moor's held. Somebody find Maud and tell her it's over. Loudly.",
  "Still standing. Three hundred years, and one very bad morning.",
];

/** R-110: the end of the later wars. */
export const LATE_CLOSING: { who: TypeId; text: string }[] = [
  { who: "voss", text: "My great-great-grandfather had the room without the view. I'd hoped the family was past all that." },
  { who: "maud", text: "Three hundred years that tower's stood, and it only needed one new door. I'd call that a good day." },
  { who: "aldith", text: "The tower stands. I'll want the shot dug out of it before supper." },
];
/** R-44: the last scene, drawn from what happened. */
export function closing(flags: Flag[]): { who: TypeId; text: string }[] {
  const has = (f: Flag) => flags.includes(f);
  return [
    ...(has("voss") ? [{ who: "voss" as const, text: "I surrender, warmly and without reservation. I've a very good oath I've hardly used." },
      { who: "aldith" as const, text: "Put him in the tower. The room without the view." }]
      : [{ who: "aldith" as const, text: "Voss got away. He'll be somebody's loyal friend by Sunday." }]),
    ...(has("duncan") ? [{ who: "duncan" as const, text: "Six barns. I've not forgotten. Who's got a hammer?" }] : []),
    ...(has("ransom") ? [{ who: "wymond" as const, text: "Duncan's people paid up. He sent a note. It's mostly a song." }] : []),
    ...(has("hild") ? [{ who: "hild" as const, text: "The dale's fed and the ford's open. That's more than the last three armies managed." }]
      : [{ who: "wymond" as const, text: "The dale's shut its doors to us. Forty farms, and not one light. Those were good horses, though." }]),
  ];
}
