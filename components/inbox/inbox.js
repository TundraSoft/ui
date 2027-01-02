/*
 * Inbox ([data-inbox]): the bell, the tabs and the rows kept in step.
 *
 * The markup works without this script: the tabs are links the server
 * renders (`data-view` on the root, CSS hides the read rows in the Unread
 * view), the mark-as-read and mark-all forms post, and the bell is a link.
 * With it:
 *  - a tab click filters in place (`data-view`, `aria-current`, the strip's
 *    indicator through `tabs:refresh`); a modified click still navigates;
 *  - a mark-as-read or mark-all form fires `inbox:read` (cancelable,
 *    `detail: { ids, all }`) in the capture phase, before rAPId's runtime
 *    sees the submit — cancelled, nothing is sent. With the runtime the row
 *    turns read the moment the request leaves (`uiRequests.watch`): in the
 *    Unread view it folds away (`uiMotion.fold`) and focus moves to the next
 *    row (or the empty state); in the All view focus stays on the row's
 *    link. A failed request puts it back. Without the runtime the browser
 *    posts and the page reloads; without an action (buttons, not forms) the
 *    event is the whole contract and the rows turn read unless cancelled;
 *  - a row a push brought (`LiveFeed`, `live-feed:add`) unfolds at the top
 *    with a tint, and each unread one raises the count; a push carrying
 *    `unread: n` sets the count instead (with no `id` it adds no row — a
 *    count read elsewhere, or a notification the server only counted);
 *  - every change of the count goes to `data-unread`, the bell (it rolls,
 *    rings when the count rises, and re-words its name — notification-bell.js)
 *    and the Unread tab's RollingNumber, and fires `inbox:count`.
 * Escape and an outside click close the floating panel through popover.js
 * and uiLayer, with focus back on the bell.
 *
 * @event inbox:count { unread }: on the root when the number of unread items
 *   changes
 * @event inbox:read (can be cancelled) { ids, all }: on the root, before the
 *   items are marked read and the form posts
 */
