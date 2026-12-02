/*
 * Which pointer made a click. Chrome's `click` is a PointerEvent carrying
 * a `pointerType`; Safari's (and Firefox's before 129) is a MouseEvent
 * without one, so a click handler that reads `event.pointerType` hears
 * "not touch" for every tap there. And where WebKit's click is a
 * PointerEvent, a tap's click says "mouse" (its pointerdown and pointerup
 * a millisecond earlier say "touch"). This remembers the type of the last
 * pointerdown / pointerup (real PointerEvents in every browser) and
 * answers from it for the click that follows; the click's own type counts
 * only when no pointer went down just before.
 *
 *   uiPointer.type(event)  → "touch" | "pen" | "mouse" | "" (keyboard, script, unknown)
 *   uiPointer.touch(event) → true for a finger
 *   uiPointer.pressedIn(el) → a pointer went down inside `el` just now
 */
(() => {
  let last = "";
  let at = -Infinity;
  let pressed = null;
  let pressedAt = -Infinity;
  const note = (event) => {
    last = event.pointerType || "";
    at = event.timeStamp;
  };
  document.addEventListener("pointerdown", (event) => {
    note(event);
    pressed = event.target;
    pressedAt = event.timeStamp;
  }, true);
  document.addEventListener("pointerup", note, true);

  const type = (event) => {
    // A click from the keyboard (Enter, Space) or from script has no pointer.
    if (event?.type === "click" && event.detail === 0) return "";
    const now = event?.timeStamp ?? performance.now();
    if (last && now - at < 1000) return last;
    return event?.pointerType || "";
  };
  // Safari does not focus a <button> that is clicked or tapped, so focus
  // leaving a field for one of its own buttons arrives as a focusout with
  // no relatedTarget — the same as leaving for nowhere. A press inside the
  // control just now says it was not left.
  const pressedIn = (el) => !!pressed && !!el?.contains?.(pressed) && performance.now() - pressedAt < 700;
  globalThis.uiPointer = { type, touch: (event) => type(event) === "touch", pressedIn };
})();
