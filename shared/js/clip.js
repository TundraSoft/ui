/*
 * The clip-path colour change shared by Tabs (`indicator: "clip"`) and
 * Segmented (`indicator: "clip"`): a second copy of the strip, painted in
 * the selected style, sits over the real one and is clipped to the
 * selected item, so the text changes colour exactly at the clip's edge
 * instead of two colours fading into each other.
 *
 * The copy is cloned from the real items (their child nodes, ids and
 * `for` / `name` / `tabindex` stripped), never written by hand, so the
 * real markup stays the one source of truth; it is `aria-hidden` and
 * `inert`, and takes no pointer. It is built only when the script runs:
 * a page without it has the plain control.
 *
 * uiClip.sync(host, sources, { copyClass, itemClass }) builds or refreshes
 *   the copy (appended to `host`) and returns it. It is rebuilt only when
 *   the items' text changed.
 * uiClip.place(copy, index) clips the copy to its index-th item, writing
 *   --clip-top / --clip-right / --clip-bottom / --clip-left (px, CSSOM)
 *   measured against the copy's own box, so a right-to-left or scrolled
 *   strip needs nothing special. -1 (nothing selected) hides it.
 * uiClip.instant(el) turns the slide off for this change: the stylesheet
 *   drops the transition under `[data-clip-instant]`, which comes off two
 *   frames later. Keyboard changes and resizes go through it; a keyboard
 *   action never animates.
 */
(() => {
  const STRIP = ["id", "for", "name", "tabindex", "href"];
  const signature = (sources) => sources.map((s) => s.textContent).join("\u0000");

  function sync(host, sources, { copyClass, itemClass }) {
    let copy = host.querySelector(`:scope > .${copyClass}`);
    const sig = signature(sources);
    if (copy && copy.dataset.clipSig === sig && copy.children.length === sources.length) return copy;
    if (!copy) {
      copy = document.createElement("div");
      copy.className = copyClass;
      copy.setAttribute("aria-hidden", "true");
      copy.inert = true;
      copy.setAttribute("inert", "");
      host.append(copy);
    }
    copy.replaceChildren(...sources.map((source) => {
      const item = document.createElement("span");
      item.className = itemClass;
      for (const node of source.childNodes) item.append(node.cloneNode(true));
      for (const el of item.querySelectorAll("*")) STRIP.forEach((name) => el.removeAttribute(name));
      return item;
    }));
    copy.dataset.clipSig = sig;
    return copy;
  }

  function place(copy, index) {
    const item = index >= 0 ? copy.children[index] : null;
    if (!item) {
      copy.removeAttribute("data-clip-ready");
      return false;
    }
    const c = copy.getBoundingClientRect();
    const i = item.getBoundingClientRect();
    // A strip measured while hidden (a closed dialog, a tab panel) is 0
    // wide: nothing to clip to yet; the ResizeObserver places it on show.
    if (!c.width || !i.width) return false;
    const px = (n) => `${Math.max(0, Math.round(n * 100) / 100)}px`;
    copy.style.setProperty("--clip-top", px(i.top - c.top));
    copy.style.setProperty("--clip-right", px(c.right - i.right));
    copy.style.setProperty("--clip-bottom", px(c.bottom - i.bottom));
    copy.style.setProperty("--clip-left", px(i.left - c.left));
    copy.setAttribute("data-clip-ready", "");
    return true;
  }

  const timers = new WeakMap();
  function instant(el) {
    el.setAttribute("data-clip-instant", "");
    cancelAnimationFrame(timers.get(el));
    timers.set(
      el,
      requestAnimationFrame(() => timers.set(el, requestAnimationFrame(() => el.removeAttribute("data-clip-instant")))),
    );
  }

  globalThis.uiClip = { sync, place, instant };
})();
