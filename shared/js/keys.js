/*
 * The keyboard, one way for every widget with keys of its own.
 *
 *   uiKeys.step(event, { axis = "x", within })  → 1 | -1 | 0
 *     What an arrow key means: the next item (1) or the previous (-1).
 *     `axis: "x"` reads ← →, which swap on a right-to-left page (the
 *     direction of `within`, else of the event's target); "y" reads ↑ ↓
 *     (↓ is 1); "both" reads all four.
 *   uiKeys.edge(event)                          → "first" | "last" | null
 *     Home and End.
 *   uiKeys.move(event, items, { axis, within, wrap = true, current })
 *                                               → the item to go to, or null
 *     Both of the above over a list: from `current` (default: the item
 *     holding the event's target), past the ends when `wrap`.
 *   uiKeys.typeahead(event, items, { label, within, current })
 *                                → the match, null (a letter with no
 *                                  match), or undefined (not a letter)
 *     Typing a label's first letters: one buffer, 600 ms between keys, and
 *     one letter repeated walks the items that start with it. `label(item)`
 *     gives its visible words (default: its text). A Space joins a text
 *     being typed ("new y"), and is then not the Space key any more; the
 *     first key is never a Space.
 *   uiKeys.modified(event)       Alt, Ctrl or Meta is down
 *   uiKeys.rtl(el)               el is laid out right to left
 *   uiKeys.swallowSpaceUp()      see below
 *
 * `step`, `edge`, `move` and `typeahead` answer "nothing" for a key with
 * Alt, Ctrl or Meta (Alt+← is the browser's Back), one that something else
 * handled already, and one typed into an IME. None of them calls
 * preventDefault: do that once the answer is used. Shift is let through
 * (`event.shiftKey` often means "by ten").
 *
 * Firefox activates a <button> on Space's keyup even when the keydown was
 * prevented. A control that acts on Space's keydown itself (a Select picks
 * the highlighted option, a menubar button opens its menu) would then get
 * a second, unwanted click from the same press: the list it just closed
 * opens again. `uiKeys.swallowSpaceUp()` from that keydown cancels the
 * keyup of the same press, wherever focus has moved since.
 */
(() => {
  let armed = false;
  document.addEventListener("keydown", (event) => {
    if (event.key !== " ") armed = false;
  }, true);
  document.addEventListener("keyup", (event) => {
    if (event.key !== " " || !armed) return;
    armed = false;
    event.preventDefault();
  }, true);

  const modified = (event) => event.altKey || event.ctrlKey || event.metaKey;
  const skip = (event) => modified(event) || event.defaultPrevented || event.isComposing;
  const rtl = (el) => getComputedStyle(el).direction === "rtl";

  function step(event, { axis = "x", within } = {}) {
    if (skip(event)) return 0;
    if (axis !== "x") {
      if (event.key === "ArrowDown") return 1;
      if (event.key === "ArrowUp") return -1;
    }
    if (axis === "y" || (event.key !== "ArrowRight" && event.key !== "ArrowLeft")) return 0;
    return (event.key === "ArrowRight") !== rtl(within ?? event.target) ? 1 : -1;
  }

  const edge = (event) => skip(event) ? null : { Home: "first", End: "last" }[event.key] ?? null;

  const indexIn = (items, event, current) =>
    items.findIndex((el) => current ? el === current : el.contains(event.target));

  function move(event, items, { axis, within, wrap = true, current } = {}) {
    if (!items.length) return null;
    const end = edge(event);
    if (end) return items[end === "first" ? 0 : items.length - 1];
    const by = step(event, { axis, within });
    if (!by) return null;
    const at = indexIn(items, event, current);
    if (at < 0) return items[by > 0 ? 0 : items.length - 1];
    return items[at + by] ?? (wrap ? items[by > 0 ? 0 : items.length - 1] : null);
  }

  const TYPING_MS = 600;
  const words = (el) => el.textContent;
  let typed = "";
  let typedAt = 0;
  let typedIn = null;

  function typeahead(event, items, { label = words, within = null, current } = {}) {
    if (skip(event) || event.key.length !== 1) return undefined;
    const now = Date.now();
    const going = now - typedAt < TYPING_MS && typedIn === within;
    if (!/\S/.test(event.key)) {
      if (!going) return undefined;
      armed = true; // Firefox would still click a button on this Space's keyup
    }
    const letter = event.key.toLowerCase();
    typed = going ? typed + letter : letter;
    typedAt = now;
    typedIn = within;
    const at = Math.max(0, indexIn(items, event, current));
    const from = (start, text) =>
      [...items.slice(start), ...items.slice(0, start)].find((el) =>
        label(el).replace(/\s+/g, " ").trim().toLowerCase().startsWith(text)
      );
    // A longer text may still be the item it is on; one letter goes on to the next.
    const hit = typed.length > 1 ? from(at, typed) : undefined;
    const same = [...typed].every((c) => c === letter);
    return hit ?? (same ? from(at + 1, letter) : undefined) ?? null;
  }

  globalThis.uiKeys = {
    step,
    edge,
    move,
    typeahead,
    modified,
    rtl,
    swallowSpaceUp: () => {
      armed = true;
    },
  };
})();
