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
 *
 * ActionStrip({ collapse }) — `[data-action-strip-collapse="click|hover"]`:
 * from 768px the same kebab is a toggle (`aria-expanded`, `aria-controls`
 * the items). Expanding adds `.is-open` + `.is-opening` (the CSS swipe
 * out), folding plays `.is-closing` through uiMotion.exit. A strip the
 * server rendered folded (start "collapsed") is a transient layer: one open
 * at a time, and Escape (uiLayer), a press outside, running one of its
 * actions or focus leaving it folds it again, focus back on the kebab when
 * it was inside. A strip rendered open (start "expanded") sits in its own
 * room and covers nothing, so only its kebab folds and unfolds it. A
 * keyboard (or script) press on the kebab moves focus to the first icon;
 * ←/→ (mirrored in RTL), Home and End walk the icons, Tab walks them too.
 * `"hover"` also expands on a fine pointer resting on the row or card
 * (nearest `[data-action-strip-scope]`, `tr` or `.card`) and folds what the
 * hover opened once the pointer has left for a moment; a click on the kebab
 * just after a hover opened it keeps it open. Below 768px the kebab opens
 * the sheet as for any strip (or, with no sheet, expands in place).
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

  /* ------------------------------------------------ collapse: the fold */
  const NARROW = matchMedia("(max-width: 767.98px)");
  const FINE = matchMedia("(hover: hover) and (pointer: fine)");
  const HOVER_OPEN = 150; // ms a mouse rests on the row or card before the icons come out
  const HOVER_CLOSE = 300; // ms of grace after it leaves
  const HOVER_PIN = 500; // a kebab click this soon after a hover opened it keeps it open
  // Short, shrinking gaps: the nearest icon first, the farthest at most
  // 48ms behind (with the 200ms slide the whole swipe stays under 250ms);
  // the fold plays back from the farthest, closer together.
  const IN = [0, 14, 26, 36, 44, 48];
  const OUT = [0, 8, 14, 18, 20];
  const HOST = "[data-action-strip-scope], tr, .card";

  const foldable = (strip) => strip?.hasAttribute?.("data-action-strip-collapse");
  const kebabOf = (strip) => strip.querySelector(":scope > [data-action-strip-more]");
  const panelOf = (strip) => strip.querySelector(":scope > .action-strip__items");
  const isOpen = (strip) => strip.classList.contains("is-open") && !strip.classList.contains("is-closing");
  // A strip the server rendered open sits in its own room: it is not a layer.
  const transient = (strip) => !strip.classList.contains("action-strip--start-expanded");
  const hostOf = (strip) => strip.parentElement?.closest(HOST) ?? strip;
  const moving = (strip) =>
    [...panelOf(strip)?.querySelectorAll(".action-strip__item, .action-strip__sep") ?? []].filter((el) =>
      el.closest(".action-strip") === strip
    );
  // Folding happens from 768px only; below it the kebab is the sheet's.
  const folds = () => !NARROW.matches;
  const hovered = new WeakMap(); // strip → when a hover opened it

  // Each moving part's place counted from the kebab, and its delays.
  function stagger(strip) {
    const parts = moving(strip);
    parts.forEach((el, i) => {
      const k = parts.length - 1 - i;
      el.style.setProperty("--action-strip-k", String(k));
      el.style.setProperty("--action-strip-in", `${IN[Math.min(k, IN.length - 1)]}ms`);
      el.style.setProperty("--action-strip-out", `${OUT[Math.min(i, OUT.length - 1)]}ms`);
    });
  }

  // The kebab says what it does at this width: below 768px it opens a dialog.
  function describe(strip) {
    const more = kebabOf(strip);
    if (!more) return;
    if (NARROW.matches) more.setAttribute("aria-haspopup", "dialog");
    else more.removeAttribute("aria-haspopup");
  }

  globalThis.uiInit("[data-action-strip-collapse]", (strip) => {
    stagger(strip);
    describe(strip);
  });
  NARROW.addEventListener?.("change", () => {
    document.querySelectorAll("[data-action-strip-collapse]").forEach((strip) => {
      describe(strip);
      if (NARROW.matches && transient(strip) && isOpen(strip)) fold(strip, false, true);
    });
  });

  /* A folded overlay grows from the kebab towards the row's start. When the
     icons need more room than there is before the edge of what clips the
     row (a table's scroll box, a card, the viewport), it is capped to that
     room and scrolls sideways, and data-more-left / data-more-right fade
     the edge that holds more (physical sides: the script knows which way
     it scrolled). Focus moving to a hidden icon scrolls it into view. */
  const CLIP = ".data-table__scroll, [data-dropdown-clip], .card";
  function edges(panel) {
    const max = panel.scrollWidth - panel.clientWidth;
    const x = Math.abs(panel.scrollLeft);
    const rtl = getComputedStyle(panel).direction === "rtl";
    const atStart = x <= 1;
    const atEnd = x >= max - 1;
    // In LTR the start is the left; in RTL scrolling runs the other way.
    panel.toggleAttribute("data-more-left", max > 1 && (rtl ? !atEnd : !atStart));
    panel.toggleAttribute("data-more-right", max > 1 && (rtl ? !atStart : !atEnd));
  }
  function fitPanel(strip, panel) {
    if (strip.classList.contains("action-strip--start-expanded")) return;
    panel.style.removeProperty("--action-strip-max");
    const rtl = getComputedStyle(strip).direction === "rtl";
    const box = strip.getBoundingClientRect();
    const clip = strip.parentElement?.closest(CLIP)?.getBoundingClientRect() ??
      { left: 0, right: document.documentElement.clientWidth };
    const gap = 8;
    const room = Math.floor(rtl ? clip.right - box.right - gap : box.left - clip.left - gap);
    if (room > 0 && panel.scrollWidth > room) panel.style.setProperty("--action-strip-max", `${Math.max(room, 96)}px`);
    edges(panel);
    if (!panel.hasAttribute("data-edges-ready")) {
      panel.setAttribute("data-edges-ready", "");
      panel.addEventListener("scroll", () => edges(panel), { passive: true });
    }
  }

  function unfold(strip, { focus = false, hover = false } = {}) {
    const more = kebabOf(strip);
    const panel = panelOf(strip);
    if (!more || !panel) return;
    if (!isOpen(strip)) {
      // Only one transient strip out at a time.
      document.querySelectorAll("[data-action-strip-collapse].is-open:not(.is-closing)").forEach((other) => {
        if (other !== strip && transient(other)) fold(other, false);
      });
      globalThis.uiMotion?.cancelExit(strip);
      strip.classList.remove("is-closing");
      strip.classList.add("is-open", "is-opening");
      more.setAttribute("aria-expanded", "true");
      if (transient(strip)) {
        globalThis.uiLayer?.open(panel, { close: () => fold(strip, false), trigger: more, inside: [strip] });
        fitPanel(strip, panel);
      }
    }
    if (hover) hovered.set(strip, performance.now());
    else hovered.delete(strip);
    if (focus) {
      moving(strip).find((el) => el.matches(".action-strip__item:not(:disabled)"))?.focus({ preventScroll: true });
    }
  }

  /** Fold the icons back; focus returns to the kebab when it was on one of them. */
  function fold(strip, refocus = true, now = false) {
    if (!strip.classList.contains("is-open") || strip.classList.contains("is-closing")) return;
    const more = kebabOf(strip);
    const panel = panelOf(strip);
    if (panel) globalThis.uiLayer?.closed(panel);
    hovered.delete(strip);
    more?.setAttribute("aria-expanded", "false");
    const inside = panel?.contains(document.activeElement);
    strip.classList.remove("is-opening");
    const done = () => strip.classList.remove("is-open");
    if (now || !globalThis.uiMotion) done();
    else globalThis.uiMotion.exit(strip, done);
    if (refocus && inside && more?.isConnected) more.focus({ preventScroll: true });
  }

  document.addEventListener("click", (event) => {
    const more = event.target.closest?.("[data-action-strip-more]");
    const strip = more?.closest("[data-action-strip-collapse]");
    if (!strip || !folds()) return;
    const at = hovered.get(strip);
    if (isOpen(strip)) {
      // A hover has just opened it and the click means the same thing: keep it.
      if (at !== undefined && performance.now() - at <= HOVER_PIN) {
        hovered.delete(strip);
        return;
      }
      fold(strip);
      return;
    }
    // From the keyboard (or a script, e.g. a right-click on the row) focus
    // goes to the first icon; a pointer leaves it on the kebab.
    unfold(strip, { focus: event.detail === 0 });
  });

  // Running one of its actions folds a transient strip (after the action's
  // own handlers: a confirmation stops the click before it gets here, and
  // its OK replays it).
  document.addEventListener("click", (event) => {
    const item = event.target.closest?.("[data-action-strip-item]");
    const strip = item?.closest("[data-action-strip-collapse]");
    if (!strip || !transient(strip) || !isOpen(strip)) return;
    // A dialog the action opened takes focus; otherwise the kebab gets it back.
    const dialog = document.querySelector("dialog:modal");
    fold(strip, !dialog);
  });

  // Focus leaving the strip for something else folds it.
  document.addEventListener("focusout", (event) => {
    const strip = event.target.closest?.("[data-action-strip-collapse]");
    if (!strip || !transient(strip) || !isOpen(strip)) return;
    const next = event.relatedTarget;
    if (next && !strip.contains(next)) fold(strip, false);
  });

  // ←/→ (mirrored in RTL), Home and End walk the icons.
  document.addEventListener("keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key) || event.defaultPrevented) return;
    const item = event.target.closest?.("[data-action-strip-item]");
    const strip = item?.closest("[data-action-strip-collapse]");
    if (!strip || !isOpen(strip) || !folds()) return;
    const list = moving(strip).filter((el) => el.matches(".action-strip__item:not(:disabled)"));
    const i = list.indexOf(item);
    const rtl = getComputedStyle(strip).direction === "rtl";
    const step = event.key === "ArrowRight" ? (rtl ? -1 : 1) : event.key === "ArrowLeft" ? (rtl ? 1 : -1) : 0;
    const next = event.key === "Home"
      ? list[0]
      : event.key === "End"
      ? list[list.length - 1]
      : list[(i + step + list.length) % list.length];
    if (!next) return;
    event.preventDefault();
    next.focus();
  });

  /* ---------------------------------------------- collapse: "hover" */
  const timers = new WeakMap(); // host → { open, close }
  const hoverStrips = (host) =>
    [...host.querySelectorAll('[data-action-strip-collapse="hover"]')].filter((strip) =>
      hostOf(strip) === host && kebabOf(strip)?.getClientRects().length
    );

  document.addEventListener("pointerover", (event) => {
    if (event.pointerType !== "mouse" || !FINE.matches || NARROW.matches) return;
    const host = event.target.closest?.(HOST);
    if (!host || host.contains(event.relatedTarget)) return;
    const strips = hoverStrips(host);
    if (!strips.length) return;
    const t = timers.get(host) ?? {};
    clearTimeout(t.close); // back inside before the grace ran out
    clearTimeout(t.open);
    t.open = setTimeout(() => {
      strips.forEach((strip) => {
        if (strip.isConnected && !isOpen(strip)) unfold(strip, { hover: true });
      });
    }, HOVER_OPEN);
    timers.set(host, t);
  });

  document.addEventListener("pointerout", (event) => {
    if (event.pointerType !== "mouse") return;
    const host = event.target.closest?.(HOST);
    if (!host || host.contains(event.relatedTarget)) return;
    const t = timers.get(host);
    if (!t) return;
    clearTimeout(t.open);
    t.close = setTimeout(() => {
      hoverStrips(host).forEach((strip) => {
        // Only what a hover opened, and never with focus inside it.
        if (hovered.has(strip) && !strip.contains(document.activeElement)) fold(strip, false);
      });
    }, HOVER_CLOSE);
  });

  document.addEventListener("click", (event) => {
    const more = event.target.closest?.("[data-action-strip-more]");
    if (more) {
      const strip = more.closest("[data-action-strip]");
      if (foldable(strip) && folds()) return; // the fold's own handler above
      const sheet = globalThis.uiFind(strip?.getAttribute("data-action-strip") || "#action-sheet");
      if (strip && sheet instanceof HTMLDialogElement && globalThis.uiDialog && fill(sheet, strip)) {
        opened.set(sheet, { strip, more });
        globalThis.uiDialog.open(sheet, more);
        sheet.querySelector(".action-sheet__item:not(:disabled)")?.focus();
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
