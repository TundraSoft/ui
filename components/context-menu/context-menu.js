/*
 * Context menu: an element with `data-context-menu="#id"` opens that
 * `[data-context-menu-panel]` at the pointer on `contextmenu` (right-click,
 * or the platform's long press), after a 600ms press that does not move on
 * touch, and at the element itself on Shift+F10 or the Menu key. The panel
 * is placed through shared/js/float.js (flips above when there is no room
 * below, shifts sideways to stay on screen), its links and buttons become
 * `role="menuitem"`s walked by the arrow keys, Home and End; a pick,
 * Escape or an outside press (uiLayer), a scroll or a resize closes it
 * (globalThis.uiMotion.exit, then hidden) and focus returns to the element it opened on.
 *
 * @event context-menu:open { trigger }: on the menu when it opens; `trigger`
 *   is the element it opened on
 * @event context-menu:close { trigger }: on the menu when it closes, as its
 *   exit animation starts
 */
(() => {
  const PRESS_MS = 600;
  const MOVE_PX = 10;
  let openPanel = null;
  let opener = null;
  let cameFrom = null; // what had focus when it opened
  let press = null;
  let pressedAt = 0;

  const panelFor = (el) => {
    const sel = el.getAttribute("data-context-menu") ?? "";
    const panel = sel !== "#" ? globalThis.uiFind(sel) : null;
    return panel?.hasAttribute("data-context-menu-panel") ? panel : null;
  };
  /** The element an event happened on and its menu, or null. */
  const menuAt = (event) => {
    const el = event.target.closest?.("[data-context-menu]");
    const panel = el && panelFor(el);
    return panel ? { el, panel } : null;
  };

  const items = (panel) => globalThis.uiMenu.items(panel);

  const emit = (panel, what, trigger) =>
    panel.dispatchEvent(new CustomEvent(`context-menu:${what}`, { bubbles: true, detail: { trigger } }));

  function close(restoreFocus) {
    const panel = openPanel;
    if (!panel) return;
    const trigger = opener;
    const from = [cameFrom, opener];
    openPanel = null;
    opener = cameFrom = null;
    globalThis.uiLayer.closed(panel);
    globalThis.uiMotion.exit(panel, () => {
      panel.hidden = true;
      globalThis.uiFloat.clear(panel);
    });
    if (restoreFocus) globalThis.uiFocus.to(...from);
    emit(panel, "close", trigger);
  }

  /** Open `panel` for `el` at a point, or at the element's box. */
  function open(el, panel, x, y) {
    if (openPanel && openPanel !== panel) close(false);
    const fresh = openPanel !== panel;
    // The element itself may take no focus (a card opened from a link in it).
    if (openPanel !== panel) cameFrom = document.activeElement === document.body ? null : document.activeElement;
    globalThis.uiMotion.cancelExit(panel);
    openPanel = panel;
    opener = el;
    // A Menu's lists are structure only inside a role="menu".
    panel.querySelectorAll("ul:not([role]), li:not([role])").forEach((el) => el.setAttribute("role", "none"));
    panel.querySelectorAll("a[href], button, [role^='menuitem']").forEach((item) => {
      if (!item.hasAttribute("role")) item.setAttribute("role", "menuitem");
      item.setAttribute("tabindex", "-1");
    });
    panel.hidden = false;
    // A press outside, or Escape, closes it (uiLayer; a press, not a click:
    // the click that may follow a long press must not close what it opened).
    globalThis.uiLayer.open(panel, {
      dismiss: "pointerdown",
      close: (why) => close(why === "escape"),
    });
    const anchor = x === undefined ? el : { getBoundingClientRect: () => new DOMRect(x, y, 0, 0) };
    globalThis.uiFloat.place(anchor, panel, { side: "bottom", align: "start", offset: 2 });
    growFrom(panel, anchor.getBoundingClientRect());
    (items(panel)[0] ?? panel).focus({ preventScroll: true });
    if (fresh) emit(panel, "open", el);
  }

  // The menu grows from the point it was opened at, wherever placing it
  // put that point: the top left corner by default, the top right when it
  // was pushed left off the viewport's edge, the bottom when it flipped.
  // offsetLeft/Top: a fixed panel's position, untouched by the transform
  // its entrance animation is running.
  function growFrom(panel, at) {
    const x = Math.min(Math.max(at.left - panel.offsetLeft, 0), panel.offsetWidth);
    const y = Math.min(
      Math.max((panel.getAttribute("data-side") === "top" ? at.top : at.bottom) - panel.offsetTop, 0),
      panel.offsetHeight,
    );
    panel.style.setProperty("--context-menu-origin", `${Math.round(x)}px ${Math.round(y)}px`);
  }

  document.addEventListener("contextmenu", (event) => {
    const at = menuAt(event);
    if (!at) return;
    event.preventDefault();
    // A long press already opened it (and some platforms fire this after).
    if (Date.now() - pressedAt < 500) return;
    open(at.el, at.panel, event.clientX, event.clientY);
  });

  // Touch: a press that stays put for a moment.
  document.addEventListener("pointerdown", (event) => {
    const at = event.pointerType === "touch" && menuAt(event);
    if (!at) return;
    const { clientX: x, clientY: y } = event;
    press = {
      x,
      y,
      timer: setTimeout(() => {
        press = null;
        pressedAt = Date.now();
        open(at.el, at.panel, x, y);
      }, PRESS_MS),
    };
  }, { passive: true });
  const cancelPress = (event) => {
    if (!press) return;
    if (event.type === "pointermove" && Math.hypot(event.clientX - press.x, event.clientY - press.y) < MOVE_PX) return;
    clearTimeout(press.timer);
    press = null;
  };
  document.addEventListener("pointermove", cancelPress, { passive: true });
  document.addEventListener("pointerup", cancelPress, { passive: true });
  document.addEventListener("pointercancel", cancelPress, { passive: true });

  document.addEventListener("keydown", (event) => {
    // Open from the keyboard, at the element.
    if (event.key === "ContextMenu" || (event.key === "F10" && event.shiftKey)) {
      const at = menuAt(event);
      if (!at) return;
      event.preventDefault();
      open(at.el, at.panel);
      return;
    }
    if (!openPanel || !openPanel.contains(event.target)) return;
    if (event.key === "Tab") {
      close(true);
      return;
    }
    // The kit's menu keys (menu.js): ↑ ↓ wrap, Home / End, type-ahead, → / ← submenus.
    globalThis.uiMenu.key(event, openPanel, { wrap: true });
  });

  document.addEventListener("click", (event) => {
    if (!openPanel || !openPanel.contains(event.target)) return;
    const item = event.target.closest("a[href], button");
    if (item && !item.hasAttribute("data-toggle")) close(true);
  });

  addEventListener("scroll", () => openPanel && close(true), { capture: true, passive: true });
  addEventListener("resize", () => openPanel && close(true), { passive: true });
})();
