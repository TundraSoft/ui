/*
 * Sheet: [data-sheet-open="#id"] opens a native <dialog class="sheet">
 * with showModal() (focus trap + ::backdrop for free) and
 * [data-sheet-close] closes it. The backdrop, Escape, the slide out
 * (sheet.css `.is-closing`) and focus going back to the opener are
 * shared/js/dialog.js (uiDialog).
 *
 * dialog[data-sheet-autoopen] (Sheet({ open })) opens on load and when a
 * swap brings it in, once per element.
 */
(() => {
  const { open, close, manage } = globalThis.uiDialog;
  manage("dialog[data-sheet]");

  document.addEventListener("click", (event) => {
    const opener = event.target.closest?.("[data-sheet-open]");
    if (opener) {
      const dialog = globalThis.uiFind(opener.getAttribute("data-sheet-open"));
      if (dialog?.matches("dialog[data-sheet]")) open(dialog, opener);
      return;
    }
    const closer = event.target.closest?.("[data-sheet-close]");
    if (closer) close(closer.closest("dialog[data-sheet]"));
  });

  globalThis.uiInit("dialog[data-sheet][data-sheet-autoopen]", (dialog) => {
    if (dialog.open || dialog.hasAttribute("data-sheet-autoopened")) return;
    dialog.setAttribute("data-sheet-autoopened", "");
    open(dialog);
  });
})();
