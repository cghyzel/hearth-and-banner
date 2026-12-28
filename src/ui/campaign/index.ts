import type { Store } from "../../storage";
import { listen } from "../install";
import { press } from "./orders";
import { draw } from "./screen";
import { game, open } from "./shared";

/** The title page, the map, and the way in and out of battles. */
export function play(root: HTMLElement, store: Store | null): void {
  open(root, store);
  game.root.addEventListener("click", (e) => {
    // A tap that has already changed the page isn't a tap on the new one.
    if (game.page === "battle" || !game.root.contains(e.target as Node)) return;
    const sum = (e.target as Element).closest("summary");
    if (sum) { const d = sum.parentElement as HTMLDetailsElement; game.folds.set(d.dataset.fold!, !d.open); return; }
    const el = (e.target as Element).closest<HTMLElement>("button, [data-army], [data-at]");
    // R-439: a tap on the sea lowers the panel.
    if (!el && (e.target as Element).closest(".island")) game.root.querySelector(".realm")!.scrollTo?.({ top: 0, behavior: "smooth" });
    if (el?.dataset.do === "slide") {
      if (el.matches(".tomap") && !game.root.querySelector(".realm.up")) return;
      const all = game.root.querySelector<HTMLElement>(".realm")!;
      all.scrollTo({
        top: all.scrollTop > 8
          ? 0
          : all.scrollHeight - all.clientHeight > 0
            ? all.querySelector("aside")!.offsetTop - all.querySelector("header")!.offsetHeight
            : 0, behavior: "smooth"
      });
      return;
    }
    if (el && !(el as HTMLButtonElement).disabled) press(el.dataset);
  });
  game.root.addEventListener("input", (e) => {
    const el = e.target as HTMLTextAreaElement;
    if (el.dataset.draft !== undefined) game.draft = el.value;
  });
  game.root.addEventListener("keydown", (e) => {
    const el = e.target as HTMLElement;
    // R-397: one line at a time, so Return adds it.
    if (el.dataset.draft !== undefined) { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); press({ do: "write" }); } return; }
    if (game.page !== "battle"
      && ["Enter", " "].includes(e.key)
      && el.getAttribute("role") === "button") { e.preventDefault(); press(el.dataset); }
  });
  listen(() => { if (game.page === "title") draw(); });
  try { draw(); } catch { game.campaign = null; game.battle = null; game.page = "title"; draw(); }
}
