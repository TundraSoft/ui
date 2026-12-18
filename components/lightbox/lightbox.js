/*
 * Lightbox: a click on `[data-lightbox="#id"]` opens that dialog at
 * `data-lightbox-index` (the click is intercepted, so the link's href is
 * the no-script path). The dialog's `data-lightbox-items` JSON holds the
 * images; prev/next, Left/Right, a horizontal swipe and the dots move
 * between them with a short fade on the image. Escape, the backdrop, the
 * exit and focus going back to what opened it are shared/js/dialog.js
 * (uiDialog).
 * A swipe the browser takes over (pointercancel: it scrolled or zoomed
 * instead) moves nothing. While the page is pinch-zoomed a sideways drag
 * pans the zoomed photo instead (`lightbox--zoomed` gives the figure its
 * horizontal panning back) and changes no image. The counter is worded by the dialog's
 * `data-label-counter` (`{n}` of `{total}`; Lightbox({ labels })). Each
 * step is announced in `[data-lightbox-status]` (`data-label-announce`,
 * with `{alt}`); the figure carries `data-loading` until the new image
 * loads and `data-error` (showing `[data-lightbox-error]`) if it fails.
 */
(() => {
  const indices = new WeakMap();
  const { close } = globalThis.uiDialog;
  globalThis.uiDialog.manage("dialog[data-lightbox-dialog]");

  const itemsOf = (dialog) => {
    try {
      return JSON.parse(dialog.getAttribute("data-lightbox-items") || "[]");
    } catch {
      return [];
    }
  };

  function show(dialog, index, { fade = true } = {}) {
    const items = itemsOf(dialog);
    if (!items.length) return;
    const i = ((index % items.length) + items.length) % items.length;
    indices.set(dialog, i);
    const item = items[i];
    const img = dialog.querySelector("[data-lightbox-image]");
    const caption = dialog.querySelector("[data-lightbox-caption]");
    const counter = dialog.querySelector("[data-lightbox-counter]");
    const figure = dialog.querySelector("[data-lightbox-figure]");
    const error = dialog.querySelector("[data-lightbox-error]");
    if (img) {
      img.classList.remove("is-entering");
      // srcset first: with one still set, a new src alone would not change the picture.
      if (item.srcset) {
        img.srcset = item.srcset;
        img.sizes = item.sizes || "100vw";
      } else {
        img.removeAttribute("srcset");
        img.removeAttribute("sizes");
      }
      if (img.getAttribute("src") !== item.src) img.src = item.src;
      img.alt = item.alt || "";
      if (error) error.hidden = true;
      figure?.removeAttribute("data-error");
      // Veiled until it has loaded: the old picture never sits under the
      // new caption on a slow network.
      if (!img.complete || img.naturalWidth === 0) figure?.setAttribute("data-loading", "");
      else figure?.removeAttribute("data-loading");
      if (fade) {
        // Restart the fade for the new picture.
        void img.offsetWidth;
        img.classList.add("is-entering");
      }
    }
    if (caption) {
      // `captionHtml` is markup the server rendered and escaped (a caption
      // passed as Html); a plain caption is text and stays text.
      if (item.captionHtml) {
        const parsed = new DOMParser().parseFromString(item.captionHtml, "text/html");
        caption.replaceChildren(...parsed.body.childNodes);
      } else caption.textContent = item.caption || "";
    }
    if (counter) {
      const text = dialog.getAttribute("data-label-counter") || "{n} / {total}";
      counter.textContent = text.replace("{n}", String(i + 1)).replace("{total}", String(items.length));
    }
    // A step is announced (opening is not: the dialog's name and focus say enough).
    const status = dialog.querySelector("[data-lightbox-status]");
    if (status && fade) {
      const text = dialog.getAttribute("data-label-announce") || "Image {n} of {total}: {alt}";
      status.textContent = text.replace("{n}", String(i + 1)).replace("{total}", String(items.length))
        .replace("{alt}", () => item.alt || "");
    }
    const prev = dialog.querySelector("[data-lightbox-prev]");
    const next = dialog.querySelector("[data-lightbox-next]");
    if (prev) prev.hidden = items.length < 2;
    if (next) next.hidden = items.length < 2;
  }

  function open(dialog, index, opener) {
    if (!(dialog instanceof HTMLDialogElement) || typeof dialog.showModal !== "function") return false;
    show(dialog, index, { fade: false });
    globalThis.uiDialog.open(dialog, opener);
    dialog.classList.toggle("lightbox--zoomed", zoomed());
    dialog.querySelector("[data-lightbox-close]")?.focus();
    return true;
  }

  const step = (dialog, delta) => show(dialog, (indices.get(dialog) ?? 0) + delta);

  // load / error do not bubble: listen in the capture phase.
  document.addEventListener("load", (event) => {
    const img = event.target;
    if (!img?.matches?.("[data-lightbox-image]")) return;
    img.closest("[data-lightbox-figure]")?.removeAttribute("data-loading");
  }, true);
  document.addEventListener("error", (event) => {
    const img = event.target;
    if (!img?.matches?.("[data-lightbox-image]")) return;
    const figure = img.closest("[data-lightbox-figure]");
    figure?.removeAttribute("data-loading");
    figure?.setAttribute("data-error", "");
    const error = figure?.querySelector("[data-lightbox-error]");
    if (error) error.hidden = false;
  }, true);

  let swipe = null;

  const viewport = globalThis.visualViewport;
  const zoomed = () => !!viewport && viewport.scale > 1.01;
  const markZoom = () => {
    document.querySelectorAll("dialog[data-lightbox-dialog][open]").forEach((dialog) => {
      dialog.classList.toggle("lightbox--zoomed", zoomed());
    });
  };
  viewport?.addEventListener("resize", markZoom);

  document.addEventListener("pointerdown", (event) => {
    const dialog = event.target.closest?.("[data-lightbox-dialog]");
    swipe = dialog && event.pointerType === "touch" && !zoomed()
      ? { x: event.clientX, y: event.clientY, dialog }
      : null;
  });
  document.addEventListener("pointercancel", () => {
    swipe = null;
  });

  document.addEventListener("pointerup", (event) => {
    if (!swipe) return;
    const dx = event.clientX - swipe.x;
    const dy = event.clientY - swipe.y;
    const { dialog } = swipe;
    swipe = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      const rtl = getComputedStyle(dialog).direction === "rtl";
      step(dialog, (dx < 0) !== rtl ? 1 : -1);
    }
  });

  document.addEventListener("click", (event) => {
    const trigger = event.target.closest?.("[data-lightbox]");
    if (trigger) {
      const dialog = globalThis.uiFind(trigger.getAttribute("data-lightbox"));
      if (dialog && open(dialog, Number(trigger.getAttribute("data-lightbox-index")) || 0, trigger)) {
        event.preventDefault();
      }
      return;
    }
    const dialog = event.target.closest?.("[data-lightbox-dialog]");
    if (!dialog) return;
    if (event.target.closest("[data-lightbox-close]")) close(dialog);
    else if (event.target.closest("[data-lightbox-prev]")) step(dialog, -1);
    else if (event.target.closest("[data-lightbox-next]")) step(dialog, 1);
  });

  document.addEventListener("keydown", (event) => {
    const dialog = event.target.closest?.("[data-lightbox-dialog]");
    if (!dialog || !dialog.open) return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      const rtl = getComputedStyle(dialog).direction === "rtl";
      step(dialog, (event.key === "ArrowRight") !== rtl ? 1 : -1);
    }
  });
})();
