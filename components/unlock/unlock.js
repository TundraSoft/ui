/*
 * UnlockSequence: moves `data-unlock` on a frame through
 * locked → verifying → open (or → error) around a rAPId form post.
 *
 * - A submit of a `form[data-action]` inside the frame's card (capture
 *   phase, after form.js has vetoed an invalid one) is remembered; the
 *   runtime's `rapid:request` in the same task confirms the request left,
 *   and the frame goes `verifying`: focus waits on the seal, the doors'
 *   seal gets its way to the frame's middle (`--unlock-lift`, CSSOM), a
 *   disintegrating card is cloned into tiles (below).
 * - `rapid:swapped` inside a verifying frame: a 2xx reply holding
 *   `[data-unlock-open]` plays `open` once `data-unlock-min` ms (560) have
 *   passed since the submit, waits for the opening to finish, fires the
 *   cancelable `unlock:open` (detail: { next }) and, unless it was
 *   prevented, loads `data-unlock-next` (same origin only). Any other reply
 *   (the form again, 422) plays `error`: the card comes back, the seal (or
 *   the card) shakes, focus goes to the first invalid field, else a
 *   password or code field, else the first field. `rapid:error` does the
 *   same and shows the frame's alert (worded by `labels.failed`).
 * - The pill's words come from `data-label-<state word>`; it is a status
 *   region, so each change is announced politely. `unlock:state` (detail:
 *   { state }) bubbles from the frame on every change.
 * - Reduced motion: no clones, no waiting — the state changes and the next
 *   page loads at once. Without the runtime nothing here runs: the form
 *   posts as usual.
 *
 * Disintegrate: the card is cloned once with ids, names, `for`, ARIA
 * references and rAPId hooks stripped; that clone is cloned again per tile
 * into an `aria-hidden`, `inert` `.unlock__dust` layer over the card, each
 * tile clipped to its square with `clip-path` set through the CSSOM (no
 * inline style attribute in the markup), then animated with WAAPI: up and
 * towards the inline end, turning and fading, staggered from the
 * inline-start edge across. The card is hidden while they play and shown
 * again on a refusal; the layer is removed when they end.
 *
 * `uiUnlock.set(frame, state)`, `uiUnlock.reset(frame)` (back to locked,
 * clones gone) and `uiUnlock.arrive(frame)` (replay the arrival) are for
 * other scripts (lock-screen.js).
 */
