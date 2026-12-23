/*
 * ActivityHeatmap ([data-heatmap]):
 * - Detail: hovering or focusing a day writes its words (the sr-only text
 *   inside it, what a screen reader reads) into `[data-heatmap-detail]`,
 *   which is aria-hidden; leaving puts `data-heatmap-idle` back.
 * - Keyboard: the days are one Tab stop (roving tabindex). ←/→ step a week
 *   (mirrored in a right-to-left page, where the weeks run leftwards), ↑/↓
 *   a day, Home/End jump to the first and last day.
 * - Entrance: a grid not on screen at load gets `.heatmap--rise` and each
 *   day its week as --w (CSSOM); `.is-in` when it comes into view plays
 *   the rise once. One on screen at load stands still.
 */
(() => {
  function setup(root) {
    const grid = root.querySelector(".heatmap__grid");
    const detail = root.querySelector("[data-heatmap-detail]");
    if (!grid) return;
    const days = () => [...grid.querySelectorAll(".heatmap__day")];
    const idle = root.getAttribute("data-heatmap-idle") ?? "";
    const say = (day) => {
      if (detail) detail.textContent = day ? day.textContent.trim() : idle;
    };

    grid.addEventListener("pointerover", (event) => {
      const day = event.target.closest?.(".heatmap__day");
      if (day) say(day);
    });
    grid.addEventListener("pointerleave", () => {
      say(grid.contains(document.activeElement) ? document.activeElement.closest(".heatmap__day") : null);
    });
    grid.addEventListener("focusin", (event) => say(event.target.closest(".heatmap__day")));
    grid.addEventListener("focusout", (event) => {
      if (!grid.contains(event.relatedTarget)) say(null);
    });

    grid.addEventListener("keydown", (event) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const all = days();
      const at = all.indexOf(event.target);
      if (at < 0) return;
      const rtl = getComputedStyle(grid).direction === "rtl";
      const week = rtl ? -7 : 7;
      const next = {
        ArrowLeft: at - week,
        ArrowRight: at + week,
        ArrowUp: at - 1,
        ArrowDown: at + 1,
        Home: 0,
        End: all.length - 1,
      }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      const to = all[Math.max(0, Math.min(all.length - 1, next))];
      for (const day of all) day.tabIndex = day === to ? 0 : -1;
      to.focus();
    });

    if (root.hasAttribute("data-heatmap-still")) return;
    const box = grid.getBoundingClientRect();
    if (box.top < innerHeight && box.bottom > 0) return;
    days().forEach((day, i) => day.style.setProperty("--w", String(Math.floor(i / 7))));
    root.classList.add("heatmap--rise");
    if (!("IntersectionObserver" in globalThis)) return root.classList.add("is-in");
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      root.classList.add("is-in");
      io.disconnect();
    }, { threshold: 0.3 });
    io.observe(grid);
  }

  globalThis.uiInit("[data-heatmap]", setup);
})();
