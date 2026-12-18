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
 * and empty groups hidden, the count (a polite status) updated, the
 * first hit made active. The count and the "nothing matches" note are
 * worded by the root's data-label-results-one, data-label-results-other
 * and data-label-empty (Command({ labels })); the English here is for
 * hand-written markup.
 */
(() => {
  // Before anything acts on a picked command (a link following, a
  // data-theme-toggle, a data-action swap): `command:run` on the option,
  // cancelable — preventing it keeps the click from doing anything else
  // and the app runs the command itself. The palette closes either way.
  document.addEventListener("click", (event) => {
    const item = event.target.closest?.("[data-command] [role='option']:not(.command__empty)");
    if (!item) return;
    const label = item.querySelector(".command__item-label")?.textContent.trim() ?? item.textContent.trim();
    const go = item.dispatchEvent(
      new CustomEvent("command:run", {
        bubbles: true,
        cancelable: true,
        detail: { label, value: item.getAttribute("data-command-value") ?? label, href: item.getAttribute("href") },
      }),
    );
    if (go) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const root = item.closest("[data-command]");
    if (root && !root.hidden) close(root);
  }, true);

  const OPTION = '[role="option"]:not(.command__empty)'; // the empty note is a disabled option
  const openers = new WeakMap();

  const inputOf = (root) => root.querySelector(".command__input");
  const options = (root) => Array.from(root.querySelectorAll(OPTION)).filter((o) => !o.hidden);

  const listbox = globalThis.uiListbox;
  const activeIndex = (root) => listbox.activeIndex(options(root));
  const clearActive = (root) => listbox.clear(root, [inputOf(root)]);
  const setActive = (root, index) =>
    listbox.set(root, options(root), index, {
      owners: [inputOf(root)],
      scroller: root.querySelector(".command__list"),
    });

  function filterLocal(root) {
    const input = inputOf(root);
    const list = root.querySelector(".command__list");
    if (!input || !list) return;
    const q = input.value.trim().toLowerCase();

    let visible = 0;
    root.querySelectorAll(OPTION).forEach((o) => {
      const label = o.querySelector(".command__item-label")?.textContent ?? o.textContent;
      const words = `${label} ${o.getAttribute("data-command-keywords") ?? ""}`.toLowerCase();
      const hit = !q || words.includes(q);
      o.hidden = !hit;
      if (hit) visible++;
    });
    clearActive(root);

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

    const count = root.querySelector(".command__count");
    if (count) {
      const text = visible === 1
        ? root.getAttribute("data-label-results-one") || "{n} result"
        : root.getAttribute("data-label-results-other") || "{n} results";
      count.textContent = text.replace("{n}", String(visible));
    }

    let empty = list.querySelector(".command__empty");
    if (!empty) {
      empty = document.createElement("div");
      empty.className = "command__empty";
      empty.setAttribute("role", "option");
      empty.setAttribute("aria-disabled", "true");
      empty.textContent = root.getAttribute("data-label-empty") || "Nothing matches that.";
      list.append(empty);
    }
    empty.hidden = visible > 0;
    if (visible) setActive(root, 0);
  }

  function filter(root) {
    const input = inputOf(root);
    const remote = listbox.search(root, {
      action: input?.getAttribute("data-command-action"),
      target: input?.getAttribute("data-command-target"),
      text: input?.value ?? "",
    }, (ok) => {
      clearActive(root);
      if (ok !== false && options(root).length) setActive(root, 0);
    });
    if (!remote) filterLocal(root);
  }

  const isFloating = (root) => !root.classList.contains("command--inline");

  function close(root) {
    if (!isFloating(root)) return;
    const opener = openers.get(root);
    openers.delete(root);
    const hide = () => {
      root.hidden = true;
    };
    if (globalThis.uiMotion) globalThis.uiMotion.exit(root, hide);
    else hide();
    if (opener?.isConnected) opener.focus();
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
    openers.set(palette, opener ?? document.activeElement);
    globalThis.uiMotion?.cancelExit(palette);
    palette.hidden = false;
    inputOf(palette)?.focus();
    // Enter runs the first command straight away.
    if (activeIndex(palette) < 0 && options(palette).length) setActive(palette, 0);
  }

  document.addEventListener("keydown", (event) => {
    if (event.key === "k" && (event.metaKey || event.ctrlKey)) {
      // An editor takes Ctrl/Cmd+K for its link dialog; so may an app's
      // own field (it prevents the default).
      if (event.defaultPrevented || event.target.closest?.("[data-editor]")) return;
      const palette = document.querySelector("[data-command]:not(.command--inline)");
      if (!palette) return;
      event.preventDefault();
      // Already open: back to its input, keeping the opener focus returns to.
      if (!palette.hidden && openers.has(palette)) inputOf(palette)?.focus();
      else open(palette);
      return;
    }

    const root = event.target.closest?.("[data-command]");
    if (!root) return;

    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setActive(root, activeIndex(root) + (event.key === "ArrowDown" ? 1 : -1));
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
      const focusables = Array.from(
        root.querySelectorAll("input, button, a[href], [tabindex]:not([tabindex='-1'])"),
      ).filter((el) => !el.hidden && el.offsetParent !== null);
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
