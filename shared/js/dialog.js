/*
 * What every native <dialog> in the kit shares (Modal, Sheet, Lightbox).
 *
 *   uiDialog.open(dialog, opener?)  shows it modal (a pending exit is
 *                                   cancelled, so asking again mid-exit
 *                                   keeps it) and remembers what opened it
 *                                   (`opener`, else the focused element).
 *                                   Focus starts on `[autofocus]`, else on
 *                                   the first field that can be filled in (in
 *                                   a radio group the checked one; a data
 *                                   table's checkboxes are not fields) when it
 *                                   is in view without scrolling, else where
 *                                   the browser puts it (the ×): a long text
 *                                   with a field at its end opens at its top.
 *                                   Opened by touch the browser's choice
 *                                   stands: a field would raise the keyboard. A
 *                                   ConfirmModal places its own focus
 *   uiDialog.close(dialog, { force, then })
 *                                   plays its exit (uiMotion.exit: the
 *                                   component's `.is-closing` rule), closes
 *                                   it, and returns focus to the opener — or,
 *                                   when that is gone from view (an item of a
 *                                   menu that closed), to the trigger of the
 *                                   panel that held it. A
 *                                   guarded dialog holding unsaved input
 *                                   asks first (below); `force` skips that.
 *                                   `then` runs once it has closed and focus
 *                                   is back.
 *   uiDialog.manage(selector, { name })
 *                                   for every dialog matching `selector`:
 *                                   a click on the backdrop closes it — only
 *                                   when the press began on the backdrop too,
 *                                   so dragging a selection out of a field
 *                                   does not slam it shut — and Escape goes
 *                                   through close() so the exit plays. With
 *                                   `name`, `<name>:open` (detail.trigger) and
 *                                   `<name>:close` bubble from the dialog.
 *   uiDialog.follows(event, opener) true for a click the browser keeps: a
 *                                   modified one (a new tab) on an opener
 *                                   that is a link. A plain one does not
 *                                   follow the link.
 *   uiDialog.top()                  the topmost open modal dialog, or null.
 *
 * On the dialog:
 *   data-dialog-dismiss="button"    only its own buttons close it: the
 *                                   backdrop and Escape do nothing
 *                                   (Modal({ dismissible: false }),
 *                                   Sheet({ closable: false })).
 *   data-dialog-guard               typing in it marks it dirty; closing a
 *                                   dirty one (backdrop, Escape, ×, Cancel)
 *                                   asks first in the page's ConfirmModal
 *                                   (`data-label-guard-*` word it). A valid
 *                                   submit or a reset clears the mark, so does
 *                                   an Editor's autosave when its text is all
 *                                   that changed (uiUnsaved), and a
 *                                   `form[data-dirty]` inside counts too.
 *   data-dialog-reset-on-close      the forms inside are reset whenever it
 *                                   closes, however it closed.
 *
 * While one is open the page behind it does not scroll (uiScrollLock).
 *
 * Live regions: a modal dialog makes the rest of the page inert, live
 * regions included, so a toast, the status island or a LiveStatus behind
 * it says nothing to a screen reader. Every dialog this file opens gets a
 * polite and an assertive visually hidden region of its own
 * (`[data-ui-dialog-announcer]`), and `uiLive.announce` speaks through the
 * topmost open dialog's (shared/js/live.js).
 *
 * A component keeps its own triggers (data-modal-open, data-sheet-open,
 * data-lightbox) and calls these.
 *
 * @event modal:open, sheet:open, lightbox:open { trigger }: on the dialog once
 *   it is open
 * @event modal:close, sheet:close, lightbox:close: on the dialog once it has
 *   closed
 */
