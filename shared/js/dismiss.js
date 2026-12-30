/* Generic dismiss: a `[data-dismiss]` button removes its closest
 * `[data-dismissible]` ancestor (used by alert, toast and banner) — after
 * the element's exit animation when its stylesheet has an `.is-closing`
 * rule (shared/js/motion.js), at once when it has none.
 *
 * Dismissed from the keyboard, focus does not fall to the top of the page:
 * it goes to what the button (or the element) names in
 * `data-dismiss-return="<selector>"`, else the next dismissible sibling's
 * close button, and so on (uiFocus.leave, shared/js/focus.js). A press
 * moves nothing.
 *
 * Posted: a `[data-dismiss]` submit button of a `form[data-action]` inside
 * the element (Alert({ dismissAction })) sends that form instead. The
 * element leaves the moment the request does and is dropped once the reply
 * is in; a request that fails brings it back, and forgets the key below.
 * Without the runtime the browser posts and the page comes back.
 *
 * Dismissed for good: an Alert with `data-alert-key` (Alert({ storageKey }))
 * or a Banner with `data-banner-key` (Banner({ storageKey })) stays
 * dismissed in this browser. Dismissing it records the key in localStorage
 * (`ui-alert:<key>` / `ui-banner:<key>`; an in-memory set when storage is
 * unavailable) and as a cookie `ui-alert-<key>=1` / `ui-banner-<key>=1`,
 * which a server reads (alertDismissed() / bannerDismissed()) to leave it
 * out of later pages altogether; without that, one whose key is recorded
 * is removed when it arrives (on load, or brought in by a swap). Both
 * render visible, so a page without the script still shows them and a
 * visitor who never dismissed one sees no jump when the script runs. */
(() => {
  const KEYED = [
    { selector: "[data-alert-key]", attr: "data-alert-key", scope: "alert" },
    { selector: "[data-banner][data-banner-key]", attr: "data-banner-key", scope: "banner" },
  ];
  const memory = new Set();

  const dismissed = (scope, key) => {
    const id = `ui-${scope}:${key}`;
    try {
      return localStorage.getItem(id) === "1" || memory.has(id);
    } catch {
      return memory.has(id);
    }
  };
  const remember = (scope, key) => {
    const id = `ui-${scope}:${key}`;
    memory.add(id);
    try {
      localStorage.setItem(id, "1");
    } catch {
      // Nothing to persist to — the in-memory set holds for this page.
    }
    document.cookie = `${encodeURIComponent(`ui-${scope}-${key}`)}=1; path=/; max-age=31536000; SameSite=Lax`;
  };

  const forget = (scope, key) => {
    const id = `ui-${scope}:${key}`;
    memory.delete(id);
    try {
      localStorage.removeItem(id);
    } catch {
      // Nothing was persisted.
    }
    document.cookie = `${encodeURIComponent(`ui-${scope}-${key}`)}=; path=/; max-age=0; SameSite=Lax`;
  };

  for (const { selector, attr, scope } of KEYED) {
    globalThis.uiInit(selector, (el) => {
      const key = el.getAttribute(attr);
      if (key && dismissed(scope, key)) el.remove();
    });
  }

  // The key is recorded in the capture phase, so a listener that stops the
  // click on its way back up cannot lose it.
  const eachKey = (trigger, use) => {
    for (const { selector, attr, scope } of KEYED) {
      const key = trigger.closest(selector)?.getAttribute(attr);
      if (key) use(scope, key);
    }
  };
  document.addEventListener("click", (event) => {
    const trigger = event.target.closest?.("[data-dismiss]");
    if (trigger) eachKey(trigger, remember);
  }, true);

  /** The form inside `target` that this button sends to the server, if it does. */
  function posts(trigger, target) {
    const form = trigger.type === "submit" ? trigger.form : null;
    return form?.hasAttribute("data-action") && target.contains(form) ? form : null;
  }

  document.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-dismiss]");
    const target = trigger?.closest("[data-dismissible]");
    if (!target) return;
    const { uiFind, uiFocus, uiMotion, uiRequests } = globalThis;
    const named = trigger.closest("[data-dismiss-return]");
    const leave = (gone) =>
      uiMotion.exit(target, () => {
        // A click from the keyboard has no pointer behind it (detail 0).
        if (event.detail === 0) uiFocus.leave(target, { to: uiFind(named?.getAttribute("data-dismiss-return")) });
        gone();
      });
    const form = posts(trigger, target);
    if (!form) {
      leave(() => target.remove());
      return;
    }
    if (event.defaultPrevented) return;
    const watch = uiRequests.watch(trigger, form);
    watch.start = () => leave(() => (target.hidden = true));
    watch.done = (ok) => {
      if (ok) {
        target.remove(); // unless the reply replaced it already
        return;
      }
      uiMotion.cancelExit(target);
      target.hidden = false;
      eachKey(trigger, forget);
    };
  });
})();
