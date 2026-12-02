/*
 * Data table: row selection is a pure view concern until submitted, so it
 * lives here rather than round-tripping. The checkboxes are the source of
 * truth the server reads back on submit (`bulkAction` puts them in a
 * form); the bulk bar just mirrors them. Runs once on load and after
 * every rAPId swap.
 *
 * A sort or page link is an `outer` swap that replaces the whole table,
 * and the server cannot know what was checked — so the selection is
 * remembered per table id and re-applied after a GET swap (sort, page,
 * back/forward) to whichever remembered rows are still present. A POST
 * swap is the bulk form's own reply: the server rendered the selection it
 * wants (usually none), and that wins.
 *
 * Select all N (`DataTable.selectAll`): once every row on the page is
 * ticked, [data-bulk-select-all] shows; picking it sets the hidden
 * [data-bulk-all] to "1" (the server then acts on its whole match) and
 * the count reads the total. Unticking a row, Clear, or the same button
 * again returns to the ticked rows.
 *
 * Wording is the template's (`DataTable({ labels })`): the count's comes
 * from `data-one` / `data-other` on [data-bulk-count] (`{n}` = the
 * number), which the template writes whenever they are not the English
 * kept here for hand-written markup; the offer's from `data-label`,
 * `data-selected` and `data-clear` on its button. Nothing else here
 * writes text.
 *
 * `DataTable.pinEnd`: see fitPinned.
 *
 * Detail rows (`rowDetail` / `rowDetailAction`): [data-row-expand] is the
 * toggle; its `aria-controls` names the detail row, which shows while it
 * carries `data-open`. Opening and closing animate the row's wrap
 * (`.is-opening`, and `.is-closing` through uiMotion); a lazy detail's
 * placeholder ([data-detail-load][data-action]) is fetched once, on first
 * open, through `window.rapid.swap`, and shows its link when there is no
 * runtime (`data-detail-inert`). What is open is remembered per table id
 * and re-applied after a GET swap, like the selection. Fires
 * `data-table:expand` (`detail: { key, expanded }`) on the row.
 *
 * Column visibility (`columnToggle`): the checkboxes
 * ([data-col-toggle="<key>"]) of form[data-table-columns="#<table id>"]
 * set `hidden` on every cell carrying that `data-col` (no stylesheet is
 * generated: CSP), the cells that span the table are re-spanned, the
 * choice is kept in localStorage per table id and re-applied on load and
 * after every swap, and `data-table:columns`
 * (`detail: { hidden, visible }`) fires on the table. A choice the server
 * rendered from the request (`data-columns-chosen`) replaces the stored
 * one. The form itself never submits while this script runs.
 *
 * Column filters, server mode (`filterAction`): the controls
 * ([data-col-filter]) join the filter form by their `form` attribute; a
 * pick in a select and Enter in a text filter submit it with
 * `requestSubmit()`, so the runtime swaps instead of navigating. (Client
 * mode is shared/js/filter.js.)
 */
