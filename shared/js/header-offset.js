/*
 * The layout frames' script.
 *
 * Header height. Everything stuck under a layout's header (a sidebar, a
 * rail, an aside, a table of contents) and every `#anchor` a page jumps to
 * is offset by `--scroll-padding-top`, whose token is a guess at one row.
 * The header may be taller (a `subheader`, a bigger logo) or shorter, so
 * the first sticky `.layout__header` is measured and its height written to
 * that property on <html> (CSSOM), again whenever it changes. Without the
 * script the token stands. A static header offsets nothing, but it still
 * takes its room at the top of the page: its height goes to
 * `--layout-header-room` on its `.layout` instead (what a filled hero and
 * a whole-page error subtract). A value something else set on either
 * element's own style is never replaced.
 *
 * Skip link. On a phone a SplitLayout shows one pane, so the detail a skip
 * link aims at (`#main-content`) may not be on screen: focus then goes to
 * the pane that is.
 */
(() => {
  const NAME = "--scroll-padding-top";
  const ROOM = "--layout-header-room";
  // Smaller than any real header or window: a page mid-capture or collapsing.
  const MIN_HEADER = 24;
  const MIN_WINDOW = 64;
  const root = document.documentElement;
  let written = "";
  let room = "";

  function measureRoom(header) {
    const style = header?.closest(".layout")?.style;
    const own = style?.getPropertyValue(ROOM);
    if (!style || (own && own !== room)) return;
    if (getComputedStyle(header).position === "sticky") {
      if (own) style.removeProperty(ROOM);
      return;
    }
    const height = `${header.offsetHeight}px`;
    if (header.offsetHeight < MIN_HEADER || innerWidth < MIN_WINDOW || height === own) return;
    room = height;
    style.setProperty(ROOM, height);
  }

  function measure() {
    measureRoom(document.querySelector(".layout__header"));
    const own = root.style.getPropertyValue(NAME);
    if (own && own !== written) return;
    const header = document.querySelector(".layout__header");
    if (!header || getComputedStyle(header).position !== "sticky") {
      if (own) root.style.removeProperty(NAME);
      written = "";
      return;
    }
    const height = header.offsetHeight;
    if (height < MIN_HEADER || innerWidth < MIN_WINDOW || `${height}px` === written) return;
    written = `${height}px`;
    root.style.setProperty(NAME, written);
  }

  let queued = false;
  const observer = new ResizeObserver(() => {
    if (queued) return;
    queued = true;
    // A frame later: never a write inside the observer's own delivery.
    requestAnimationFrame(() => {
      queued = false;
      measure();
    });
  });

  globalThis.uiInit(".layout__header", (header) => {
    measure();
    observer.observe(header);
  });

  document.addEventListener("click", (event) => {
    const link = event.target.closest?.('a[href^="#"]');
    const target = link && document.getElementById(link.getAttribute("href").slice(1));
    if (event.defaultPrevented || !target || target.getClientRects().length) return;
    const pane = target.closest(".layout--split")?.querySelector(".layout__pane");
    if (!pane) return;
    event.preventDefault();
    if (!pane.hasAttribute("tabindex")) pane.setAttribute("tabindex", "-1");
    pane.focus();
  });
})();
