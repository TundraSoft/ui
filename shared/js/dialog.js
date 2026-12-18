/*
 * What every native <dialog> in the kit shares (Modal, Sheet, Lightbox).
 *
 *   uiDialog.open(dialog, opener?)  shows it modal (a pending exit is
 *                                   cancelled, so asking again mid-exit
 *                                   keeps it) and remembers what opened it
 *                                   (`opener`, else the focused element)
 *   uiDialog.close(dialog, { force })
 *                                   plays its exit (uiMotion.exit: the
 *                                   component's `.is-closing` rule), closes
 *                                   it, and returns focus to the opener. A
 *                                   guarded dialog holding unsaved input
 *                                   asks first (below); `force` skips that.
 *   uiDialog.manage(selector, { name })
 *                                   for every dialog matching `selector`:
 *                                   a click on the backdrop closes it — only
 *                                   when the press began on the backdrop too,
 *                                   so dragging a selection out of a field
 *                                   does not slam it shut — and Escape goes
 *                                   through close() so the exit plays. With
 *                                   `name`, `<name>:open` (detail.opener) and
 *                                   `<name>:close` bubble from the dialog.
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
 *                                   submit or a reset clears the mark, and a
 *                                   `form[data-dirty]` inside counts too.
 *   data-dialog-reset-on-close /    the forms inside are reset whenever it
 *   data-modal-reset-on-close       closes, however it closed.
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
 */
(() => {
  const openers = new WeakMap();
  const managed = [];
  const stack = [];
  const asking = new WeakSet();

  const entry = (el) => el instanceof HTMLDialogElement ? managed.find((m) => el.matches(m.selector)) : undefined;
  const isManaged = (el) => !!entry(el);
  const isModal = (dialog) => {
    try {
      return dialog.matches(":modal");
    } catch {
      return dialog.open;
    }
  };

  function top() {
    for (let i = stack.length - 1; i >= 0; i--) {
      const dialog = stack[i];
      if (dialog.isConnected && dialog.open && isModal(dialog)) return dialog;
    }
    let last = null;
    try {
      document.querySelectorAll("dialog:modal").forEach((d) => (last = d));
    } catch { /* no :modal: only the dialogs opened here are known */ }
    return last;
  }

  function emit(dialog, what, detail) {
    const name = entry(dialog)?.name;
    if (name) dialog.dispatchEvent(new CustomEvent(`${name}:${what}`, { bubbles: true, detail }));
  }

  function open(dialog, opener) {
    if (!(dialog instanceof HTMLDialogElement) || typeof dialog.showModal !== "function") return false;
    globalThis.uiMotion?.cancelExit(dialog);
    const from = opener ?? document.activeElement;
    if (from instanceof HTMLElement && from !== document.body && !dialog.contains(from)) openers.set(dialog, from);
    if (!dialog.open) {
      globalThis.uiLive?.prepare(dialog);
      dialog.removeAttribute("data-dialog-dirty");
      dialog.showModal();
      const at = stack.indexOf(dialog);
      if (at >= 0) stack.splice(at, 1);
      stack.push(dialog);
      emit(dialog, "open", { opener: openers.get(dialog) ?? null });
    }
    return true;
  }

  const dirty = (dialog) => dialog.hasAttribute("data-dialog-dirty") || !!dialog.querySelector("form[data-dirty]");

  /** Ask before a guarded dialog with unsaved input closes: the page's ConfirmModal, else confirm(). */
  function confirmDiscard(dialog) {
    const words = (name, fallback) => dialog.getAttribute(name) || fallback;
    const question = words("data-label-guard-text", "What you entered will be lost.");
    const ask = globalThis.uiConfirm?.ask;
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
    if (globalThis.uiMotion?.isExiting(dialog)) return;
    if (!options.force && dialog.hasAttribute("data-dialog-guard") && dirty(dialog)) {
      if (asking.has(dialog)) return;
      asking.add(dialog);
      confirmDiscard(dialog).then((yes) => {
        asking.delete(dialog);
        if (yes) close(dialog, { force: true });
      });
      return;
    }
    const done = () => {
      dialog.close();
      const opener = openers.get(dialog);
      openers.delete(dialog);
      if (opener?.isConnected) opener.focus();
    };
    if (globalThis.uiMotion) globalThis.uiMotion.exit(dialog, done);
    else done();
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
  globalThis.uiInit?.ready(() => {
    addEventListener("keydown", (event) => {
      if (event.key !== "Escape" || event.defaultPrevented || event.isComposing) return;
      const dialog = top();
      if (!dialog || !isManaged(dialog)) return;
      event.preventDefault();
      dismiss(dialog);
    });
  });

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
    const at = stack.indexOf(dialog);
    if (at >= 0) stack.splice(at, 1);
    dialog.removeAttribute("data-dialog-dirty");
    if (dialog.matches("[data-dialog-reset-on-close], [data-modal-reset-on-close]")) {
      dialog.querySelectorAll("form").forEach((form) => form.reset());
    }
    if (isManaged(dialog)) emit(dialog, "close", {});
  }, true);

  // Unsaved input in a guarded dialog.
  const mark = (event) => {
    const dialog = event.target.closest?.("dialog[data-dialog-guard]");
    if (dialog?.open && !event.target.closest("[data-ui-dialog-announcer]")) {
      dialog.setAttribute("data-dialog-dirty", "");
    }
  };
  document.addEventListener("input", mark);
  document.addEventListener("change", mark);
  // A submit that got this far passed validation (form.js stops an
  // invalid one in the capture phase); a reset puts the values back.
  const clean = (event) => event.target.closest?.("dialog[data-dialog-guard]")?.removeAttribute("data-dialog-dirty");
  document.addEventListener("submit", clean);
  document.addEventListener("reset", clean);

  globalThis.uiDialog = {
    open,
    close,
    top,
    manage: (selector, options = {}) => managed.push({ selector, name: options.name }),
  };
})();
