/*
 * Holding the page still behind something modal (a dialog, the sidebar
 * drawer, the command palette, a tour).
 *
 *   uiScrollLock.hold(owner)     the page stops scrolling; `owner` is the
 *                                element that needs it (holding twice is
 *                                holding once)
 *   uiScrollLock.release(owner)  it scrolls again once nobody holds it
 *   uiScrollLock.held()          true while anybody does
 *
 * An owner that leaves the document (a swap replaced the open dialog) lets
 * go by itself. The scroll position is never touched, so a link that moves
 * the page while it is held (a drawer's `#section`) still does. Where the
 * scrollbar takes up room, that room is kept (`scrollbar-gutter`; padding
 * where that keeps none), so nothing on the page moves sideways. The styles are inline,
 * through the CSSOM, and what was there before comes back.
 */
(() => {
  const root = document.documentElement;
  const owners = new Set();
  let undo = null;
  let watcher = null;

  function set(el, name, value, undos) {
    const before = el.style.getPropertyValue(name);
    const priority = el.style.getPropertyPriority(name);
    el.style.setProperty(name, value);
    undos.push(() => before ? el.style.setProperty(name, before, priority) : el.style.removeProperty(name));
  }

  function lock() {
    const undos = [];
    const bar = innerWidth - root.clientWidth;
    const { width } = root.getBoundingClientRect();
    // The viewport scrolls by <html>'s overflow, or by <body>'s while
    // <html> has none of its own: lock the one in charge. Setting it on
    // <html> regardless would turn such a <body> into a scroll box, and a
    // sticky header would let go of the viewport.
    const flows = (el) => getComputedStyle(el).overflow === "visible";
    const host = document.body && flows(root) && !flows(document.body) ? document.body : root;
    set(host, "overflow", "hidden", undos);
    if (bar > 0) {
      set(root, "scrollbar-gutter", "stable", undos);
      // Safari before 18.2 has no gutter, and Chrome keeps none for a
      // scrollbar the page styles with ::-webkit-scrollbar, so the page's
      // width is measured (clientWidth leaves a gutter out).
      const lost = root.getBoundingClientRect().width - width;
      if (lost > 0) set(root, "padding-right", `${parseFloat(getComputedStyle(root).paddingRight) + lost}px`, undos);
    }
    undo = () => undos.forEach((fn) => fn());
    watcher = new MutationObserver(() => {
      for (const owner of owners) if (!owner.isConnected) release(owner);
    });
    watcher.observe(root, { childList: true, subtree: true });
  }

  function hold(owner) {
    if (!owner?.isConnected) return;
    owners.add(owner);
    if (!undo) lock();
  }

  function release(owner) {
    if (!owners.delete(owner) || owners.size) return;
    watcher.disconnect();
    undo();
    undo = null;
  }

  globalThis.uiScrollLock = { hold, release, held: () => owners.size > 0 };
})();
