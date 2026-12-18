/*
 * Tooltips: one mechanism behind two kinds of markup.
 *
 * `[data-tooltip]` (Tooltip, InfoTip) carries its own bubble,
 * `.tooltip__content` (role="tooltip", the trigger described by it).
 * `[data-tip="<text>"]` (tipAttrs) is the light form: no markup of its own,
 * one shared bubble (`#ui-tip`, made here once) shows the text. It is
 * visual only: the element still needs its own name (text, an `.sr-only`
 * label or `aria-label`). `data-tip-side` / `data-tooltip-side`
 * (top|bottom|start|end) place them.
 *
 * Both run through the same open/close below, one bubble at a time:
 *
 * - A pointer resting on the trigger shows it after `data-tooltip-delay` /
 *   `data-tip-delay` ms (default 150); keyboard focus shows it at once (a
 *   `[data-tip]` only for :focus-visible — a click on an icon button is its
 *   action, not a request for its name). A tap toggles a `[data-tooltip]`
 *   (touch has no hover), never a `[data-tip]`.
 * - Hoverable (WCAG 1.4.13): the pointer can move from the trigger onto the
 *   bubble — a short grace, and a transparent bridge over the gap
 *   (`::before`, CSS) — and the bubble stays while it is there.
 * - Dismissable: Escape hides it. For a `[data-tooltip]` the key is then
 *   consumed, so a dialog or popover around it stays open; a `[data-tip]`
 *   lets it through (it repeats a name, and the strip or menu holding it
 *   still closes on the same key).
 * - Persistent: it stays until the pointer leaves both trigger and
 *   bubble, focus leaves, or Escape.
 *
 * While shown the bubble is position: fixed, placed by shared/js/float.js
 * (flipped when there is no room, kept a --space-4 gutter off the viewport
 * edge, re-placed on scroll/resize) and leaves through uiMotion.exit. Where
 * the browser has the Popover API it shows in the top layer, because a
 * fixed element still paints inside its stacking context (under a sticky
 * table header, say).
 *
 * Warm-up: once a bubble has shown, the next one within 400 ms of it
 * closing shows at once and without its fade (`.is-instant`), so moving
 * along a toolbar reads as one tooltip following the pointer.
 *
 * `[data-tip-adopt]` on a container turns the `title` attributes and SVG
 * `<title>`s inside it (a chart's points, a heatmap's cells) into
 * `data-tip`s, so they show this bubble instead of the browser's slow one;
 * the text stays with the element as its `aria-label` (nothing else names
 * it; an SVG part also gets `role="img"`) or else its `aria-description`.
 */
