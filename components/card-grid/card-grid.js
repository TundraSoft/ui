/*
 * CardGrid (components/card-grid): the bulk bar mirrors the cards'
 * checkboxes ([data-card-select] inside [data-card-grid]); the checkboxes
 * stay the truth the server reads (they join the bulk form by their `form`
 * attribute). Once any card is ticked the bar turns active (`.is-active`)
 * with the count, said politely once the ticking pauses; "Select N on this
 * page" ([data-card-grid-all]) ticks every card shown and hides while all
 * are ticked; a card a filter hides (`filter:applied`) is unticked, so it
 * never posts; Clear ([data-card-grid-clear])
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
 *
 * The set itself (boxes, range, filter, announcement) is
 * shared/js/selection.js; the bar is drawn here.
 */
(() => {
  const { uiFocus, uiFormat, uiSelection } = globalThis;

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

  /** What a person can see: a filter hides a card's cell. */
  const shown = (box) => !box.closest("[hidden]");
  const picked = (list) => list.filter((box) => box.checked).length;

  const { boxes, pick, text } = uiSelection({
    root: "[data-card-grid]",
    box: "[data-card-select]:not([disabled])",
    row: ".card",
    on: "card--selected",
    shown,
    shift() {
      const held = shifted;
      shifted = false;
      return held;
    },
    count: "[data-card-grid-count]",
    one: "1 selected",
    other: "{n} selected",
    refresh,
    said: (grid) => text(grid, picked(boxes(grid, true))),
  });

  function refresh(grid) {
    const bar = grid.querySelector("[data-card-grid-bar]");
    if (!bar || bar.closest("[data-card-grid]") !== grid) return;
    const total = boxes(grid).length;
    const n = picked(boxes(grid));
    bar.classList.toggle("is-active", n > 0);
    const count = bar.querySelector("[data-card-grid-count]");
    if (count) count.textContent = text(grid, n);
    const all = bar.querySelector("[data-card-grid-all]");
    if (all) {
      all.hidden = total === 0 || n === total;
      all.textContent = uiFormat.fill(grid.getAttribute("data-label-select-all") || "Select {n} on this page", {
        n: total.toLocaleString("en-US"),
      });
    }
  }

  document.addEventListener("click", (event) => {
    const all = event.target.closest?.("[data-card-grid-all]");
    const clear = event.target.closest?.("[data-card-grid-clear]");
    const grid = (all ?? clear)?.closest("[data-card-grid]");
    if (!grid) return;
    pick(grid, boxes(grid, clear), Boolean(all));
    // The button pressed hides (all ticked / nothing ticked): focus moves
    // to the one that undoes it.
    uiFocus.to(grid.querySelector(clear ? "[data-card-grid-all]" : "[data-card-grid-clear]"));
  });

  globalThis.uiInit("[data-card-grid]", refresh);
})();
