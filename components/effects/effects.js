/*
 * The opt-in motion effects (effects.ts): [data-ripple], [data-magnetic],
 * [data-tilt], [data-spotlight], [data-burst] and [data-focus-glide]. Each
 * only decorates — nothing here changes what an element does — and each
 * stands still under reduced motion. Custom properties are written through
 * the CSSOM (no style attribute in markup, so a strict CSP holds).
 *
 * [data-morph] names an element for the runtime's View Transitions.
 * [data-beam] gets its turning light (or keeps the accent border where an
 * angle cannot be registered), [data-dock] magnifies its items by the
 * pointer's distance. [data-shimmer] is CSS alone.
 * A ripple on <body data-ripple> covers every .btn, .card--clickable and
 * .list-group__item on the page. Scripts can call
 * uiEffects.ripple(el, x, y) and uiEffects.burst(el).
 */
(() => {
  const reduced = () => globalThis.uiMotion?.reduced() ?? false;
  const forced = () => typeof matchMedia === "function" && matchMedia("(forced-colors: active)").matches;
  const still = () => reduced() || forced();
  const touch = (event) => globalThis.uiPointer?.touch(event) ?? event.pointerType === "touch";

  const span = (className) => {
    const el = document.createElement("span");
    el.className = className;
    el.setAttribute("aria-hidden", "true");
    return el;
  };

  /* --------------------------------------------------------------- ripple */
  const RIPPLE_ALL = ".btn, .card--clickable, .list-group__item";
  const rippleHost = (el) => {
    const own = el.closest?.("[data-ripple]");
    if (own && own !== document.body) return own;
    if (document.body?.hasAttribute("data-ripple")) return el.closest?.(RIPPLE_ALL) ?? null;
    return null;
  };

  function ripple(host, x, y) {
    if (!host || still() || host.matches(":disabled, [aria-disabled='true']")) return;
    const box = host.getBoundingClientRect();
    if (x === undefined) x = box.width / 2;
    if (y === undefined) y = box.height / 2;
    const size = Math.hypot(Math.max(x, box.width - x), Math.max(y, box.height - y)) * 2;
    const dot = span("effect-ripple");
    // Logical inline start: right to left, the offset counts from the right.
    const rtl = getComputedStyle(host).direction === "rtl";
    dot.style.setProperty("--ripple-x", `${rtl ? box.width - x : x}px`);
    dot.style.setProperty("--ripple-y", `${y}px`);
    dot.style.setProperty("--ripple-size", `${size}px`);
    if (getComputedStyle(host).position === "static") host.classList.add("effect-positioned");
    host.classList.add("has-ripple");
    const end = () => {
      dot.remove();
      if (!host.querySelector(".effect-ripple")) host.classList.remove("has-ripple");
    };
    dot.addEventListener("animationend", end);
    dot.addEventListener("animationcancel", end);
    host.append(dot);
  }

  document.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    const host = rippleHost(event.target);
    if (!host) return;
    const box = host.getBoundingClientRect();
    ripple(host, event.clientX - box.left, event.clientY - box.top);
  });
  document.addEventListener("keydown", (event) => {
    if ((event.key !== "Enter" && event.key !== " ") || event.repeat) return;
    const host = rippleHost(event.target);
    if (host && host === event.target) ripple(host);
  });

  /* ------------------------------------------------------------- magnetic */
  // A pointer within the element's box plus a reach pulls it; leaving the
  // reach lets it spring back. One rAF per pointer frame for all of them.
  const REACH = 24;
  const magnets = new Set();
  let frame = 0;
  let pointer = null;

  function pull() {
    frame = 0;
    for (const el of magnets) {
      if (!el.isConnected) {
        magnets.delete(el);
        continue;
      }
      // Measure without the current pull, so the element does not chase itself.
      const box = el.getBoundingClientRect();
      const mx = parseFloat(el.style.getPropertyValue("--magnetic-x")) || 0;
      const my = parseFloat(el.style.getPropertyValue("--magnetic-y")) || 0;
      const left = box.left - mx;
      const top = box.top - my;
      const near = pointer && !el.matches(":disabled") &&
        pointer.x > left - REACH && pointer.x < left + box.width + REACH &&
        pointer.y > top - REACH && pointer.y < top + box.height + REACH;
      if (near) {
        const strength = Number(el.getAttribute("data-magnetic")) || 0.3;
        el.classList.add("is-attracted");
        el.style.setProperty("--magnetic-x", `${(pointer.x - (left + box.width / 2)) * strength}px`);
        el.style.setProperty("--magnetic-y", `${(pointer.y - (top + box.height / 2)) * strength}px`);
      } else if (el.classList.contains("is-attracted")) {
        el.classList.remove("is-attracted");
        el.style.removeProperty("--magnetic-x");
        el.style.removeProperty("--magnetic-y");
      }
    }
  }

  document.addEventListener("pointermove", (event) => {
    if (!magnets.size || touch(event) || still()) return;
    pointer = { x: event.clientX, y: event.clientY };
    if (!frame) frame = requestAnimationFrame(pull);
  }, { passive: true });
  document.addEventListener("pointerleave", () => {
    pointer = null;
    if (!frame) frame = requestAnimationFrame(pull);
  });
  globalThis.uiInit("[data-magnetic]", (el) => magnets.add(el));

  /* ----------------------------------------------------------------- tilt */
  // The tilt answers the pointer's speed, springs towards it and decays, so
  // a still pointer leaves the surface level; the shine follows the pointer.
  function tilt(el) {
    const shine = span("effect-shine");
    if (getComputedStyle(el).position === "static") el.classList.add("effect-positioned");
    el.append(shine);
    let last = null;
    let rx = 0;
    let ry = 0;
    let vx = 0;
    let vy = 0;
    let raf = 0;
    const max = () => Number(el.getAttribute("data-tilt")) || 12;
    const loop = () => {
      const m = max();
      rx += (Math.max(-m, Math.min(m, -vy * 9)) - rx) * 0.18;
      ry += (Math.max(-m, Math.min(m, vx * 9)) - ry) * 0.18;
      vx *= 0.88;
      vy *= 0.88;
      el.style.setProperty("--tilt-x", `${rx.toFixed(2)}deg`);
      el.style.setProperty("--tilt-y", `${ry.toFixed(2)}deg`);
      const moving = Math.abs(rx) > 0.05 || Math.abs(ry) > 0.05 || Math.abs(vx) > 0.01 || Math.abs(vy) > 0.01;
      raf = moving ? requestAnimationFrame(loop) : 0;
    };
    el.addEventListener("pointermove", (event) => {
      if (touch(event) || still()) return;
      const now = performance.now();
      if (last) {
        const dt = Math.max(8, now - last.t);
        vx = (event.clientX - last.x) / dt;
        vy = (event.clientY - last.y) / dt;
      }
      last = { x: event.clientX, y: event.clientY, t: now };
      const box = el.getBoundingClientRect();
      el.style.setProperty("--tilt-sx", `${((event.clientX - box.left) / box.width) * 100}%`);
      el.style.setProperty("--tilt-sy", `${((event.clientY - box.top) / box.height) * 100}%`);
      el.classList.add("is-tilting");
      if (!raf) raf = requestAnimationFrame(loop);
    });
    el.addEventListener("pointerleave", () => {
      last = null;
      el.classList.remove("is-tilting");
    });
  }
  globalThis.uiInit("[data-tilt]", tilt);

  /* ------------------------------------------------------------ spotlight */
  function spotlight(group) {
    const items = () => {
      const marked = group.querySelectorAll("[data-spotlight-item]");
      return marked.length ? [...marked] : [...group.children];
    };
    const prepare = (item) => {
      if (item.querySelector(":scope > .effect-spotlight")) return;
      if (getComputedStyle(item).position === "static") item.classList.add("effect-positioned");
      item.prepend(span("effect-spotlight"));
    };
    let raf = 0;
    let at = null;
    const paint = () => {
      raf = 0;
      if (!at) return;
      for (const item of items()) {
        prepare(item);
        const box = item.getBoundingClientRect();
        const glow = item.querySelector(":scope > .effect-spotlight");
        glow.style.setProperty("--spotlight-x", `${at.x - box.left}px`);
        glow.style.setProperty("--spotlight-y", `${at.y - box.top}px`);
      }
    };
    group.addEventListener("pointermove", (event) => {
      if (touch(event) || still()) return;
      at = { x: event.clientX, y: event.clientY };
      group.classList.add("is-lit");
      if (!raf) raf = requestAnimationFrame(paint);
    });
    group.addEventListener("pointerleave", () => group.classList.remove("is-lit"));
  }
  globalThis.uiInit("[data-spotlight]", spotlight);

  /* ---------------------------------------------------------------- burst */
  const COLORS = ["--color-accent", "--color-success", "--color-warning", "--color-danger", "--color-info"];

  function burst(target) {
    if (still() || !target) return;
    const box = target instanceof Element ? target.getBoundingClientRect() : target;
    const layer = span("effect-burst");
    layer.style.left = `${box.left + box.width / 2}px`;
    layer.style.top = `${box.top + box.height / 2}px`;
    const count = 18;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const distance = 50 + Math.random() * 50;
      const bit = span("effect-burst__bit");
      bit.style.setProperty("--burst-x", `${Math.cos(angle) * distance * 1.4}px`);
      bit.style.setProperty("--burst-y", `${Math.sin(angle) * distance - 20}px`);
      bit.style.setProperty("--burst-turn", `${(Math.random() - 0.5) * 720}deg`);
      bit.style.setProperty("--burst-color", `var(${COLORS[i % COLORS.length]})`);
      layer.append(bit);
    }
    document.body.append(layer);
    let left = count;
    layer.addEventListener("animationend", () => {
      if (--left === 0) layer.remove();
    });
    setTimeout(() => layer.remove(), 3000);
  }

  // "click": every click. "swap": when the request the element started
  // succeeds — at the element's place as it was, since the reply may
  // replace it.
  document.addEventListener("click", (event) => {
    const el = event.target.closest?.("[data-burst]");
    if (!el || el.matches(":disabled")) return;
    if (el.getAttribute("data-burst") === "click") {
      burst(el);
      return;
    }
    if (!el.hasAttribute("data-action") || el.matches("form")) return;
    const box = el.getBoundingClientRect();
    globalThis.uiRequests.watch(el).done = (ok) => ok && burst(el.isConnected ? el : box);
  });
  document.addEventListener("submit", (event) => {
    const form = event.target;
    if (!form?.matches?.("form[data-action]")) return;
    const el = event.submitter?.closest?.("[data-burst]") ??
      (form.matches("[data-burst]") ? form : null);
    if (!el || el.getAttribute("data-burst") === "click") return;
    const box = el.getBoundingClientRect();
    globalThis.uiRequests.watch(event.submitter ?? form, form).done = (ok) => ok && burst(el.isConnected ? el : box);
  });

  /* ---------------------------------------------------------- focus glide */
  // The frame a ring belongs around: a compound field's wrapper, else the
  // control itself (the same frames that draw :has(:focus-visible) rings).
  const FRAMES =
    ".input-group, .input-icon, .combobox__field, .number-input, .timepicker__field, .editor, .transfer__list, .dropzone__area";
  const PAD = 3;

  function glide(region) {
    const ring = span("effect-glide");
    const inBody = region === document.body;
    region.append(ring);
    region.classList.add("is-gliding");
    let current = null;
    const place = () => {
      if (!current?.isConnected) return;
      const frame = current.closest(FRAMES) ?? current;
      const r = frame.getBoundingClientRect();
      const base = inBody ? { left: -scrollX, top: -scrollY } : region.getBoundingClientRect();
      const offX = inBody ? 0 : region.clientLeft - region.scrollLeft;
      const offY = inBody ? 0 : region.clientTop - region.scrollTop;
      ring.style.setProperty("--glide-x", `${r.left - base.left - offX - PAD}px`);
      ring.style.setProperty("--glide-y", `${r.top - base.top - offY - PAD}px`);
      ring.style.setProperty("--glide-w", `${r.width + PAD * 2}px`);
      ring.style.setProperty("--glide-h", `${r.height + PAD * 2}px`);
      const radius = parseFloat(getComputedStyle(frame).borderTopLeftRadius) || 0;
      ring.style.setProperty("--glide-r", `${radius + PAD}px`);
    };
    region.addEventListener("focusin", (event) => {
      if (forced()) {
        region.classList.remove("is-gliding");
        return;
      }
      region.classList.add("is-gliding");
      if (!event.target.matches(":focus-visible")) {
        ring.classList.remove("is-on");
        current = null;
        return;
      }
      // The first focus appears in place; later ones travel from the last.
      ring.classList.toggle("is-jump", !current || reduced());
      current = event.target;
      place();
      ring.classList.toggle(
        "is-danger",
        current.getAttribute("aria-invalid") === "true" || !!current.closest(".combobox--invalid"),
      );
      void ring.offsetWidth;
      ring.classList.add("is-on");
      requestAnimationFrame(() => ring.classList.remove("is-jump"));
    });
    region.addEventListener("focusout", (event) => {
      if (region.contains(event.relatedTarget)) return;
      ring.classList.remove("is-on");
      current = null;
    });
    // A field the validator just marked invalid turns the ring red.
    new MutationObserver(() => {
      if (current) ring.classList.toggle("is-danger", current.getAttribute("aria-invalid") === "true");
    }).observe(region, { subtree: true, attributes: true, attributeFilter: ["aria-invalid"] });
    const follow = () => current && place();
    addEventListener("resize", follow, { passive: true });
    document.addEventListener("scroll", follow, { capture: true, passive: true });
  }
  globalThis.uiInit("[data-focus-glide]", glide);

  /* ---------------------------------------------------------------- morph */
  // [data-morph="name"] → view-transition-name (CSSOM), so the runtime's
  // View Transition morphs the old element into the new one of the same
  // name. A name already in use by another element in the document is not
  // given twice: a duplicate would make the browser abort the transition
  // (and with it the swap's animation) for the whole page.
  const owners = new Map();
  const safe = (name) => `morph-${name.replace(/[^\w-]/g, "_")}`;
  globalThis.uiInit("[data-morph]", (el) => {
    const name = safe(el.getAttribute("data-morph") ?? "");
    const owner = owners.get(name);
    if (owner && owner !== el && owner.isConnected) return;
    owners.set(name, el);
    el.style.setProperty("view-transition-name", name);
    el.style.setProperty("view-transition-class", "morph");
  });

  /* ----------------------------------------------------------------- beam */
  // The light turns on a registered <angle>: an unregistered custom
  // property animates in one jump, so where CSS.registerProperty (the same
  // support as @property) or mask-composite is missing nothing is added
  // and the border stays accent-coloured ([data-beam]:not(.has-beam)).
  const beamable = (() => {
    if (typeof CSS === "undefined" || typeof CSS.registerProperty !== "function") return false;
    if (!CSS.supports("mask-composite", "exclude") && !CSS.supports("-webkit-mask-composite", "xor")) return false;
    try {
      CSS.registerProperty({ name: "--beam-angle", syntax: "<angle>", inherits: false, initialValue: "0deg" });
    } catch {
      // Registered already (a second copy of the bundle): that is fine.
    }
    return true;
  })();
  globalThis.uiInit("[data-beam]", (host) => {
    if (!beamable || host.querySelector(":scope > .effect-beam")) return;
    if (getComputedStyle(host).position === "static") host.classList.add("effect-positioned");
    host.append(span("effect-beam"));
    host.classList.add("has-beam");
  });

  /* ----------------------------------------------------------------- dock */
  // Items grow by a Gaussian of their resting centre's distance from the
  // pointer, and are laid out again side by side from the row's middle —
  // as transforms: `scale` from the bottom edge, `translate` along the row.
  // Measured at rest (offsetLeft ignores transforms), so the growth never
  // feeds back into itself.
  const fine = typeof matchMedia === "function" ? matchMedia("(hover: hover) and (pointer: fine)") : null;
  const DOCK_MAX = 1.75;
  function dock(host) {
    const max = Math.max(1, parseFloat(host.getAttribute("data-dock")) || DOCK_MAX);
    if (getComputedStyle(host).position === "static") host.classList.add("effect-positioned");
    host.classList.add("effect-dock");
    const items = () => {
      const marked = [...host.querySelectorAll("[data-dock-item]")];
      return marked.length ? marked : [...host.children];
    };
    let rest = null;
    let x = 0;
    let frame = 0;
    let timer = 0;
    const can = (event) => event.pointerType === "mouse" && (fine?.matches ?? false) && !still();
    const phase = (name, ms) => {
      host.classList.remove("is-dock-entering", "is-dock-settling");
      clearTimeout(timer);
      if (!name) return;
      host.classList.add(name);
      timer = setTimeout(() => {
        host.classList.remove(name);
        if (name === "is-dock-settling") host.classList.remove("is-docking");
      }, ms);
    };
    const retip = () => {
      const tip = document.getElementById("ui-tip");
      const item = rest?.find((r) => r.el.matches(":hover"))?.el;
      const anchor = item?.matches("[data-tip]") ? item : item?.querySelector("[data-tip]");
      if (!tip?.classList.contains("is-open") || !anchor) return;
      globalThis.uiFloat?.place(anchor, tip, { side: "top", align: "center", offset: 6 });
    };
    const apply = () => {
      frame = 0;
      if (!rest?.length) return;
      const sigma = rest[0].width * 1.25;
      const scales = rest.map((r) => {
        const d = x - (r.left + r.width / 2);
        return 1 + (max - 1) * Math.exp(-(d * d) / (2 * sigma * sigma));
      });
      const extra = rest.reduce((sum, r, i) => sum + r.width * (scales[i] - 1), 0);
      let start = rest[0].left - extra / 2;
      rest.forEach((r, i) => {
        const width = r.width * scales[i];
        const shift = start + width / 2 - (r.left + r.width / 2);
        r.el.style.scale = scales[i].toFixed(3);
        r.el.style.translate = `${shift.toFixed(2)}px 0`;
        const next = rest[i + 1];
        start += width + (next ? next.left - r.left - r.width : 0);
      });
      host.style.setProperty("--dock-spread", `${(extra / 2).toFixed(2)}px`);
      retip();
    };
    const settle = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      if (!rest) return;
      phase("is-dock-settling", 240);
      rest.forEach((r) => {
        r.el.style.scale = "1";
        r.el.style.translate = "0px 0";
      });
      host.style.setProperty("--dock-spread", "0px");
      rest = null;
    };
    host.addEventListener("pointerenter", (event) => {
      if (!can(event)) return;
      rest = items().map((el) => {
        el.classList.add("effect-dock-item");
        return { el, left: el.offsetLeft, width: el.offsetWidth };
      }).sort((a, b) => a.left - b.left);
      host.style.setProperty("--dock-edge-x", `${host.clientLeft}px`);
      host.style.setProperty("--dock-edge-y", `${host.clientTop}px`);
      host.classList.add("is-docking");
      phase("is-dock-entering", 160);
    });
    host.addEventListener("pointermove", (event) => {
      if (!rest || !can(event)) return;
      x = event.clientX - host.getBoundingClientRect().left - host.clientLeft;
      if (!frame) frame = requestAnimationFrame(apply);
    });
    host.addEventListener("pointerleave", settle);
    // A press or a key is work, not browsing: the row settles back.
    host.addEventListener("pointerdown", (event) => {
      if (event.pointerType !== "mouse") settle();
    });
  }
  globalThis.uiInit("[data-dock]", dock);

  globalThis.uiEffects = { ripple, burst };
})();
