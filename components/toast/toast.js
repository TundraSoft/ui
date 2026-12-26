/*
 * Toasts. Three things live here:
 *
 * 1. Auto-dismiss: a `.toast[data-toast-autodismiss="<ms>"]` removes
 *    itself after that many ms — whether it was in the page at load or
 *    appended anywhere later (a rAPId swap into any region, or 2.). The
 *    clock stops for every toast in a region while the pointer is over it
 *    or focus is inside it (an Undo must not leave while you reach for
 *    it), and starts again on leaving with at least 1.5 s to go.
 *
 * 2. Client-side trigger: `[data-toast-open="#template-id"]` clones that
 *    <template>'s content into the region (`data-toast-region`, default
 *    `#toast-region`, else the page's first region). For rAPId apps the server usually pushes toasts via
 *    `data-target="#toast-region" data-swap="append"`; this is the
 *    no-server path (plain HTML sites, optimistic UI).
 *
 *    `data-toast-body` / `data-toast-meta` on the trigger fill a templated
 *    toast's text. On an event, still markup only: `<template
 *    data-toast-on="copy:done">` (see hear() below); an app's own logic
 *    dispatches an event for one to answer.
 *
 * 3. Stack cap: a region keeps at most `data-toast-max` (default 4)
 *    toasts; the oldest are dropped so a burst never buries the page.
 *
 * 5. Stack (`data-toast-stack`, ToastRegion({ stack })): the toasts lie on
 *    one another, newest in front, the next two peeking out behind; while
 *    the pointer or focus is in the region it fans out (`is-expanded`)
 *    into a list. Offsets go on each toast as --toast-y / --toast-scale /
 *    --toast-z (CSSOM), re-laid whenever a toast comes or goes.
 *
 * 6. Countdown (Toast({ countdown })): the bar's (or ring's) run time is
 *    the toast's own --toast-duration; the region's `is-held` pauses it
 *    with the clock. A ring counts the seconds left in [data-toast-secs].
 *
 * 7. Undo (undoAttrs on a delete form, UndoToast): the submit of a
 *    `form[data-undo]` is held back — in the capture phase, before the
 *    runtime — while the rAPId runtime is there (without it the form posts
 *    at once). Its row (`data-undo-row`, else the closest
 *    [data-undo-row] / tr / li) folds away and is hidden, focus moves to
 *    the next row, and the `data-undo` template's toast lands with the
 *    form's `data-undo-message` as its text. Its [data-undo-restore] (Undo)
 *    unfolds the row and nothing is sent. When the toast goes any other
 *    way — its countdown ran out, it was dismissed or swiped, a newer
 *    delete pushed it out — the form is submitted for real (so the
 *    reply replaces the hidden row). A pending delete still goes if the
 *    page is left: `sendBeacon` posts the form's fields on `pagehide`. A
 *    delete the server then refuses (rapid:error) unfolds its row again.
 *    `undo:delete` / `undo:restore` / `undo:commit` bubble from the form.
 *
 * 8. Speech: a toast region is a polite live region in the markup (for a
 *    page without this script); here it is turned off (`aria-live="off"`)
 *    and each toast that lands is said through uiLive.announce instead —
 *    a danger toast assertively, the rest politely, and through the open
 *    modal dialog's own region when one is open (a modal dialog makes the
 *    region behind it inert). Its text is the body and meta line, as
 *    sentences of their own; a toast holding an action adds `data-label-reach` ("Press Alt+T to reach it.").
 *
 * 9. Keyboard: the region's `data-toast-hotkey` (ToastRegion({ hotkey }),
 *    default Alt+T) moves focus to the newest toast's first control — or
 *    the toast itself — which holds every clock in the region (focus is
 *    inside); Escape in the region puts focus back where it was. A toast
 *    with an action stays at least ACTION_MIN ms (10 s), whatever its own
 *    time says.
 *
 * 10. Notices: a reply's `rapid-notice` header reaches the page as rAPId's
 *    `rapid:notice` event (`detail: { text, kind }`); the region's
 *    `<template data-toast-notice="<kind>">` (ToastRegion({ notices })) is
 *    shown with that text. No template for the kind, no toast.
 *
 * 4. Top layer: where the Popover API exists the region is shown as a
 *    manual popover, so it paints above an open <dialog> (the top layer
 *    beats any z-index). It is re-raised whenever a toast lands, since a
 *    dialog opened later would otherwise sit above it. The toast is
 *    visible there but not clickable: a modal dialog makes everything
 *    outside it inert, popovers included, by design. Without the API the
 *    region stays a fixed element under `--z-toast`.
 *
 * @event undo:delete: on an undoable form when its row is folded away
 * @event undo:restore: on the form when Undo brings the row back
 * @event undo:commit: on the form when the delete is sent
 */