(() => {
  const ROOT = "[data-inbox]";
  const ROW = "[data-inbox-item]";
  const seen = new WeakSet();

  const runtime = () => typeof globalThis.rapid?.swap === "function";
  const listOf = (root) => root.querySelector("[data-live-feed-list], [data-inbox-list]");
  const rowsOf = (root) => [...(listOf(root)?.querySelectorAll(`:scope > ${ROW}`) ?? [])];
  const viewOf = (root) => (root.getAttribute("data-view") === "unread" ? "unread" : "all");
  const unread = (row) => row.classList.contains("is-unread");
  /** Drawn in the current view (a row folding away still counts until it is gone). */
  const shown = (root, row) =>
    !row.hidden && (viewOf(root) === "all" || unread(row) || row.classList.contains("is-folding"));

  function syncEmpty(root) {
    const any = rowsOf(root).some((row) => shown(root, row));
    root.querySelectorAll("[data-inbox-none]").forEach((el) => {
      el.hidden = any || el.getAttribute("data-inbox-none") !== viewOf(root);
    });
  }

  function setCount(root, value) {
    const n = Math.max(0, Math.trunc(value));
    const max = Number(root.dataset.max) || 99;
    root.dataset.unread = String(n);
    // With an `href` there are two: the one on screen and the link for a page without script.
    root.querySelectorAll("[data-bell]").forEach((bell) => globalThis.uiNotificationBell?.set(bell, n));
    const number = root.querySelector("[data-inbox-count] [data-rolling-number]");
    if (number && n > 0) globalThis.uiRollingNumber?.set(number, Math.min(n, max));
    root.querySelectorAll("[data-inbox-more]").forEach((el) => {
      el.hidden = n <= max;
    });
    // Mark all: off with nothing unread, but kept focusable (aria-disabled)
    // when it was the button just pressed.
    root.querySelectorAll(".inbox__all-button").forEach((button) => {
      if (n > 0) {
        button.disabled = false;
        button.removeAttribute("aria-disabled");
      } else button.setAttribute("aria-disabled", "true");
    });
    root.dispatchEvent(new CustomEvent("inbox:count", { bubbles: true, detail: { unread: n } }));
  }

  const count = (root) => Number(root.dataset.unread) || 0;

  /** The row to move focus to when `row` leaves: the next one drawn, else the one before. */
  function neighbour(root, row) {
    const rows = rowsOf(root).filter((r) => r === row || (shown(root, r) && !r.classList.contains("is-folding")));
    const at = rows.indexOf(row);
    return rows[at + 1] ?? rows[at - 1] ?? null;
  }

  function focusAfter(root, row) {
    const focusLink = (r) => r.querySelector(".inbox__link")?.focus({ preventScroll: true });
    if (viewOf(root) !== "unread") return focusLink(row);
    const next = neighbour(root, row);
    if (next) return focusLink(next);
    // Nothing left: the empty state takes focus and says so.
    syncEmpty(root);
    const empty = root.querySelector('[data-inbox-none="unread"]:not([hidden])');
    (empty ?? root.querySelector('[data-inbox-tab="unread"]'))?.focus({ preventScroll: true });
  }

  /** Turn rows read. Returns the rows that changed, for `restore()`. */
  function markRows(root, rows, { focus }) {
    const changed = rows.filter(unread);
    if (!changed.length) return changed;
    const holding = focus ? changed.find((row) => row.contains(document.activeElement)) : null;
    const unreadView = viewOf(root) === "unread";
    for (const row of changed) {
      if (unreadView) globalThis.uiMotion.fold(row, () => syncEmpty(root));
      row.classList.remove("is-unread");
    }
    setCount(root, count(root) - changed.length);
    if (holding) focusAfter(root, holding);
    syncEmpty(root);
    return changed;
  }

  function restore(root, rows) {
    const back = rows.filter((row) => row.isConnected && !unread(row));
    if (!back.length) return;
    for (const row of back) {
      row.classList.add("is-unread");
      globalThis.uiMotion.cancelExit(row);
      if (viewOf(root) === "unread") globalThis.uiMotion.unfold(row);
    }
    setCount(root, count(root) + back.length);
    syncEmpty(root);
  }

  function ask(root, rows, all) {
    const ids = rows.filter(unread).map((row) => row.getAttribute("data-inbox-item"));
    return root.dispatchEvent(
      new CustomEvent("inbox:read", { bubbles: true, cancelable: true, detail: { ids, all } }),
    );
  }

  function setView(root, view) {
    root.setAttribute("data-view", view);
    root.querySelectorAll("[data-inbox-tab]").forEach((tab) => {
      if (tab.getAttribute("data-inbox-tab") === view) tab.setAttribute("aria-current", "page");
      else tab.removeAttribute("aria-current");
    });
    root.querySelector("[data-inbox-tab]")?.dispatchEvent(new CustomEvent("tabs:refresh", { bubbles: true }));
    syncEmpty(root);
  }

  /* Tabs: filter in place. */
  document.addEventListener("click", (event) => {
    const tab = event.target.closest?.("a[data-inbox-tab]");
    const root = tab?.closest(ROOT);
    if (!root || event.defaultPrevented) return;
    if (event.button > 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    setView(root, tab.getAttribute("data-inbox-tab"));
  });

  /* No action: the buttons, the event and the local change are the whole contract. */
  document.addEventListener("click", (event) => {
    const button = event.target.closest?.("button[data-inbox-read], button[data-inbox-all]");
    const root = button?.closest(ROOT);
    if (!root || button.getAttribute("aria-disabled") === "true") return;
    const all = button.hasAttribute("data-inbox-all");
    const rows = all ? rowsOf(root) : [button.closest(ROW)].filter(Boolean);
    if (!rows.some(unread) || !ask(root, rows, all)) return;
    markRows(root, rows, { focus: true });
  });

  /* The forms: asked in the capture phase, ahead of the runtime's own submit listener. */
  document.addEventListener("submit", (event) => {
    const form = event.target.closest?.("form[data-inbox-read], form[data-inbox-all]");
    const root = form?.closest(ROOT);
    if (!root) return;
    const all = form.hasAttribute("data-inbox-all");
    const stop = () => {
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    const submitter = event.submitter ?? form.querySelector("button");
    if (submitter?.getAttribute("aria-disabled") === "true") return stop();
    const rows = all ? rowsOf(root) : [form.closest(ROW)].filter(Boolean);
    if (!ask(root, rows, all)) return stop();
    // Without the runtime the browser posts and the page comes back read.
    if (!runtime() || !form.hasAttribute("data-action")) return;
    const watch = globalThis.uiRequests.watch(submitter ?? form, form);
    const list = listOf(root);
    let changed = [];
    watch.start = () => {
      // The reply replaces every row: not news for the live region.
      if (all && list) list.setAttribute("aria-live", "off");
      changed = markRows(root, rows, { focus: true });
    };
    watch.done = (ok) => {
      if (!ok) restore(root, changed);
      if (all && list) setTimeout(() => list.removeAttribute("aria-live"), 1000);
      syncEmpty(root);
    };
  }, true);

  function arrive(row) {
    globalThis.uiMotion.unfold(row);
    const link = row.querySelector(".inbox__link");
    if (!link) return;
    row.classList.add("is-new");
    const end = () => row.classList.remove("is-new");
    link.addEventListener("animationend", end, { once: true });
    setTimeout(end, 3000);
  }

  /* A push that carries the count itself (`{ unread: n }`) sets it: with no
     row in it (no `id`), the feed is told not to add anything; with a row,
     the server's number wins over counting the arrival. */
  const pushedCount = (data) =>
    data && typeof data === "object" && typeof data.unread === "number" && Number.isFinite(data.unread)
      ? data.unread
      : null;
  const settle = new WeakMap();
  document.addEventListener("live-feed:push", (event) => {
    const root = event.target.closest?.(ROOT);
    const n = root && pushedCount(event.detail?.data);
    if (n === null || n === undefined) return;
    const data = event.detail.data;
    if (data.id === undefined || data.id === null || data.id === "") {
      event.preventDefault();
      setCount(root, n);
    } else settle.set(root, n);
  });

  /* A pushed row: unfold it at the top, count it. */
  document.addEventListener("live-feed:add", (event) => {
    const root = event.target.closest?.(ROOT);
    if (!root) return;
    let added = 0;
    for (const row of rowsOf(root)) {
      if (seen.has(row) || !row.hasAttribute("data-live-feed-new")) continue;
      seen.add(row);
      // The same notification pushed again replaces the row it already has.
      const key = row.getAttribute("data-inbox-item");
      for (const old of rowsOf(root)) {
        if (old === row || old.getAttribute("data-inbox-item") !== key) continue;
        if (unread(old)) added--;
        old.remove();
      }
      if (unread(row)) added++;
      // Drawn (the panel is open): it opens its place at the top, then glows.
      if (shown(root, row) && row.getClientRects().length) arrive(row);
    }
    const told = settle.get(root);
    settle.delete(root);
    if (told !== undefined) setCount(root, told);
    else if (added) setCount(root, count(root) + added);
    syncEmpty(root);
  });

  globalThis.uiInit(ROOT, (root) => {
    rowsOf(root).forEach((row) => seen.add(row));
    syncEmpty(root);
  });
})();
