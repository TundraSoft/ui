/*
 * Tooltip: shows `.tooltip__content` of a `[data-tooltip]` after the
 * pointer rests on it (`data-tooltip-delay` ms, default 150) or at once
 * on focus; hides on leave, blur and Escape. A tap toggles it (touch has
 * no hover). While shown the bubble is position: fixed and placed by
 * shared/js/float.js on `data-tooltip-side` (top|bottom|start|end), flipped
 * when there is no room and re-placed on scroll/resize; it leaves through
 * the shared exit animation (uiMotion.exit). One tooltip at a time. Where the
 * browser has the Popover API the bubble shows in the top layer, because a
 * fixed element still paints inside its stacking context: under a sticky
 * table header, say, when its trigger sits in a sticky cell.
 *
 * Warm-up: once a bubble has shown, the next one within 400 ms of it
 * closing shows at once and without its fade (`.is-instant`), so moving
 * along a toolbar reads as one tooltip following the pointer.
 *
 * `[data-tip="<text>"]` on any element is the light form: no markup of its
 * own, one shared bubble (`#ui-tip`, made here once) shows the text on
 * hover and on keyboard focus, never on a tap (a tap on an icon button is
 * its action). It is visual only: the element still needs its own name
 * (text, an `.sr-only` label or `aria-label`). `data-tip-side` places it.
 * `[data-tip-adopt]` on a container turns the `title` attributes and SVG
 * `<title>`s inside it (a chart's points, a heatmap's cells) into
 * `data-tip`s, so they show this bubble instead of the browser's slow one;
 * the text stays with the element as its `aria-label` (nothing else names
 * it; an SVG part also gets `role="img"`) or else its `aria-description`.
 */
