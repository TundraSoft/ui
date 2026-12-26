/*
 * A set of ticked items: the checkboxes of a table's rows or of a grid's
 * cards. The boxes are the truth a form submits; this keeps the rest in
 * step with them. A component calls it once, as its script loads, and
 * draws its own bar and "select all" from the boxes.
 *
 *   uiSelection({ root, box, row, on, shown, shift, count, one, other,
 *                 refresh, said, changed? }) → the calls below
 *     root, box     selectors: what holds a set, and an item's checkbox
 *     row, on       the element around a box that shows the pick, and the
 *                   class it carries while picked
 *     shown(box)    can a person see the item (no filter hid it)
 *     shift()       was Shift held for the change being handled; asked
 *                   once for each, so it may forget
 *     count         selector of the count text; without one nothing is said
 *     one, other    the count's English, for markup without
 *                   `data-label-count-one` / `data-label-count-other`
 *     refresh(root) draw the bar and "select all" from the boxes
 *     said(root, el) the sentence to announce once the ticking pauses;
 *                   `el` is the count text it was asked for
 *     changed(root) after any pick made or dropped here
 *
 *   own(root, selector)     what matches inside this root, and not inside
 *                           another one nested in it
 *   boxes(root, all?)       its own boxes, in order: those shown, or all
 *   set(box, on)            tick or untick one, with its row's class
 *   pick(root, boxes, on)   the same for several, then refresh, changed
 *                           and the announcement
 *   settle(root)            untick what nobody can see any more, and
 *                           refresh; changed and said only if one was
 *   text(el, n)             the count in words, from the wording on `el`
 *
 * It follows by itself a box changing (with Shift: every shown box between
 * it and the last one changed takes the same state) and `filter:applied`.
 */
(() => {
  globalThis.uiSelection = ({
    root,
    box,
    row,
    on,
    shown,
    shift,
    count,
    one,
    other,
    refresh,
    said,
    changed = () => {},
  }) => {
    const own = (host, selector) => [...host.querySelectorAll(selector)].filter((el) => el.closest(root) === host);
    const boxes = (host, all) => own(host, box).filter((el) => all || shown(el));

    function set(el, picked) {
      el.checked = picked;
      el.closest(row)?.classList.toggle(on, picked);
    }

    const text = (el, n) =>
      n === 1
        ? el.getAttribute("data-label-count-one") || one
        : globalThis.uiFormat.fill(el.getAttribute("data-label-count-other") || other, {
          n: n.toLocaleString("en-US"),
        });

    const timers = new WeakMap();
    function pick(host, list, picked) {
      list.forEach((el) => set(el, picked));
      refresh(host);
      changed(host);
      const el = host.querySelector(count);
      if (!el) return;
      clearTimeout(timers.get(host));
      timers.set(host, setTimeout(() => globalThis.uiLive.announce(said(host, el)), 350));
    }

    function settle(host) {
      const gone = boxes(host, true).filter((el) => el.checked && !shown(el));
      if (gone.length) pick(host, gone, false);
      else refresh(host);
    }

    /** The box each set changed last: the other end of a range. */
    const anchors = new WeakMap();
    document.addEventListener("change", ({ target }) => {
      const host = target.matches?.(box) && target.closest(root);
      if (!host) return;
      const list = boxes(host);
      const [from, to] = [anchors.get(host), target].map((el) => list.indexOf(el)).sort((a, b) => a - b);
      pick(host, shift() && from >= 0 ? list.slice(from, to + 1) : [target], target.checked);
      anchors.set(host, target);
    });

    document.addEventListener("filter:applied", ({ target }) => {
      const hosts = new Set(target.querySelectorAll?.(root));
      const around = target.closest?.(root);
      if (around) hosts.add(around);
      hosts.forEach(settle);
    });

    return { own, boxes, set, pick, settle, text };
  };
})();