(() => {
  const FRAME = "[data-unlock]";
  const WORD = { locked: "locked", verifying: "verifying", open: "unlocked", error: "error" };
  const ENGLISH = {
    locked: "Locked",
    verifying: "Verifying…",
    unlocked: "Unlocked",
    error: "Still locked",
  };
  const FIELDS = "input:not([type=hidden]):not([disabled]), textarea:not([disabled]), select:not([disabled])";
  const STRIP = [
    "id",
    "name",
    "for",
    "form",
    "aria-labelledby",
    "aria-describedby",
    "aria-controls",
    "aria-owns",
    "aria-activedescendant",
    "aria-live",
    "aria-busy",
    "data-busy",
    "role",
    "autofocus",
    "data-action",
    "data-load",
    "tabindex",
  ];

  const memory = new WeakMap();
  const of = (frame) => {
    let m = memory.get(frame);
    if (!m) memory.set(frame, m = { started: 0, dust: null, token: 0 });
    return m;
  };
  const reduced = () => globalThis.uiMotion?.reduced?.() ?? matchMedia("(prefers-reduced-motion: reduce)").matches;
  const words = (frame, key) => frame.getAttribute(`data-label-${key}`) || ENGLISH[key];
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function set(frame, state) {
    if (!frame || !WORD[state]) return;
    frame.setAttribute("data-unlock", state);
    const say = frame.querySelector("[data-unlock-say]");
    const text = words(frame, WORD[state]);
    if (say && say.textContent !== text) say.textContent = text;
    frame.dispatchEvent(new CustomEvent("unlock:state", { bubbles: true, detail: { state } }));
  }

  /** What the opening (or any state change) set moving, finished. */
  function settled(frame) {
    if (reduced() || typeof frame.getAnimations !== "function") return Promise.resolve();
    getComputedStyle(frame).opacity;
    const running = frame.getAnimations({ subtree: true }).filter((a) =>
      Number.isFinite(a.effect?.getComputedTiming?.().endTime)
    );
    const longest = Math.max(0, ...running.map((a) => a.effect.getComputedTiming().endTime));
    return Promise.race([Promise.allSettled(running.map((a) => a.finished)), wait(longest + 80)]);
  }

  /** The seal's way to the middle of the frame's visible part (doors only). */
  function lift(frame) {
    const seal = frame.querySelector(".unlock__seal");
    if (!seal || reduced() || frame.getAttribute("data-unlock-effect") !== "doors") {
      frame.style.removeProperty("--unlock-lift");
      return;
    }
    frame.style.removeProperty("--unlock-lift");
    const box = frame.getBoundingClientRect();
    const top = Math.max(box.top, 0);
    const bottom = Math.min(box.bottom, innerHeight);
    const middle = (top + bottom) / 2;
    const r = seal.getBoundingClientRect();
    frame.style.setProperty("--unlock-lift", `${Math.round(middle - (r.top + r.height / 2))}px`);
  }

  function strip(node) {
    for (const el of [node, ...node.querySelectorAll("*")]) {
      for (const name of STRIP) el.removeAttribute(name);
    }
    node.classList.remove("unlock__card", "is-shaking");
    return node;
  }

  function clearDust(frame) {
    const m = of(frame);
    if (m.dust) {
      for (const a of m.dust.animations) a.cancel();
      m.dust.layer.remove();
      m.dust = null;
    }
    frame.querySelector(".unlock__card")?.classList.remove("is-dusted");
  }

  function disintegrate(frame) {
    const card = frame.querySelector(".unlock__card");
    if (!card || reduced() || typeof card.animate !== "function") return;
    clearDust(frame);
    const box = card.getBoundingClientRect();
    const host = frame.getBoundingClientRect();
    if (box.width < 8 || box.height < 8) return;
    const rtl = getComputedStyle(frame).direction === "rtl";
    const cols = Math.min(14, Math.max(6, Math.round(box.width / 36)));
    const rows = Math.min(10, Math.max(4, Math.round(box.height / 36)));
    const w = box.width / cols;
    const h = box.height / rows;
    const layer = document.createElement("div");
    layer.className = "unlock__dust";
    layer.setAttribute("aria-hidden", "true");
    layer.inert = true;
    layer.style.left = `${box.left - host.left}px`;
    layer.style.top = `${box.top - host.top}px`;
    layer.style.width = `${box.width}px`;
    layer.style.height = `${box.height}px`;
    const model = strip(card.cloneNode(true));
    const ease = getComputedStyle(frame).getPropertyValue("--ease-out").trim() || "ease-out";
    const beat = parseFloat(getComputedStyle(frame).getPropertyValue("--unlock-beat")) || 280;
    const grains = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const grain = model.cloneNode(true);
        const left = c * w;
        const top = r * h;
        grain.style.clipPath = `inset(${top}px ${box.width - left - w}px ${box.height - top - h}px ${left}px)`;
        layer.append(grain);
        grains.push({ grain, order: rtl ? cols - 1 - c : c });
      }
    }
    frame.append(layer);
    card.classList.add("is-dusted");
    const away = rtl ? -1 : 1;
    const spread = beat * 2;
    const animations = grains.map(({ grain, order }) => {
      const dx = away * (box.width * 0.15 + Math.random() * box.width * 0.3);
      const dy = -(h + Math.random() * box.height * 0.35);
      const turn = (Math.random() - 0.5) * 70;
      return grain.animate([
        { transform: "none", opacity: 1 },
        { transform: `translate(${dx * 0.3}px, ${dy * 0.3}px) rotate(${turn * 0.3}deg)`, opacity: 0.9, offset: 0.3 },
        { transform: `translate(${dx}px, ${dy}px) rotate(${turn}deg)`, opacity: 0 },
      ], {
        duration: beat * 2.2 + Math.random() * beat,
        delay: (order / cols) * spread + Math.random() * beat * 0.5,
        easing: ease,
        fill: "both",
      });
    });
    const m = of(frame);
    m.dust = { layer, animations };
    Promise.allSettled(animations.map((a) => a.finished)).then(() => {
      if (m.dust?.layer === layer) {
        layer.remove();
        m.dust = null;
      }
    });
  }

  function verify(frame) {
    const m = of(frame);
    m.started = performance.now();
    m.token++;
    const alert = frame.querySelector("[data-unlock-alert]");
    if (alert) alert.hidden = true;
    lift(frame);
    if (frame.getAttribute("data-unlock-effect") === "disintegrate") disintegrate(frame);
    set(frame, "verifying");
    frame.querySelector(".unlock__seal")?.focus({ preventScroll: true });
  }

  /** Waits out the rest of the minimum verifying time; false when a newer submit took over. */
  async function held(frame) {
    const m = of(frame);
    const token = m.token;
    const min = Number(frame.getAttribute("data-unlock-min") ?? 560) || 0;
    const left = reduced() ? 0 : Math.max(0, min - (performance.now() - m.started));
    if (left) await wait(left);
    // A swap's View Transition still painting: let it finish first.
    await document.activeViewTransition?.finished?.catch(() => {});
    return of(frame).token === token && frame.getAttribute("data-unlock") === "verifying";
  }

  function sameOrigin(next) {
    try {
      const url = new URL(next, location.href);
      return url.origin === location.origin ? url.href : null;
    } catch {
      return null;
    }
  }

  async function open(frame, next) {
    if (!(await held(frame))) return;
    set(frame, "open");
    await settled(frame);
    clearDust(frame);
    const go = next ? sameOrigin(next) : null;
    const allowed = frame.dispatchEvent(
      new CustomEvent("unlock:open", { bubbles: true, cancelable: true, detail: { next: go } }),
    );
    if (allowed && go) location.assign(go);
  }

  async function refuse(frame, failed) {
    if (!(await held(frame))) return;
    clearDust(frame);
    const alert = frame.querySelector("[data-unlock-alert]");
    // The alert's words are in the markup (labels.failed).
    if (alert && failed) alert.hidden = false;
    set(frame, "error");
    const shaker = frame.querySelector(".unlock__mark") ?? frame.querySelector(".unlock__card");
    globalThis.uiMotion?.beat(shaker, "is-shaking");
    const card = frame.querySelector(".unlock__card");
    const field = card?.querySelector('[aria-invalid="true"]') ??
      card?.querySelector('input[type="password"], input[autocomplete="one-time-code"]') ??
      card?.querySelector(FIELDS);
    if (field) {
      field.focus({ preventScroll: true });
      if (typeof field.select === "function" && field.type !== "hidden") field.select();
    } else card?.querySelector("button, a[href]")?.focus({ preventScroll: true });
  }

  function reset(frame) {
    if (!frame) return;
    of(frame).token++;
    clearDust(frame);
    frame.querySelector("[data-unlock-alert]")?.setAttribute("hidden", "");
    frame.style.removeProperty("--unlock-lift");
    set(frame, "locked");
  }

  function arrive(frame) {
    if (!frame || reduced()) return;
    frame.classList.remove("is-arriving");
    void frame.offsetWidth;
    frame.classList.add("is-arriving");
    settled(frame).then(() => frame.classList.remove("is-arriving"));
  }

  // The submit a rapid:request in the same task belongs to.
  let pending = null;
  document.addEventListener("submit", (event) => {
    const form = event.target;
    if (event.defaultPrevented || !(form instanceof HTMLFormElement) || !form.dataset.action) return;
    const frame = form.closest(".unlock__card")?.closest(FRAME);
    if (!frame || !globalThis.rapid?.swap) return;
    const state = frame.getAttribute("data-unlock");
    if (state !== "locked" && state !== "error") return;
    pending = frame;
    setTimeout(() => {
      if (pending === frame) pending = null;
    });
  }, true);

  document.addEventListener("rapid:request", (event) => {
    const frame = event.target instanceof Element ? event.target.closest(FRAME) : null;
    if (!frame || frame !== pending) return;
    pending = null;
    verify(frame);
  });

  document.addEventListener("rapid:swapped", (event) => {
    const node = event.target;
    const frame = node instanceof Element ? node.closest(FRAME) : null;
    if (!frame || frame.getAttribute("data-unlock") !== "verifying") return;
    const status = Number(event.detail?.status ?? 200);
    const marker = node.matches("[data-unlock-open]") ? node : node.querySelector("[data-unlock-open]");
    if (status >= 200 && status < 300 && marker) open(frame, marker.getAttribute("data-unlock-next"));
    else refuse(frame, false);
  });

  document.addEventListener("rapid:error", (event) => {
    const frame = event.target instanceof Element ? event.target.closest(FRAME) : null;
    if (!frame || frame.getAttribute("data-unlock") !== "verifying") return;
    refuse(frame, true);
  });

  // Back to a page the browser kept (bfcache): shut again.
  addEventListener("pageshow", (event) => {
    if (!event.persisted) return;
    document.querySelectorAll(FRAME).forEach((frame) => {
      const state = frame.getAttribute("data-unlock");
      if (state === "verifying" || state === "open") reset(frame);
    });
  });

  globalThis.uiUnlock = { set, reset, arrive };
})();
