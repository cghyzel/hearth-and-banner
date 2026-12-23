import type { Journey } from "./core/journey";
import { BATTLES } from "./data/battles";
import { UNITS } from "./data/units";

export const KEY = "hearth-and-banner";
export type Store = Pick<Storage, "getItem" | "setItem">;

function valid(x: unknown): x is Journey {
  const j = x as Journey;
  if (!j || typeof j !== "object" || j.version !== 5 || !BATTLES[j.index]) return false;
  if (!["muster", "battle", "result", "story", "done"].includes(j.stage)) return false;
  if (![j.seed, j.tries].every(Number.isFinite) || ![j.flags, j.line, j.ratings].every(Array.isArray)) return false;
  if (!Number.isInteger(j.index) || !j.line.every((p) => p && Object.hasOwn(UNITS, p.type) && [0, 1].includes(p.row) && [0, 1, 2, 3].slice(0, j.narrow ? 3 : 4).includes(p.col))) return false;
  const purse = (p: Journey["past"][number]) => !!p && Number.isFinite(p.silver) && Array.isArray(p.forHire) && p.forHire.every((t) => Object.hasOwn(UNITS, t))
    && Array.isArray(p.army) && p.army.every((c) => c && Object.hasOwn(UNITS, c.type) && [c.id, c.men].every(Number.isFinite) && [c.arms, c.armour].every((k) => [0, 1, 2].includes(k)));
  if (!purse(j) || !Array.isArray(j.past) || !j.past.every(purse) || !j.line.every((p) => j.army.some((c) => c.id === p.id && c.type === p.type))) return false;
  if (["battle", "result", "story"].includes(j.stage)) {
    const b = j.battle;
    if (!b || !Array.isArray(b.units) || !Array.isArray(b.order) || !Array.isArray(b.log) || !Number.isFinite(b.rng)) return false;
    if (!b.units.every((u) => u && Object.hasOwn(UNITS, u.type) && Number.isFinite(u.troops) && Number.isFinite(u.morale) && [u.arms, u.armour].every((k) => [0, 1, 2].includes(k)) && !!u.rest)) return false;
    if ((j.stage === "battle" && !b.order.length) || !b.order.every((id) => b.units.some((u) => u.id === id))) return false;
    if (!b.field || typeof b.field !== "object" || !Number.isFinite(b.round) || ![null, "win", "loss", "retreat"].includes(b.outcome)) return false;
    if ((j.stage === "battle") !== (b.outcome === null)) return false;
  }
  return true;
}

/** R-51: anything unreadable is dropped. */
export function load(store: Store | null): Journey | null {
  try {
    const j: unknown = JSON.parse(store?.getItem(KEY) ?? "null");
    return valid(j) ? j : null;
  } catch {
    return null;
  }
}
export function save(store: Store | null, j: Journey): void {
  try { store?.setItem(KEY, JSON.stringify(j)); } catch { /* full or blocked: the game just isn't remembered */ }
}
export function browserStore(): Store | null {
  try { return window.localStorage; } catch { return null; }
}
