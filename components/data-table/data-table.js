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
 * from `data-label-count-one` / `data-label-count-other` on
 * [data-bulk-count] (`{n}` = the number), which the template writes
 * whenever they are not the English kept here for hand-written markup;
 * the offer's from `data-label-select-all`, `data-label-all-selected` and
 * `data-label-clear-selection` on its button. Nothing else here writes
 * text.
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
 *
 * Sections (`groups`): [data-group-toggle] in a section's heading folds
 * the section (`data-collapsed` on its tbody, which CSS reads; the rows
 * coming back fade in while the section is `.is-unfolding`). What is
 * folded is remembered per table id and re-applied after a GET swap, like
 * the selection. Fires `data-table:group` (`detail: { group, collapsed }`)
 * on the section. Sticky headings sit under the header's measured height
 * (`--data-table-head-height` on the scroll box), measured on setup, after
 * swaps and on resize — never while the box is a passing sliver.
 *
 * Editable cells (`DataTableColumn.edit`): each is an InlineEdit, which
 * does the editing; F2 in a cell opens its editor, as Enter on the value
 * does.
 *
 * Rows that arrive (`live`): the table asks the live bridge for
 * `data-live-channel` (`uiLive.connect`). A `rapid:push` on it fills
 * `{field}`s of `data-live-action` from the push's data and fetches the
 * row the server renders with `window.rapid.swap`: in place of the row
 * already showing with the pushed key (`data-live-key` names the field),
 * else at the start or end of the table (`data-live-insert`), dropping
 * the oldest rows beyond `data-live-max`. Pushes are fetched one after
 * another. A row that arrives — by a push, or by any swap that replaces a
 * row of a table — glows (`.data-table__row--arrived`, for
 * `--data-table-glow-duration`), and the change is announced through
 * `uiLive.announce` in the words of `data-label-live-one|other|updated`.
 *
 * Selection only ever counts the rows a person can see: "Select all"
 * ticks the rows a client filter (shared/js/filter.js, `filter:applied`)
 * left and the rows of open sections, and a row a filter hides or a
 * section folds is unticked, so a bulk operation never reaches rows
 * nobody saw. Shift+click (or Shift+Space) on a row's checkbox sets every
 * visible row between it and the last one changed to the same state. A
 * change of the count is announced politely (`uiLive.announce`).
 *
 * Row links (`rowHref`): a click in a `.data-table__row--link` that lands
 * on nothing interactive follows its `[data-row-link]`.
 *
 * A failed swap of the table (`rapid:error` on the table or on a region
 * holding it) clones its [data-table-error] box from the table's own
 * <template data-table-error-template>; [data-table-retry] sends
 * the request again by activating what started it (the link, or the form
 * with its submitter), remembered per table as it happens.
 *
 * Phones in scroll mode: the scroll box carries `data-more-start` /
 * `data-more-end` (uiScroll.edges) while there is more to that side, so
 * the sticky cells draw the edge shadow the box's own fade cannot show
 * under them.
 *
 * @event data-table:expand { key, expanded }: on a row when its details open or
 *   close
 * @event data-table:columns { hidden, visible }: on the table when a person
 *   shows or hides a column
 * @event data-table:group { group, collapsed }: on a group's section when it
 *   folds or unfolds
 */
