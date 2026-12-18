/*
 * Card (components/card): the three opt-in behaviours of `Card`.
 *
 * - `[data-card-menu]` (`Card({ menu })`): a right-click on the card, or
 *   Shift+F10 / the context-menu key while focus is inside it, opens the
 *   card's own ⋮ menu — the shown `[data-row-actions]` kebab (or, for an
 *   icon strip on a phone, its `[data-action-strip-more]`), clicked, so the
 *   Dropdown opens with focus on its first item exactly as from the
 *   keyboard. One menu, as an Explorer row has. A collapsible icon strip
 *   (`menu.collapse`) folded behind its ⋮ expands, focus on its first
 *   icon; one already expanded takes focus. Text fields keep the
 *   browser's own menu, and so does a card whose actions are all on show
 *   (icons from 768px): there is nothing hidden to open.
 * - `[data-card-select]` (`Card({ select })`): ticking the box marks its
 *   card `.card--selected` (the stylesheet also does it with `:has()`).
 * - `CardEdit` / `Card({ edit })`: when a swap brings in an edit form
 *   (`form[data-card-editing]`), focus moves to its first field (the first
 *   invalid one when the server sent it back with errors); when the card
 *   comes back after Save or Cancel, focus returns to its Edit button.
 *   Escape inside the form follows Cancel, unless something inside the
 *   form took the key first or holds a list open.
 * - `Card({ interactive })` on a `<div>` renders `role="button"` +
 *   `tabindex="0"`: Enter presses it on keydown and Space on keyup (the
 *   keydown's scroll prevented), the way a real button behaves, so the
 *   click handler or `data-action` on the card runs for the keyboard too.
 *   A key from a control inside the card is that control's.
 */
(() => {
  const FIELD = "input, textarea, select, [contenteditable]:not([contenteditable='false'])";

  /** The card whose menu a right-click or Shift+F10 at `target` opens. */
  function cardOf(target) {
    if (!(target instanceof Element)) return null;
    // Inside the open menu itself, the key belongs to the menu.
    if (target.closest("[data-row-actions-menu], .dropdown__panel")) return null;
    return target.closest("[data-card-menu]");
  }

  function openMenu(card) {
    const trigger = [...card.querySelectorAll("[data-row-actions], [data-action-strip-more]")]
      .find((el) => el.closest("[data-card-menu]") === card && el.getClientRects().length > 0);
    if (!trigger) return false;
    if (trigger.getAttribute("aria-expanded") === "true") {
      // A Dropdown's panel, or a collapsible icon strip's items (aria-controls).
      const controls = trigger.getAttribute("aria-controls");
      const panel = globalThis.uiFind(trigger.getAttribute("data-row-actions") ?? (controls ? `#${controls}` : ""));
      (panel?.querySelector("a[href], button:not(:disabled)") ?? trigger).focus();
    } else {
      trigger.click();
    }
    return true;
  }

  document.addEventListener("contextmenu", (event) => {
    if (event.target.closest?.(FIELD)) return;
    const card = cardOf(event.target);
    if (card && openMenu(card)) event.preventDefault();
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "ContextMenu" && !(event.key === "F10" && event.shiftKey)) return;
    if (event.defaultPrevented || event.target.closest?.(FIELD)) return;
    const card = cardOf(event.target);
    if (card && openMenu(card)) event.preventDefault();
  });

  /* ------------------------------------------------------- interactive */
  /** The `role="button"` card a key on `target` presses: the card itself, never a control inside it. */
  const pressable = (target) =>
    target instanceof Element && target.matches(".card[role='button']") && !target.matches("[aria-disabled='true']")
      ? target
      : null;
  /** The card a Space went down on, pressed when it comes back up there. */
  let spaceDown = null;

  document.addEventListener("keydown", (event) => {
    const card = pressable(event.target);
    if (!card || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "Enter") {
      event.preventDefault();
      if (!event.repeat) card.click();
    } else if (event.key === " " || event.key === "Spacebar") {
      event.preventDefault();
      spaceDown = card;
    }
  });

  document.addEventListener("keyup", (event) => {
    if (event.key !== " " && event.key !== "Spacebar") return;
    const card = spaceDown;
    spaceDown = null;
    if (card && pressable(event.target) === card) {
      event.preventDefault();
      card.click();
    }
  });

  /* ------------------------------------------------------------ select */
  const mark = (box) => box.closest(".card")?.classList.toggle("card--selected", box.checked);
  document.addEventListener("change", (event) => {
    if (event.target.matches?.("[data-card-select]")) mark(event.target);
  });
  // A box the browser restored (back / forward) or the server rendered.
  globalThis.uiInit("[data-card-select]", mark);

  /* -------------------------------------------------------------- edit */
  /** Ids of edit forms on their way back to a card (Save or Cancel pressed). */
  const returning = new Set();

  document.addEventListener("click", (event) => {
    const cancel = event.target.closest?.("[data-card-edit-cancel]");
    const form = cancel?.closest("form[data-card-editing]");
    if (form?.id) returning.add(form.id);
  }, true);

  document.addEventListener("submit", (event) => {
    const form = event.target;
    if (form instanceof HTMLFormElement && form.matches("[data-card-editing]") && form.id) returning.add(form.id);
  }, true);

  const shown = (el) => (el.checkVisibility ? el.checkVisibility() : el.getClientRects().length > 0);

  function firstField(form) {
    const invalid = [...form.querySelectorAll("[aria-invalid='true']")].find(shown);
    if (invalid) return invalid;
    const fields = form.querySelectorAll(
      "input:not([type='hidden']):not(:disabled), textarea:not(:disabled), select:not(:disabled), " +
        "button[role='combobox'], [contenteditable='true']",
    );
    return [...fields].find(shown) ?? null;
  }

  document.addEventListener("rapid:swapped", (event) => {
    const node = event.target;
    if (!(node instanceof Element)) return;
    if (node.matches("form[data-card-editing]")) {
      returning.delete(node.id);
      firstField(node)?.focus({ preventScroll: true });
      return;
    }
    if (node.id && returning.has(node.id)) {
      returning.delete(node.id);
      node.querySelector("[data-card-edit]")?.focus({ preventScroll: true });
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || event.defaultPrevented) return;
    const form = event.target.closest?.("form[data-card-editing]");
    if (!form || form.querySelector("[aria-expanded='true']")) return;
    const cancel = form.querySelector("[data-card-edit-cancel]");
    if (!cancel) return;
    event.preventDefault();
    cancel.click();
  });
})();