(() => {
  const openers = new WeakMap();
  const chains = new WeakMap(); // dialog → the triggers of the panels its opener sat in
  const managed = [];
  const stack = [];
  const asking = new WeakSet();

  const entry = (el) => el instanceof HTMLDialogElement ? managed.find((m) => el.matches(m.selector)) : undefined;
  const isManaged = (el) => !!entry(el);
  const unstack = (dialog) => {
    const at = stack.indexOf(dialog);
    if (at >= 0) stack.splice(at, 1);
  };
  function top() {
    for (let i = stack.length - 1; i >= 0; i--) {
      const dialog = stack[i];
      if (dialog.isConnected && dialog.open && dialog.matches(":modal")) return dialog;
    }
    const all = document.querySelectorAll("dialog:modal");
    return all[all.length - 1] ?? null;
  }

  function emit(dialog, what, detail) {
    const name = entry(dialog)?.name;
    if (name) dialog.dispatchEvent(new CustomEvent(`${name}:${what}`, { bubbles: true, detail }));
  }

  /** The triggers of the panels around the opener, inside out: read now, while it is in the document. */
  function chainOf(opener) {
    const chain = [];
    for (let t = globalThis.uiLayer.triggerOf(opener); t && !chain.includes(t); t = globalThis.uiLayer.triggerOf(t)) {
      chain.push(t);
    }
    return chain;
  }

  const FIELD = "input:not([type='hidden'], [type='submit'], [type='button'], [type='reset'], [type='image'], " +
    "[readonly]), select, textarea:not([readonly]), [role='combobox'], [data-field-control], [contenteditable]";
  /** Opened by a finger: the last press says so; with none just before, the device's main pointer does. */
  const byTouch = () => {
    const type = globalThis.uiPointer.type();
    return type ? type === "touch" : matchMedia("(pointer: coarse)").matches;
  };

  /** Not a field to start on: ticking rows is not what a dialog with a table asks for first. */
  const ROW_CHECK = ".data-table input[type='checkbox']";
  /** Wholly inside every box between it and the dialog: focus there scrolls nothing. (An opening animation scales all.) */
  function inView(el, dialog) {
    const r = el.getBoundingClientRect();
    for (let up = el; up !== dialog;) {
      up = up.parentElement;
      if (getComputedStyle(up).overflowY === "visible") continue;
      const box = up.getBoundingClientRect();
      if (r.top < box.top - 1 || r.bottom > box.bottom + 1) return false;
    }
    return true;
  }

  /** A dialog with something to fill in at its top starts there, not on its ×. */
  function focusField(dialog) {
    if (dialog.matches("[data-confirm-dialog], [autofocus]") || byTouch()) return;
    const { can, to } = globalThis.uiFocus;
    const wanted = dialog.querySelector("[autofocus]");
    // A Select's `attrs` land on its hidden native control: its button stands in.
    const stand = globalThis.uiFind(wanted?.getAttribute("data-validate-proxy"));
    const fields = [...dialog.querySelectorAll(FIELD)].filter((f) => can(f) && !f.matches(ROW_CHECK));
    let first = fields[0];
    if (first?.type === "radio" && first.name) {
      first = fields.find((f) => f.type === "radio" && f.name === first.name && f.form === first.form && f.checked) ??
        first;
    }
    const el = to(wanted, stand);
    if (!el && first && inView(first, dialog)) to(first);
    // One marked `[autofocus]` below the fold of a long body: into view, inside the dialog only.
    const body = el?.closest(".modal__body, .sheet__body");
    if (!body) return;
    const box = body.getBoundingClientRect();
    const over = el.getBoundingClientRect().bottom - box.bottom;
    // The opening animation scales the dialog: its boxes are measured small, its scroll is not.
    if (over > 0) body.scrollTop += over * (body.offsetHeight / box.height) + el.offsetHeight;
  }

  /**
   * Is this click on an opener the browser's? A link that opens a dialog
   * keeps its page for a new tab or window (a modified click): true then.
   * A plain click opens the dialog and does not follow the link.
   */
  function follows(event, opener) {
    if (!opener.closest("a[href]")) return false;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return true;
    event.preventDefault();
    return false;
  }

  function open(dialog, opener) {
    if (!(dialog instanceof HTMLDialogElement)) return false;
    globalThis.uiMotion.cancelExit(dialog);
    const from = opener ?? document.activeElement;
    if (from instanceof HTMLElement && from !== document.body && !dialog.contains(from)) openers.set(dialog, from);
    // An opener that is itself out of view (a row of a sheet that has closed): back to where focus was.
    const was = document.activeElement;
    const chain = chainOf(openers.get(dialog));
    chains.set(dialog, was === document.body || dialog.contains(was) ? chain : [...chain, was]);
    if (!dialog.open) {
      globalThis.uiLive.prepare(dialog);
      dialog.removeAttribute("data-dialog-dirty");
      dialog.showModal();
      focusField(dialog);
      unstack(dialog);
      stack.push(dialog);
      globalThis.uiScrollLock.hold(dialog);
      emit(dialog, "open", { trigger: openers.get(dialog) ?? null });
    }
    return true;
  }

  const dirty = (dialog) => dialog.hasAttribute("data-dialog-dirty") || !!dialog.querySelector("form[data-dirty]");

  /** Ask before a guarded dialog with unsaved input closes: the page's ConfirmModal, else confirm(). */
  function confirmDiscard(dialog) {
    const words = (name, fallback) => dialog.getAttribute(name) || fallback;
    const question = words("data-label-guard-text", "What you entered here will be lost.");
    const ask = globalThis.uiConfirmModal?.ask;
    if (typeof ask !== "function") return Promise.resolve(globalThis.confirm(question));
    const focused = dialog.contains(document.activeElement) ? document.activeElement : dialog;
    return ask({
      question,
      title: words("data-label-guard-title", "Discard changes?"),
      label: words("data-label-guard-confirm", "Discard"),
      tone: "danger",
      opener: focused,
    });
  }

  function close(dialog, options = {}) {
    if (!(dialog instanceof HTMLDialogElement) || !dialog.open) return;
    if (globalThis.uiMotion.isExiting(dialog)) return;
    if (!options.force && dialog.hasAttribute("data-dialog-guard") && dirty(dialog)) {
      if (asking.has(dialog)) return;
      asking.add(dialog);
      confirmDiscard(dialog).then((yes) => {
        asking.delete(dialog);
        if (yes) close(dialog, { ...options, force: true });
      });
      return;
    }
    const done = () => {
      dialog.close();
      const opener = openers.get(dialog);
      openers.delete(dialog);
      globalThis.uiScrollLock.release(dialog);
      // A swap may have drawn the opener again meanwhile: the new one, by its id.
      const back = opener?.isConnected || !opener?.id ? opener : document.getElementById(opener.id);
      globalThis.uiFocus.to(back, ...(chains.get(dialog) ?? []));
      options.then?.();
    };
    globalThis.uiMotion.exit(dialog, done);
  }

  /** The backdrop or Escape: closes unless only the dialog's own buttons may. */
  function dismiss(dialog) {
    if (dialog.getAttribute("data-dialog-dismiss") === "button") return;
    close(dialog);
  }

  let downOnBackdrop = false;
  document.addEventListener("pointerdown", (event) => {
    downOnBackdrop = isManaged(event.target) && event.target.open;
  });
  document.addEventListener("click", (event) => {
    const pressed = downOnBackdrop;
    downOnBackdrop = false;
    if (pressed && isManaged(event.target) && event.target.open) dismiss(event.target);
  });

  // Escape is handled on its keydown, after every other listener (a
  // component that closed a list of its own has consumed the key by then):
  // preventing the keydown is what stops the browser's own close request,
  // which, unlike `cancel`, it cannot force through on a second press.
  // The microtask puts it last where the bundle is deferred too: the document
  // is parsed by then, `ready` calls at once, and layer.js comes after this file.
  globalThis.uiInit.ready(() =>
    queueMicrotask(() =>
      addEventListener("keydown", (event) => {
        if (event.key !== "Escape" || event.defaultPrevented || event.isComposing) return;
        const dialog = top();
        if (!dialog || !isManaged(dialog)) return;
        event.preventDefault();
        dismiss(dialog);
      })
    )
  );

  // A close request that came some other way (a phone's back gesture).
  // `cancel` does not bubble: capture.
  document.addEventListener("cancel", (event) => {
    if (!isManaged(event.target)) return;
    event.preventDefault();
    dismiss(event.target);
  }, true);

  // However it closed: off the stack, clean again, its forms reset if asked.
  // (`close` does not bubble — capture.)
  document.addEventListener("close", (event) => {
    const dialog = event.target;
    if (!(dialog instanceof HTMLDialogElement)) return;
    // Opened again before this event came (it is queued): still in use.
    if (!dialog.open) {
      unstack(dialog);
      globalThis.uiScrollLock.release(dialog);
    }
    dialog.removeAttribute("data-dialog-dirty");
    if (dialog.matches("[data-dialog-reset-on-close]")) {
      dialog.querySelectorAll("form").forEach((form) => form.reset());
    }
    if (isManaged(dialog)) emit(dialog, "close", {});
  }, true);

  // Unsaved input in a guarded dialog: the mark, and the fields behind it.
  const changed = new WeakMap();
  const mark = (event) => {
    const dialog = event.target.closest?.("dialog[data-dialog-guard]");
    if (!dialog?.open || !globalThis.uiUnsaved.counts(event)) return;
    if (!dialog.hasAttribute("data-dialog-dirty")) {
      changed.set(dialog, new Set());
      dialog.setAttribute("data-dialog-dirty", "");
    }
    changed.get(dialog)?.add(event.target);
  };
  document.addEventListener("input", mark);
  document.addEventListener("change", mark);
  // A submit that got this far passed validation (form.js stops an
  // invalid one in the capture phase); a reset puts the values back.
  const clean = (event) => {
    if (event.type === "reset" && event.defaultPrevented) return;
    event.target.closest?.("dialog[data-dialog-guard]")?.removeAttribute("data-dialog-dirty");
  };
  document.addEventListener("editor:saved", (event) => {
    const dialog = event.target.closest?.("dialog[data-dialog-guard]");
    const fields = dialog && changed.get(dialog);
    if (globalThis.uiUnsaved.stored(event, fields) && !fields.size) dialog.removeAttribute("data-dialog-dirty");
  });
  document.addEventListener("submit", clean);
  document.addEventListener("reset", clean);

  globalThis.uiDialog = {
    open,
    close,
    follows,
    top,
    manage: (selector, options = {}) => managed.push({ selector, name: options.name }),
  };
})();
