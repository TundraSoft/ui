/*
 * Collapsible: a native <details class="collapsible"> — its <summary>
 * opens and closes it with no script, and an accordion's rows share a
 * `name`, which modern browsers make exclusive natively. This script
 * adds the motion: a summary click is taken over so the panel's grid row
 * animates 0fr → 1fr (collapsible.css — no measuring) and `open` comes
 * off only once a closing row has finished. To animate the row an
 * accordion closes too, the script moves each row's `name` into
 * `data-collapsible-name` and keeps the group exclusive itself (also when
 * the browser opens a row on its own: find-in-page, a fragment inside it).
 *
 * A row is a deep-link target: when the address hash names a row's id (or
 * anything inside one), the row — and every row around it — opens, the
 * rest of its accordion closes, and a target that was hidden is scrolled
 * into view (under scroll-padding-top). On arrival this runs as the script
 * loads and again at DOMContentLoaded, with no transition, so the page
 * paints already open; hashchange and a click on a link to the current
 * hash do the same. Without the script the anchor still lands on the row.
 */
(() => {
  const ROW = "details.collapsible";

  const { uiDetails } = globalThis; // shared/js/details.js: a row opened or closed at once

  const panelOf = (row) => row.querySelector(":scope > .collapsible__panel");

  /** Moves native exclusivity into the script, so a closing row can animate. */
  function adopt() {
    document.querySelectorAll(`${ROW}[name]`).forEach((row) => {
      row.setAttribute("data-collapsible-name", row.getAttribute("name"));
      row.removeAttribute("name");
    });
  }

  function setOpen(row, on) {
    const panel = panelOf(row);
    if (!panel) {
      row.open = on;
      return;
    }
    row.classList.toggle("is-closing", !on);
    if (on) row.open = true;
    panel.classList.add("is-collapsed", "is-animating");
    if (on) {
      // Start from 0fr, then let the transition carry it to 1fr.
      void panel.offsetHeight;
      panel.classList.remove("is-collapsed");
    }
    // After the row transition (or at once under reduced motion).
    let timer = 0;
    const finish = () => {
      panel.removeEventListener("transitionend", onEnd);
      clearTimeout(timer);
      panel.classList.remove("is-animating");
      // A closed row loses `open` only if nothing reversed it meanwhile.
      if (!on && row.classList.contains("is-closing")) {
        row.open = false;
        row.classList.remove("is-closing");
        panel.classList.remove("is-collapsed");
      }
    };
    const onEnd = (event) => {
      if (event.target === panel && event.propertyName === "grid-template-rows") finish();
    };
    if (globalThis.uiMotion.reduced()) {
      finish();
      return;
    }
    panel.addEventListener("transitionend", onEnd);
    timer = setTimeout(finish, 600);
  }

  document.addEventListener("click", (event) => {
    const summary = event.target.closest?.("summary.collapsible__trigger");
    const row = summary?.parentElement;
    if (!row?.matches(ROW)) return;
    // A link or control inside the summary keeps its own click (natively
    // it does not toggle the row either).
    const control = event.target.closest("a, button, input, select, textarea, label");
    if (control && summary.contains(control)) return;
    event.preventDefault();
    const open = uiDetails.shut(row);
    if (open) uiDetails.siblings(row).forEach((other) => setOpen(other, false));
    setOpen(row, open);
  });

  // A row the browser opened itself (find-in-page, a fragment inside it, or
  // native `name` before adopt ran) still closes the rest of its group.
  document.addEventListener("toggle", (event) => {
    const row = event.target;
    if (!row.matches?.(ROW) || uiDetails.shut(row)) return;
    uiDetails.siblings(row).forEach((other) => {
      if (!other.classList.contains("is-closing")) uiDetails.close(other);
    });
  }, true);

  function reveal() {
    let target = null;
    try {
      target = location.hash.length > 1 ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
    } catch {
      target = null;
    }
    if (!target) return;
    // A target inside a closed row's panel could not be scrolled to; a row
    // itself is always visible, so the browser's own scroll stands.
    const hidden = uiDetails.reveal(target);
    const row = target.closest(ROW); // the target itself, or its heading's
    if (row) uiDetails.open(row);
    if (hidden) target.scrollIntoView({ block: "start", behavior: "instant" });
  }

  const init = () => {
    adopt();
    reveal();
  };

  addEventListener("hashchange", reveal);
  // A link to the hash already in the address fires no hashchange.
  document.addEventListener("click", (event) => {
    const link = event.target.closest?.('a[href^="#"]');
    if (link && link.hash && link.hash === location.hash) setTimeout(reveal);
  });
  document.addEventListener("rapid:swapped", () => adopt());
  // At once (a deferred bundle, or one at the end of <body>, already has
  // the rows) and again when parsing ends, for a bundle in <head>.
  init();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
})();
