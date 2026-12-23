/*
 * A print button: a click on `[data-print-page]` opens the browser's print
 * dialog (`window.print()`) — an invoice, a receipt, a report. On a link
 * the navigation is cancelled. Render the control `js-only` (a page
 * without the script has nothing to run it with): `Button({ label:
 * "Print", attrs: { "data-print-page": "", class: "js-only" } })`.
 * The trigger itself is left off paper (styles/print.css).
 *
 * Not to be confused with `data-print="hide"`, the print stylesheet's hook
 * for leaving anything else off paper; the two never meet.
 */
(() => {
  document.addEventListener("click", (event) => {
    const trigger = event.target?.closest?.("[data-print-page]");
    if (!trigger || trigger.matches(":disabled, [aria-disabled='true']")) return;
    event.preventDefault();
    globalThis.print();
  });
})();
