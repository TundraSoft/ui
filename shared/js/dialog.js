/*
 * What every native <dialog> in the kit shares (Modal, Sheet, Lightbox).
 *
 *   uiDialog.open(dialog, opener?)  shows it modal (a pending exit is
 *                                   cancelled, so asking again mid-exit
 *                                   keeps it) and remembers what opened it
 *                                   (`opener`, else the focused element)
 *   uiDialog.close(dialog)          plays its exit (uiMotion.exit: the
 *                                   component's `.is-closing` rule), closes
 *                                   it, and returns focus to the opener
 *   uiDialog.manage(selector)       for every dialog matching `selector`:
 *                                   a click on the backdrop closes it — only
 *                                   when the press began on the backdrop too,
 *                                   so dragging a selection out of a field
 *                                   does not slam it shut — and Escape (the
 *                                   dialog's own `cancel`, which would close
 *                                   it at once) goes through close() so the
 *                                   exit plays.
 *
 * A component keeps its own triggers (data-modal-open, data-sheet-open,
 * data-lightbox) and calls these.
 */
(() => {
  const openers = new WeakMap();
  const managed = [];
  const isManaged = (el) => el instanceof HTMLDialogElement && managed.some((selector) => el.matches(selector));

  function open(dialog, opener) {
    if (!(dialog instanceof HTMLDialogElement) || typeof dialog.showModal !== "function") return false;
    globalThis.uiMotion?.cancelExit(dialog);
    const from = opener ?? document.activeElement;
    if (from instanceof HTMLElement && from !== document.body && !dialog.contains(from)) openers.set(dialog, from);
    if (!dialog.open) dialog.showModal();
    return true;
  }

  function close(dialog) {
    if (!(dialog instanceof HTMLDialogElement) || !dialog.open) return;
    const done = () => {
      dialog.close();
      const opener = openers.get(dialog);
      openers.delete(dialog);
      if (opener?.isConnected) opener.focus();
    };
    if (globalThis.uiMotion) globalThis.uiMotion.exit(dialog, done);
    else done();
  }

  let downOnBackdrop = false;
  document.addEventListener("pointerdown", (event) => {
    downOnBackdrop = isManaged(event.target) && event.target.open;
  });
  document.addEventListener("click", (event) => {
    const pressed = downOnBackdrop;
    downOnBackdrop = false;
    if (pressed && isManaged(event.target) && event.target.open) close(event.target);
  });

  // `cancel` does not bubble: capture.
  document.addEventListener("cancel", (event) => {
    if (!isManaged(event.target)) return;
    event.preventDefault();
    close(event.target);
  }, true);

  globalThis.uiDialog = {
    open,
    close,
    manage: (selector) => managed.push(selector),
  };
})();
