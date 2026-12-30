/*
 * ActivityHeatmap ([data-heatmap]):
 * - Detail: hovering or focusing a day writes its words (the sr-only text
 *   inside it, what a screen reader reads) into `[data-heatmap-detail]`,
 *   which is aria-hidden; leaving puts `data-heatmap-idle` back.
 * - Keyboard: the days are one Tab stop (roving tabindex). ←/→ step a week
 *   (mirrored in a right-to-left page, where the weeks run leftwards), ↑/↓
 *   a day, Home/End jump to the first and last day. In
 *   `data-heatmap="hours"`, the hours of a week with a row per day, ←/→
 *   step an hour (mirrored too; past a day's last hour comes the next day's
 *   first) and ↑/↓ a day; a step that would leave the grid stays put.
 * - Entrance: a grid not on screen at load gets `.heatmap--rise` and each
 *   day its week (each hour its column) as --w (CSSOM); `.is-in` when it comes into view plays
 *   the rise once. One on screen at load stands still.
 */
(() => {
  function setup(root) {
    const grid = root.querySelector(".heatmap__grid");
    const detail = root.querySelector("[data-heatmap-detail]");
    if (!grid) return;
    // The list runs down the weeks, or along the hours of a day.
    const hours = root.getAttribute("data-heatmap") === "hours";
    const across = hours ? 1 : 7;
    const down = hours ? 24 : 1;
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
      const { uiKeys, uiFormat } = globalThis;
      const all = days();
      const at = all.indexOf(event.target);
      if (at < 0) return;
      const edge = uiKeys.edge(event);
      const by = uiKeys.step(event, { axis: "x", within: grid }) * across || uiKeys.step(event, { axis: "y" }) * down;
      if (!edge && !by) return;
      event.preventDefault();
      const to = edge
        ? all.at(edge === "first" ? 0 : -1)
        : all[hours ? at + by : uiFormat.clamp(at + by, 0, all.length - 1)] ?? all[at];
      for (const day of all) day.tabIndex = day === to ? 0 : -1;
      to.focus();
    });

    if (root.hasAttribute("data-heatmap-still")) return;
    const box = grid.getBoundingClientRect();
    if (box.top < innerHeight && box.bottom > 0) return;
    days().forEach((day, i) => day.style.setProperty("--w", String(hours ? i % 24 : Math.floor(i / 7))));
    root.classList.add("heatmap--rise");
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      root.classList.add("is-in");
      io.disconnect();
    }, { threshold: 0.3 });
    io.observe(grid);
  }

  globalThis.uiInit("[data-heatmap]", setup);
})();
