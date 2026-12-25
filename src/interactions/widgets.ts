import { nextTabIndex } from "../lib/tabs";

/** Accessible tab groups with click + left/right keyboard switching. */
export function initTabs(): void {
  const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>(".tab-btn"));
  const panes = Array.from(document.querySelectorAll<HTMLElement>(".tab-pane"));
  if (!buttons.length) return;

  function activate(name: string): void {
    for (const btn of buttons) {
      const active = btn.dataset.tab === name;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", String(active));
    }
    for (const pane of panes) {
      pane.classList.toggle("active", pane.id === `tab-${name}`);
    }
  }

  buttons.forEach((btn, index) => {
    btn.addEventListener("click", () => activate(btn.dataset.tab ?? ""));
    btn.addEventListener("keydown", (event) => {
      const next = nextTabIndex(index, buttons.length, event.key);
      if (next === null) return;
      event.preventDefault();
      buttons[next]?.focus();
      activate(buttons[next]?.dataset.tab ?? "");
    });
  });
}

/** Fallback copy path for non-secure contexts and browsers that reject the Clipboard API. */
function legacyCopy(text: string): boolean {
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.setAttribute("readonly", "");
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  ta.style.pointerEvents = "none";
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  document.body.removeChild(ta);
  return ok;
}

/** Copy buttons read the adjacent <pre> text and confirm with a transient label. */
export function initCopyButtons(): void {
  document.querySelectorAll<HTMLButtonElement>("[data-copy]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const block = btn.closest(".code-block");
      const pre = block?.querySelector("pre");
      if (!pre) return;

      const text = pre.innerText.replace(/\u00a0/g, " ");
      const original = btn.dataset.originalText ?? btn.textContent ?? "复制";
      btn.dataset.originalText = original;

      let copied = false;
      if (navigator.clipboard && window.isSecureContext) {
        try {
          await navigator.clipboard.writeText(text);
          copied = true;
        } catch {
          copied = false;
        }
      }
      if (!copied) copied = legacyCopy(text);

      btn.textContent = copied ? "已复制 ✓" : "复制失败";
      btn.classList.toggle("copied", copied);

      window.setTimeout(() => {
        btn.textContent = original;
        btn.classList.remove("copied");
      }, 1800);
    });
  });
}

/** Mobile menu toggle, outside click and Escape to close. */
export function initMobileMenu(): void {
  const toggle = document.getElementById("menuToggle");
  const menu = document.getElementById("mobileMenu");
  if (!toggle || !menu) return;

  const setOpen = (open: boolean): void => {
    menu.classList.toggle("open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "关闭菜单" : "打开菜单");
  };

  toggle.addEventListener("click", () => setOpen(!menu.classList.contains("open")));
  menu.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => setOpen(false));
  });
  document.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Node)) return;
    if (!menu.contains(target) && !toggle.contains(target)) setOpen(false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && menu.classList.contains("open")) setOpen(false);
  });
}

/** FAQ accordion: only one item stays open at a time. */
export function initFaq(): void {
  const items = Array.from(document.querySelectorAll<HTMLDetailsElement>(".faq-item"));
  items.forEach((item) => {
    item.addEventListener("toggle", () => {
      if (!item.open) return;
      items.forEach((other) => {
        if (other !== item) other.open = false;
      });
    });
  });
}

/** Adds a class once the page has fully loaded (used for entry transitions). */
export function markLoaded(): void {
  window.addEventListener("load", () => {
    document.body.classList.add("loaded");
  });
}
