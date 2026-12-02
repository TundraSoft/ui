/*
 * Which pointer made a click. Chrome's `click` is a PointerEvent carrying
 * a `pointerType`; Safari's (and Firefox's before 129) is a MouseEvent
 * without one, so a click handler that reads `event.pointerType` hears
 * "not touch" for every tap there. This remembers the type of the last
 * pointerdown / pointerup (real PointerEvents in every browser) and
 * answers for the click that follows.
 *
 *   uiPointer.type(event)  → "touch" | "pen" | "mouse" | "" (keyboard, script, unknown)
 *   uiPointer.touch(event) → true for a finger
 */
(() => {
  let last = "";
  let at = -Infinity;
  const note = (event) => {
    last = event.pointerType || "";
    at = event.timeStamp;
  };
  document.addEventListener("pointerdown", note, true);
  document.addEventListener("pointerup", note, true);

  const type = (event) => {
    if (event?.pointerType) return event.pointerType;
    // A click from the keyboard (Enter, Space) or from script has no pointer.
    if (event?.type === "click" && event.detail === 0) return "";
    const now = event?.timeStamp ?? performance.now();
    return now - at < 1000 ? last : "";
  };
  globalThis.uiPointer = { type, touch: (event) => type(event) === "touch" };
})();
