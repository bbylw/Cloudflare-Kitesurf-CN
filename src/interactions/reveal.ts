/** Reveal-on-scroll, staggered children, WPT bar animation and hero number counters. */
export function initReveal(): void {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const revealEls = document.querySelectorAll<HTMLElement>(".reveal");

  if (reduceMotion || !("IntersectionObserver" in window)) {
    revealEls.forEach((el) => el.classList.add("on"));
  } else {
    const revealObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add("on");
          revealObserver.unobserve(entry.target);
        }
      },
      { threshold: 0.1, rootMargin: "0px 0px -40px 0px" },
    );

    const groups = [
      ".metrics",
      ".problem-grid",
      ".features",
      ".principles",
      ".stack-grid",
      ".standards",
      ".split",
      ".faq-list",
      ".components",
      ".deploy-grid",
      ".devtools-grid",
      ".packages-grid",
      ".mirror-grid",
    ];
    for (const selector of groups) {
      const container = document.querySelector(selector);
      if (!container) continue;
      Array.from(container.children).forEach((child, index) => {
        if (child instanceof HTMLElement && child.classList.contains("reveal")) {
          child.style.transitionDelay = `${Math.min(index * 70, 420)}ms`;
        }
      });
    }
    revealEls.forEach((el) => revealObserver.observe(el));
  }

  // WPT coverage bars
  const stdCells = document.querySelectorAll<HTMLElement>(".std-cell[data-pct]");
  if (stdCells.length) {
    const fill = (cell: HTMLElement, delay = 0): void => {
      const bar = cell.querySelector<HTMLElement>(".bar");
      if (!bar) return;
      const pct = cell.dataset.pct ?? "0";
      window.setTimeout(() => {
        bar.style.width = `${pct}%`;
      }, delay);
    };

    if (reduceMotion || !("IntersectionObserver" in window)) {
      stdCells.forEach((cell) => fill(cell));
    } else {
      const barObserver = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            fill(entry.target as HTMLElement, 200);
            barObserver.unobserve(entry.target);
          }
        },
        { threshold: 0.35 },
      );
      stdCells.forEach((cell) => barObserver.observe(cell));
    }
  }

  // Hero counters
  const counters = document.querySelectorAll<HTMLElement>(".metric .num[data-count]");
  if (counters.length && !reduceMotion) {
    const animateCount = (el: HTMLElement): void => {
      const target = Number.parseFloat(el.dataset.count ?? "0");
      const suffix = el.dataset.suffix ?? "";
      const isDecimal = (el.dataset.count ?? "").includes(".");
      const duration = 1400;
      const start = performance.now();

      const tick = (now: number): void => {
        const t = Math.min((now - start) / duration, 1);
        const eased = t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
        const value = target * eased;
        el.textContent = `${isDecimal ? value.toFixed(1) : Math.round(value)}${suffix}`;
        if (t < 1) requestAnimationFrame(tick);
        else el.textContent = `${el.dataset.count ?? ""}${suffix}`;
      };
      requestAnimationFrame(tick);
    };

    if ("IntersectionObserver" in window) {
      const countObserver = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            animateCount(entry.target as HTMLElement);
            countObserver.unobserve(entry.target);
          }
        },
        { threshold: 0.5 },
      );
      counters.forEach((el) => countObserver.observe(el));
    } else {
      counters.forEach(animateCount);
    }
  }
}
