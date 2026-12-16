/*
 * Toasts. Three things live here:
 *
 * 1. Auto-dismiss: a `.toast[data-toast-autodismiss="<ms>"]` removes
 *    itself after that many ms — whether it was in the page at load or
 *    appended anywhere later (a rAPId swap into any region, or 2.). The
 *    clock stops for every toast in a region while the pointer is over it
 *    or focus is inside it (an Undo must not leave while you reach for
 *    it), and starts again on leaving with at least 1.5 s to go.
 *
 * 2. Client-side trigger: `[data-toast-open="#template-id"]` clones that
 *    <template>'s content into the region (`data-toast-region`, default
 *    `#toast-region`). For rAPId apps the server usually pushes toasts via
 *    `data-target="#toast-region" data-swap="append"`; this is the
 *    no-server path (plain HTML sites, optimistic UI).
 *
 * 3. Stack cap: a region keeps at most `data-toast-max` (default 4)
 *    toasts; the oldest are dropped so a burst never buries the page.
 *
 * 5. Stack (`data-toast-stack`, ToastRegion({ stack })): the toasts lie on
 *    one another, newest in front, the next two peeking out behind; while
 *    the pointer or focus is in the region it fans out (`is-expanded`)
 *    into a list. Offsets go on each toast as --toast-y / --toast-scale /
 *    --toast-z (CSSOM), re-laid whenever a toast comes or goes.
 *
 * 6. Countdown (Toast({ countdown })): the bar's run time is the toast's
 *    own --toast-duration; the region's `is-held` pauses it with the clock.
 *
 * 4. Top layer: where the Popover API exists the region is shown as a
 *    manual popover, so it paints above an open <dialog> (the top layer
 *    beats any z-index). It is re-raised whenever a toast lands, since a
 *    dialog opened later would otherwise sit above it. The toast is
 *    visible there but not clickable: a modal dialog makes everything
 *    outside it inert, popovers included, by design. Without the API the
 *    region stays a fixed element under `--z-toast`.
 */
