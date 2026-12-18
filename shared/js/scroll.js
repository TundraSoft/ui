/*
 * Scroll boxes, two things every component shares.
 *
 *   uiScroll.edges(box, host = box)
 *     Marks on `host` which inline ends of `box` hold more than shows:
 *     `data-more-start` / `data-more-end` (logical — RTL's scrollLeft runs
 *     negative, hence abs). The `edge-fade` mixin (styles/mixins.css)
 *     fades those edges; a table's sticky cells cast a shadow there.
 *   uiScroll.track(selector, { host, min })
 *     Calls edges() whenever a box matching `selector` scrolls (one
 *     capture-phase listener for all of them). `host(box)` picks the
 *     element marked; a box narrower than `min` pixels is a passing state
 *     (Chrome shrinks the page to 1×1 for a full-page screenshot) and is
 *     left as it was.
 *
 * And one tab-stop rule for every box a person may have to scroll —
 * ScrollArea, a CodeBlock's <pre>, a DiffView's scroll box, a Prose code
 * block (`[data-scroll-focus]`, plus `.prose pre`, which comes from a
 * Markdown renderer and carries nothing).
 *
 * A box that overflows is a tab stop (`tabindex="0"`), so a keyboard user
 * can scroll it with the arrow keys even when it holds nothing focusable
 * (Safari, and Chrome before focusable scrollers, never make it one), and
 * it has a name: its own `aria-label` / `aria-labelledby`, or else
 * `role="group"` named by `data-label-region` (on the box or an ancestor;
 * English "Scrollable content" for hand-written markup). A box that does
 * not overflow is no tab stop and gets no name from here: a short code
 * sample or a list that fits is not a stop on the way through the page.
 * The server renders the tab stop where a box can scroll by its own props
 * (a height cap, no wrapping), so a page without this script still lets
 * the keyboard in; the script takes it away again where nothing spills.
 *
 * Checked on load, for every box that arrives later, and whenever the box
 * or its content changes size. A box squeezed to almost nothing (Chrome
 * shrinks the page to 1×1 while it takes a full-page screenshot) is a
 * passing state, not a size to act on.
 */
(() => {
  function edges(box, host = box) {
    const room = box.scrollWidth - box.clientWidth;
    const at = Math.abs(box.scrollLeft);
    host.toggleAttribute("data-more-start", room > 1 && at > 1);
    host.toggleAttribute("data-more-end", room > 1 && room - at > 1);
  }

  const tracked = [];
  document.addEventListener("scroll", (event) => {
    const box = event.target;
    if (!(box instanceof Element)) return;
    for (const { selector, host, min } of tracked) {
      if (box.matches(selector) && box.clientWidth >= min) edges(box, host(box));
    }
  }, true);

  globalThis.uiScroll = {
    edges,
    track: (selector, { host = (box) => box, min = 0 } = {}) => tracked.push({ selector, host, min }),
  };

  const BOXES = "[data-scroll-focus], .prose pre";
  const MIN = 64;
  const SLACK = 1;

  const overflows = (el) => el.scrollHeight - el.clientHeight > SLACK || el.scrollWidth - el.clientWidth > SLACK;

  function name(el) {
    const carrier = el.closest("[data-label-region]");
    return carrier?.getAttribute("data-label-region") || "Scrollable content";
  }

  function fit(el) {
    if (!el.isConnected || (el.clientWidth < MIN && el.clientHeight < MIN)) return;
    if (overflows(el)) {
      if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "0");
      if (!el.hasAttribute("aria-label") && !el.hasAttribute("aria-labelledby")) {
        el.setAttribute("aria-label", name(el));
        if (!el.hasAttribute("role")) el.setAttribute("role", "group");
        el.setAttribute("data-scroll-named", "");
      }
    } else if (document.activeElement !== el) {
      if (el.getAttribute("tabindex") === "0") el.removeAttribute("tabindex");
      if (el.hasAttribute("data-scroll-named")) {
        el.removeAttribute("aria-label");
        if (el.getAttribute("role") === "group") el.removeAttribute("role");
        el.removeAttribute("data-scroll-named");
      }
    }
  }

  const observer = new ResizeObserver((records) => {
    const seen = new Set();
    for (const record of records) {
      const box = record.target.matches(BOXES) ? record.target : record.target.parentElement?.closest(BOXES);
      if (box && !seen.has(box)) {
        seen.add(box);
        fit(box);
      }
    }
  });

  // A box that lost its tab stop while focused gets it reconsidered on blur.
  document.addEventListener("focusout", (event) => {
    if (event.target instanceof Element && event.target.matches(BOXES)) fit(event.target);
  });

  globalThis.uiInit(BOXES, (el) => {
    fit(el);
    observer.observe(el);
    for (const child of el.children) observer.observe(child);
  });
})();
