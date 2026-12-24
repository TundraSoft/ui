/*
 * Following a form reset, for a control that keeps its state outside a
 * native field (a picker's hidden value input, its segments, its label).
 *
 *   uiReset(selector, restore)
 *     Once a form has been reset (and the reset was not cancelled),
 *     restore(root) runs for each element matching `selector` that holds
 *     one of the form's controls — once per element, in the order of the
 *     form's controls (`form.elements`, so a control tied to the form by a
 *     `form` attribute counts too).
 *
 * It waits a tick: the `reset` event fires before the browser puts the
 * values back. Each call registers its own listener, so restores run in
 * the order the scripts registered them, as their own listeners did.
 */
(() => {
  globalThis.uiReset = (selector, restore) =>
    document.addEventListener("reset", (event) => {
      const form = event.target;
      if (!(form instanceof HTMLFormElement)) return;
      setTimeout(() => {
        if (event.defaultPrevented) return;
        const seen = new Set();
        for (const control of form.elements) {
          const root = control.closest(selector);
          if (root && !seen.has(root)) {
            seen.add(root);
            restore(root);
          }
        }
      }, 0);
    });
})();
