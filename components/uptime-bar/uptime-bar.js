/*
 * UptimeBar ([data-uptime]):
 * - Detail: hovering or focusing a bar writes its `data-uptime-text` into
 *   the `[data-uptime-detail]` line (aria-hidden: the bar's own sr-only
 *   label is what a screen reader reads); leaving goes back to the
 *   focused day, or puts `data-uptime-idle` back. In tip mode the bars carry `data-tip` and tooltip.js shows it.
 * - Keyboard: the bars are one Tab stop (roving tabindex); ←/→ step
 *   (the way the page reads), Home/End jump, skipping bars a phone hides.
 * - Entrance: a list that is not yet on screen gets `.uptime--rise` and
 *   each bar its index as --i (CSSOM); `.is-in` when it comes into view
 *   plays the rise and the incident rings, once. One already on screen at
 *   load is left standing, so nothing flashes.
 */
(() => {
  const shown = (el) => getComputedStyle(el).display !== "none";

  function setup(root) {
    const list = root.querySelector(".uptime__bars");
    const detail = root.querySelector("[data-uptime-detail]");
    if (!list) return;
    const days = () => [...list.querySelectorAll(".uptime__day")];
    const idle = root.getAttribute("data-uptime-idle") ?? "";
    const say = (day) => {
      if (detail) detail.textContent = day?.getAttribute("data-uptime-text") ?? idle;
    };

    list.addEventListener("pointerover", (event) => {
      const day = event.target.closest?.(".uptime__day");
      if (day) say(day);
    });
    list.addEventListener("pointerleave", () => {
      say(list.contains(document.activeElement) ? document.activeElement.closest(".uptime__day") : null);
    });
    list.addEventListener("focusin", (event) => say(event.target.closest(".uptime__day")));
    list.addEventListener("focusout", (event) => {
      if (!list.contains(event.relatedTarget)) say(null);
    });

    list.addEventListener("keydown", (event) => {
      const all = days().filter(shown);
      const to = globalThis.uiKeys.move(event, all, { axis: "x", within: list, wrap: false });
      if (!to) return;
      event.preventDefault();
      for (const day of days()) day.tabIndex = day === to ? 0 : -1;
      to.focus();
    });

    if (root.hasAttribute("data-uptime-still")) return;
    const box = list.getBoundingClientRect();
    if (box.top < innerHeight && box.bottom > 0) return;
    const all = days();
    all.forEach((day, i) => day.style.setProperty("--i", String(i)));
    root.style.setProperty("--uptime-count", String(all.length));
    root.classList.add("uptime--rise");
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      root.classList.add("is-in");
      io.disconnect();
    }, { threshold: 0.4 });
    io.observe(list);
  }

  globalThis.uiInit("[data-uptime]", setup);
})();