(() => {
  // A toast's clock: the pending timeout (0 while paused), when it is due
  // and, while paused, how long it had left.
  const timers = new WeakMap();
  const holds = new WeakMap(); // region → { hover, focus }
  const RESUME_MIN = 1500;
  const ACTION_MIN = 10000;
  const ACTIONS = ".toast__action, .toast__body a[href], .toast__body button";
  const REGION = ".toast-region";
  /** The page's own region: the core template's id, else the first there is (a region with an id of its own). */
  const pageRegion = () => document.getElementById("toast-region") ?? document.querySelector(REGION);
  // Shared scripts load before every component script (scripts/build-js.ts),
  // so these helpers are always there.
  const { uiMotion, uiFind } = globalThis;

  /** Leave with the exit animation (toast.css `.is-closing`), then go. */
  const leave = (el) => {
    const region = el.closest(REGION);
    uiMotion.exit(el, () => {
      el.remove();
      layout(region);
    });
    layout(region); // the others close up while it leaves
  };

  const held = (region) => {
    const h = region && holds.get(region);
    return !!h && (h.hover || h.focus);
  };

  /* --------------------------------------------------------------- stack */
  const PEEK = 10;
  const live = (region) => Array.from(region.querySelectorAll(":scope > .toast")).filter((t) => !uiMotion.isExiting(t));

  function layout(region) {
    if (!region?.hasAttribute?.("data-toast-stack")) return;
    const top = /^top/.test(region.dataset.toastPosition ?? "");
    const open = region.classList.contains("is-expanded");
    const gap = parseFloat(getComputedStyle(region).rowGap) || 8;
    const toasts = live(region).reverse(); // newest first
    let offset = 0;
    toasts.forEach((toast, i) => {
      const y = open ? offset : Math.min(i * PEEK, 2 * PEEK);
      toast.style.setProperty("--toast-y", `${top ? y : -y}px`);
      toast.style.setProperty("--toast-scale", open ? "1" : String(Math.max(0.85, 1 - i * 0.05)));
      toast.style.setProperty("--toast-z", String(toasts.length - i));
      toast.classList.toggle("is-buried", !open && i > 2);
      offset += toast.offsetHeight + gap;
    });
    const front = toasts[0]?.offsetHeight ?? 0;
    const height = open ? offset - gap : front + Math.min(toasts.length - 1, 2) * PEEK;
    region.style.setProperty("--toast-stack-height", `${Math.max(0, height)}px`);
  }

  function run(el, ms) {
    timers.set(el, { id: setTimeout(() => leave(el), ms), due: performance.now() + ms, left: ms });
  }

  function autoDismiss(el) {
    let ms = Number(el.dataset.toastAutodismiss);
    if (!ms || timers.has(el)) return;
    // Long enough to reach an Undo from the keyboard.
    if (el.querySelector(ACTIONS)) ms = Math.max(ms, ACTION_MIN);
    el.style.setProperty("--toast-duration", `${ms}ms`);
    const region = el.closest(REGION);
    if (region) recheck(region);
    if (held(region)) timers.set(el, { id: 0, due: 0, left: ms });
    else run(el, ms);
    const secs = el.querySelector("[data-toast-secs]");
    if (secs) countSeconds(el, secs);
  }

  /** The seconds a ring shows: what the (pausable) clock has left. */
  function countSeconds(el, secs) {
    const paint = () => {
      const t = timers.get(el);
      if (!el.isConnected || !t) {
        clearInterval(id);
        return;
      }
      const left = t.id ? t.due - performance.now() : t.left;
      const n = Math.max(0, Math.ceil(left / 1000));
      secs.textContent = n > 99 ? "" : String(n);
    };
    const id = setInterval(paint, 200);
    paint();
  }

  function hold(region, why, on) {
    const h = holds.get(region) ?? { hover: false, focus: false };
    const was = h.hover || h.focus;
    h[why] = on;
    holds.set(region, h);
    const now = h.hover || h.focus;
    if (was === now) return;
    region.classList.toggle("is-held", now);
    // A stack fans out while held.
    if (region.hasAttribute("data-toast-stack")) {
      region.classList.toggle("is-expanded", now);
      layout(region);
    }
    region.querySelectorAll(":scope > .toast[data-toast-autodismiss]").forEach((el) => {
      const t = timers.get(el);
      if (!t) return;
      if (now && t.id) {
        clearTimeout(t.id);
        t.left = Math.max(0, t.due - performance.now());
        t.id = 0;
      } else if (!now && !t.id) {
        run(el, Math.max(t.left, RESUME_MIN));
      }
    });
  }

  // A hold can outlive its cause: Firefox and WebKit fire no focusout when
  // the focused toast is removed (Enter on its Undo), and a toast removed
  // under the pointer fires no pointerout — every later toast would stay
  // paused. So the real state is read again whenever a toast comes or goes.
  function recheck(region) {
    const h = holds.get(region);
    if (!h) return;
    if (h.hover && !region.matches(":hover")) hold(region, "hover", false);
    if (h.focus && !region.contains(document.activeElement)) hold(region, "focus", false);
  }

  // Event → which hold it sets, and whether it starts or ends it. An end
  // counts only when the pointer or focus left the region altogether.
  const HOLDS = [
    ["pointerover", "hover", true],
    ["pointerout", "hover", false],
    ["focusin", "focus", true],
    ["focusout", "focus", false],
  ];
  for (const [name, why, on] of HOLDS) {
    document.addEventListener(name, (event) => {
      const region = event.target.closest?.(REGION);
      if (region && (on || !region.contains(event.relatedTarget))) hold(region, why, on);
    });
  }

  function cap(region) {
    const toasts = live(region);
    const max = Number(region.dataset.toastMax) || 4;
    for (let i = 0; i < toasts.length - max; i++) leave(toasts[i]);
    layout(region);
  }

  const popovers = "togglePopover" in HTMLElement.prototype;

  /** Put (or put back) the region on top of the top layer. */
  function raise(region) {
    if (!popovers || !region.isConnected) return;
    try {
      if (!region.hasAttribute("popover")) region.setAttribute("popover", "manual");
      if (region.matches(":popover-open")) {
        // Already up: only a dialog opened since could be above it, and
        // re-showing replays every toast's entrance, so leave it otherwise.
        if (!document.querySelector("dialog[open]")) return;
        region.hidePopover();
      }
      region.showPopover();
    } catch {
      region.removeAttribute("popover");
    }
  }

  /* -------------------------------------------------------------- speech */
  function speak(toast) {
    const region = toast.closest(REGION);
    if (!region) return;
    const body = (toast.querySelector(".toast__body") ?? toast).cloneNode(true);
    const meta = body.querySelector(".toast__meta");
    meta?.remove();
    const reach = region.getAttribute("data-label-reach");
    const key = region.getAttribute("data-toast-hotkey");
    const hint = reach && key && toast.querySelector(ACTIONS) && globalThis.uiFormat.fill(reach, { key });
    globalThis.uiLive.announce([body.textContent, meta?.textContent, hint], {
      assertive: toast.matches(".toast--danger"),
    });
  }

  // Regions speak through uiLive from here on; toasts on the page at load
  // were part of the page, not news.
  let booted = false;
  function voice(region) {
    if (region.getAttribute("aria-live") === "off") return;
    region.setAttribute("aria-live", "off");
    globalThis.uiLive.announcer();
  }

  function scan(root) {
    const isToast = !!root.matches?.(".toast");
    const regions = root.querySelectorAll(REGION);
    regions.forEach(voice);
    if (booted) {
      const landed = isToast ? [root] : root.querySelectorAll(`${REGION} > .toast`);
      for (const toast of landed) if (toast.parentElement?.matches(REGION)) speak(toast);
    }
    root.querySelectorAll(".toast[data-toast-autodismiss]").forEach(autoDismiss);
    if (isToast) autoDismiss(root);
    regions.forEach((region) => {
      cap(region);
      raise(region);
    });
    const region = root.closest?.(REGION);
    if (region && region !== root) {
      cap(region);
      if (isToast) raise(region);
    }
  }

  scan(document);
  booted = true;

  /* ---------------------------------------------------------------- hotkey */
  const MODS = {
    alt: "altKey",
    option: "altKey",
    ctrl: "ctrlKey",
    control: "ctrlKey",
    shift: "shiftKey",
    meta: "metaKey",
    cmd: "metaKey",
  };
  function pressed(spec, event) {
    const parts = spec.split("+").map((p) => p.trim().toLowerCase()).filter(Boolean);
    const key = parts.pop();
    if (!key) return false;
    for (const name of ["altKey", "ctrlKey", "shiftKey", "metaKey"]) {
      if (event[name] !== parts.some((p) => MODS[p] === name)) return false;
    }
    // Alt (Option) turns a letter into another character on a Mac: the key's place counts.
    if (/^[a-z]$/.test(key) && event.code === `Key${key.toUpperCase()}`) return true;
    return event.key.toLowerCase() === key;
  }

  const returns = new WeakMap(); // region → where focus was before the hotkey

  document.addEventListener("keydown", (event) => {
    if (event.defaultPrevented || event.repeat || event.isComposing) return;
    if (event.key === "Escape") {
      const region = event.target.closest?.(REGION);
      const back = region && returns.get(region);
      if (back?.isConnected) {
        event.preventDefault();
        returns.delete(region);
        back.focus();
      }
      return;
    }
    for (const region of document.querySelectorAll(`${REGION}[data-toast-hotkey]`)) {
      if (!pressed(region.getAttribute("data-toast-hotkey"), event)) continue;
      const newest = live(region).pop();
      if (!newest) continue;
      // A modal dialog makes the region inert: nothing there can take focus.
      const dialog = globalThis.uiDialog.top();
      if (dialog && !dialog.contains(region)) return;
      event.preventDefault();
      const control = newest.querySelector(`${ACTIONS}, .toast__close`) ?? newest;
      if (control === newest && !newest.hasAttribute("tabindex")) newest.setAttribute("tabindex", "-1");
      if (!region.contains(document.activeElement)) {
        returns.set(region, document.activeElement);
        // A toast closed from the keyboard goes back there too (uiFocus.leave).
        globalThis.uiFocus.remember(region, document.activeElement);
      }
      control.focus();
      return;
    }
  });

  /* ---------------------------------------------------------------- undo */
  const pending = new Map(); // toast → { form, submitter, row, toast, settled }
  const passing = new WeakSet();

  new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (node.nodeType === 1) scan(node);
      }
      if (mutation.removedNodes.length && mutation.target.matches?.(REGION)) {
        recheck(mutation.target);
        layout(mutation.target);
      }
      // A toast with a held-back delete that leaves by any other way than
      // its Undo accepts the delete.
      for (const node of mutation.removedNodes) {
        const entry = pending.get(node);
        if (entry && !node.isConnected) commit(entry);
      }
      // A dialog that just opened sits above the regions: put them back on top.
      if (mutation.type === "attributes" && mutation.target.matches?.("dialog[open]")) {
        document.querySelectorAll(REGION).forEach((region) => {
          if (region.querySelector(".toast")) raise(region);
        });
      }
    }
  }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["open"] });

  function rowOf(form) {
    const named = form.getAttribute("data-undo-row");
    return (named && uiFind(named)) || form.closest("[data-undo-row], tr, li");
  }

  /** The next row still shown after `row`, else the previous one: what keeps the focus. */
  function nextFocus(row) {
    for (const step of ["nextElementSibling", "previousElementSibling"]) {
      for (let r = row[step]; r; r = r[step]) {
        const control = !r.hidden && globalThis.uiFocus.first(r);
        if (control) return control;
      }
    }
    return null;
  }

  /** Mark the entry done (false when it already was) and forget its toast. */
  function settle(entry) {
    if (entry.settled) return false;
    entry.settled = true;
    pending.delete(entry.toast);
    return true;
  }

  /** Send the held-back delete: through the runtime while the form is in the page, else as a beacon. */
  function commit(entry, beacon) {
    if (!settle(entry)) return;
    const { form, submitter } = entry;
    form.dispatchEvent(new CustomEvent("undo:commit", { bubbles: true }));
    if (!beacon && form.isConnected) {
      // A delete the server refused brings its row back.
      globalThis.uiRequests.watch(submitter ?? form, form).done = (ok) => {
        if (!ok && entry.row.isConnected) uiMotion.unfold(entry.row);
      };
      passing.add(form);
      try {
        form.requestSubmit(submitter ?? undefined);
      } finally {
        passing.delete(form);
      }
      return;
    }
    const url = form.getAttribute("data-action") || form.getAttribute("action") || location.href;
    let body;
    try {
      body = new FormData(form, submitter ?? undefined);
    } catch {
      body = new FormData(form);
    }
    navigator.sendBeacon?.(url, body);
  }

  function restore(entry) {
    if (!settle(entry)) return;
    uiMotion.unfold(entry.row);
    entry.form.dispatchEvent(new CustomEvent("undo:restore", { bubbles: true }));
    (entry.submitter ?? entry.row.querySelector("button, a[href]"))?.focus({ preventScroll: true });
  }

  document.addEventListener("submit", (event) => {
    const form = event.target;
    if (!form?.matches?.("form[data-undo]") || passing.has(form) || event.defaultPrevented) return;
    // Without the runtime nothing could be held back and sent later: post now.
    if (!globalThis.rapid) return;
    const template = uiFind(form.getAttribute("data-undo"));
    const named = form.getAttribute("data-undo-region");
    const region = named ? uiFind(named) : pageRegion();
    const row = rowOf(form);
    if (!template?.content || !region || !row) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    // One Undo at a time: the delete before this one becomes final.
    for (const entry of [...pending.values()]) {
      commit(entry);
      if (entry.toast.isConnected) leave(entry.toast);
    }
    const fragment = template.content.cloneNode(true);
    const toast = fragment.querySelector(".toast");
    if (!toast) return;
    const text = toast.querySelector("[data-undo-text]");
    if (text) text.textContent = form.getAttribute("data-undo-message") ?? "";
    const entry = { form, submitter: event.submitter, row, toast, settled: false };
    pending.set(toast, entry);
    const next = row.contains(document.activeElement) ? nextFocus(row) : null;
    uiMotion.fold(row, () => (row.hidden = true));
    next?.focus({ preventScroll: true });
    form.dispatchEvent(new CustomEvent("undo:delete", { bubbles: true }));
    region.append(fragment);
  }, true);

  addEventListener("pagehide", () => {
    for (const entry of [...pending.values()]) commit(entry, true);
  });

  /*
   * Show a templated toast: clone `template` into the region (a selector,
   * else #toast-region) and set text only — `body` into [data-toast-text]
   * (else a .toast__body holding no element), `meta` into
   * [data-toast-meta]; an empty meta line is removed. A null or undefined
   * body or meta leaves the template's own. Internal: markup reaches it
   * through data-toast-open and data-toast-on.
   */
  function show(template, selector, body, meta) {
    const region = uiFind(selector) ?? template?.closest(REGION) ?? pageRegion();
    if (!template?.content || !region) return;
    const fragment = template.content.cloneNode(true);
    const toast = fragment.querySelector(".toast");
    if (toast) {
      if (body != null) {
        const slot = toast.querySelector("[data-toast-text]");
        const bodyEl = toast.querySelector(".toast__body");
        if (slot) slot.textContent = body;
        else if (bodyEl && !bodyEl.querySelector("*")) bodyEl.textContent = body;
      }
      const metaEl = toast.querySelector("[data-toast-meta]");
      if (metaEl) {
        if (meta != null) metaEl.textContent = meta;
        if (!metaEl.textContent) (metaEl.closest(".toast__meta") ?? metaEl).remove();
      }
    }
    region.append(fragment);
  }

  // Markup only, on an event: `<template data-toast-on="copy:done editor:saved">`
  // shows its toast whenever one of those events reaches the document — a
  // kit component's (copy:done, editor:saved, otp:complete, theme:change)
  // or one the app dispatches. `data-toast-from="<selector>"` limits it to
  // events from inside matching elements. The text comes from the nearest
  // `[data-toast-body]` around where the event fired, else `detail.message`,
  // else the template's own.
  const heard = new Set();
  function hear(name) {
    if (heard.has(name)) return;
    heard.add(name);
    document.addEventListener(name, (event) => {
      const origin = event.target instanceof Element ? event.target : null;
      for (const template of document.querySelectorAll("template[data-toast-on]")) {
        if (!template.getAttribute("data-toast-on").split(/\s+/).includes(name)) continue;
        const from = template.getAttribute("data-toast-from");
        if (from && !origin?.closest(from)) continue;
        const holder = origin?.closest("[data-toast-body]");
        const message = event.detail?.message;
        show(
          template,
          template.getAttribute("data-toast-region"),
          holder ? holder.getAttribute("data-toast-body") : typeof message === "string" ? message : null,
          holder?.getAttribute("data-toast-meta"),
        );
      }
    });
  }
  document.addEventListener("rapid:notice", (event) => {
    const { text, kind } = event.detail ?? {};
    if (typeof text !== "string" || !text.trim()) return;
    // The page's own region first: a page may hold others.
    const template = `template[data-toast-notice="${CSS.escape(String(kind))}"]`;
    show(pageRegion()?.querySelector(template) ?? document.querySelector(template), null, text);
  });

  globalThis.uiInit("template[data-toast-on]", (template) => {
    for (const name of template.getAttribute("data-toast-on").split(/\s+/)) if (name) hear(name);
  });

  document.addEventListener("click", (event) => {
    // Undo: restore the row, nothing is sent.
    const toast = event.target.closest?.("[data-undo-restore]")?.closest(".toast");
    const entry = toast && pending.get(toast);
    if (entry) {
      event.preventDefault();
      restore(entry);
      leave(toast);
    }
    // Markup only: `[data-toast-open="#template-id"]`, with `data-toast-body`
    // / `data-toast-meta` filling the text of a templated toast.
    const trigger = event.target.closest?.("[data-toast-open]");
    if (!trigger) return;
    const attr = (name) => trigger.getAttribute(name);
    show(
      uiFind(attr("data-toast-open")),
      attr("data-toast-region"),
      attr("data-toast-body"),
      attr("data-toast-meta"),
    );
  });
})();
