import "./style.css";
import { play } from "./ui/campaign";
import { browserStore } from "./storage";

play(document.querySelector<HTMLElement>("#app")!, browserStore());