(() => {
  /** table id → Set of checked row keys, as of the last change. */
  const memory = new Map();

  function remember(table) {
    if (!table.id) return;
    const keys = new Set();
    table.querySelectorAll("[data-select-row]:checked").forEach((box) => keys.add(box.value));
    memory.set(table.id, keys);
  }

  function restore(table) {
    const keys = table.id && memory.get(table.id);
    if (!keys?.size) return;
    table.querySelectorAll("[data-select-row]").forEach((box) => {
      if (keys.has(box.value)) setRow(box, true);
    });
  }
  const countText = (el, n) => {
    const one = el.getAttribute("data-one") || "1 row selected";
    const other = el.getAttribute("data-other") || "{n} rows selected";
    return n === 1 ? one : other.replace("{n}", n.toLocaleString("en-US"));
  };

  function refresh(table) {
    const bar = table.querySelector("[data-bulk-bar]");
    const rows = table.querySelectorAll("[data-select-row]");
    const checked = table.querySelectorAll("[data-select-row]:checked").length;

    if (bar) {
      bar.hidden = checked === 0;
      const everything = bar.querySelector("[data-bulk-all]");
      const offer = bar.querySelector("[data-bulk-select-all]");
      // Any row unticked after "Select all": back to the ticked rows.
      if (everything && everything.value === "1" && checked < rows.length) everything.value = "";
      const taken = everything?.value === "1";
      const count = bar.querySelector("[data-bulk-count]");
      if (count) count.textContent = taken && offer ? offer.getAttribute("data-selected") : countText(count, checked);
      if (offer) {
        const total = Number(offer.getAttribute("data-total") || 0);
        offer.hidden = !taken && (checked < rows.length || total <= rows.length);
        offer.textContent = taken ? offer.getAttribute("data-clear") : offer.getAttribute("data-label");
        offer.setAttribute("aria-pressed", String(taken));
      }
    }

    const all = table.querySelector("[data-select-all]");
    if (all) {
      all.checked = checked > 0 && checked === rows.length;
      all.indeterminate = checked > 0 && checked < rows.length;
    }
  }

  function setRow(box, on) {
    box.checked = on;
    box.closest("tr")?.classList.toggle("data-table__row--selected", on);
  }

  document.addEventListener("change", (event) => {
    const table = event.target.closest?.(".data-table");
    if (!table) return;
    if (event.target.matches("[data-select-all]")) {
      table.querySelectorAll("[data-select-row]").forEach((box) => setRow(box, event.target.checked));
    } else if (event.target.matches("[data-select-row]")) {
      setRow(event.target, event.target.checked);
    } else {
      return;
    }
    refresh(table);
    remember(table);
  });

  function clearAll(table) {
    const everything = table.querySelector("[data-bulk-all]");
    if (everything) everything.value = "";
    table.querySelectorAll("[data-select-row]").forEach((box) => setRow(box, false));
    refresh(table);
    remember(table);
  }

  document.addEventListener("click", (event) => {
    const clear = event.target.closest?.("[data-bulk-clear]");
    const table = (clear ?? event.target.closest?.("[data-bulk-select-all]"))?.closest(".data-table");
    if (!table) return;
    if (clear) {
      clearAll(table);
      return;
    }
    const everything = table.querySelector("[data-bulk-all]");
    if (!everything) return;
    if (everything.value === "1") {
      clearAll(table);
      return;
    }
    everything.value = "1";
    refresh(table);
  });

  /* Row action strips: one open at a time, Escape / close / outside click
     close it, focus returns to the kebab. */
  const strips = () => document.querySelectorAll(".data-table__row-actions:not([hidden])");
  const MIN_STRIP = 240;
  const openerOf = (strip) => document.querySelector(`[data-row-actions="#${CSS.escape(strip.id)}"]`);

  /* Long strips: the items scroll inside the view, and the view says which
     ends hold more (RTL's scrollLeft runs negative, hence abs). */
  function markStrip(items) {
    const view = items.parentElement;
    const room = items.scrollWidth - items.clientWidth;
    const at = Math.abs(items.scrollLeft);
    view.toggleAttribute("data-more-start", at > 1);
    view.toggleAttribute("data-more-end", room - at > 1);
  }
  document.addEventListener("scroll", (event) => {
    if (event.target.matches?.(".data-table__row-actions-items")) markStrip(event.target);
  }, true);
  addEventListener("resize", () => {
    strips().forEach((strip) => {
      const items = strip.querySelector(".data-table__row-actions-items");
      if (items) markStrip(items);
    });
  });
  /* How far to scroll so a control sits clear of the fades. In physical
     pixels, which is what scrollBy takes in either direction. */
  function clearance(items, control) {
    const fade = parseFloat(getComputedStyle(items).scrollPaddingInlineStart) || 0;
    const view = items.getBoundingClientRect();
    const r = control.getBoundingClientRect();
    if (r.left < view.left + fade) return r.left - view.left - fade;
    if (r.right > view.right - fade) return Math.min(r.right - view.right + fade, r.left - view.left - fade);
    return 0;
  }
  const controlsOf = (items) => [...items.querySelectorAll("a, button")];
  // A chevron brings the next control that is not wholly clear into view, one
  // at a time, so no width steps over an action.
  function stepStrip(more) {
    const items = more.parentElement.querySelector(".data-table__row-actions-items");
    const atEnd = more.getAttribute("data-row-actions-more") === "end";
    const rtl = getComputedStyle(items).direction === "rtl";
    const forward = atEnd !== rtl; // towards the physical right
    // Nearest first, walking from the side the items are moving away from.
    const list = controlsOf(items).sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left);
    const next = (forward ? list : list.reverse()).find((control) =>
      clearance(items, control) * (forward ? 1 : -1) > 1
    );
    if (!next) return;
    const behavior = globalThis.uiMotion?.reduced() ? "auto" : "smooth";
    items.scrollBy({ left: clearance(items, next), behavior });
  }
  // Tab: the focused control comes clear of the fades whatever the browser did.
  document.addEventListener("focusin", (event) => {
    const items = event.target.closest?.(".data-table__row-actions-items");
    if (!items) return;
    items.scrollBy({ left: clearance(items, event.target) });
  });
  // A press on a chevron must not take focus away from the item holding it.
  document.addEventListener("mousedown", (event) => {
    if (event.target.closest?.("[data-row-actions-more]")) event.preventDefault();
  });

  function hideStrip(strip) {
    strip.classList.remove("is-closing");
    strip.hidden = true;
    strip.style.removeProperty("max-width");
    strip.closest("td")?.style.removeProperty("z-index");
  }

  function closeStrip(strip, refocus) {
    const opener = openerOf(strip);
    opener?.setAttribute("aria-expanded", "false");
    if (refocus) opener?.focus();
    if (strip.hidden || strip.classList.contains("is-closing")) return;
    // Play the slide out, then hide — unless motion is off (no animation
    // runs, so animationend would never come).
    strip.classList.add("is-closing");
    if (getComputedStyle(strip).animationName === "none") hideStrip(strip);
    else strip.addEventListener("animationend", () => hideStrip(strip), { once: true });
  }

  document.addEventListener("click", (event) => {
    const more = event.target.closest?.("[data-row-actions-more]");
    if (more) {
      stepStrip(more);
      return;
    }
    const opener = event.target.closest?.("[data-row-actions]");
    const closer = event.target.closest?.("[data-row-actions-close]");
    if (closer) {
      const strip = closer.closest(".data-table__row-actions");
      if (strip) closeStrip(strip, true);
      return;
    }
    if (opener) {
      const strip = document.querySelector(opener.getAttribute("data-row-actions"));
      // RowActions({ display: "menu" }): a Dropdown — toggle.js and
      // dropdown.js open it; the attribute is only there for scripts that
      // read a row's actions (the same items, in the panel).
      if (!strip || strip.hasAttribute("data-row-actions-menu")) {
        if (strip) strips().forEach((s) => closeStrip(s, false));
        return;
      }
      // Re-opening mid slide-out: settle it first, then open afresh.
      if (strip.classList.contains("is-closing")) hideStrip(strip);
      const open = strip.hidden;
      strips().forEach((s) => closeStrip(s, false));
      if (open) {
        // Never wider than the free part of the visible scroll box: the
        // sticky selection / pinned cells stay above the strip so the row
        // keeps its identity, so the strip stops where they end (CSSOM,
        // not an attribute — CSP-clean). Longer strips scroll sideways. When
        // that leaves too little to use (a phone), the strip takes the whole
        // box and covers those cells while it is open.
        const scroll = strip.closest(".data-table__scroll");
        if (scroll) {
          const left = scroll.getBoundingClientRect().left;
          const stuck = [
            ...strip.closest("tr").querySelectorAll(
              "td.data-table__select, td.data-table__expand, td.data-table__cell--pinned",
            ),
          ]
            .map((td) => td.getBoundingClientRect().right - left);
          const free = scroll.clientWidth - Math.max(0, ...stuck);
          const cover = free < MIN_STRIP;
          // A card is narrower than the box; a table row is at least as wide.
          const whole = Math.min(scroll.clientWidth, strip.closest("tr").getBoundingClientRect().width);
          strip.style.maxWidth = `${cover ? whole : Math.min(free, whole)}px`;
          if (cover) strip.closest("td").style.zIndex = "3";
        }
        strip.hidden = false;
        opener.setAttribute("aria-expanded", "true");
        const items = strip.querySelector(".data-table__row-actions-items");
        if (items) markStrip(items);
        strip.querySelector("a, button")?.focus();
      }
      return;
    }
    strips().forEach((s) => {
      if (!s.contains(event.target)) closeStrip(s, false);
    });
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || event.defaultPrevented) return;
    const strip = event.target.closest?.(".data-table__row-actions");
    if (!strip) return;
    closeStrip(strip, true);
    event.preventDefault();
    event.stopPropagation();
  });

  /**
   * A stable `view-transition-name` per row (from its key, via the CSSOM —
   * no style attribute), so a sort or page swap under rAPId's View
   * Transition moves the rows that stayed instead of cross-fading the
   * whole table. Set after every swap too: the names must be on the new
   * rows before the browser captures the new state.
   */
  function nameRows(table) {
    if (!("viewTransitionName" in document.documentElement.style)) return;
    const id = (table.id || "table").replace(/[^a-zA-Z0-9_-]/g, "_");
    table.querySelectorAll("tr[data-row-key]").forEach((row) => {
      const key = (row.getAttribute("data-row-key") || "").replace(/[^a-zA-Z0-9_-]/g, "_");
      row.style.viewTransitionName = `${id}-${key}`;
    });
    // A detail row gets a name of its own (never its row's: two elements
    // with one name cancel the whole transition), so an open detail moves
    // with its row when a sort re-orders them.
    table.querySelectorAll("tr[data-detail-for]").forEach((row) => {
      const key = (row.getAttribute("data-detail-for") || "").replace(/[^a-zA-Z0-9_-]/g, "_");
      row.style.viewTransitionName = `${id}--detail-${key}`;
    });
  }

  /* ----------------------------------------------------------- detail rows */
  /** table id → Map(row key → open?), as of the last toggle or swap. */
  const detailMemory = new Map();
  const detailFor = (toggle) => document.getElementById(toggle.getAttribute("aria-controls") || "");
  const toggleFor = (detail) =>
    detail.id ? document.querySelector(`[data-row-expand][aria-controls="${CSS.escape(detail.id)}"]`) : null;
  const wrapOf = (detail) => detail.querySelector(":scope > td > .data-table__detail-wrap");
  /** This table's own detail rows (not those of a table inside a detail). */
  const detailsOf = (table) =>
    [...table.querySelectorAll("tr[data-detail-for]")].filter((row) => row.closest(".data-table") === table);

  function captureDetails(table) {
    if (!table.id) return;
    const rows = detailsOf(table);
    if (!rows.length) return detailMemory.delete(table.id);
    detailMemory.set(table.id, new Map(rows.map((row) => [row.getAttribute("data-detail-for"), isOpen(row)])));
  }

  /** Runs `done` when the element's animation is over, or at once when none plays. */
  function afterAnimation(el, done) {
    const cs = getComputedStyle(el);
    if (cs.animationName === "none") return done();
    let settled = false;
    const finish = (event) => {
      if ((event && event.target !== el) || settled) return;
      settled = true;
      el.removeEventListener("animationend", finish);
      el.removeEventListener("animationcancel", finish);
      clearTimeout(timer);
      done();
    };
    el.addEventListener("animationend", finish);
    el.addEventListener("animationcancel", finish);
    const first = cs.animationDuration.split(",")[0].trim();
    const ms = first.endsWith("ms") ? parseFloat(first) : parseFloat(first) * 1000;
    const timer = setTimeout(finish, (ms || 0) + 80);
  }

  // A lazy detail: its placeholder is fetched once, the first time the row
  // opens. A row the server rendered open carries `data-load`: the runtime
  // fetches that one on mount, and it is left alone here. This script never
  // sets `data-load` itself — right after a swap the runtime loads every
  // [data-action][data-load] the new markup holds, and a row re-opened in
  // that swap's `rapid:swapped` would be fetched twice. Without the runtime
  // nothing can fetch it: the placeholder shows its link.
  const requested = new WeakSet();
  function loadDetail(detail) {
    const slot = detail.querySelector(
      ":scope > td > .data-table__detail-wrap > .data-table__detail-inner > .data-table__detail-body > [data-detail-load]",
    );
    if (!slot || slot.hasAttribute("data-load") || slot.hasAttribute("data-detail-inert") || requested.has(slot)) {
      return;
    }
    const url = slot.getAttribute("data-action");
    const rapid = globalThis.rapid;
    if (!url || typeof rapid?.swap !== "function") {
      slot.setAttribute("data-detail-inert", "");
      return;
    }
    requested.add(slot);
    Promise.resolve(rapid.swap(url, slot, { swap: "outer" })).catch(() => {});
  }
  // A failed request (`rapid:error` fires on the swap target): the link.
  document.addEventListener("rapid:error", (event) => {
    if (event.target.matches?.("[data-detail-load]")) event.target.setAttribute("data-detail-inert", "");
  });

  const isOpen = (detail) => {
    const wrap = wrapOf(detail);
    return detail.hasAttribute("data-open") && !(wrap && globalThis.uiMotion?.isExiting(wrap));
  };

  function setDetail(toggle, open, animate) {
    const detail = detailFor(toggle);
    if (!detail || isOpen(detail) === open) return false;
    const wrap = wrapOf(detail);
    const row = toggle.closest("tr");
    toggle.setAttribute("aria-expanded", String(open));
    if (open) {
      if (wrap) {
        globalThis.uiMotion?.cancelExit(wrap);
        wrap.classList.toggle("is-opening", animate);
      }
      row?.classList.add("data-table__row--expanded");
      detail.setAttribute("data-open", "");
      if (wrap && animate) afterAnimation(wrap, () => wrap.classList.remove("is-opening"));
      loadDetail(detail);
      return true;
    }
    // Focus inside a detail that is going away moves to its toggle.
    if (detail.contains(document.activeElement)) toggle.focus({ preventScroll: true });
    const done = () => {
      detail.removeAttribute("data-open");
      row?.classList.remove("data-table__row--expanded");
      wrap?.classList.remove("is-opening");
    };
    if (wrap && animate && globalThis.uiMotion) globalThis.uiMotion.exit(wrap, done);
    else done();
    return true;
  }

  document.addEventListener("click", (event) => {
    const toggle = event.target.closest?.("[data-row-expand]");
    if (!toggle) return;
    const open = toggle.getAttribute("aria-expanded") !== "true";
    if (!setDetail(toggle, open, true)) return;
    const table = toggle.closest(".data-table");
    if (table) captureDetails(table);
    const row = toggle.closest("tr");
    row?.dispatchEvent(
      new CustomEvent("data-table:expand", {
        bubbles: true,
        detail: { key: row.getAttribute("data-row-key"), expanded: open },
      }),
    );
  });

  // After a sort or page swap: the rows the person had open (or shut) are
  // put back as they were, without the animation.
  function restoreDetails(table) {
    const memory = table.id && detailMemory.get(table.id);
    if (!memory) return;
    detailsOf(table).forEach((detail) => {
      const open = memory.get(detail.getAttribute("data-detail-for"));
      const toggle = toggleFor(detail);
      if (toggle && typeof open === "boolean") setDetail(toggle, open, false);
    });
  }

  /* The detail's wrap sticks to the scroll box's start; while the table is
     wider than the box, it is told how wide the box is (CSSOM), so a detail
     stays whole in view instead of stretching across every column.

     A box with almost no width is a passing state, not a size to fit:
     Chrome shrinks the page to 1×1 while it takes a full-page screenshot,
     and a container can collapse on its way to being hidden. Writing that
     width (0px, 24px) set every open detail one word per line, and a frame
     painted before the observer caught up showed it — the visual suite's
     intermittent data-table failure. Such a measurement is ignored; the
     last real width stays until the box has room again. */
  const MIN_DETAIL_WIDTH = 64;
  function fitDetails(box) {
    if (box.clientWidth < MIN_DETAIL_WIDTH) return;
    if (box.scrollWidth > box.clientWidth + 1) {
      box.style.setProperty("--data-table-view-width", `${box.clientWidth}px`);
    } else box.style.removeProperty("--data-table-view-width");
  }
  const DETAIL_BOX = ".data-table--expandable .data-table__scroll";
  const detailWatched = new WeakSet();
  const detailObserver = "ResizeObserver" in window
    ? new ResizeObserver((entries) =>
      entries.forEach((entry) => {
        const box = entry.target.closest(DETAIL_BOX);
        if (box) fitDetails(box);
      })
    )
    : null;
  function watchDetails() {
    document.querySelectorAll(DETAIL_BOX).forEach((box) => {
      fitDetails(box);
      if (!detailObserver || detailWatched.has(box)) return;
      detailWatched.add(box);
      detailObserver.observe(box);
      const grid = box.querySelector("table");
      if (grid) detailObserver.observe(grid);
    });
  }

  /* ------------------------------------------------------ column visibility */
  const columnsKey = (id) => `ui-data-table-columns:${id}`;
  function readColumns(id) {
    try {
      const stored = JSON.parse(localStorage.getItem(columnsKey(id)) || "null");
      return stored && typeof stored === "object" ? stored : null;
    } catch {
      return null; // storage is off, or what it held was not ours
    }
  }
  function writeColumns(id, state) {
    try {
      localStorage.setItem(columnsKey(id), JSON.stringify(state));
    } catch { /* private mode, storage full: the choice lasts for this page */ }
  }
  // The menu sits in its table's toolbar.
  const tableOf = (form) => form.closest(".data-table");
  const boxesOf = (form) => [...form.querySelectorAll("[data-col-toggle]")];
  const stateOf = (form) =>
    Object.fromEntries(boxesOf(form).map((box) => [box.getAttribute("data-col-toggle"), box.checked]));

  /** Cells that span the table (a group heading, a detail) follow the visible column count. */
  function fixSpans(grid) {
    const head = grid.tHead?.rows[0];
    if (!head) return;
    const count = Math.max(1, [...head.cells].filter((cell) => !cell.hidden).length);
    for (const body of grid.tBodies) {
      for (const row of body.rows) {
        const cell = row.cells[0];
        if (row.cells.length === 1 && cell.hasAttribute("colspan")) cell.colSpan = count;
      }
    }
  }

  /** Shows and hides the cells of every column the form lists, by its ticks. Only this table's own rows. */
  function applyColumns(table, form) {
    const grid = table.querySelector(".data-table__table");
    if (!grid) return;
    const state = stateOf(form);
    for (const section of [grid.tHead, ...grid.tBodies]) {
      for (const row of section?.rows ?? []) {
        for (const cell of row.cells) {
          const key = cell.getAttribute("data-col");
          if (key !== null && key in state) cell.hidden = !state[key];
        }
      }
    }
    fixSpans(grid);
    // The widths the sticky cells and the detail wrap were fitted to moved.
    const box = grid.closest(".data-table__scroll");
    if (box?.matches(PIN_BOX)) fitPinned(box);
    if (box?.matches(DETAIL_BOX)) fitDetails(box);
  }

  function initColumns() {
    document.querySelectorAll("form[data-table-columns]").forEach((form) => {
      const table = tableOf(form);
      if (!table) return;
      // A choice the request carried is the newest one: it is kept. With
      // none, what the browser stored goes over the server's defaults.
      if (form.hasAttribute("data-columns-chosen")) {
        if (table.id) writeColumns(table.id, stateOf(form));
      } else {
        const stored = table.id ? readColumns(table.id) : null;
        if (stored) {
          boxesOf(form).forEach((box) => {
            const value = stored[box.getAttribute("data-col-toggle")];
            if (typeof value === "boolean") box.checked = value;
          });
        }
      }
      applyColumns(table, form);
    });
  }

  document.addEventListener("change", (event) => {
    const box = event.target;
    if (!box.matches?.("[data-col-toggle]")) return;
    const form = box.closest("form[data-table-columns]");
    const table = form && tableOf(form);
    if (!table) return;
    applyColumns(table, form);
    const state = stateOf(form);
    if (table.id) writeColumns(table.id, state);
    const keys = Object.keys(state);
    table.dispatchEvent(
      new CustomEvent("data-table:columns", {
        bubbles: true,
        detail: { hidden: keys.filter((key) => !state[key]), visible: keys.filter((key) => state[key]) },
      }),
    );
  });

  // The form is the no-script path; here every tick has already applied.
  document.addEventListener("submit", (event) => {
    if (event.target.matches?.("form[data-table-columns]")) event.preventDefault();
  });

  /* ------------------------------------------- column filters, server mode */
  function submitForm(form) {
    if (typeof form.requestSubmit === "function") form.requestSubmit();
    else form.submit();
  }
  const filterForm = (control) => (control.hasAttribute("form") ? control.form : null);

  // A pick submits, like form[data-autosubmit] — which cannot do it here:
  // autosubmit.js looks for the form around a control, and these controls
  // sit in the header row, outside the form they belong to.
  document.addEventListener("change", (event) => {
    const control = event.target;
    if (!control.matches?.("select[data-col-filter]")) return;
    const form = filterForm(control);
    if (form) submitForm(form);
  });

  // Enter submits. Not left to the browser: the form's default button is
  // not rendered while the script runs, and WebKit clicks a default button
  // only when it is; with two text filters nothing would happen there.
  // (Chrome submits either way; this takes its place, so nothing is sent twice.)
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || event.defaultPrevented || event.isComposing) return;
    const control = event.target;
    if (!control.matches?.("input[data-col-filter]")) return;
    const form = filterForm(control);
    if (!form) return;
    event.preventDefault();
    submitForm(form);
  });

  /* pinEnd: the scroll box is a tab stop only while there is something to
     scroll, and focus scrolling keeps clear of the pinned cell's width.
     Rows animating in can poke a few pixels past an uncapped box, so height
     only counts on a capped one. data-pin-fits drops the pinned edge. */
  function fitPinned(box) {
    const wide = box.scrollWidth > box.clientWidth + 1;
    const capped = getComputedStyle(box).maxHeight !== "none";
    if (wide || (capped && box.scrollHeight > box.clientHeight + 1)) box.setAttribute("tabindex", "0");
    else box.removeAttribute("tabindex");
    box.toggleAttribute("data-pin-fits", !wide);
    const pin = box.querySelector("thead th:last-child");
    if (pin) box.style.setProperty("--data-table-pin-end-width", `${pin.offsetWidth}px`);
  }
  const PIN_BOX = ".data-table--pin-end .data-table__scroll";
  const watched = new WeakSet();
  const pinObserver = "ResizeObserver" in window
    ? new ResizeObserver((entries) =>
      entries.forEach((entry) => {
        const box = entry.target.closest(PIN_BOX);
        if (box) fitPinned(box);
      })
    )
    : null;
  function watchPinned() {
    document.querySelectorAll(PIN_BOX).forEach((box) => {
      fitPinned(box);
      if (!pinObserver || watched.has(box)) return;
      watched.add(box);
      pinObserver.observe(box);
      const table = box.querySelector("table");
      if (table) pinObserver.observe(table);
    });
  }

  function initAll(keepSelection) {
    // Columns first: hiding one changes the widths everything below fits to.
    initColumns();
    watchPinned();
    watchDetails();
    document.querySelectorAll(".data-table").forEach(nameRows);
    document.querySelectorAll(".data-table").forEach((table) => {
      if (keepSelection) {
        restore(table);
        restoreDetails(table);
      }
      refresh(table);
      remember(table);
      captureDetails(table);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => initAll(false));
  } else {
    initAll(false);
  }
  document.addEventListener("rapid:swapped", (event) => {
    const method = String(event.detail?.method ?? "get").toLowerCase();
    initAll(method === "get");
  });
})();
