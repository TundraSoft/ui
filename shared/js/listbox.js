/*
 * The list-picking core shared by Combobox (and Select, its tag fields), the
 * command palette and the time picker: one active option marked
 * `data-active`, named by `aria-activedescendant` on whatever has focus
 * (an input, a search box, the listbox itself), kept in view inside the
 * scrolling list; and a server search that swaps the list per keystroke.
 *
 *   uiListbox.activeIndex(options)
 *   uiListbox.clear(scope, owners)          no active option
 *   uiListbox.set(scope, options, index, { owners, scroller, inset })
 *     → the option made active (an index past an end is that end);
 *       `inset` keeps it clear of a sticky bar at the list's bottom.
 *   uiListbox.next(options, by, from = the active one)
 *     → the index an arrow (`by` 1 or -1) goes to: the next option that can
 *       be picked (`aria-disabled` ones are passed over). A list stops at
 *       its ends: -1 when there is none further, and the active one stays.
 *   uiListbox.reveal(scroller, option, inset)
 *   uiListbox.search(key, { action, target, text, name, delay, asked }, done)
 *     Debounced `rapid.swap(action?q=<text>, target)`; `done(ok)` runs once
 *     the reply landed (ok is false when a newer keystroke superseded it or
 *     the request failed). Returns false without the runtime. `name` is the
 *     parameter's name (`q`; it takes the place of one the action has) and
 *     `delay` the pause it waits for in ms (150); `asked()` runs as the
 *     request leaves. A field that is no listbox asks this way too (input.js).
 *   uiListbox.cancel(key)                   drop a search still waiting
 */
(() => {
  const ACTIVE = "data-active";

  const activeIndex = (options) => options.findIndex((o) => o.hasAttribute(ACTIVE));

  function clear(scope, owners = []) {
    scope.querySelectorAll(`[${ACTIVE}]`).forEach((o) => o.removeAttribute(ACTIVE));
    for (const el of owners) el?.removeAttribute("aria-activedescendant");
  }

  function reveal(scroller, option, inset = 0) {
    if (!scroller || !option) return;
    const top = option.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop;
    if (top < scroller.scrollTop) scroller.scrollTop = top;
    const bottom = top + option.offsetHeight;
    if (bottom > scroller.scrollTop + scroller.clientHeight - inset) {
      scroller.scrollTop = bottom - scroller.clientHeight + inset;
    }
  }

  function set(scope, options, index, { owners = [], scroller = null, inset = 0 } = {}) {
    if (!options.length) return null;
    const option = options[Math.max(0, Math.min(index, options.length - 1))];
    clear(scope, owners);
    option.setAttribute(ACTIVE, "");
    for (const el of owners) if (el && option.id) el.setAttribute("aria-activedescendant", option.id);
    reveal(scroller ?? option.closest('[role="listbox"]'), option, inset);
    return option;
  }

  function next(options, by, from = activeIndex(options)) {
    // Nothing active: ↑ starts from the end, as ↓ does from the top.
    for (let i = (from < 0 && by < 0 ? options.length : from) + by; i >= 0 && i < options.length; i += by) {
      if (options[i].getAttribute("aria-disabled") !== "true") return i;
    }
    return -1;
  }

  /** `action` with `name` set to `value`, in place of what its own query says of it. */
  function withParam(action, name, value) {
    const at = action.indexOf("?");
    const path = at < 0 ? action : action.slice(0, at);
    const kept = at < 0
      ? []
      : action.slice(at + 1).split("&").filter((pair) => pair && !new URLSearchParams(pair).has(name));
    return `${path}?${[...kept, `${encodeURIComponent(name)}=${encodeURIComponent(value)}`].join("&")}`;
  }

  const timers = new WeakMap();
  function search(key, { action, target, text, name = "q", delay = 150, asked }, done) {
    if (!action || !target || !globalThis.rapid?.swap) return false;
    clearTimeout(timers.get(key));
    timers.set(
      key,
      setTimeout(() => {
        asked?.();
        const url = withParam(action, name, text.trim());
        Promise.resolve(globalThis.rapid.swap(url, target)).then(done, () => done(false));
      }, delay),
    );
    return true;
  }

  /** A pending search that must not land (the list just closed). */
  const cancel = (key) => clearTimeout(timers.get(key));

  globalThis.uiListbox = { activeIndex, clear, set, next, reveal, search, cancel };
})();
