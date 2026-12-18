/* Segmented: a thumb that glides to the checked option. The control is
 * still plain radios + labels (submits, works without JS); this only
 * measures the checked label and writes --segmented-x / --segmented-w
 * onto the root, which segmented.css turns into the moving surface.
 * Re-measured on change, on resize, after a rapid swap, and whenever the
 * control's own box changes size (a ResizeObserver) — so one inside a
 * <dialog>, <details> or tab panel that was hidden at load (measured 0
 * wide) is placed when it is shown.
 *
 * On a narrow screen the control scrolls sideways inside itself
 * (segmented.css caps it at its container). The thumb is positioned in the
 * scroll box's content, so the measurement adds the scroll offset, and the
 * checked option is scrolled into view on load and on change — without
 * moving the page, which scrollIntoView would.
 *
 * `.segmented--clip` (`indicator: "clip"`): a copy of the labels in the
 * checked style (shared/js/clip.js) is clipped to the checked label and
 * slides with the thumb, so the text changes colour at the thumb's edge.
 * A keyboard change, and a resize, jump instead of sliding — thumb and
 * clip together.
 *
 * A control wider than its box marks the sides that hold more options
 * (data-more-start / data-more-end) and segmented.css fades that edge. */
(() => {
  function place(root) {
    const checked = root.querySelector(".segmented__input:checked");
    const label = checked?.nextElementSibling;
    if (!label) {
      root.style.setProperty("--segmented-w", "0px");
      clip(root, null);
      edges(root);
      return;
    }
    const r = root.getBoundingClientRect();
    const l = label.getBoundingClientRect();
    const style = getComputedStyle(root);
    const rtl = style.direction === "rtl";
    // The thumb sits at the track's inset (--segmented-pad, the padding).
    const pad = parseFloat(rtl ? style.paddingRight : style.paddingLeft) || 0;
    // scrollLeft is 0 → negative in RTL, 0 → positive in LTR; adding it
    // turns the label's on-screen edge into its edge in the content.
    const x = rtl
      ? r.right - root.clientLeft - pad - l.right - root.scrollLeft
      : l.left - r.left - root.clientLeft - pad + root.scrollLeft;
    root.style.setProperty("--segmented-x", `${rtl ? -x : x}px`);
    root.style.setProperty("--segmented-w", `${l.width}px`);
    root.setAttribute("data-segmented-ready", "");
    clip(root, label);
    edges(root);
  }

  /**
   * Mark the sides that hold more options than show (data-more-start /
   * data-more-end, logical: RTL's scrollLeft runs negative), so the CSS
   * fades that edge and a phone shows there is something to swipe to.
   */
  function edges(root) {
    const left = Math.abs(root.scrollLeft);
    const over = root.scrollWidth - root.clientWidth;
    root.toggleAttribute("data-more-start", over > 1 && left > 1);
    root.toggleAttribute("data-more-end", over > 1 && left < over - 1);
  }

  const labelsOf = (root) => [...root.querySelectorAll(":scope > .segmented__item > .segmented__label")];

  function clip(root, label) {
    if (!root.classList.contains("segmented--clip") || !globalThis.uiClip) return;
    const labels = labelsOf(root);
    const copy = globalThis.uiClip.sync(root, labels, {
      copyClass: "segmented__clip",
      itemClass: "segmented__clip-label",
    });
    root.toggleAttribute("data-segmented-clip", globalThis.uiClip.place(copy, labels.indexOf(label)));
  }

  /** Scroll the control (only the control) so its checked label shows. */
  function reveal(root) {
    if (root.scrollWidth <= root.clientWidth) return;
    const label = root.querySelector(".segmented__input:checked")?.nextElementSibling;
    if (!label) return;
    const r = root.getBoundingClientRect();
    const l = label.getBoundingClientRect();
    const pad = 8;
    if (l.left < r.left + pad) root.scrollLeft -= r.left + pad - l.left;
    else if (l.right > r.right - pad) root.scrollLeft += l.right - (r.right - pad);
  }

  const watched = new WeakSet();
  const observer = typeof ResizeObserver === "function"
    ? new ResizeObserver((entries) =>
      // A frame later (a write inside the delivery is WebKit's "loop"
      // error), and still: a resize is no gesture.
      requestAnimationFrame(() =>
        entries.forEach((e) => {
          globalThis.uiClip?.instant(e.target);
          place(e.target);
        })
      )
    )
    : null;
  globalThis.uiInit("[data-segmented]", (root) => {
    reveal(root);
    place(root);
    if (observer && !watched.has(root)) {
      watched.add(root);
      observer.observe(root);
    }
  });
  const placeAll = () =>
    document.querySelectorAll("[data-segmented]").forEach((root) => {
      reveal(root);
      globalThis.uiClip?.instant(root);
      place(root);
    });
  // An arrow key (or Space) moves the check: that change jumps, it never slides.
  const KEYS = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End", " "];
  document.addEventListener("keydown", (event) => {
    if (!KEYS.includes(event.key)) return;
    const root = event.target.closest?.(".segmented--clip");
    if (root && event.target.matches(".segmented__input")) globalThis.uiClip?.instant(root);
  }, true);
  // Scrolling the control (a swipe, a scrolled-in checked option) moves the fades.
  document.addEventListener("scroll", (event) => {
    if (event.target?.matches?.("[data-segmented]")) edges(event.target);
  }, true);
  addEventListener("load", placeAll);
  addEventListener("resize", placeAll);
  document.addEventListener("rapid:swapped", placeAll);
  document.addEventListener("change", (event) => {
    const root = event.target.closest?.("[data-segmented]");
    if (!root) return;
    reveal(root);
    place(root);
  });
})();
