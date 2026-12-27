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
 * Every `[data-theme-toggle]` shows the mode the page is in: on load, when
 * one arrives, and whenever the mode changes (a toggle, `theme:change`, a
 * script writing `data-theme`, the system setting), it carries
 * `data-theme-current="dark|light"`, and a plain button also
 * `aria-pressed` — pressed means dark mode is on. A child marked
 * `data-theme-when="light"` shows only while the page is light,
 * `data-theme-when="dark"` only while it is dark (theme-toggle.css): a
 * moon and a sun, or the words for what a click does next — such a toggle
 * says `data-theme-toggle="next"` and gets no aria-pressed, since its name
 * changes instead. `ThemeToggle()` renders both kinds.
 *
 * `data-theme-transition="wipe"` on the toggle (or on <html>, for every
 * toggle) swaps the cross-fade for a circle of the new palette growing
 * from the toggle over the page (a View Transition, `--theme-wipe-duration`,
 * styles/motion.css). While it runs the page shows a snapshot and takes no
 * clicks, so it is opt-in; it falls back to the cross-fade where View
 * Transitions are missing, while another one (a rAPId swap) is running,
 * and under reduced motion (no transition at all). `"fade"` on a toggle
 * keeps the cross-fade where the page asks for the wipe.
 *
 * @event theme:change { theme }: on `<html>` after a toggle; save it to render
 *   `data-theme` from the server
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

  const system = matchMedia("(prefers-color-scheme: dark)");
  // The mode the page shows: the explicit choice, else the site's default, else the system's.
  const mode = () => [root.dataset.theme, root.dataset.themeDefault].find(valid) ?? (system.matches ? "dark" : "light");

  // A plain button (no role of its own) is a two-state toggle: pressed
  // means dark mode is on. A menu item or a palette option keeps its role
  // (aria-pressed is not allowed there), and a toggle whose words say what
  // comes next (`data-theme-toggle="next"`) changes its name instead.
  const pressable = (el) => {
    const role = el.getAttribute("role");
    return el.getAttribute("data-theme-toggle") !== "next" &&
      (role === "button" || (role === null && el.localName === "button"));
  };

  function reflect(el, current = mode()) {
    el.setAttribute("data-theme-current", current);
    if (pressable(el)) el.setAttribute("aria-pressed", String(current === "dark"));
  }
  const reflectAll = () => document.querySelectorAll("[data-theme-toggle]").forEach((el) => reflect(el));

  globalThis.uiInit("[data-theme-toggle]", (el) => reflect(el));
  // However the mode changes: a toggle, theme:change, a script writing
  // data-theme, or the system's setting while nothing was chosen.
  new MutationObserver(reflectAll).observe(root, {
    attributes: true,
    attributeFilter: ["data-theme", "data-theme-default"],
  });
  root.addEventListener("theme:change", reflectAll);
  system.addEventListener("change", reflectAll);

  document.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-theme-toggle]");
    if (!trigger) return;

    const current = mode();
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
    if (globalThis.uiMotion.reduced()) return apply();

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
