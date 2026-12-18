/*
 * A `<details data-dismissible>` used as a small floating menu (the
 * Breadcrumb's folded "…") behaves like the kit's other panels once open:
 * it joins uiLayer, so a press outside closes it, Escape closes it with
 * focus back on its `<summary>`, and a link or button picked inside closes
 * it. Without the script it stays a plain disclosure.
 */
(() => {
  function shut(details) {
    globalThis.uiLayer?.closed(details);
    details.open = false;
  }

  // `toggle` does not bubble: capture.
  document.addEventListener("toggle", (event) => {
    const details = event.target;
    if (!(details instanceof HTMLDetailsElement) || !details.hasAttribute("data-dismissible")) return;
    if (!details.open) {
      globalThis.uiLayer?.closed(details);
      return;
    }
    globalThis.uiLayer?.open(details, {
      trigger: details.querySelector(":scope > summary"),
      close: () => (details.open = false),
    });
  }, true);

  document.addEventListener("click", (event) => {
    const pick = event.target.closest?.("details[data-dismissible][open] :is(a[href], button)");
    if (pick) shut(pick.closest("details[data-dismissible]"));
  });
})();
