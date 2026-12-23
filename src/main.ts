import "./style.css";
import { mount } from "./ui/app";
import { browserStore } from "./storage";

mount(document.querySelector<HTMLElement>("#app")!, browserStore());
