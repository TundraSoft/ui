/*
 * Skeleton handoff: a lazy region ([data-action][data-load]) or a compose
 * part ([data-part]) whose fragment just landed (rapid:swapped) plays
 * `is-arriving` once — skeleton.css lets its children sharpen into place,
 * staggered — so the skeleton hands over to the content instead of the
 * content snapping in. A swap the region did not ask for (a later click
 * inside it) plays nothing. Nothing under reduced motion.
 */
(() => {
  const lazy = new WeakSet();
  globalThis.uiInit("[data-action][data-load]", (el) => lazy.add(el));
  document.addEventListener("rapid:swapped", (event) => {
    const el = event.target;
    if (!(el instanceof Element)) return;
    const fromLazy = lazy.has(el);
    lazy.delete(el); // loads once: a later swap into it is an ordinary one
    if (fromLazy || el.matches("[data-part]")) {
      // Children animate; the class goes once the last has.
      if (globalThis.uiMotion?.reduced()) return;
      el.classList.add("is-arriving");
      setTimeout(() => el.classList.remove("is-arriving"), 700);
    }
  });
})();
