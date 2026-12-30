/*
 * Command palette: arrow-key navigation, Enter to run, Escape clears the
 * query then closes, Cmd/Ctrl+K or any [data-command-open] opens the
 * (non-inline) palette, overlay click closes it. Focus returns to
 * whatever opened it, and Tab is kept inside the floating sheet.
 *
 * Running: a picked option (Enter, a click, or its `shortcut` typed while
 * the palette is closed) dispatches the cancelable `command:run` (`detail:
 * { label, value, href }`) first, then acts — follows its link, or runs
 * whatever its attributes ask for — and a floating palette closes. On open
 * the first result is active, so Enter runs it.
 *
 * Filtering: with `data-command-action` on the input and rAPId's runtime
 * present, each (debounced) keystroke swaps the server's CommandList
 * fragment into the list. Otherwise the rendered items are filtered
 * client-side on each label and its `data-command-keywords` — non-matches
 * and empty groups hidden. Either way the count (a polite status) then says
 * how many results the list holds and the first one is made active; a search
 * that failed or was overtaken by a newer one leaves the count alone. The
 * count is worded by the root's
 * data-label-results-one and data-label-results-other (Command({ labels
 * })); the English here is for hand-written markup.
 *
 * A floating palette is modal: while it is open the page behind it does
 * not scroll (uiScrollLock) and is inert (uiFocus.isolate), dialogs, toasts
 * and live regions excepted. Home and End go to the first and last result
 * while the field is empty; with text in it they move the caret.
 *
 * @event command:run (can be cancelled) { label, value, href }: on the picked
 *   item, before its link is followed and the palette closes
 */