(() => {
  const WARM_MS = 400;
  const GRACE_MS = 120; // the pointer crossing from the trigger to the bubble
  const ZONE = "[data-tip], [data-tooltip]";
  let cooledAt = -Infinity;
  let session = null; // { kind, root, anchor, bubble, stop }
  let showTimer = 0;
  let hideTimer = 0;
  let pending = null; // the trigger a show is waiting on
  const warm = () => session !== null || performance.now() - cooledAt < WARM_MS;

  const canRaise = typeof HTMLElement.prototype.showPopover === "function";
  const raise = (bubble) => {
    if (!canRaise) return;
    bubble.setAttribute("popover", "manual");
    if (!bubble.matches(":popover-open")) bubble.showPopover();
  };
  const lower = (bubble) => {
    if (canRaise && bubble.matches("[popover]:popover-open")) bubble.hidePopover();
  };
  const sideOf = (el, attr) => {
    const s = el.getAttribute(attr) || "top";
    const rtl = getComputedStyle(el).direction === "rtl";
    if (s === "start") return rtl ? "right" : "left";
    if (s === "end") return rtl ? "left" : "right";
    return s;
  };
  /** The viewport gutter the panels' CSS clamps use (--space-4), in px. */
  const gutter = () => {
    const root = document.documentElement;
    const v = getComputedStyle(root).getPropertyValue("--space-4").trim();
    const n = parseFloat(v);
    if (!Number.isFinite(n)) return 16;
    return v.endsWith("rem") ? n * parseFloat(getComputedStyle(root).fontSize) : n;
  };

  const bubbleOf = (root) => root.querySelector(":scope > .tooltip__content");
  let tip = null; // the shared bubble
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

  const zoneOf = (node) => node?.closest?.(ZONE) ?? null;
  const inSession = (node) => !!session && !!node && (session.root.contains(node) || session.bubble.contains(node));

  function describe(el) {
    if (el.matches("[data-tooltip]")) {
      const bubble = bubbleOf(el);
      if (!bubble) return null;
      const anchor = el.firstElementChild === bubble ? el : el.firstElementChild ?? el;
      return { kind: "tooltip", root: el, anchor, bubble, side: sideOf(el, "data-tooltip-side") };
    }
    const text = el.getAttribute("data-tip");
    if (!text) return null;
    const bubble = tipBubble();
    bubble.textContent = text;
    return { kind: "tip", root: el, anchor: el, bubble, side: sideOf(el, "data-tip-side") };
  }

  function open(el) {
    clearTimeout(showTimer);
    clearTimeout(hideTimer);
    pending = null;
    if (session?.root === el || !globalThis.uiFloat) return;
    const instant = warm();
    if (session) close(true);
    const s = describe(el);
    if (!s) return;
    globalThis.uiMotion?.cancelExit(s.bubble);
    s.bubble.classList.toggle("is-instant", instant);
    s.bubble.classList.add("is-open");
    raise(s.bubble);
    s.stop = globalThis.uiFloat.follow(s.anchor, s.bubble, {
      side: s.side,
      align: "center",
      offset: 6,
      gutter: gutter(),
    });
    session = s;
  }

  function close(now = false) {
    clearTimeout(showTimer);
    clearTimeout(hideTimer);
    pending = null;
    const s = session;
    if (!s) return;
    session = null;
    cooledAt = performance.now(); // the warm window runs from the moment it starts to go
    s.stop?.();
    const done = () => {
      globalThis.uiMotion?.cancelExit(s.bubble);
      lower(s.bubble);
      s.bubble.classList.remove("is-open");
      globalThis.uiFloat?.clear(s.bubble);
    };
    if (now || !globalThis.uiMotion) done();
    else globalThis.uiMotion.exit(s.bubble, done);
  }

  function scheduleOpen(el) {
    if (pending === el) return;
    clearTimeout(showTimer);
    pending = el;
    const attr = el.matches("[data-tooltip]") ? "data-tooltip-delay" : "data-tip-delay";
    const delay = warm() ? 0 : Number(el.getAttribute(attr) ?? 150) || 0;
    showTimer = setTimeout(() => open(el), delay);
  }

  function scheduleClose() {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => close(), GRACE_MS);
  }

  document.addEventListener("pointerover", (event) => {
    if (event.pointerType === "touch") return;
    // Back on the trigger, or onto the bubble: it stays.
    if (inSession(event.target)) {
      clearTimeout(hideTimer);
      return;
    }
    const el = zoneOf(event.target);
    if (el) scheduleOpen(el);
  });

  document.addEventListener("pointerout", (event) => {
    if (event.pointerType === "touch") return;
    const to = event.relatedTarget;
    if (pending && zoneOf(event.target) === pending && !pending.contains(to)) {
      clearTimeout(showTimer);
      pending = null;
    }
    if (session && inSession(event.target) && !inSession(to)) scheduleClose();
  });

  document.addEventListener("focusin", (event) => {
    const el = zoneOf(event.target);
    if (!el) return;
    if (el.matches("[data-tip]") && !event.target.matches?.(":focus-visible")) return;
    open(el);
  });

  document.addEventListener("focusout", (event) => {
    if (session && session.root.contains(event.target) && !inSession(event.relatedTarget)) close();
  });

  // Whether the bubble was open when the pointer went down. Chrome, and
  // WebKit on Linux, focus a button on press: focusin shows the bubble
  // before the click, and a toggle read at click time hid it again, so a
  // first tap showed nothing. The click toggles from the state the press
  // found. A press anywhere hides a [data-tip] bubble at once.
  const openAtPress = new WeakMap();
  document.addEventListener("pointerdown", (event) => {
    if (session?.kind === "tip") close(true);
    const root = event.target.closest?.("[data-tooltip]");
    if (root) openAtPress.set(root, session?.root === root);
  }, true);

  // Touch: no hover, so a tap on a [data-tooltip] trigger toggles it.
  document.addEventListener("click", (event) => {
    const root = event.target.closest?.("[data-tooltip]");
    if (!root) {
      if (session?.kind === "tooltip" && !inSession(event.target)) close();
      return;
    }
    if (bubbleOf(root)?.contains(event.target)) return; // a click in the bubble (selecting its text)
    // Any pointer's click toggles; a click from the keyboard or a script
    // does not. (uiPointer: a click carries no pointerType in Safari, where
    // a tap therefore never showed the bubble.)
    const pointer = globalThis.uiPointer ? globalThis.uiPointer.type(event) : event.pointerType;
    if (!pointer && !(event.sourceCapabilities?.firesTouchEvents)) return;
    const wasOpen = openAtPress.has(root) ? openAtPress.get(root) : session?.root === root;
    openAtPress.delete(root);
    if (wasOpen) close();
    else open(root);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !session || event.defaultPrevented) return;
    const kind = session.kind;
    close();
    if (kind !== "tooltip") return;
    event.preventDefault();
    event.stopPropagation();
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
    if (session && !session.root.isConnected) close(true);
  });
})();