(() => {
  const timers = new WeakMap();
  const stops = new WeakMap();
  let current = null;
  const WARM_MS = 400;
  let cooledAt = -Infinity;
  let tipFor = null; // the [data-tip] element the shared bubble is showing for
  const warm = () => current !== null || tipFor !== null || performance.now() - cooledAt < WARM_MS;

  const bubbleOf = (root) => root.querySelector(":scope > .tooltip__content");
  const canRaise = typeof HTMLElement.prototype.showPopover === "function";
  const raise = (bubble) => {
    if (!canRaise) return;
    bubble.setAttribute("popover", "manual");
    if (!bubble.matches(":popover-open")) bubble.showPopover();
  };
  const lower = (bubble) => {
    if (canRaise && bubble.matches("[popover]:popover-open")) bubble.hidePopover();
  };
  const sideOf = (root) => {
    const s = root.getAttribute("data-tooltip-side") || "top";
    const rtl = getComputedStyle(root).direction === "rtl";
    if (s === "start") return rtl ? "right" : "left";
    if (s === "end") return rtl ? "left" : "right";
    return s;
  };

  function show(root) {
    const bubble = bubbleOf(root);
    if (!bubble || !globalThis.uiFloat) return;
    if (current && current !== root) hide(current, true);
    clearTimeout(timers.get(root));
    const instant = warm();
    if (tipFor) hideTip(true);
    globalThis.uiMotion?.cancelExit(bubble);
    bubble.classList.toggle("is-instant", instant);
    bubble.classList.add("is-open");
    raise(bubble);
    const anchor = root.firstElementChild === bubble ? root : root.firstElementChild ?? root;
    stops.get(root)?.();
    stops.set(root, globalThis.uiFloat.follow(anchor, bubble, { side: sideOf(root), align: "center", offset: 6 }));
    current = root;
  }

  function hide(root, now = false) {
    clearTimeout(timers.get(root));
    const bubble = bubbleOf(root);
    if (!bubble || !bubble.classList.contains("is-open")) return;
    cooledAt = performance.now(); // the warm window runs from the moment it starts to go
    const done = () => {
      globalThis.uiMotion?.cancelExit(bubble);
      lower(bubble);
      bubble.classList.remove("is-open");
      stops.get(root)?.();
      stops.delete(root);
      globalThis.uiFloat?.clear(bubble);
      if (current === root) current = null;
    };
    if (now || !globalThis.uiMotion) done();
    else globalThis.uiMotion.exit(bubble, done);
  }

  function scheduleShow(root) {
    clearTimeout(timers.get(root));
    const delay = warm() ? 0 : Number(root.getAttribute("data-tooltip-delay") ?? 150) || 0;
    timers.set(root, setTimeout(() => show(root), delay));
  }

  document.addEventListener("pointerenter", (event) => {
    const root = event.target.closest?.("[data-tooltip]");
    if (root && event.pointerType !== "touch") scheduleShow(root);
  }, true);

  document.addEventListener("pointerleave", (event) => {
    const root = event.target.closest?.("[data-tooltip]");
    if (root && event.target === root) hide(root);
  }, true);

  document.addEventListener("focusin", (event) => {
    const root = event.target.closest?.("[data-tooltip]");
    if (root) show(root);
  });

  document.addEventListener("focusout", (event) => {
    const root = event.target.closest?.("[data-tooltip]");
    if (root && !root.contains(event.relatedTarget)) hide(root);
  });

  // Whether the bubble was open when the pointer went down. Chrome, and
  // WebKit on Linux, focus a button on press: focusin shows the bubble
  // before the click, and a toggle read at click time hid it again, so a
  // first tap showed nothing. The click toggles from the state the press
  // found.
  const openAtPress = new WeakMap();
  document.addEventListener("pointerdown", (event) => {
    const root = event.target.closest?.("[data-tooltip]");
    if (root) openAtPress.set(root, !!bubbleOf(root)?.classList.contains("is-open"));
  }, true);

  // Touch: no hover, so a tap on the trigger toggles the bubble.
  document.addEventListener("click", (event) => {
    const root = event.target.closest?.("[data-tooltip]");
    if (!root) {
      if (current) hide(current);
      return;
    }
    // Any pointer's click toggles; a click from the keyboard or a script
    // does not. (uiPointer: a click carries no pointerType in Safari, where
    // a tap therefore never showed the bubble.)
    const pointer = globalThis.uiPointer ? globalThis.uiPointer.type(event) : event.pointerType;
    if (!pointer && !(event.sourceCapabilities?.firesTouchEvents)) return;
    const wasOpen = openAtPress.has(root) ? openAtPress.get(root) : !!bubbleOf(root)?.classList.contains("is-open");
    openAtPress.delete(root);
    if (wasOpen) hide(root);
    else show(root);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !current) return;
    hide(current);
  });

  /* ------------------------------------------------------------ data-tip */
  let tip = null; // the shared bubble
  let tipTimer = 0;
  let tipStop = null;
  function tipBubble() {
    if (tip?.isConnected) return tip;
    tip = document.createElement("span");
    tip.className = "tooltip__content tooltip__content--shared";
    tip.id = "ui-tip";
    tip.setAttribute("role", "tooltip");
    tip.setAttribute("aria-hidden", "true"); // visual: the element carries its own name
    document.body.append(tip);
    return tip;
  }
  function tipSide(el) {
    const s = el.getAttribute("data-tip-side") || "top";
    const rtl = getComputedStyle(el).direction === "rtl";
    if (s === "start") return rtl ? "right" : "left";
    if (s === "end") return rtl ? "left" : "right";
    return s;
  }
  function showTip(el) {
    const text = el.getAttribute("data-tip");
    if (!text || !globalThis.uiFloat) return;
    const instant = warm();
    if (current) hide(current, true);
    const bubble = tipBubble();
    clearTimeout(tipTimer);
    globalThis.uiMotion?.cancelExit(bubble);
    bubble.textContent = text;
    bubble.classList.toggle("is-instant", instant);
    bubble.classList.add("is-open");
    raise(bubble);
    tipStop?.();
    tipStop = globalThis.uiFloat.follow(el, bubble, { side: tipSide(el), align: "center", offset: 6 });
    tipFor = el;
  }
  function hideTip(now = false) {
    clearTimeout(tipTimer);
    if (!tip || !tipFor) return;
    const bubble = tip;
    tipFor = null;
    cooledAt = performance.now();
    const done = () => {
      if (tipFor) return; // shown again for another element while it faded
      globalThis.uiMotion?.cancelExit(bubble);
      lower(bubble);
      bubble.classList.remove("is-open");
      tipStop?.();
      tipStop = null;
      globalThis.uiFloat?.clear(bubble);
    };
    if (now || !globalThis.uiMotion) done();
    else globalThis.uiMotion.exit(bubble, done);
  }
  document.addEventListener("pointerover", (event) => {
    const el = event.target.closest?.("[data-tip]");
    if (!el || el === tipFor || event.pointerType === "touch") return;
    clearTimeout(tipTimer);
    if (warm()) showTip(el);
    else tipTimer = setTimeout(() => showTip(el), Number(el.getAttribute("data-tip-delay") ?? 150) || 0);
  });
  document.addEventListener("pointerout", (event) => {
    const el = event.target.closest?.("[data-tip]");
    if (!el || el.contains(event.relatedTarget)) return;
    clearTimeout(tipTimer);
    if (el === tipFor) hideTip();
  });
  document.addEventListener("focusin", (event) => {
    const el = event.target.closest?.("[data-tip]");
    if (el && event.target.matches?.(":focus-visible")) showTip(el);
  });
  document.addEventListener("focusout", (event) => {
    if (tipFor && event.target.closest?.("[data-tip]") === tipFor) hideTip();
  });
  document.addEventListener("pointerdown", () => hideTip(true), true);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && tipFor) hideTip();
  });

  // [data-tip-adopt]: the browser's own titles become data-tips.
  globalThis.uiInit?.("[data-tip-adopt] [title], [data-tip-adopt] title", (node) => {
    if (node.namespaceURI === "http://www.w3.org/2000/svg" && node.localName === "title") {
      const host = node.parentElement;
      const text = node.textContent.trim();
      if (!host || !text) return;
      host.setAttribute("data-tip", text);
      if (!host.hasAttribute("aria-label")) host.setAttribute("aria-label", text);
      if (!host.hasAttribute("role")) host.setAttribute("role", "img");
      node.remove();
      return;
    }
    const text = node.getAttribute("title")?.trim();
    if (!text) return;
    node.setAttribute("data-tip", text);
    // The title was its description; an element with no words of its own
    // was named by it.
    if (node.hasAttribute("aria-label") || node.textContent.trim()) {
      if (!node.hasAttribute("aria-description")) node.setAttribute("aria-description", text);
    } else node.setAttribute("aria-label", text);
    node.removeAttribute("title");
  });

  // A bubble whose trigger left the page (a swap) must not linger.
  document.addEventListener("rapid:swapped", () => {
    if (current && !current.isConnected) {
      stops.get(current)?.();
      current = null;
    }
    if (tipFor && !tipFor.isConnected) hideTip(true);
  });
})();
