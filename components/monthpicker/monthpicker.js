/*
 * Month and year pickers (MonthPicker, YearPicker): a grid of twelve
 * cells behind the date picker's trigger and panel.
 *
 * The root is [data-monthpicker="month|year"]. Values are counted on one
 * line — a month is year × 12 + month, a year is itself — and a page is
 * twelve of them, so both units share every rule below.
 *
 * - The trigger toggles the panel (ArrowDown, ArrowUp and Alt+ArrowDown
 *   open it too); opening shows the pick's page and moves focus into the
 *   grid without scrolling the page. A floating panel goes through the
 *   picker shell (uiPicker): it flips above the trigger when there is no
 *   room below, fits the viewport, escapes a box that would clip it, and
 *   Escape, an outside click (uiLayer) or focus moving to another
 *   control closes it; an inline one is page content.
 * - Grid keys (the APG grid pattern, rows of three): the arrows move a
 *   cell and carry on into the page before or after, Home / End go to
 *   the row's ends (with Ctrl, the page's), PageUp / PageDown turn a
 *   page; never onto a cell outside min–max. One cell is the tab stop.
 * - A pick writes the field (ISO YYYY-MM, or YYYY), relabels the
 *   trigger, and fires `change` on the field and `monthpicker:change`
 *   (`detail: { value, end }`) on the root. A range's first pick is its
 *   start, the next one on or after it the end. The twelve cells are
 *   repainted in place, never replaced, so focus is never left on a node
 *   that is gone; after a pick it is on the trigger (a floating panel
 *   closes) or on the picked cell.
 * - Month names are labels: the template renders them in the cells
 *   (short as text, full in the accessible name) and that is what later
 *   pages of the grid and the trigger are written with — in the order
 *   data-label-month gives ("{month} {year}"). Only while they are the
 *   untouched English ones (no data-monthpicker-fixed-names) on a page
 *   that declares another language are they taken from Intl in that
 *   language instead. The rendered names stay where there is no Intl.
 * - The rest of the wording is the root's data-label-placeholder,
 *   data-label-start and data-label-end (a range's trigger), and the
 *   field's data-msg-incomplete (a required range without its end); the
 *   English here is for hand-written markup that left them out.
 * - The native field (the no-JS control) becomes a hidden input here —
 *   except a required picker's, which stays in the page (hidden by CSS)
 *   so the browser still checks it; the validator reports on the trigger
 *   (data-validate-proxy).
 * - `monthpicker:refresh` on the root repaints after a wrapper changed
 *   the bounds or (with `detail: { value }`) the value.
 */
