import "./style.css";
import { play } from "./ui/campaign";
import { browserStore } from "./storage";

play(document.querySelector<HTMLElement>("#app")!, browserStore());

// R-453: from the second visit on, the game opens without the internet.
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => void navigator.serviceWorker.register("./sw.js").catch(() => { /* played online only */ }));
}