(() => {
  const labelOf = (option) => option.querySelector(".command__item-label")?.textContent ?? option.textContent;

  // Before anything acts on a picked command (a link following, a
  // data-theme-toggle, a data-action swap): `command:run` on the option,
  // cancelable — preventing it keeps the click from doing anything else
  // and the app runs the command itself. The palette closes either way.
  document.addEventListener("click", (event) => {
    const item = event.target.closest?.("[data-command] [role='option']:not(.command__empty)");
    if (!item) return;
    const label = labelOf(item).trim();
    const go = item.dispatchEvent(
      new CustomEvent("command:run", {
        bubbles: true,
        cancelable: true,
        detail: { label, value: item.getAttribute("data-command-value") ?? label, href: item.getAttribute("href") },
      }),
    );
    const root = item.closest("[data-command]");
    // The command acts on the page (moves focus, opens a dialog): let go of it first.
    if (root) release(root);
    if (go) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (root && !root.hidden) close(root);
  }, true);

  const OPTION = '[role="option"]:not(.command__empty)'; // the empty note is a disabled option
  const openers = new WeakMap();

  const inputOf = (root) => root.querySelector(".command__input");
  const options = (root) => Array.from(root.querySelectorAll(OPTION)).filter((o) => !o.hidden);

  const activeIndex = (root) => globalThis.uiListbox.activeIndex(options(root));
  const clearActive = (root) => globalThis.uiListbox.clear(root, [inputOf(root)]);
  const setActive = (root, index) =>
    globalThis.uiListbox.set(root, options(root), index, {
      owners: [inputOf(root)],
      scroller: root.querySelector(".command__list"),
    });

  function filterLocal(root) {
    const input = inputOf(root);
    const list = root.querySelector(".command__list");
    if (!input || !list) return;
    const q = input.value.trim().toLowerCase();

    root.querySelectorAll(OPTION).forEach((o) => {
      const words = `${labelOf(o)} ${o.getAttribute("data-command-keywords") ?? ""}`.toLowerCase();
      o.hidden = !!q && !words.includes(q);
    });

    root.querySelectorAll(".command__group").forEach((group) => {
      let el = group.nextElementSibling;
      let any = false;
      while (el && !el.classList.contains("command__group")) {
        if (el.matches(OPTION) && !el.hidden) {
          any = true;
          break;
        }
        el = el.nextElementSibling;
      }
      group.hidden = !any;
    });
    settle(root);
  }

  /** The list holds the answer, from here or the server: the count, the "No matches." note, the first result active. */
  function settle(root) {
    const visible = options(root).length;
    clearActive(root);

    const count = root.querySelector(".command__count");
    if (count) {
      const text = visible === 1
        ? root.getAttribute("data-label-results-one") || "{n} result"
        : root.getAttribute("data-label-results-other") || "{n} results";
      count.textContent = globalThis.uiFormat.fill(text, { n: visible });
    }

    // Rendered by CommandList, hidden while there are results.
    const empty = root.querySelector(".command__list .command__empty");
    if (empty) empty.hidden = visible > 0;
    if (visible) setActive(root, 0);
  }

  function filter(root) {
    const input = inputOf(root);
    const remote = globalThis.uiListbox.search(root, {
      action: input?.getAttribute("data-command-action"),
      target: input?.getAttribute("data-command-target"),
      text: input?.value ?? "",
    }, (ok) => {
      // Superseded by a newer keystroke, or failed: the list still answers an older text.
      if (ok === false) clearActive(root);
      else settle(root);
    });
    if (!remote) filterLocal(root);
  }

  const isFloating = (root) => !root.classList.contains("command--inline");

  const KEEP = "dialog, script, style, template, [aria-live], [data-toast-region], #toast-region";
  const held = new Map(); // open floating palette → gives the page back

  function hold(root) {
    if (held.has(root)) return;
    globalThis.uiScrollLock.hold(root);
    held.set(root, globalThis.uiFocus.isolate(root, KEEP));
  }

  function release(root) {
    const free = held.get(root);
    if (!free) return;
    held.delete(root);
    free();
    globalThis.uiScrollLock.release(root);
  }

  // Rendered open by the server; or swapped away while open.
  globalThis.uiInit("[data-command]:not(.command--inline, [hidden])", hold);
  document.addEventListener("rapid:swapped", () => held.forEach((_, root) => root.isConnected || release(root)));

  function close(root) {
    if (!isFloating(root)) return;
    const opener = openers.get(root);
    openers.delete(root);
    release(root);
    globalThis.uiMotion.exit(root, () => {
      root.hidden = true;
    });
    globalThis.uiFocus.leave(root, { to: opener });
  }

  /* Escape / the esc affordance: clear a query first, then close. */
  function dismiss(root) {
    const input = inputOf(root);
    if (input && input.value) {
      input.value = "";
      input.dispatchEvent(new Event("input", { bubbles: true }));
    } else {
      close(root);
    }
  }

  function open(palette, opener) {
    // From a row of a sheet that has closed: focus goes back to where it is now.
    openers.set(palette, globalThis.uiFocus.can(opener) ? opener : document.activeElement);
    globalThis.uiMotion.cancelExit(palette);
    palette.hidden = false;
    hold(palette);
    inputOf(palette)?.focus();
    // Enter runs the first command straight away.
    if (activeIndex(palette) < 0 && options(palette).length) setActive(palette, 0);
  }

  document.addEventListener("keydown", (event) => {
    // Caps Lock types "K"; with Shift or Alt it is another shortcut.
    // (A keydown an autofill tool dispatches may carry no `key`.)
    if (event.key?.toLowerCase() === "k" && (event.metaKey || event.ctrlKey) && !event.shiftKey && !event.altKey) {
      // An editor takes Ctrl/Cmd+K for its link dialog; so may an app's
      // own field (it prevents the default).
      if (event.defaultPrevented || event.target.closest?.("[data-editor]")) return;
      const palette = document.querySelector("[data-command]:not(.command--inline)");
      // Behind an open dialog the palette could not take focus.
      const dialog = document.querySelector("dialog:modal");
      if (!palette || (dialog && !dialog.contains(palette))) return;
      event.preventDefault();
      // Already open: back to its input, keeping the opener focus returns to.
      if (!palette.hidden && openers.has(palette)) inputOf(palette)?.focus();
      else open(palette);
      return;
    }

    const root = event.target.closest?.("[data-command]");
    if (!root) return;

    const { uiKeys } = globalThis;
    const by = uiKeys.step(event, { axis: "y" });
    const end = !inputOf(root)?.value && uiKeys.edge(event);
    if (by || end) {
      event.preventDefault();
      if (by) setActive(root, activeIndex(root) + by);
      else setActive(root, end === "first" ? 0 : options(root).length - 1);
    } else if (event.key === "Enter") {
      const i = activeIndex(root);
      const opts = options(root);
      if (i >= 0 && opts[i]) {
        event.preventDefault();
        opts[i].click();
      }
    } else if (event.key === "Escape") {
      if (!isFloating(root) && !inputOf(root)?.value) return; // nothing to do; let it bubble
      event.preventDefault();
      event.stopPropagation();
      dismiss(root);
    } else if (event.key === "Tab" && isFloating(root)) {
      // Keep focus inside the sheet (it is aria-modal).
      const focusables = globalThis.uiFocus.list(root);
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });

  document.addEventListener("input", (event) => {
    const root = event.target.closest?.("[data-command]");
    if (root && event.target.matches(".command__input")) filter(root);
  });

  document.addEventListener("click", (event) => {
    /* [data-command-open="#id"] (or bare: the page's floating palette) */
    const opener = event.target.closest?.("[data-command-open]");
    if (opener) {
      const sel = opener.getAttribute("data-command-open");
      const palette = sel ? globalThis.uiFind(sel) : document.querySelector("[data-command]:not(.command--inline)");
      if (palette) {
        event.preventDefault();
        open(palette, opener);
      }
      return;
    }

    const btn = event.target.closest?.("[data-command-dismiss]");
    if (btn) {
      const root = btn.closest("[data-command]");
      if (root) dismiss(root);
      return;
    }

    /* Running an item closes a floating palette. */
    const item = event.target.closest?.("[data-command] [role='option']");
    if (item) {
      const root = item.closest("[data-command]");
      if (root && isFloating(root)) close(root);
      return;
    }

    /* Overlay click (outside the sheet) closes a floating palette. */
    const overlay = event.target.closest?.("[data-command]:not(.command--inline)");
    if (overlay && !event.target.closest(".command__sheet")) close(overlay);
  });
})();