(() => {
  const ROOT = "[data-monthpicker]";
  const PAGE = 12;
  const COLUMNS = 3;
  const pad = (n, length = 2) => String(n).padStart(length, "0");

  const unitOf = (root) => (root.getAttribute("data-monthpicker") === "year" ? "year" : "month");

  /** A value's place on the line, or null for anything that is not one. */
  function toN(unit, value) {
    const text = value ?? "";
    if (unit === "year") return /^\d{1,4}$/.test(text) && Number(text) >= 1 ? Number(text) : null;
    const m = /^(\d{4})-(\d{2})$/.exec(text.slice(0, 7));
    if (!m || Number(m[1]) < 1 || Number(m[2]) < 1 || Number(m[2]) > 12) return null;
    return Number(m[1]) * 12 + Number(m[2]) - 1;
  }
  const fromN = (unit, n) => (unit === "year" ? pad(n, 4) : `${pad(Math.floor(n / 12), 4)}-${pad((n % 12) + 1)}`);
  const pageOf = (n) => Math.floor(n / PAGE);

  function parts(root) {
    return {
      trigger: root.querySelector("[data-monthpicker-trigger]"),
      panel: root.querySelector("[data-monthpicker-panel]"),
      heading: root.querySelector("[data-monthpicker-heading]"),
      label: root.querySelector("[data-monthpicker-label]"),
      cells: Array.from(root.querySelectorAll("[role=gridcell]")),
      start: root.querySelector("[data-monthpicker-value]"),
      end: root.querySelector("[data-monthpicker-end]"),
    };
  }

  function state(root) {
    const unit = unitOf(root);
    const p = parts(root);
    const now = new Date();
    // Years 1 to 9999: what YYYY can say.
    const first = unit === "year" ? 1 : 12;
    const last = unit === "year" ? 9999 : 9999 * 12 + 11;
    return {
      unit,
      p,
      range: root.hasAttribute("data-monthpicker-range") && !!p.end,
      lo: Math.max(first, toN(unit, root.getAttribute("data-monthpicker-min")) ?? first),
      hi: Math.min(last, toN(unit, root.getAttribute("data-monthpicker-max")) ?? last),
      today: toN(unit, root.getAttribute("data-monthpicker-today")) ??
        (unit === "year" ? now.getFullYear() : now.getFullYear() * 12 + now.getMonth()),
      start: toN(unit, p.start?.value),
      end: toN(unit, p.end?.value),
      off: !!p.trigger?.disabled,
    };
  }

  const floating = (root) => !root.hasAttribute("data-monthpicker-inline");
  const isOpen = (root) => parts(root).trigger?.getAttribute("aria-expanded") === "true";

  /* ------------------------------------------------------------ names */
  // What the server rendered, kept from before the first repaint.
  const rendered = new WeakMap();
  const fill = (text, values) =>
    text.replace(/\{(\w+)\}/g, (all, key) => (Object.hasOwn(values, key) ? String(values[key]) : all));
  /** How a month is written with its year: the template's order, else the English one. */
  const orderOf = (root) => root.getAttribute("data-label-month") || "{month} {year}";
  function remember(root) {
    if (rendered.has(root) || unitOf(root) !== "month") return;
    const cells = parts(root).cells;
    // A cell's name is the month in that order: what is left of it without the year is the month's name.
    const shape = new RegExp(
      `^${
        orderOf(root).split(/(\{month\}|\{year\})/).map((part) =>
          part === "{month}" ? "(.*?)" : part === "{year}" ? "\\d+" : part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
        ).join("")
      }$`,
    );
    rendered.set(root, {
      short: cells.map((cell) => cell.textContent.trim()),
      long: cells.map((cell) => {
        const name = (cell.getAttribute("aria-label") || cell.textContent).trim();
        return (shape.exec(name)?.[1] ?? name).trim();
      }),
    });
  }

  const formats = new Map();
  function formatsFor(lang) {
    if (!formats.has(lang)) {
      let made = null;
      try {
        const format = (options) => new Intl.DateTimeFormat(lang, { timeZone: "UTC", ...options });
        made = {
          text: format({ month: "short" }),
          long: format({ month: "long", year: "numeric" }),
          short: format({ month: "short", year: "numeric" }),
        };
      } catch {
        // No Intl, or not a language tag: the rendered names stay.
      }
      formats.set(lang, made);
    }
    return formats.get(lang);
  }

  /** How this picker writes a month: a cell's text, its full name, and the short form a range's trigger uses. */
  function namesFor(root) {
    const lang = root.hasAttribute("data-monthpicker-fixed-names")
      ? ""
      : root.closest("[lang]")?.getAttribute("lang") || "";
    // The untouched names are English: on an English page they are the names.
    const intl = lang && !/^en(-|$)/i.test(lang) ? formatsFor(lang) : null;
    const own = rendered.get(root) ?? { short: [], long: [] };
    const date = (n) => {
      const at = new Date(Date.UTC(2000, n % 12, 15));
      at.setUTCFullYear(Math.floor(n / 12));
      return at;
    };
    const order = orderOf(root);
    const plain = (list, n) => fill(order, { month: list[n % 12] ?? pad((n % 12) + 1), year: Math.floor(n / 12) });
    return {
      text: (n) => (intl ? intl.text.format(date(n)) : own.short[n % 12] ?? pad((n % 12) + 1)),
      long: (n) => (intl ? intl.long.format(date(n)) : plain(own.long, n)),
      short: (n) => (intl ? intl.short.format(date(n)) : plain(own.short, n)),
    };
  }

  /* --------------------------------------------------------- painting */
  function viewOf(root, s) {
    const attr = root.getAttribute("data-monthpicker-view");
    const view = attr === null || attr === "" ? NaN : Number(attr);
    if (Number.isFinite(view)) return s.unit === "year" ? pageOf(view) : view;
    return pageOf(s.start ?? Math.min(s.hi, Math.max(s.lo, s.today)));
  }

  function relabel(root, s) {
    if (!s.p.label) return;
    let text = "";
    if (s.unit === "year") text = s.start === null ? "" : fromN("year", s.start);
    else {
      const names = namesFor(root);
      if (s.range) {
        const from = s.start === null ? root.getAttribute("data-label-start") || "Start month" : names.short(s.start);
        const to = s.end === null ? root.getAttribute("data-label-end") || "End month" : names.short(s.end);
        text = `${from} – ${to}`;
      } else if (s.start !== null) text = names.long(s.start);
    }
    text = text || root.getAttribute("data-label-placeholder") || (s.unit === "year" ? "Pick a year" : "Pick a month");
    s.p.label.textContent = text;
    const clearButton = root.querySelector("[data-monthpicker-clear]");
    if (clearButton) clearButton.hidden = s.start === null || s.off;
  }

  /**
   * Shows `page` in the twelve cells. `stopAt` names the cell that should
   * be the tab stop (the one about to be focused); otherwise it is the
   * pick, else the current cell, else the first that can be picked.
   */
  function paint(root, page, stopAt) {
    const s = state(root);
    const first = page * PAGE;
    const names = s.unit === "month" ? namesFor(root) : null;
    const ok = (n) => !s.off && n >= s.lo && n <= s.hi;
    const here = (n) => n !== null && n !== undefined && n >= first && n < first + PAGE && ok(n);
    let stop = [stopAt, s.start, s.today].find(here);
    for (let n = first; stop === undefined && n < first + PAGE; n++) if (ok(n)) stop = n;
    const focused = s.p.cells.includes(document.activeElement);

    root.setAttribute("data-monthpicker-view", String(s.unit === "year" ? first : page));
    if (s.p.heading) {
      s.p.heading.textContent = s.unit === "year"
        ? `${pad(Math.max(first, 1), 4)} – ${pad(first + PAGE - 1, 4)}`
        : pad(page, 4);
    }
    s.p.cells.forEach((cell, i) => {
      const n = first + i;
      cell.setAttribute("data-value", fromN(s.unit, n));
      cell.textContent = names ? names.text(n) : fromN("year", n);
      if (names) cell.setAttribute("aria-label", names.long(n));
      cell.setAttribute("aria-selected", n === s.start || n === s.end ? "true" : "false");
      if (n === s.today) cell.setAttribute("aria-current", "date");
      else cell.removeAttribute("aria-current");
      cell.classList.toggle(
        "monthpicker__cell--in-range",
        s.start !== null && s.end !== null && n > s.start && n < s.end,
      );
      cell.disabled = !ok(n);
      cell.tabIndex = n === stop ? 0 : -1;
    });
    root.querySelectorAll("[data-monthpicker-nav]").forEach((nav) => {
      const none = nav.getAttribute("data-monthpicker-nav") === "prev" ? first - 1 < s.lo : first + PAGE > s.hi;
      if (none && !s.off) nav.setAttribute("aria-disabled", "true");
      else nav.removeAttribute("aria-disabled");
    });
    // The focused cell may have just become one that cannot be picked
    // (the bounds moved): focus goes to the tab stop, never to nothing.
    if (focused && document.activeElement?.disabled !== false) focusStop(root);
    return s;
  }

  /** The grid's tab stop (or the trigger), focused without scrolling the page. */
  function focusStop(root) {
    const p = parts(root);
    (p.cells.find((cell) => cell.tabIndex === 0 && !cell.disabled) ?? p.trigger)?.focus({ preventScroll: true });
  }

  /**
   * Open or close the panel. A floating one goes through the picker shell
   * (shared/js/picker.js: flip above, fit the viewport, escape a box that
   * would clip it, the open layers — an outside click and Escape close
   * it); an inline one is page content.
   */
  function setOpen(root, on, restoreFocus) {
    const { panel, trigger } = parts(root);
    if (!panel) return;
    const picker = globalThis.uiPicker;
    if (floating(root) && picker) {
      const o = {
        panel,
        trigger,
        openClass: "datepicker--open",
        aboveClass: "datepicker--above",
        align: root.classList.contains("datepicker--end") ? "end" : "start",
        close: (why) => setOpen(root, false, why === "escape"),
      };
      if (on) picker.open(root, o);
      else if (picker.isOpen(root) || !panel.hidden) picker.close(root, { ...o, refocus: restoreFocus });
      return;
    }
    panel.hidden = !on;
    root.classList.toggle("datepicker--open", !!on);
    if (trigger) {
      trigger.setAttribute("aria-expanded", on ? "true" : "false");
      if (!on && restoreFocus) trigger.focus({ preventScroll: true });
    }
  }

  function open(root) {
    const s = state(root);
    if (s.off) return;
    paint(root, s.start !== null ? pageOf(s.start) : viewOf(root, s));
    setOpen(root, true);
    focusStop(root);
  }

  /* ---------------------------------------------------------- picking */
  // A required range with a start and no end is not an answer: the
  // reporting field carries that as a custom validity.
  function completeness(root) {
    const { start, end } = parts(root);
    if (!start || !end || !start.hasAttribute("data-validate-proxy")) return;
    if (typeof start.setCustomValidity !== "function") return;
    const half = Boolean(start.value) && !end.value;
    start.setCustomValidity(half ? start.getAttribute("data-msg-incomplete") || "Pick an end month." : "");
  }

  function pick(root, n) {
    const s = state(root);
    if (n === null || s.off || n < s.lo || n > s.hi || !s.p.start) return;
    let start = n;
    let end = null;
    if (s.range && s.start !== null && s.end === null && n >= s.start) {
      start = s.start;
      end = n;
    }
    s.p.start.value = fromN(s.unit, start);
    if (s.p.end) s.p.end.value = end === null ? "" : fromN(s.unit, end);
    completeness(root);
    relabel(root, paint(root, pageOf(n), n));
    s.p.start.dispatchEvent(new Event("change", { bubbles: true }));
    root.dispatchEvent(
      new CustomEvent("monthpicker:change", {
        bubbles: true,
        detail: { value: s.p.start.value, end: s.p.end ? s.p.end.value : undefined },
      }),
    );
    if ((!s.range || end !== null) && floating(root)) setOpen(root, false, true);
    else s.p.cells.find((cell) => cell.tabIndex === 0)?.focus({ preventScroll: true });
  }

  /** `clearable`: empty the field (and a range's end), say so, and go back to the trigger. */
  function clear(root) {
    const s = state(root);
    if (s.off || !s.p.start) return;
    s.p.start.value = "";
    if (s.p.end) s.p.end.value = "";
    completeness(root);
    relabel(root, paint(root, viewOf(root, s)));
    s.p.start.dispatchEvent(new Event("change", { bubbles: true }));
    root.dispatchEvent(
      new CustomEvent("monthpicker:change", { bubbles: true, detail: { value: "", end: s.p.end ? "" : undefined } }),
    );
    setOpen(root, false);
    s.p.trigger?.focus({ preventScroll: true });
  }

  function turn(root, nav) {
    if (nav.disabled || nav.getAttribute("aria-disabled") === "true") return;
    const s = state(root);
    paint(root, viewOf(root, s) + (nav.getAttribute("data-monthpicker-nav") === "prev" ? -1 : 1));
    // A pressed button takes no focus in Safari: the page that was asked
    // for must not leave focus outside the picker.
    nav.focus({ preventScroll: true });
  }

  /* ----------------------------------------------------------- events */
  document.addEventListener("click", (event) => {
    const root = event.target.closest?.(ROOT);
    if (root) {
      const cell = event.target.closest("[role=gridcell]");
      const nav = event.target.closest("[data-monthpicker-nav]");
      if (event.target.closest("[data-monthpicker-clear]")) clear(root);
      else if (event.target.closest("[data-monthpicker-trigger]")) {
        if (isOpen(root)) setOpen(root, false, true);
        else open(root);
      } else if (cell && !cell.disabled) pick(root, toN(unitOf(root), cell.getAttribute("data-value")));
      else if (nav) turn(root, nav);
    }
  });

  // Where a pressed button takes no focus (Safari), the press would blur
  // the focused cell to nothing first — a validator reads that as leaving
  // the field, and the keyboard loses its place. While focus is in the
  // picker a press on one of its buttons leaves it where it is; the click
  // then puts it on the trigger, the picked cell or the nav button.
  document.addEventListener("mousedown", (event) => {
    const root = event.target.closest?.(`${ROOT} button`)?.closest(ROOT);
    if (root?.contains(document.activeElement)) event.preventDefault();
  });

  document.addEventListener("keydown", (event) => {
    if (event.defaultPrevented) return;
    const root = event.target.closest?.(ROOT);
    if (!root) return;
    // Escape and an outside click are the open layers' (uiLayer).
    if (event.target.closest("[data-monthpicker-trigger]")) {
      if (!isOpen(root) && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
        event.preventDefault();
        open(root);
      }
      return;
    }
    if (event.altKey || event.metaKey) return;
    const cell = event.target.closest("[role=gridcell]");
    if (!cell) return;
    const s = state(root);
    const n = toN(s.unit, cell.getAttribute("data-value"));
    if (n === null) return;
    const column = n % COLUMNS; // a page is four whole rows, so the column is the same on every page
    const forward = getComputedStyle(root).direction === "rtl" ? -1 : 1;
    let to;
    switch (event.key) {
      case "ArrowRight":
        to = n + forward;
        break;
      case "ArrowLeft":
        to = n - forward;
        break;
      case "ArrowDown":
        to = n + COLUMNS;
        break;
      case "ArrowUp":
        to = n - COLUMNS;
        break;
      case "Home":
        to = event.ctrlKey ? pageOf(n) * PAGE : n - column;
        break;
      case "End":
        to = event.ctrlKey ? pageOf(n) * PAGE + PAGE - 1 : n - column + COLUMNS - 1;
        break;
      case "PageUp":
        to = n - PAGE;
        break;
      case "PageDown":
        to = n + PAGE;
        break;
      default:
        return;
    }
    event.preventDefault();
    to = Math.min(s.hi, Math.max(s.lo, to));
    if (to === n) return;
    paint(root, pageOf(to), to);
    s.p.cells.find((other) => other.tabIndex === 0)?.focus({ preventScroll: true });
  });

  // Tabbing (or clicking into another field) out of a floating picker
  // closes it; a click on nothing focusable is the click handler's.
  document.addEventListener("focusout", (event) => {
    const root = event.target?.closest?.(`${ROOT}:not([data-monthpicker-inline])`);
    const to = event.relatedTarget;
    if (!root || !to || root.contains(to) || to.contains(root)) return;
    if (isOpen(root)) setOpen(root, false);
  });

  document.addEventListener("monthpicker:refresh", (event) => {
    const root = event.target?.closest?.(ROOT);
    if (!root) return;
    const value = event.detail?.value;
    const p = parts(root);
    const set = typeof value === "string" && !!p.start;
    if (set) {
      p.start.value = toN(unitOf(root), value) === null ? "" : value;
      if (p.end) p.end.value = "";
    }
    completeness(root);
    const s = state(root);
    relabel(root, paint(root, set && s.start !== null ? pageOf(s.start) : viewOf(root, s)));
  });

  // A form reset. The browser does not put a hidden input back (its value
  // is its attribute), so the picker restores what it rendered with.
  document.addEventListener("reset", (event) => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) return;
    setTimeout(() => {
      if (event.defaultPrevented) return;
      const seen = new Set();
      for (const control of form.elements) {
        const picker = control.closest?.(ROOT);
        if (!picker || seen.has(picker)) continue;
        seen.add(picker);
        const p = parts(picker);
        [p.start, p.end].forEach((input) => {
          if (input?.hasAttribute("data-initial")) input.value = input.getAttribute("data-initial");
        });
        picker.dispatchEvent(new CustomEvent("monthpicker:refresh", { bubbles: true }));
      }
    }, 0);
  });

  function init(root) {
    remember(root);
    const p = parts(root);
    [p.start, p.end].forEach((input) => {
      // What a form reset goes back to.
      if (input && !input.hasAttribute("data-initial")) input.setAttribute("data-initial", input.value);
    });
    [p.start, p.end].forEach((input) => {
      // From here on the panel sets the value, so the native field becomes
      // a hidden input — a hidden month field with min/max could block a
      // submit with nothing to show. A required picker's reporting field
      // stays as it is, for the browser to check.
      if (!input || input.type === "hidden" || input.hasAttribute("data-validate-proxy")) return;
      const value = input.value;
      input.type = "hidden";
      input.value = value;
    });
    completeness(root);
    const s = state(root);
    relabel(root, paint(root, viewOf(root, s)));
  }
  globalThis.uiInit(ROOT, init);
})();
