/*
 * ActionStrip: below 768px a strip shows one kebab ([data-action-strip-more])
 * instead of its icons; a click opens the sheet the strip names
 * (`data-action-strip`, default #action-sheet — ActionSheet) with the
 * strip's items as labelled rows: the sheet's heading becomes the strip's
 * aria-label, and each row is the sheet's <template data-action-sheet-item>
 * filled with the item's icon and label (danger items after a rule).
 *
 * A row picked in the sheet closes it and clicks the strip's own item, so a
 * confirmation (data-confirm), a rAPId swap, a POST form or a script hooked
 * on that item runs exactly as from the icon. Focus goes back to the kebab,
 * also after a confirmation the pick opened (its trigger, the hidden icon,
 * cannot take it).
 *
 * Without a sheet on the page the kebab shows the icons in place instead
 * (`.action-strip--expanded`) until the next outside click.
 */
(() => {
  const opened = new WeakMap(); // sheet → { strip, more }

  const itemsOf = (strip) => [...strip.querySelectorAll("[data-action-strip-item]")];

  function fill(sheet, strip) {
    const list = sheet.querySelector("[data-action-sheet-list]");
    const template = sheet.querySelector("template[data-action-sheet-item]");
    if (!list || !template) return false;
    list.replaceChildren();
    let ruled = false;
    itemsOf(strip).forEach((item, index) => {
      const danger = item.classList.contains("action-strip__item--danger");
      if (danger && !ruled && index > 0) {
        const sep = document.createElement("li");
        sep.className = "action-sheet__sep";
        sep.setAttribute("aria-hidden", "true");
        list.append(sep);
      }
      ruled ||= danger;
      const row = template.content.firstElementChild.cloneNode(true);
      const button = row.querySelector(".action-sheet__item");
      button.setAttribute("data-action-sheet-index", String(index));
      button.classList.toggle("action-sheet__item--danger", danger);
      const icon = item.querySelector("svg");
      if (icon) row.querySelector(".action-sheet__icon")?.append(icon.cloneNode(true));
      const label = item.querySelector("[data-action-strip-label]")?.textContent ?? item.textContent;
      row.querySelector(".action-sheet__label").textContent = label.trim();
      if (item.matches(":disabled, [aria-disabled='true']")) button.disabled = true;
      list.append(row);
    });
    const title = sheet.querySelector(".sheet__title");
    if (title) {
      title.textContent = strip.getAttribute("aria-label") || sheet.getAttribute("data-label-title") ||
        title.textContent;
    }
    return true;
  }

  function collapse(strip) {
    strip.classList.remove("action-strip--expanded");
  }

  document.addEventListener("click", (event) => {
    const more = event.target.closest?.("[data-action-strip-more]");
    if (more) {
      const strip = more.closest("[data-action-strip]");
      const sheet = globalThis.uiFind(strip?.getAttribute("data-action-strip") || "#action-sheet");
      if (strip && sheet instanceof HTMLDialogElement && globalThis.uiDialog && fill(sheet, strip)) {
        opened.set(sheet, { strip, more });
        globalThis.uiDialog.open(sheet, more);
        sheet.querySelector(".action-sheet__item")?.focus();
      } else if (strip) {
        strip.classList.toggle("action-strip--expanded");
      }
      return;
    }
    document.querySelectorAll(".action-strip--expanded").forEach((strip) => {
      if (!strip.contains(event.target)) collapse(strip);
    });

    const row = event.target.closest?.("[data-action-sheet-index]");
    if (!row) return;
    const sheet = row.closest("dialog[data-action-sheet]");
    const from = sheet && opened.get(sheet);
    if (!from) return;
    const item = itemsOf(from.strip)[Number(row.getAttribute("data-action-sheet-index"))];
    if (!item) return;
    // The sheet plays its exit while the item runs: a confirmation the
    // item opens stacks above it, and the sheet's own focus return to the
    // kebab cannot land while that dialog makes the page inert.
    globalThis.uiDialog?.close(sheet);
    item.click();
    // That dialog returns focus to its trigger, the hidden icon, which
    // cannot take it: send it to the kebab instead.
    const dialog = [...document.querySelectorAll("dialog[open]")].find((d) => d !== sheet);
    if (dialog) {
      dialog.addEventListener("close", () => {
        setTimeout(() => {
          const now = document.activeElement;
          if ((now === document.body || !now?.checkVisibility?.()) && from.more.isConnected) from.more.focus();
        });
      }, { once: true });
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    const strip = event.target.closest?.(".action-strip--expanded");
    if (strip) collapse(strip);
  });
})();
