import "./styles.css";
import { initReveal } from "./interactions/reveal";
import { initScrollShell } from "./interactions/scroll";
import {
  initCopyButtons,
  initFaq,
  initMobileMenu,
  initTabs,
  markLoaded,
} from "./interactions/widgets";

initScrollShell();
initReveal();
initTabs();
initCopyButtons();
initMobileMenu();
initFaq();
markLoaded();
