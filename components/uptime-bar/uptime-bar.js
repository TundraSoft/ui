/*
 * UptimeBar ([data-uptime]):
 * - Detail: hovering or focusing a bar writes its `data-uptime-text` into
 *   the `[data-uptime-detail]` line (aria-hidden: the bar's own sr-only
 *   label is what a screen reader reads); leaving puts `data-uptime-idle`
 *   back. In tip mode the bars carry `data-tip` and tooltip.js shows it.
 * - Keyboard: the bars are one Tab stop (roving tabindex); ←/→ step,
 *   Home/End jump, skipping bars a phone hides.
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
      if (!list.contains(document.activeElement)) say(null);
    });
    list.addEventListener("focusin", (event) => say(event.target.closest(".uptime__day")));
    list.addEventListener("focusout", (event) => {
      if (!list.contains(event.relatedTarget)) say(null);
    });

    list.addEventListener("keydown", (event) => {
      const all = days().filter(shown);
      const at = all.indexOf(event.target);
      if (at < 0) return;
      const next = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: all.length - 1 }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      const to = all[Math.max(0, Math.min(all.length - 1, next))];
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
    if (!("IntersectionObserver" in globalThis)) return root.classList.add("is-in");
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      root.classList.add("is-in");
      io.disconnect();
    }, { threshold: 0.4 });
    io.observe(list);
  }

  globalThis.uiInit("[data-uptime]", setup);
})();
