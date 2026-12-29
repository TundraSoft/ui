/*
 * Persists an explicit dark/light choice as `data-theme` on <html>,
 * overriding `prefers-color-scheme` in either direction (see tokens'
 * dark-mode block). A `[data-theme-toggle]` element flips it; a
 * `[data-theme-set]` one picks `light`, `dark` or `system`.
 *
 * Who decides: a `data-theme` the server rendered on <html>
 * (`createCoreTemplate({ htmlAttrs })`, from the person's saved
 * preference) wins, and is stored so a page the server does not render
 * follows it; otherwise the choice stored in this browser applies;
 * otherwise the site's default, `data-theme-default` on <html> (a
 * dark-first theme renders `data-theme-default="dark"`; the tokens honour
 * it in CSS, so it paints right with no script); otherwise the system's.
 * The default is never stored — it is not the person's choice. A change
 * dispatches `theme:change` (`detail: { theme, choice }`) on <html> — the
 * hook an app uses to save the choice to the person's profile, so every
 * device follows.
 *
 * `system` is a choice too: it is stored, `data-theme` comes off <html>,
 * and so does the site's `data-theme-default` (now and on later loads), so
 * the page follows the system setting. A server that knows the person
 * picked it renders `data-theme="system"` and no `data-theme-default`.
 *
 * `[data-theme-set="system|light|dark"]` is a button (a click), a menu item
 * or a radio (`change`; its `value` names the choice when the attribute is
 * empty, as `ThemeChoice()` renders them). Each shows the current choice —
 * on load, when one arrives, however it changes: a radio is checked, a
 * plain button has `aria-pressed`, a menu item its `aria-checked`. With
 * nothing chosen that is the site's default, else `system`.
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
 * `data-theme-transition="wipe"` on the control or around it (or on <html>,
 * for every one) swaps the cross-fade for a circle of the new palette growing
 * from the toggle over the page (a View Transition, `--theme-wipe-duration`,
 * styles/motion.css). While it runs the page shows a snapshot and takes no
 * clicks, so it is opt-in; it falls back to the cross-fade where View
 * Transitions are missing, while another one (a rAPId swap) is running,
 * and under reduced motion (no transition at all). `"fade"` on a toggle
 * keeps the cross-fade where the page asks for the wipe.
 *
 * @event theme:change { theme, choice }: on `<html>` after a toggle or a pick;
 *   `theme` is the mode shown (`light`, `dark`), `choice` what was picked
 *   (`system` too). Save `choice` to render `data-theme` from the server
 * @event segmented:refresh: on a `ThemeChoice`'s radio the script checked, for
 *   segmented.js to move its thumb
 */
(() => {
  const KEY = "ui-theme";
  const root = document.documentElement;
  const valid = (t) => t === "dark" || t === "light";
  const known = (t) => valid(t) || t === "system";

  /** Put a choice on <html>. The system's is no attribute at all, the site's default included. */
  function paint(choice) {
    if (choice !== "system") return void (root.dataset.theme = choice);
    delete root.dataset.theme;
    delete root.dataset.themeDefault;
  }
  function store(choice) {
    try {
      localStorage.setItem(KEY, choice);
    } catch {
      // localStorage unavailable (private mode, etc.): the choice lasts as
      // long as the page, and the next one falls back to the defaults.
    }
  }

  // Scripts are deferred and none runs inline, so a data-theme present now
  // came from the server.
  if (known(root.dataset.theme)) {
    store(root.dataset.theme);
    paint(root.dataset.theme);
  } else {
    try {
      const saved = localStorage.getItem(KEY);
      if (known(saved)) paint(saved);
    } catch {
      // As above.
    }
  }

  const system = matchMedia("(prefers-color-scheme: dark)");
  // The mode the page shows: the explicit choice, else the site's default, else the system's.
  const systemMode = () => system.matches ? "dark" : "light";
  const picked = () => [root.dataset.theme, root.dataset.themeDefault].find(valid);
  const mode = () => picked() ?? systemMode();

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

  // What a [data-theme-set] control picks.
  const choiceOf = (el) => el.getAttribute("data-theme-set") || el.value;
  function reflectChoice(el, current = picked() ?? "system") {
    const on = choiceOf(el) === current;
    if (el.localName === "input") {
      if (el.checked === on) return;
      el.checked = on; // no `change`: nobody picked it here
      if (on) el.dispatchEvent(new CustomEvent("segmented:refresh", { bubbles: true }));
    } else if (el.hasAttribute("aria-checked")) el.setAttribute("aria-checked", String(on));
    else if (pressable(el)) el.setAttribute("aria-pressed", String(on));
  }

  const reflectAll = () => {
    document.querySelectorAll("[data-theme-toggle]").forEach((el) => reflect(el));
    document.querySelectorAll("[data-theme-set]").forEach((el) => reflectChoice(el));
  };

  globalThis.uiInit("[data-theme-toggle]", (el) => reflect(el));
  globalThis.uiInit("[data-theme-set]", (el) => reflectChoice(el));
  // However the mode changes: a toggle, theme:change, a script writing
  // data-theme, or the system's setting while nothing was chosen.
  new MutationObserver(reflectAll).observe(root, {
    attributes: true,
    attributeFilter: ["data-theme", "data-theme-default"],
  });
  root.addEventListener("theme:change", reflectAll);
  system.addEventListener("change", reflectAll);

  document.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-theme-toggle], [data-theme-set]");
    if (!trigger || trigger.localName === "input") return; // a radio's pick is its `change`
    if (trigger.hasAttribute("data-theme-toggle")) play(trigger, mode() === "dark" ? "light" : "dark");
    else play(trigger, choiceOf(trigger));
  });
  document.addEventListener("change", (event) => {
    if (event.target.matches?.("input[data-theme-set]:checked")) play(event.target, choiceOf(event.target));
  });

  /** Take a choice, with the cross-fade or the wipe when the page changes colour. */
  function play(trigger, choice) {
    if (!known(choice)) return;
    const next = choice === "system" ? systemMode() : choice;
    const apply = () => {
      paint(choice);
      store(choice);
      root.dispatchEvent(new CustomEvent("theme:change", { bubbles: true, detail: { theme: next, choice } }));
    };
    if (next === mode() || globalThis.uiMotion.reduced()) return apply();

    const wipe = trigger.closest("[data-theme-transition]")?.getAttribute("data-theme-transition") === "wipe";
    if (wipe && typeof document.startViewTransition === "function" && !document.activeViewTransition) {
      // The new palette grows as a circle from the toggle's middle to the
      // farthest corner; the old snapshot stays put underneath it.
      const box = (trigger.labels?.[0] ?? trigger).getBoundingClientRect(); // a radio is drawn by its label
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
  }
})();
