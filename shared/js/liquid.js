/*
 * uiLiquid.level(svg, fraction, { delay }) — move a liquid (shared/
 * liquid.ts) to a new level: it rises with an overshoot and a pour, or
 * drains. The first call takes over from the level the markup rendered
 * (its `transform` attribute) without animating. The svg carries its own
 * empty/full translates (`data-liquid-empty` / `data-liquid-full`).
 * Components whose level follows a state CSS can see (Rating, LikeButton)
 * do not need this; LiquidGauge does.
 */
(() => {
  const timers = new WeakMap();

  function level(svg, fraction, { delay = 0 } = {}) {
    if (!svg) return;
    const f = Math.max(0, Math.min(1, Number(fraction) || 0));
    const empty = Number(svg.dataset.liquidEmpty);
    const full = Number(svg.dataset.liquidFull);
    const y = empty + (full - empty) * f;
    const live = svg.hasAttribute("data-liquid-live");
    const prev = live ? Number(svg.dataset.liquidLevel) : null;
    svg.dataset.liquidLevel = String(f);
    svg.style.setProperty("--liquid-delay", `${delay}ms`);
    if (!live) {
      // Take over without a transition: the level is where the markup put it.
      svg.style.setProperty("--liquid-y", `${y}px`);
      svg.setAttribute("data-liquid-live", "");
      return;
    }
    if (prev !== f && !globalThis.uiMotion?.reduced()) {
      svg.classList.remove("is-pouring", "is-draining");
      void svg.getBoundingClientRect();
      svg.classList.add(f > prev ? "is-pouring" : "is-draining");
      clearTimeout(timers.get(svg));
      timers.set(svg, setTimeout(() => svg.classList.remove("is-pouring", "is-draining"), 2400 + delay));
    }
    svg.style.setProperty("--liquid-y", `${y}px`);
  }

  globalThis.uiLiquid = { level };
})();
