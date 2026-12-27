/*
 * LockScreen (`dialog[data-lock-screen]`):
 * - Locks on load when the server rendered it locked (`data-lock-open`),
 *   on a click on `[data-lock-now]` (its value may name the dialog; else
 *   the page's first lock screen), and after `data-lock-idle` minutes with
 *   no pointer, key, wheel, scroll or touch input anywhere on the page.
 *   The idle clock is wall time: a hidden tab keeps counting (it cannot
 *   receive input), and locks when its timer fires or, at the latest, as
 *   soon as it is shown again.
 * - Locking copies the unlock form from `template[data-lock-form]` into
 *   `[data-lock-slot]` (every lock starts with an empty form), resets the
 *   UnlockSequence, opens the dialog modal through uiDialog (focus is
 *   remembered and returns on unlock) and replays the arrival; focus goes
 *   to the form's first field. With `data-lock-action` the server is told
 *   (POST, empty body, the CSRF header from `<body data-*>`).
 * - Escape, a close request and the backdrop never close it; if the
 *   browser closes it anyway (a second close request), it reopens.
 * - The UnlockSequence's `unlock:open` with no `next` unlocks: the dialog
 *   fades out, the slot is emptied, focus returns to where it was.
 * - `data-lock-sync`: a BroadcastChannel ("ui-lock-screen") carries lock,
 *   unlock and input between this site's tabs.
 * - `lock:locked` / `lock:unlocked` bubble from the dialog
 *   (detail: { reason: "idle" | "demand" | "server" | "tab" }).
 * `uiLockScreen.lock(dialog?)` / `.unlock(dialog?)` for other scripts.
 */
