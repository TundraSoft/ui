/*
 * Lightbox: a click on `[data-lightbox="#id"]` opens that dialog at
 * `data-lightbox-index` (the click is intercepted, so the link's href is
 * the no-script path). The dialog's `data-lightbox-items` JSON holds the
 * images; prev/next, Left/Right, Home/End and a horizontal swipe move
 * between them with a short fade on the image. Escape, the backdrop, the
 * exit and focus going back to what opened it are shared/js/dialog.js
 * (uiDialog), which also fires `lightbox:open` / `lightbox:close`.
 * A swipe the browser takes over (pointercancel: it scrolled or zoomed
 * instead) moves nothing. While the page is pinch-zoomed a sideways drag
 * pans the zoomed photo instead (`lightbox--zoomed` gives the figure its
 * horizontal panning back) and changes no image. The counter is worded by the dialog's
 * `data-label-counter` (`{n}` of `{total}`; Lightbox({ labels })) and is not
 * shown for a single image. Each step is announced (`uiLive`, in the words
 * of `data-label-announce`, with `{alt}`); the figure carries `data-loading` until the new image
 * loads and `data-error` (showing `[data-lightbox-error]`) if it fails.
 */
(() => {
  const indices = new WeakMap();
  const { close } = globalThis.uiDialog;
  globalThis.uiDialog.manage("dialog[data-lightbox-dialog]", { name: "lightbox" });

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
    const words = (name, fallback) =>
      globalThis.uiFormat.fill(dialog.getAttribute(name) || fallback, {
        n: i + 1,
        total: items.length,
        alt: item.alt || "",
      });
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
      counter.textContent = words("data-label-counter", "{n} / {total}");
      counter.hidden = items.length < 2;
    }
    // A step is announced (opening is not: the dialog's name and focus say enough).
    if (fade) globalThis.uiLive.announce(words("data-label-announce", "Image {n} of {total}: {alt}"));
    dialog.querySelectorAll("[data-lightbox-prev], [data-lightbox-next]").forEach((button) => {
      button.hidden = items.length < 2;
    });
  }

  function open(dialog, index, opener) {
    if (!(dialog instanceof HTMLDialogElement)) return false;
    show(dialog, index, { fade: false });
    globalThis.uiDialog.open(dialog, opener);
    dialog.classList.toggle("lightbox--zoomed", zoomed());
    dialog.querySelector("[data-lightbox-close]")?.focus();
    return true;
  }

  const step = (dialog, delta) => show(dialog, (indices.get(dialog) ?? 0) + delta);
  /** One image on, in reading order: the next one sits to the left in a right-to-left page. */
  const turn = (dialog, rightwards) =>
    step(dialog, rightwards !== (getComputedStyle(dialog).direction === "rtl") ? 1 : -1);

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
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) turn(dialog, dx < 0);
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
    const total = itemsOf(dialog).length;
    if (total < 2) return;
    const edge = globalThis.uiKeys.edge(event);
    const by = globalThis.uiKeys.step(event, { within: dialog });
    if (!edge && !by) return;
    event.preventDefault();
    if (by) step(dialog, by);
    else show(dialog, edge === "first" ? 0 : total - 1);
  });
})();
