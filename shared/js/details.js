/*
 * A `<details data-dismissible>` used as a small floating menu (the
 * Breadcrumb's folded "…") behaves like the kit's other panels once open:
 * it joins uiLayer, so a press outside closes it, Escape closes it with
 * focus back on its `<summary>`, and a link or button picked inside closes
 * it. Without the script it stays a plain disclosure.
 *
 * It also holds what opens and closes a `<details>` at once, for a script
 * about to scroll to or focus something inside a closed one (form.js: a
 * field the submit refused; collapsible.js: a deep link):
 *
 *   uiDetails.shut(details)     closed, or on its way shut
 *   uiDetails.siblings(row)     the other open rows of a kit row's own
 *                               exclusive accordion
 *   uiDetails.close(details)    closed now, with no transition
 *   uiDetails.open(details)     open now, the rest of its accordion closed
 *                               now (a plain `<details name>` is the
 *                               browser's to keep exclusive)
 *   uiDetails.waits(el)         closed ones hide `el`, and nothing else does
 *   uiDetails.reveal(el)        opens every `<details>` whose content holds
 *                               `el`, the outermost first; true when one of
 *                               them was shut. The page is laid out as it
 *                               will stay, so `el` can be scrolled to.
 */
(() => {
  const ROW = "details.collapsible";
  const isShut = (details) => !details.open || details.classList.contains("is-closing");

  /** The accordion a kit row is a row of: not one it only stands inside, in another row's panel. */
  function groupOf(row) {
    const around = row.parentElement?.closest(`[data-accordion-group], ${ROW}`);
    return around?.matches("[data-accordion-group]") ? around : null;
  }
  function siblings(row) {
    const group = row.matches(ROW) ? groupOf(row) : null;
    if (!group) return [];
    return [...group.querySelectorAll(`${ROW}[open]`)].filter((other) => other !== row && groupOf(other) === group);
  }

  /** Nothing left animating (collapsible.js marks a moving row and its panel). */
  function set(details, on) {
    details.classList.remove("is-closing");
    details.querySelector(":scope > .collapsible__panel")?.classList.remove("is-collapsed", "is-animating");
    details.open = on;
  }
  const close = (details) => set(details, false);
  function open(details) {
    siblings(details).forEach(close);
    if (isShut(details)) set(details, true);
  }

  /** Every `<details>` with `el` in its content (its summary always shows), the outermost first. */
  function around(el) {
    const out = [];
    for (let at = el?.parentElement?.closest("details"); at; at = at.parentElement?.closest("details")) {
      if (!at.querySelector(":scope > summary")?.contains(el)) out.unshift(at);
    }
    return out;
  }
  function reveal(el) {
    const boxes = around(el);
    const hidden = boxes.some(isShut);
    boxes.forEach(open);
    return hidden;
  }
  function waits(el) {
    const closed = around(el).filter((details) => !details.open);
    // How an engine hides a closed one's content is its own; every other element says so itself.
    for (let at = el; closed.length && at; at = at.parentElement) {
      if (at.hidden || (!closed.includes(at.parentElement) && getComputedStyle(at).display === "none")) return false;
    }
    return closed.length > 0;
  }

  globalThis.uiDetails = { shut: isShut, siblings, close, open, waits, reveal };

  function dismiss(details) {
    globalThis.uiLayer.closed(details);
    details.open = false;
  }

  // `toggle` does not bubble: capture.
  document.addEventListener("toggle", (event) => {
    const details = event.target;
    if (!(details instanceof HTMLDetailsElement) || !details.hasAttribute("data-dismissible")) return;
    if (!details.open) {
      globalThis.uiLayer.closed(details);
      return;
    }
    globalThis.uiLayer.open(details, {
      trigger: details.querySelector(":scope > summary"),
      close: () => (details.open = false),
    });
  }, true);

  document.addEventListener("click", (event) => {
    const pick = event.target.closest?.("details[data-dismissible][open] :is(a[href], button)");
    if (pick) dismiss(pick.closest("details[data-dismissible]"));
  });
})();
