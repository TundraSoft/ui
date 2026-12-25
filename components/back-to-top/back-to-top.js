/*
 * Back to top: `[data-back-to-top]` buttons show (hidden cleared, the CSS
 * rise plays) once the page has scrolled past `data-back-to-top-threshold`
 * px and hide again (uiMotion.exit, then hidden) above it. A click scrolls
 * to the top — smooth unless reduced motion is preferred — and moves focus
 * to the main content (#main-content, else <main>, else the first link or
 * control), so a keyboard user continues from the top too. A static button
 * (no threshold attribute) only scrolls.
 */
(() => {
  const buttons = () => document.querySelectorAll("[data-back-to-top][data-back-to-top-threshold]");

  function sync(button) {
    const given = button.getAttribute("data-back-to-top-threshold");
    const threshold = given && Number(given) >= 0 ? Number(given) : 600;
    const show = scrollY > threshold;
    if (show) {
      if (!button.hidden && !globalThis.uiMotion.isExiting(button)) return;
      globalThis.uiMotion.cancelExit(button);
      button.hidden = false;
      return;
    }
    if (button.hidden || globalThis.uiMotion.isExiting(button)) return;
    globalThis.uiMotion.exit(button, () => {
      button.hidden = true;
    });
  }

  const syncAll = () => buttons().forEach(sync);

  let queued = false;
  const schedule = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      syncAll();
    });
  };

  document.addEventListener("click", (event) => {
    const button = event.target.closest?.("[data-back-to-top]");
    if (!button) return;
    scrollTo({ top: 0, left: 0, behavior: globalThis.uiMotion.reduced() ? "auto" : "smooth" });
    // The first that is on screen (a phone may show SplitLayout's list alone).
    const target = [document.getElementById("main-content"), document.querySelector("main")]
      .find((el) => el?.getClientRects().length) ?? globalThis.uiFocus.first(document);
    if (!target) return;
    if (!target.hasAttribute("tabindex") && !/^(A|BUTTON|INPUT|SELECT|TEXTAREA)$/.test(target.tagName)) {
      target.setAttribute("tabindex", "-1");
    }
    target.focus({ preventScroll: true });
  });

  addEventListener("scroll", schedule, { passive: true });
  addEventListener("resize", schedule, { passive: true });
  addEventListener("load", syncAll);
  globalThis.uiInit("[data-back-to-top][data-back-to-top-threshold]", sync);
})();