(() => {
  const SEL = "dialog[data-lock-screen]";
  const FIELDS = "input:not([type=hidden]):not([disabled]), textarea:not([disabled]), button:not([disabled])";
  let last = Date.now();
  let timer = 0;
  let channel = null;
  let lastShare = 0;

  const isLocked = (dialog) => dialog.hasAttribute("data-lock-locked");
  const anyLocked = () => [...document.querySelectorAll(SEL)].some(isLocked);
  const frameOf = (dialog) => dialog.querySelector("[data-unlock]");

  function cookie(name) {
    const match = document.cookie.match(new RegExp(`(?:^|; )${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}=([^;]*)`));
    if (!match) return undefined;
    try {
      return decodeURIComponent(match[1]);
    } catch {
      return match[1];
    }
  }

  function tellServer(dialog) {
    const url = dialog.getAttribute("data-lock-action");
    if (!url || typeof fetch !== "function") return;
    const cfg = document.body?.dataset ?? {};
    const headers = { "content-type": "application/x-www-form-urlencoded" };
    const token = cookie(cfg.csrfCookie || "csrf");
    if (token) headers[cfg.csrfHeader || "x-csrf-token"] = token;
    fetch(url, { method: "POST", headers, body: "", credentials: "same-origin" }).catch(() => {});
  }

  function share(type) {
    if (!channel) return;
    try {
      channel.postMessage({ type });
    } catch { /* closed */ }
  }

  function lock(dialog, reason = "demand") {
    if (!(dialog instanceof HTMLDialogElement) || isLocked(dialog)) return;
    dialog.setAttribute("data-lock-locked", "");
    const slot = dialog.querySelector("[data-lock-slot]");
    const form = dialog.querySelector("template[data-lock-form]");
    if (slot && form && (reason !== "server" || !slot.firstElementChild)) {
      slot.replaceChildren(form.content.cloneNode(true));
      globalThis.uiInit?.scan?.(slot);
    }
    const frame = frameOf(dialog);
    globalThis.uiUnlock?.reset(frame);
    // Rendered open (no JS fallback) is not modal: reopen it as a modal.
    if (dialog.open && !dialog.matches(":modal")) dialog.close();
    if (globalThis.uiDialog) globalThis.uiDialog.open(dialog);
    else if (!dialog.open) dialog.showModal();
    if (reason !== "server") globalThis.uiUnlock?.arrive(frame);
    (slot?.querySelector("[autofocus]") ?? slot?.querySelector(FIELDS))?.focus({ preventScroll: true });
    dialog.dispatchEvent(new CustomEvent("lock:locked", { bubbles: true, detail: { reason } }));
    if (reason === "idle" || reason === "demand") {
      tellServer(dialog);
      share("lock");
    }
  }

  function unlock(dialog, reason = "demand") {
    if (!(dialog instanceof HTMLDialogElement) || !isLocked(dialog)) return;
    dialog.removeAttribute("data-lock-locked");
    last = Date.now();
    const done = () => {
      dialog.querySelector("[data-lock-slot]")?.replaceChildren();
      globalThis.uiUnlock?.reset(frameOf(dialog));
    };
    if (globalThis.uiDialog) {
      globalThis.uiDialog.close(dialog, { force: true });
      dialog.addEventListener("close", done, { once: true });
    } else {
      dialog.close();
      done();
    }
    dialog.dispatchEvent(new CustomEvent("lock:unlocked", { bubbles: true, detail: { reason } }));
    if (reason !== "tab") share("unlock");
    schedule();
  }

  /** The idle limit of a lock screen, in ms, or 0. */
  const limitOf = (dialog) => Math.max(0, Number(dialog.getAttribute("data-lock-idle") || 0) * 60000);

  function check() {
    clearTimeout(timer);
    timer = 0;
    const now = Date.now();
    let next = Infinity;
    for (const dialog of document.querySelectorAll(SEL)) {
      const limit = limitOf(dialog);
      if (!limit || isLocked(dialog)) continue;
      const left = limit - (now - last);
      if (left <= 0) lock(dialog, "idle");
      else next = Math.min(next, left);
    }
    if (Number.isFinite(next)) timer = setTimeout(check, next + 20);
  }

  function schedule() {
    if (!timer) check();
  }

  function active(event) {
    // Input on the lock screen itself is not the person using the page.
    if (event.target instanceof Element && event.target.closest(SEL)) return;
    if (anyLocked()) return;
    const now = Date.now();
    last = now;
    if (now - lastShare > 10000) {
      lastShare = now;
      share("active");
    }
  }

  for (const type of ["pointerdown", "pointermove", "keydown", "wheel", "touchstart"]) {
    addEventListener(type, active, { passive: true, capture: true });
  }
  addEventListener("scroll", active, { passive: true, capture: true });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") check();
  });

  // Escape and close requests never close a locked one.
  globalThis.uiInit?.ready(() => {
    addEventListener("keydown", (event) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      const top = globalThis.uiDialog?.top?.() ?? document.querySelector("dialog:modal");
      if (top?.matches(SEL) && isLocked(top)) event.preventDefault();
    });
  });
  document.addEventListener("cancel", (event) => {
    if (event.target instanceof Element && event.target.matches(SEL) && isLocked(event.target)) event.preventDefault();
  }, true);
  document.addEventListener("close", (event) => {
    const dialog = event.target;
    if (!(dialog instanceof HTMLDialogElement) || !dialog.matches(SEL) || !isLocked(dialog)) return;
    queueMicrotask(() => {
      if (isLocked(dialog) && !dialog.open) dialog.showModal();
    });
  }, true);

  document.addEventListener("click", (event) => {
    const trigger = event.target instanceof Element ? event.target.closest("[data-lock-now]") : null;
    if (!trigger) return;
    event.preventDefault();
    const named = trigger.getAttribute("data-lock-now");
    const dialog = (named && globalThis.uiFind?.(named)) || document.querySelector(SEL);
    if (dialog) lock(dialog, "demand");
  });

  document.addEventListener("unlock:open", (event) => {
    const dialog = event.target instanceof Element ? event.target.closest(SEL) : null;
    if (!dialog || event.detail?.next) return;
    unlock(dialog, "demand");
  });

  globalThis.uiInit?.(SEL, (dialog) => {
    if (dialog.hasAttribute("data-lock-sync") && !channel && typeof BroadcastChannel === "function") {
      channel = new BroadcastChannel("ui-lock-screen");
      channel.addEventListener("message", (event) => {
        const type = event.data?.type;
        if (type === "active") last = Date.now();
        for (const d of document.querySelectorAll(`${SEL}[data-lock-sync]`)) {
          if (type === "lock") lock(d, "tab");
          else if (type === "unlock") unlock(d, "tab");
        }
      });
    }
    if (dialog.hasAttribute("data-lock-open")) lock(dialog, "server");
    schedule();
  });

  const pick = (dialog) => dialog ?? document.querySelector(SEL);
  globalThis.uiLockScreen = {
    lock: (dialog) => lock(pick(dialog), "demand"),
    unlock: (dialog) => unlock(pick(dialog), "demand"),
  };
})();