(() => {
  // A toast's clock: the pending timeout (0 while paused), when it is due
  // and, while paused, how long it had left.
  const timers = new WeakMap();
  const holds = new WeakMap(); // region → { hover, focus }
  const RESUME_MIN = 1500;

  /** Leave with the exit animation (toast.css `.is-closing`), then go. */
  const leave = (el) => {
    const region = el.closest(".toast-region");
    const gone = () => {
      el.remove();
      layout(region);
    };
    if (globalThis.uiMotion) globalThis.uiMotion.exit(el, gone);
    else gone();
    layout(region); // the others close up while it leaves
  };

  const held = (region) => {
    const h = region && holds.get(region);
    return !!h && (h.hover || h.focus);
  };

  /* --------------------------------------------------------------- stack */
  const PEEK = 10;
  const live = (region) =>
    Array.from(region.querySelectorAll(":scope > .toast")).filter((t) => !globalThis.uiMotion?.isExiting(t));

  function layout(region) {
    if (!region?.hasAttribute?.("data-toast-stack")) return;
    const top = /^top/.test(region.dataset.toastPosition ?? "");
    const open = region.classList.contains("is-expanded");
    const gap = parseFloat(getComputedStyle(region).rowGap) || 8;
    const toasts = live(region).reverse(); // newest first
    let offset = 0;
    toasts.forEach((toast, i) => {
      const y = open ? offset : i * PEEK;
      toast.style.setProperty("--toast-y", `${(top ? 1 : -1) * Math.min(y, open ? y : 2 * PEEK)}px`);
      toast.style.setProperty("--toast-scale", open ? "1" : String(Math.max(0.85, 1 - i * 0.05)));
      toast.style.setProperty("--toast-z", String(toasts.length - i));
      toast.classList.toggle("is-buried", !open && i > 2);
      offset += toast.offsetHeight + gap;
    });
    const front = toasts[0]?.offsetHeight ?? 0;
    const height = open ? offset - gap : front + Math.min(toasts.length - 1, 2) * PEEK;
    region.style.setProperty("--toast-stack-height", `${Math.max(0, height)}px`);
  }

  function expand(region, on) {
    if (!region.hasAttribute("data-toast-stack")) return;
    if (region.classList.contains("is-expanded") === on) return;
    region.classList.toggle("is-expanded", on);
    layout(region);
  }

  function run(el, ms) {
    timers.set(el, { id: setTimeout(() => leave(el), ms), due: performance.now() + ms, left: ms });
  }

  function autoDismiss(el) {
    const ms = Number(el.dataset.toastAutodismiss);
    if (!ms || timers.has(el)) return;
    el.style.setProperty("--toast-duration", `${ms}ms`);
    const region = el.closest(".toast-region");
    if (region) recheck(region);
    if (held(region)) timers.set(el, { id: 0, due: 0, left: ms });
    else run(el, ms);
  }

  const clocked = (region) => region.querySelectorAll(":scope > .toast[data-toast-autodismiss]");

  function hold(region, why, on) {
    const h = holds.get(region) ?? { hover: false, focus: false };
    const was = h.hover || h.focus;
    h[why] = on;
    holds.set(region, h);
    const now = h.hover || h.focus;
    if (was === now) return;
    region.classList.toggle("is-held", now);
    expand(region, now);
    clocked(region).forEach((el) => {
      const t = timers.get(el);
      if (!t) return;
      if (now && t.id) {
        clearTimeout(t.id);
        t.left = Math.max(0, t.due - performance.now());
        t.id = 0;
      } else if (!now && !t.id) {
        run(el, Math.max(t.left, RESUME_MIN));
      }
    });
  }

  // A hold can outlive its cause: Firefox and WebKit fire no focusout when
  // the focused toast is removed (Enter on its Undo), and a toast removed
  // under the pointer fires no pointerout — every later toast would stay
  // paused. So the real state is read again whenever a toast comes or goes.
  function recheck(region) {
    const h = holds.get(region);
    if (!h) return;
    if (h.hover && !region.matches(":hover")) hold(region, "hover", false);
    if (h.focus && !region.contains(document.activeElement)) hold(region, "focus", false);
  }

  document.addEventListener("pointerover", (event) => {
    const region = event.target.closest?.(".toast-region");
    if (region) hold(region, "hover", true);
  });
  document.addEventListener("pointerout", (event) => {
    const region = event.target.closest?.(".toast-region");
    if (region && !region.contains(event.relatedTarget)) hold(region, "hover", false);
  });
  document.addEventListener("focusin", (event) => {
    const region = event.target.closest?.(".toast-region");
    if (region) hold(region, "focus", true);
  });
  document.addEventListener("focusout", (event) => {
    const region = event.target.closest?.(".toast-region");
    if (region && !region.contains(event.relatedTarget)) hold(region, "focus", false);
  });

  function cap(region) {
    const max = Number(region.dataset.toastMax) || 4;
    const toasts = Array.from(region.querySelectorAll(":scope > .toast")).filter((t) =>
      !globalThis.uiMotion?.isExiting(t)
    );
    for (let i = 0; i < toasts.length - max; i++) leave(toasts[i]);
    layout(region);
  }

  const popovers = typeof HTMLElement !== "undefined" && "togglePopover" in HTMLElement.prototype;

  /** Put (or put back) the region on top of the top layer. */
  function raise(region) {
    if (!popovers || !region.isConnected) return;
    try {
      if (!region.hasAttribute("popover")) region.setAttribute("popover", "manual");
      if (region.matches(":popover-open")) {
        // Already up: only a dialog opened since could be above it, and
        // re-showing replays every toast's entrance, so leave it otherwise.
        if (!document.querySelector("dialog[open]")) return;
        region.hidePopover();
      }
      region.showPopover();
    } catch {
      region.removeAttribute("popover");
    }
  }

  function scan(root) {
    root.querySelectorAll?.(".toast[data-toast-autodismiss]").forEach(autoDismiss);
    if (root.matches?.(".toast[data-toast-autodismiss]")) autoDismiss(root);
    root.querySelectorAll?.(".toast-region").forEach((region) => {
      cap(region);
      raise(region);
    });
    const region = root.closest?.(".toast-region");
    if (region && region !== root) {
      cap(region);
      if (root.matches?.(".toast")) raise(region);
    }
  }

  scan(document);

  new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (node.nodeType === 1) scan(node);
      }
      if (mutation.removedNodes.length && mutation.target.matches?.(".toast-region")) {
        recheck(mutation.target);
        layout(mutation.target);
      }
      // A dialog that just opened sits above the regions: put them back on top.
      if (mutation.type === "attributes" && mutation.target.matches?.("dialog[open]")) {
        document.querySelectorAll(".toast-region").forEach((region) => {
          if (region.querySelector(".toast")) raise(region);
        });
      }
    }
  }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["open"] });

  document.addEventListener("click", (event) => {
    const trigger = event.target.closest?.("[data-toast-open]");
    if (!trigger) return;
    const template = globalThis.uiFind(trigger.getAttribute("data-toast-open"));
    const target = globalThis.uiFind(trigger.getAttribute("data-toast-region") ?? "#toast-region");
    if (!template?.content || !target) return;
    target.append(template.content.cloneNode(true));
  });
})();