(() => {
  // Shared scripts load before every component script (scripts/build-js.ts),
  // so these helpers are always there.
  const { uiInit, uiLive, uiMotion, uiScroll, uiFind, uiFocus, uiFormat, uiKeys, uiLayer } = globalThis;

  /** table id → Set of checked row keys, as of the last change. */
  const memory = new Map();

  function remember(table) {
    if (!table.id) return;
    const keys = new Set();
    table.querySelectorAll("[data-select-row]:checked").forEach((box) => keys.add(box.value));
    memory.set(table.id, keys);
  }

  /** A row a person can see: not hidden by a filter, not in a folded section. */
  const shownRow = (box) => {
    const row = box.closest("tr");
    return Boolean(row) && !row.hidden && !row.closest("tbody[data-collapsed]");
  };
  /** What matches inside this table and not inside a table nested in one of its details. */
  const own = (table, selector) =>
    [...table.querySelectorAll(selector)].filter((el) => el.closest(".data-table") === table);
  /** This table's own row checkboxes, visible ones only by default. */
  const rowBoxes = (table, all = false) => own(table, "[data-select-row]").filter((box) => all || shownRow(box));

  /** Unticks the rows nobody can see any more; true when one was. */
  function dropHidden(table) {
    let dropped = false;
    rowBoxes(table, true).forEach((box) => {
      if (box.checked && !shownRow(box)) {
        setRow(box, false);
        dropped = true;
      }
    });
    return dropped;
  }

  function restore(table) {
    const keys = table.id && memory.get(table.id);
    if (!keys?.size) return;
    table.querySelectorAll("[data-select-row]").forEach((box) => {
      if (keys.has(box.value)) setRow(box, true);
    });
  }
  const countText = (el, n) => {
    const one = el.getAttribute("data-label-count-one") || "1 row selected";
    const other = el.getAttribute("data-label-count-other") || "{n} rows selected";
    return n === 1 ? one : uiFormat.fill(other, { n: n.toLocaleString("en-US") });
  };

  function refresh(table) {
    const bar = table.querySelector("[data-bulk-bar]");
    const rows = rowBoxes(table);
    const checked = rowBoxes(table, true).filter((box) => box.checked).length;

    if (bar) {
      bar.hidden = checked === 0;
      const everything = bar.querySelector("[data-bulk-all]");
      const offer = bar.querySelector("[data-bulk-select-all]");
      // Any row unticked after "Select all": back to the ticked rows.
      if (everything && everything.value === "1" && checked < rows.length) everything.value = "";
      const taken = everything?.value === "1";
      const count = bar.querySelector("[data-bulk-count]");
      if (count) {
        count.textContent = taken && offer ? offer.getAttribute("data-label-all-selected") : countText(count, checked);
      }
      if (offer) {
        const total = Number(offer.getAttribute("data-total") || 0);
        offer.hidden = !taken && (checked < rows.length || total <= rows.length);
        offer.textContent = taken
          ? offer.getAttribute("data-label-clear-selection")
          : offer.getAttribute("data-label-select-all");
      }
    }

    const all = table.querySelector("[data-select-all]");
    if (all) {
      all.checked = checked > 0 && checked === rows.length;
      all.indeterminate = checked > 0 && checked < rows.length;
    }
    return checked;
  }

  /* The count, said once the ticking pauses: the bar's own words. */
  const sayTimers = new WeakMap();
  function sayCount(table) {
    const count = table.querySelector("[data-bulk-count]");
    if (!count) return;
    clearTimeout(sayTimers.get(table));
    sayTimers.set(
      table,
      setTimeout(() => {
        const bar = count.closest("[data-bulk-bar]");
        uiLive.announce(bar?.hidden ? countText(count, 0) : count.textContent.trim());
      }, 350),
    );
  }

  /* Shift+click / Shift+Space: a range. The last box changed is the anchor. */
  const anchors = new WeakMap();
  let shiftSpace = false;
  document.addEventListener("keydown", (event) => {
    if (event.key === " " && event.target.matches?.("[data-select-row]")) shiftSpace = event.shiftKey;
  });
  /** Sets every visible box between the anchor and `box` to `on`; true when it did. */
  function selectRange(table, box, on) {
    const anchor = anchors.get(table);
    if (!anchor || anchor === box || !anchor.isConnected) return false;
    const boxes = rowBoxes(table);
    const from = boxes.indexOf(anchor);
    const to = boxes.indexOf(box);
    if (from < 0 || to < 0) return false;
    const [a, b] = from < to ? [from, to] : [to, from];
    boxes.slice(a, b + 1).forEach((one) => setRow(one, on));
    return true;
  }
  let shiftClick = false;
  // A press on the label around a box forwards a click to the box, which
  // may not carry the modifier: either click with Shift held counts.
  document.addEventListener("click", (event) => {
    if (event.target.closest?.(".data-table__select-hit") && event.shiftKey) shiftClick = true;
  }, true);

  function setRow(box, on) {
    box.checked = on;
    box.closest("tr")?.classList.toggle("data-table__row--selected", on);
  }

  document.addEventListener("change", (event) => {
    const table = event.target.closest?.(".data-table");
    if (!table) return;
    if (event.target.matches("[data-select-all]")) {
      // Only what can be seen: the rows a filter left, in open sections.
      dropHidden(table);
      rowBoxes(table).forEach((box) => setRow(box, event.target.checked));
    } else if (event.target.matches("[data-select-row]")) {
      const ranged = (shiftClick || shiftSpace) && selectRange(table, event.target, event.target.checked);
      if (!ranged) setRow(event.target, event.target.checked);
      anchors.set(table, event.target);
    } else {
      return;
    }
    shiftClick = shiftSpace = false;
    refresh(table);
    remember(table);
    sayCount(table);
  });

  /* A client filter hid rows, or a section folded: what is out of sight
     is no longer selected. */
  function settleHidden(table) {
    const dropped = dropHidden(table);
    refresh(table);
    if (!dropped) return;
    remember(table);
    sayCount(table);
  }
  document.addEventListener("filter:applied", (event) => {
    const scope = event.target;
    const tables = scope.matches?.(".data-table") ? [scope] : [...(scope.querySelectorAll?.(".data-table") ?? [])];
    const around = scope.closest?.(".data-table");
    if (around && !tables.includes(around)) tables.push(around);
    tables.forEach(settleHidden);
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
    const everything = table.querySelector("[data-bulk-all]");
    if (clear || everything?.value === "1") {
      clearAll(table);
      // The bar went, and the button pressed with it.
      uiFocus.to(...own(table, "[data-select-all]"), ...rowBoxes(table));
    } else if (everything) {
      everything.value = "1";
      refresh(table);
    }
  });

  /* Row action strips: one open at a time. Escape and Close shut it and
     focus returns to the kebab; an outside click, or focus moving on to
     something else, shuts it too. */
  const strips = () => document.querySelectorAll(".data-table__row-actions:not([hidden])");
  const MIN_STRIP = 240;
  const openerOf = (strip) => document.querySelector(`[data-row-actions="#${CSS.escape(strip.id)}"]`);

  /* Long strips: the items scroll inside the view, and the view says which
     ends hold more. */
  const markStrip = (items) => uiScroll.edges(items, items.parentElement);
  uiScroll.track(".data-table__row-actions-items", { host: (items) => items.parentElement });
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
    items.scrollBy({ left: clearance(items, next), behavior: uiMotion.reduced() ? "auto" : "smooth" });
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
    strip.hidden = true;
    strip.style.removeProperty("max-width");
    strip.closest("td")?.style.removeProperty("z-index");
  }

  function closeStrip(strip, refocus) {
    const opener = openerOf(strip);
    opener?.setAttribute("aria-expanded", "false");
    uiLayer.closed(strip);
    if (refocus) opener?.focus();
    if (!strip.hidden) uiMotion.exit(strip, () => hideStrip(strip));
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
      const strip = uiFind(opener.getAttribute("data-row-actions"));
      // RowActions({ display: "menu" }): a Dropdown — toggle.js and
      // dropdown.js open it; the attribute is only there for scripts that
      // read a row's actions (the same items, in the panel).
      if (!strip || strip.hasAttribute("data-row-actions-menu")) {
        if (strip) strips().forEach((s) => closeStrip(s, false));
        return;
      }
      // Re-opening mid slide-out: settle it first, then open afresh.
      if (uiMotion.isExiting(strip)) {
        uiMotion.cancelExit(strip);
        hideStrip(strip);
      }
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
          const box = scroll.getBoundingClientRect();
          const rtl = uiKeys.rtl(scroll);
          const stuck = [
            ...strip.closest("tr").querySelectorAll(
              "td.data-table__select, td.data-table__expand, td.data-table__cell--pinned",
            ),
          ]
            .map((td) => td.getBoundingClientRect())
            .map((cell) => rtl ? box.right - cell.left : cell.right - box.left);
          const free = scroll.clientWidth - Math.max(0, ...stuck);
          const cover = free < MIN_STRIP;
          // A card is narrower than the box; a table row is at least as wide.
          const whole = Math.min(scroll.clientWidth, strip.closest("tr").getBoundingClientRect().width);
          strip.style.maxWidth = `${cover ? whole : Math.min(free, whole)}px`;
          if (cover) strip.closest("td").style.zIndex = "3";
        }
        strip.hidden = false;
        opener.setAttribute("aria-expanded", "true");
        uiLayer.transient(strip, () => closeStrip(strip, false), { trigger: opener });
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

  document.addEventListener("focusout", (event) => {
    const to = event.relatedTarget;
    if (!to) return; // a press on nothing focusable, or the window lost focus
    const holds = (strip, el) => strip.contains(el) || Boolean(openerOf(strip)?.contains(el));
    strips().forEach((strip) => {
      if (!holds(strip, event.target) || holds(strip, to)) return;
      // An action's own question: its dialog hands focus back to the strip.
      const dialog = to.closest("dialog");
      if (dialog && !dialog.contains(strip)) return;
      closeStrip(strip, false);
    });
  });

  /**
   * A stable `view-transition-name` per row (from its key, via the CSSOM —
   * no style attribute), so a sort or page swap under rAPId's View
   * Transition moves the rows that stayed instead of cross-fading the
   * whole table. Set after every swap too: the names must be on the new
   * rows before the browser captures the new state.
   */
  const nameSafe = (text) => (text || "").replace(/[^a-zA-Z0-9_-]/g, "_");
  function nameRows(table) {
    if (!("viewTransitionName" in document.documentElement.style)) return;
    const id = nameSafe(table.id || "table");
    // A detail row gets a name of its own (never its row's: two elements
    // with one name cancel the whole transition), so an open detail moves
    // with its row when a sort re-orders them.
    for (const [attr, infix] of [["data-row-key", "-"], ["data-detail-for", "--detail-"]]) {
      table.querySelectorAll(`tr[${attr}]`).forEach((row) => {
        row.style.viewTransitionName = id + infix + nameSafe(row.getAttribute(attr));
      });
    }
  }

  /* What a person opened or folded, remembered per table id and put back
     after a GET swap: `store` maps a table id to a Map(key → boolean). */
  function capture(store, table, items, keyAttr, state) {
    if (!table.id) return;
    if (!items.length) return store.delete(table.id);
    store.set(table.id, new Map(items.map((el) => [el.getAttribute(keyAttr), state(el)])));
  }
  function recall(store, table, items, keyAttr, apply) {
    const memory = table.id && store.get(table.id);
    if (!memory) return;
    items.forEach((el) => {
      const value = memory.get(el.getAttribute(keyAttr));
      if (typeof value === "boolean") apply(el, value);
    });
  }

  /* ----------------------------------------------------------- detail rows */
  /** table id → Map(row key → open?), as of the last toggle or swap. */
  const detailMemory = new Map();
  const detailFor = (toggle) => document.getElementById(toggle.getAttribute("aria-controls") || "");
  const toggleFor = (detail) =>
    detail.id ? document.querySelector(`[data-row-expand][aria-controls="${CSS.escape(detail.id)}"]`) : null;
  const wrapOf = (detail) => detail.querySelector(":scope > td > .data-table__detail-wrap");
  const detailsOf = (table) => own(table, "tr[data-detail-for]");

  const captureDetails = (table) => capture(detailMemory, table, detailsOf(table), "data-detail-for", isOpen);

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
    return detail.hasAttribute("data-open") && !(wrap && uiMotion.isExiting(wrap));
  };

  function setDetail(toggle, open, animate) {
    const detail = detailFor(toggle);
    if (!detail || isOpen(detail) === open) return false;
    const wrap = wrapOf(detail);
    const row = toggle.closest("tr");
    toggle.setAttribute("aria-expanded", String(open));
    if (open) {
      if (wrap) {
        uiMotion.cancelExit(wrap);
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
    if (wrap && animate) uiMotion.exit(wrap, done);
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
  const restoreDetails = (table) =>
    recall(detailMemory, table, detailsOf(table), "data-detail-for", (detail, open) => {
      const toggle = toggleFor(detail);
      if (toggle) setDetail(toggle, open, false);
    });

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
    for (const section of [grid.tHead, ...grid.tBodies, grid.tFoot]) {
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
  const filterForm = (control) => (control.hasAttribute("form") ? control.form : null);

  // A pick submits, like form[data-autosubmit] — which cannot do it here:
  // autosubmit.js looks for the form around a control, and these controls
  // sit in the header row, outside the form they belong to.
  document.addEventListener("change", (event) => {
    const control = event.target;
    if (!control.matches?.("select[data-col-filter]")) return;
    const form = filterForm(control);
    form?.requestSubmit();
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
    form.requestSubmit();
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

  /* ------------------------------------------------------------- sections */
  /** table id → Map(group key → folded?), as of the last fold or swap. */
  const groupMemory = new Map();
  const sectionsOf = (table) => own(table, "tbody.data-table__section");
  const groupToggleOf = (section) => section.querySelector(":scope > .data-table__group [data-group-toggle]");

  const captureGroups = (table) =>
    capture(
      groupMemory,
      table,
      sectionsOf(table).filter(groupToggleOf),
      "data-group",
      (section) => section.hasAttribute("data-collapsed"),
    );

  function setFolded(section, folded, animate) {
    if (section.hasAttribute("data-collapsed") === folded) return false;
    const toggle = groupToggleOf(section);
    // Focus in a row that is going away moves to the section's toggle.
    const focused = document.activeElement;
    if (
      folded && toggle && section.contains(focused) && !focused.closest(".data-table__group, .data-table__subtotal")
    ) {
      toggle.focus({ preventScroll: true });
    }
    section.toggleAttribute("data-collapsed", folded);
    toggle?.setAttribute("aria-expanded", String(!folded));
    section.classList.remove("is-unfolding");
    if (!folded && animate) {
      const row = section.querySelector(":scope > .data-table__row");
      if (row) {
        section.classList.add("is-unfolding");
        afterAnimation(row, () => section.classList.remove("is-unfolding"));
      }
    }
    return true;
  }

  document.addEventListener("click", (event) => {
    const toggle = event.target.closest?.("[data-group-toggle]");
    const section = toggle?.closest("tbody.data-table__section");
    if (!section) return;
    const folded = !section.hasAttribute("data-collapsed");
    if (!setFolded(section, folded, true)) return;
    const table = section.closest(".data-table");
    if (table) {
      captureGroups(table);
      settleHidden(table);
    }
    section.dispatchEvent(
      new CustomEvent("data-table:group", {
        bubbles: true,
        detail: { group: section.getAttribute("data-group"), collapsed: folded },
      }),
    );
  });

  // After a sort or page swap: the groups the person had folded stay folded.
  const restoreGroups = (table) =>
    recall(groupMemory, table, sectionsOf(table), "data-group", (section, folded) => {
      if (groupToggleOf(section)) setFolded(section, folded, false);
    });

  /* A heading sticks under the header, which a filter row makes taller
     than its token: the measured height goes on the scroll box. Measured
     on setup, after swaps and on resize, not from an observer; and never
     while the box is a sliver (a full-page screenshot shrinks the page to
     1×1 for a moment — see fitDetails). */
  const STICKY_BOX = ".data-table--sticky-groups .data-table__scroll";
  function fitHead(box) {
    const head = box.querySelector(":scope > .data-table__table > thead");
    if (!head || box.clientWidth < MIN_DETAIL_WIDTH) return;
    const height = head.getBoundingClientRect().height;
    // The card layout hides the header (a 1px box): nothing to sit under.
    if (height < 8) return;
    box.style.setProperty("--data-table-head-height", `${height}px`);
  }
  const fitHeads = () => document.querySelectorAll(STICKY_BOX).forEach(fitHead);
  addEventListener("resize", fitHeads);

  /* --------------------------------------------------------- editable cells */
  // F2 opens a cell's editor, as Enter on its value does.
  document.addEventListener("keydown", (event) => {
    if (event.key !== "F2" || event.defaultPrevented || event.isComposing) return;
    const cell = event.target.closest?.(".data-table td.data-table__cell--edit");
    const open = cell?.querySelector("[data-inline-edit-open]");
    if (!open || open.disabled || open.closest("[data-editing]")) return;
    event.preventDefault();
    open.click();
  });

  /* ------------------------------------------------------------ pushed rows */
  const ARRIVED = "data-table__row--arrived";
  const glowTimers = new WeakMap();
  /** The glow's length in ms, from the token (`--data-table-glow-duration`). */
  function glowTime(row) {
    const value = getComputedStyle(row).getPropertyValue("--data-table-glow-duration").trim();
    const n = parseFloat(value);
    if (!Number.isFinite(n)) return 2000;
    return value.endsWith("ms") ? n : n * 1000;
  }
  /**
   * Marks a row while it glows. The mark goes after the token's time,
   * whatever ran: with reduced motion the glow is a still ground, and in a
   * contrast theme a rule, neither of which ends in an animationend.
   */
  function glow(row) {
    if (!row?.isConnected) return;
    clearTimeout(glowTimers.get(row));
    row.classList.remove(ARRIVED);
    void row.offsetWidth; // a second glow in a row starts over
    row.classList.add(ARRIVED);
    glowTimers.set(row, setTimeout(() => row.classList.remove(ARRIVED), glowTime(row) + 100));
  }

  const LIVE_WORDS = {
    one: ["data-label-live-one", "1 new row"],
    other: ["data-label-live-other", "{n} new rows"],
    updated: ["data-label-live-updated", "A row was updated."],
  };
  // The words the template rendered on the root; the English is only for
  // hand-written markup that left them out.
  const liveWords = (table, name, n) =>
    uiFormat.fill(table.getAttribute(LIVE_WORDS[name][0]) || LIVE_WORDS[name][1], { n });

  const ownRows = (table) => own(table, "tr[data-row-key]");

  async function swapInto(url, target, swap) {
    try {
      return Boolean(await globalThis.rapid.swap(url, target, { swap }));
    } catch {
      return false;
    }
  }

  /** A row and the detail row that follows it. */
  function removeRow(row) {
    const next = row.nextElementSibling;
    if (next?.matches("tr[data-detail-for]")) next.remove();
    row.remove();
  }

  function trimRows(table, fromEnd) {
    const max = Number(table.getAttribute("data-live-max"));
    if (!(max > 0)) return;
    const rows = ownRows(table);
    while (rows.length > max) {
      const old = fromEnd ? rows.pop() : rows.shift();
      // Focus never falls to <body> with the row (or its detail) it was in:
      // it goes to the row that is now at that end.
      const to = uiFocus.first(fromEnd ? rows[rows.length - 1] : rows[0]);
      for (const row of [old, old.nextElementSibling]) {
        if (row === old || row?.matches("tr[data-detail-for]")) uiFocus.leave(row, { to });
      }
      removeRow(old);
    }
  }

  const rowWith = (table, key) => ownRows(table).find((row) => row.getAttribute("data-row-key") === key);

  async function landRow(table, url, key) {
    if (!table.isConnected) return;
    const existing = key === null ? undefined : rowWith(table, key);
    if (existing) {
      // An outer swap of the row: the reply brings the row (and its detail
      // row, which replaces the old one). The glow comes from rapid:swapped.
      const oldDetail = existing.nextElementSibling?.matches("tr[data-detail-for]")
        ? existing.nextElementSibling
        : null;
      if (!(await swapInto(url, existing, "outer"))) return;
      const fresh = rowWith(table, key);
      if (oldDetail && fresh && fresh.nextElementSibling !== oldDetail) oldDetail.remove();
      uiLive.announce(liveWords(table, "updated", 1));
      return;
    }
    const grid = table.querySelector(".data-table__table");
    const append = table.getAttribute("data-live-insert") === "append";
    const body = grid && (append ? grid.tBodies[grid.tBodies.length - 1] : grid.tBodies[0]);
    if (!body) return;
    const before = new Set(body.rows);
    if (!(await swapInto(url, body, append ? "append" : "prepend"))) return;
    const added = [...body.rows].filter((row) => !before.has(row) && row.matches("tr[data-row-key]"));
    if (!added.length) return;
    added.forEach(glow);
    trimRows(table, !append);
    // The empty state of a table that had no rows goes with the first one.
    own(table, ".data-table__empty:not([data-filter-empty])").forEach((empty) => (empty.hidden = true));
    uiLive.announce(added.length === 1 ? liveWords(table, "one", 1) : liveWords(table, "other", added.length));
  }

  /** table → the pushes in flight, one after another. */
  const liveChains = new WeakMap();
  function receive(table, data) {
    if (typeof globalThis.rapid?.swap !== "function") return;
    // Null when the push lacks a field the URL names.
    const url = uiFormat.url(table.getAttribute("data-live-action"), data);
    if (!url) return;
    const key = uiLive.value(data, table.getAttribute("data-live-key") || "key") ?? null;
    const chain = (liveChains.get(table) || Promise.resolve()).then(() => landRow(table, url, key)).catch(() => {});
    liveChains.set(table, chain);
  }

  document.addEventListener("rapid:push", (event) => {
    const detail = event.detail;
    if (!detail || typeof detail.channel !== "string") return;
    document.querySelectorAll(".data-table[data-live-channel]").forEach((table) => {
      if (table.getAttribute("data-live-channel") === detail.channel) receive(table, detail.data);
    });
  });

  uiInit(".data-table[data-live-channel]", (table) => {
    uiLive.connect(table.getAttribute("data-live-channel"));
    uiLive.announcer();
  });

  /* -------------------------------------------------------------- row links */
  // What in a row is a control of its own: a click there is that control's.
  const OWN = "a, button, input, select, textarea, label, summary, [role='button'], [tabindex], " +
    ".data-table__row-actions, .data-table__select, [data-inline-edit], .dropdown, .action-strip";
  document.addEventListener("click", (event) => {
    if (event.defaultPrevented || event.button !== 0) return;
    const row = event.target.closest?.("tr.data-table__row--link");
    if (!row) return;
    const own = event.target.closest(OWN);
    if (own && row.contains(own)) return;
    // The end of a text selection is not a click on the row.
    if (String(getSelection() ?? "").length) return;
    const link = row.querySelector("[data-row-link]");
    if (!link || link.closest("tr") !== row) return;
    if (event.ctrlKey || event.metaKey) {
      globalThis.open(link.href, "_blank", "noopener");
      return;
    }
    link.click();
  });

  /* ------------------------------------------------------- failed swaps */
  /** table → what started its last swap: { el, submitter }. */
  const lastTrigger = new WeakMap();
  const SWAPPER = "[data-action]";
  // Remembered as it happens: a link or button with data-action inside a
  // table, or a form[data-action] submitted from inside one (its bulk
  // form, its filter form, a pager in its footer).
  document.addEventListener("click", (event) => {
    const el = event.target.closest?.(SWAPPER);
    const table = el?.closest(".data-table");
    if (!table || el.matches("form") || el.matches("[data-detail-load]")) return;
    lastTrigger.set(table, { el });
  }, true);
  document.addEventListener("submit", (event) => {
    const form = event.target;
    if (!form.matches?.("form[data-action]")) return;
    const table = form.closest(".data-table") ?? event.submitter?.closest(".data-table");
    if (table) lastTrigger.set(table, { el: form, submitter: event.submitter ?? null });
  }, true);

  /** The tables a failed swap of `target` concerns: the target itself, or those inside it. */
  function tablesOf(target) {
    if (target.matches?.(".data-table")) return [target];
    return [...(target.querySelectorAll?.(".data-table") ?? [])].filter((t) =>
      !t.parentElement?.closest(".data-table")
    );
  }
  document.addEventListener("rapid:error", (event) => {
    const target = event.target;
    if (!(target instanceof Element) || target.matches("[data-detail-load]")) return;
    tablesOf(target).forEach((table) => {
      // The notice is drawn once by the template; a new failure replaces
      // the box, so a screen reader hears the alert as it appears.
      const template = table.querySelector(":scope > template[data-table-error-template]");
      if (!template) return;
      table.querySelector(":scope > [data-table-error]")?.remove();
      const box = template.content.firstElementChild?.cloneNode(true);
      if (!box) return;
      const retry = box.querySelector("[data-table-retry]");
      const trigger = lastTrigger.get(table);
      if (retry) retry.hidden = !trigger?.el?.isConnected;
      template.after(box);
    });
  });
  document.addEventListener("click", (event) => {
    const retry = event.target.closest?.("[data-table-retry]");
    const table = retry?.closest(".data-table");
    if (!table) return;
    const trigger = lastTrigger.get(table);
    const box = retry.closest("[data-table-error]");
    // Back to what is being tried again, or whatever comes next on the page.
    uiFocus.leave(box, { to: trigger?.submitter ?? trigger?.el });
    box?.remove();
    if (!trigger?.el?.isConnected) return;
    if (trigger.el.matches("form")) {
      const submitter = trigger.submitter?.isConnected ? trigger.submitter : undefined;
      trigger.el.requestSubmit(submitter);
    } else trigger.el.click();
  });
  // A swap that worked: any message left from an earlier failure goes.
  document.addEventListener("rapid:swapped", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    tablesOf(target).forEach((table) => table.querySelector(":scope > [data-table-error]")?.remove());
  });

  /* ---------------------------------------------------------- scroll edges */
  /* Which ends of a scroll box hold more: the sticky cells (selection,
     pinned, actions) are opaque, so they draw the edge shadow themselves.
     A squeezed box (a full-page screenshot) is a passing state. */
  function markEdges(box) {
    if (box.clientWidth >= MIN_DETAIL_WIDTH) uiScroll.edges(box);
  }
  uiScroll.track(".data-table__scroll", { min: MIN_DETAIL_WIDTH });

  /* One observer for every measurement that follows a scroll box's size or
     its table's: the detail width, the pinned edge, the scroll edges. */
  const boxObserver = new ResizeObserver((entries) =>
    entries.forEach((entry) => {
      const box = entry.target.closest(".data-table__scroll");
      if (!box) return;
      if (box.matches(DETAIL_BOX)) fitDetails(box);
      if (box.matches(PIN_BOX)) fitPinned(box);
      requestAnimationFrame(() => markEdges(box));
    })
  );
  uiInit(".data-table__scroll", (box) => {
    markEdges(box);
    boxObserver.observe(box);
    const grid = box.querySelector("table");
    if (grid) boxObserver.observe(grid);
  });

  /* ------------------------------------------------- strip arrow keys
     A row's action strip is a toolbar: ←/→ walk its controls (Home/End the
     ends), as well as Tab. */
  document.addEventListener("keydown", (event) => {
    const items = event.target.closest?.(".data-table__row-actions");
    if (!items || event.target.matches("input, textarea, select")) return;
    const controls = [...items.querySelectorAll("a[href], button:not([disabled])")].filter((c) =>
      !c.closest("[hidden]")
    );
    if (!controls.includes(event.target)) return;
    const next = uiKeys.move(event, controls, { within: items });
    if (!next) return;
    event.preventDefault();
    next.focus();
  });

  function initAll(keepSelection) {
    // Columns first: hiding one changes the widths everything below fits to.
    initColumns();
    document.querySelectorAll(PIN_BOX).forEach(fitPinned);
    document.querySelectorAll(DETAIL_BOX).forEach(fitDetails);
    fitHeads();
    document.querySelectorAll(".data-table").forEach((table) => {
      nameRows(table);
      if (keepSelection) {
        restore(table);
        restoreDetails(table);
        restoreGroups(table);
      }
      refresh(table);
      remember(table);
      captureDetails(table);
      captureGroups(table);
    });
  }

  uiInit.ready(() => initAll(false));
  document.addEventListener("rapid:swapped", (event) => {
    const method = String(event.detail?.method ?? "get").toLowerCase();
    initAll(method === "get");
    // A swap that put a row in place of a row: the row glows.
    if (event.target.matches?.("tr.data-table__row[data-row-key]") && event.target.closest(".data-table")) {
      glow(event.target);
    }
  });
})();
