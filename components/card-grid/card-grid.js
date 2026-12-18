/*
 * CardGrid (components/card-grid): the bulk bar mirrors the cards'
 * checkboxes ([data-card-select] inside [data-card-grid]); the checkboxes
 * stay the truth the server reads (they join the bulk form by their `form`
 * attribute). Once any card is ticked the bar turns active (`.is-active`)
 * with the count; "Select all N" ([data-card-grid-all]) ticks every card
 * on the page and hides while all are ticked; Clear ([data-card-grid-clear])
 * unticks them and hands focus to "Select all". Wording comes from the
 * grid's `data-label-count-one`, `data-label-count-other` and
 * `data-label-select-all` (`{n}` = the number); English only for
 * hand-written markup. Set up on load and for every grid a swap brings.
 *
 * Range: a checkbox toggled with Shift held (a Shift+click on it or on the
 * card that is its label, or Shift+Space on it) gives every enabled box
 * between it and the box toggled last the same state, as a table's rows
 * do. The `change` event carries no modifier keys, so the Shift of the
 * click or key that caused it is remembered for the one task.
 */
(() => {
  const boxesOf = (grid) =>
    [...grid.querySelectorAll("[data-card-select]")].filter((box) =>
      box.closest("[data-card-grid]") === grid && !box.disabled
    );
  const words = (grid, attr, fallback) => grid.getAttribute(attr) || fallback;
  const fmt = (n) => n.toLocaleString("en-US");

  function setBox(box, on) {
    box.checked = on;
    box.closest(".card")?.classList.toggle("card--selected", on);
  }

  function refresh(grid) {
    const bar = grid.querySelector("[data-card-grid-bar]");
    if (!bar || bar.closest("[data-card-grid]") !== grid) return;
    const boxes = boxesOf(grid);
    const n = boxes.filter((box) => box.checked).length;
    bar.classList.toggle("is-active", n > 0);
    const count = bar.querySelector("[data-card-grid-count]");
    if (count) {
      const one = words(grid, "data-label-count-one", "1 selected");
      const other = words(grid, "data-label-count-other", "{n} selected");
      count.textContent = n === 1 ? one : other.replace("{n}", fmt(n));
    }
    const all = bar.querySelector("[data-card-grid-all]");
    if (all) {
      all.hidden = boxes.length === 0 || n === boxes.length;
      all.textContent = words(grid, "data-label-select-all", "Select all {n}").replace("{n}", fmt(boxes.length));
    }
  }

  /** The box each grid toggled last: the other end of a Shift range. */
  const anchors = new WeakMap();
  /** Shift was held on the click or key that is about to toggle a box. */
  let shifted = false;
  const remember = (event) => {
    if (!event.target.closest?.("[data-card-grid]")) return;
    // A label's click forwards a second click to its box, which may not
    // carry the modifiers: keep what the first one said.
    shifted ||= event.shiftKey;
    // Only for the change this click or key causes, which comes in the same task.
    setTimeout(() => (shifted = false));
  };
  document.addEventListener("click", remember, true);
  // Space toggles a checkbox on keyup, through a click that may not carry Shift.
  document.addEventListener("keyup", (event) => {
    if (event.key === " " && event.target.matches?.("[data-card-select]")) remember(event);
  }, true);

  document.addEventListener("change", (event) => {
    const box = event.target;
    if (!box.matches?.("[data-card-select]")) return;
    const grid = box.closest("[data-card-grid]");
    if (!grid) return;
    const anchor = anchors.get(grid);
    if (shifted && anchor && anchor !== box && anchor.isConnected) {
      const boxes = boxesOf(grid);
      const [a, b] = [boxes.indexOf(anchor), boxes.indexOf(box)].sort((x, y) => x - y);
      if (a >= 0) boxes.slice(a, b + 1).forEach((other) => setBox(other, box.checked));
    }
    shifted = false;
    anchors.set(grid, box);
    refresh(grid);
  });

  document.addEventListener("click", (event) => {
    const all = event.target.closest?.("[data-card-grid-all]");
    const clear = event.target.closest?.("[data-card-grid-clear]");
    const grid = (all ?? clear)?.closest("[data-card-grid]");
    if (!grid) return;
    const boxes = boxesOf(grid);
    boxes.forEach((box) => setBox(box, Boolean(all)));
    refresh(grid);
    // The button pressed hides (all ticked / nothing ticked): focus moves
    // to the one that undoes it.
    grid.querySelector(clear ? "[data-card-grid-all]" : "[data-card-grid-clear]")?.focus();
  });

  globalThis.uiInit("[data-card-grid]", refresh);
})();
