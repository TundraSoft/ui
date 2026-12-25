/*
 * What can take focus, and where focus goes when its place disappears.
 *
 *   uiFocus.selector            every kind of element Tab stops at
 *   uiFocus.can(el)             el matches it, is shown, and is not inert
 *   uiFocus.list(root)          those inside `root`, in document order
 *   uiFocus.first(root)         the first of them, or null
 *   uiFocus.to(...targets)      focuses the first target that takes it
 *                               (null, hidden, leaving and inert ones are
 *                               passed over), without scrolling; returns
 *                               it, or null
 *   uiFocus.leave(el, { to })   call it just before `el` is removed or
 *                               hidden: focus inside it moves to `to`, else
 *                               the next `[data-dismissible]` sibling's
 *                               close button, else the previous one's, else
 *                               what `remember` stored, else a focusable box
 *                               around it, else the next control on the page
 *                               (then the previous). Nothing happens when
 *                               focus is somewhere else.
 *   uiFocus.remember(box, el)   where focus came from before it was moved
 *                               into `box` (the toast region's hotkey):
 *                               `leave` for anything in `box` goes back there
 *   uiFocus.isolate(el, keep)   makes everything on the page but `el`
 *                               inert (elements matching the selector `keep`
 *                               excepted); returns the function that undoes it
 */
(() => {
  const NOT = ':not([tabindex^="-"])';
  const selector = [
    "a[href]",
    "area[href]",
    "button:not(:disabled)",
    "input:not(:disabled):not([type='hidden'])",
    "select:not(:disabled)",
    "textarea:not(:disabled)",
    "summary",
    "iframe",
    "audio[controls]",
    "video[controls]",
    "[contenteditable]:not([contenteditable='false'])",
    "[tabindex]",
  ].map((s) => s + NOT).join(",");

  const shown = (el) =>
    el.getClientRects().length > 0 && getComputedStyle(el).visibility === "visible" && el.checkVisibility?.() !== false;
  const can = (el) => !!el?.matches?.(selector) && !el.closest("[inert]") && shown(el);
  const list = (root) => [...(root?.querySelectorAll(selector) ?? [])].filter(can);
  const first = (root) => list(root)[0] ?? null;

  /** Going, or gone: it may still take focus, but only until its exit ends. */
  const leaving = (el) => !el.isConnected || !!el.closest(".is-closing, .is-folding, [hidden], [inert]");

  function to(...targets) {
    for (const el of targets) {
      if (!el || leaving(el)) continue;
      el.focus({ preventScroll: true });
      if (document.activeElement === el) return el;
    }
    return null;
  }

  const remembered = new WeakMap();
  const remember = (box, el) => {
    if (box && el && el !== document.body) remembered.set(box, el);
  };

  /** The close buttons of the dismissible siblings after `el`, then before it (nearest first). */
  function siblings(el) {
    const out = [];
    for (const step of ["nextElementSibling", "previousElementSibling"]) {
      for (let s = el[step]; s; s = s[step]) {
        const box = s.matches("[data-dismissible]") ? s : s.querySelector("[data-dismissible]");
        const button = box?.querySelector("[data-dismiss]");
        if (button && can(button)) out.push(button);
      }
    }
    return out;
  }

  function leave(el, options = {}) {
    if (!el?.contains(document.activeElement)) return null;
    const around = [];
    const back = [];
    for (let up = el.parentElement; up && up !== document.body; up = up.parentElement) {
      if (up.hasAttribute("tabindex")) around.push(up);
      if (remembered.has(up)) back.push(remembered.get(up));
    }
    const near = to(options.to, ...siblings(el), ...back, ...around);
    if (near) return near;
    // Behind an open dialog nothing takes focus: stay inside it.
    const all = list(el.closest("dialog") ?? document).filter((c) => !el.contains(c));
    const after = all.filter((c) => el.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING);
    const before = all.filter((c) => !after.includes(c)).reverse();
    return to(...after, ...before);
  }

  function isolate(el, keep) {
    const made = [];
    for (let node = el; node && node !== document.body && node.parentElement; node = node.parentElement) {
      for (const sibling of node.parentElement.children) {
        if (sibling === node || sibling.inert || (keep && sibling.matches(keep))) continue;
        sibling.inert = true;
        made.push(sibling);
      }
    }
    return () => made.splice(0).forEach((other) => (other.inert = false));
  }

  globalThis.uiFocus = { selector, can, list, first, to, leave, remember, isolate };
})();
