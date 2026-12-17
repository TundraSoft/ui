/*
 * Persists an explicit dark/light choice as `data-theme` on <html>,
 * overriding `prefers-color-scheme` in either direction (see tokens'
 * dark-mode block). A `[data-theme-toggle]` element flips it.
 *
 * Who decides: a `data-theme` the server rendered on <html>
 * (`createCoreTemplate({ htmlAttrs })`, from the person's saved
 * preference) wins, and is stored so a page the server does not render
 * follows it; otherwise the choice stored in this browser applies;
 * otherwise the site's default, `data-theme-default` on <html> (a
 * dark-first theme renders `data-theme-default="dark"`; the tokens honour
 * it in CSS, so it paints right with no script); otherwise the system's.
 * The default is never stored — it is not the person's choice. A toggle
 * dispatches `theme:change`
 * (`detail: { theme }`) on <html> — the hook an app uses to save the
 * choice to the person's profile, so every device follows.
 *
 * `data-theme-transition="wipe"` on the toggle (or on <html>, for every
 * toggle) swaps the cross-fade for a circle of the new palette growing
 * from the toggle over the page (a View Transition, `--theme-wipe-duration`,
 * styles/motion.css). While it runs the page shows a snapshot and takes no
 * clicks, so it is opt-in; it falls back to the cross-fade where View
 * Transitions are missing, while another one (a rAPId swap) is running,
 * and under reduced motion (no transition at all).
 */
(() => {
  const KEY = "ui-theme";
  const root = document.documentElement;
  const valid = (t) => t === "dark" || t === "light";

  try {
    // Scripts are deferred and none runs inline, so a data-theme present
    // now came from the server.
    if (valid(root.dataset.theme)) localStorage.setItem(KEY, root.dataset.theme);
    else {
      const saved = localStorage.getItem(KEY);
      if (valid(saved)) root.dataset.theme = saved;
    }
  } catch {
    // localStorage unavailable (private mode, etc.) — falls back to
    // prefers-color-scheme only, which is a fine default.
  }

  document.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-theme-toggle]");
    if (!trigger) return;

    const fallback = valid(root.dataset.themeDefault)
      ? root.dataset.themeDefault
      : matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
    const current = valid(root.dataset.theme) ? root.dataset.theme : fallback;
    const next = current === "dark" ? "light" : "dark";

    const apply = () => {
      root.dataset.theme = next;
      try {
        localStorage.setItem(KEY, next);
      } catch {
        // Same fallback as above — nothing to persist to.
      }
      root.dispatchEvent(new CustomEvent("theme:change", { bubbles: true, detail: { theme: next } }));
    };
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return apply();

    const wipe = trigger.closest("[data-theme-transition]")?.getAttribute("data-theme-transition") === "wipe";
    if (wipe && typeof document.startViewTransition === "function" && !document.activeViewTransition) {
      // The new palette grows as a circle from the toggle's middle to the
      // farthest corner; the old snapshot stays put underneath it.
      const box = trigger.getBoundingClientRect();
      const x = box.left + box.width / 2;
      const y = box.top + box.height / 2;
      const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      const style = getComputedStyle(root);
      const ms = parseFloat(style.getPropertyValue("--theme-wipe-duration")) || 450;
      const easing = style.getPropertyValue("--ease-out").trim() || "ease-out";
      root.classList.add("theme-wiping");
      try {
        const transition = document.startViewTransition(apply);
        transition.ready.then(() => {
          root.animate(
            { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
            { duration: ms, easing, pseudoElement: "::view-transition-new(root)" },
          );
        }).catch(() => {});
        transition.finished.finally(() => root.classList.remove("theme-wiping"));
        return;
      } catch {
        root.classList.remove("theme-wiping"); // a transition refused: cross-fade instead
      }
    }

    // The palette cross-fades instead of snapping: one beat of colour
    // transitions on every element (styles/motion.css `.theme-changing`).
    // Not a View Transition by default: that paints a snapshot over the
    // page and swallows every click until it finishes (and fights a rAPId
    // swap running at the same moment).
    root.classList.add("theme-changing");
    clearTimeout(root._themeTimer);
    root._themeTimer = setTimeout(() => root.classList.remove("theme-changing"), 260);
    apply();
  });
})();
