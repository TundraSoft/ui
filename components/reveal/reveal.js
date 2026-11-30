/*
 * Scroll effects, three in one file:
 *
 * 1. Reveal: `[data-reveal]` blocks get `is-revealed` as they enter the
 *    viewport (IntersectionObserver). `[data-reveal-repeat]` loses it
 *    again on the way out. Inside a `[data-reveal-stagger]` group each
 *    child is numbered (`--reveal-index`, CSSOM) so the stylesheet delays
 *    it by that many steps. Blocks already on screen at init reveal at
 *    once, and so does any block above the viewport — at init (a page
 *    opened at an anchor) and whenever the page jumps past one without
 *    it ever crossing the viewport; under reduced motion everything
 *    reveals immediately.
 *
 * 2. Parallax: `[data-parallax="0.2"]` blocks drift against the scroll
 *    by that fraction of their distance from the viewport's centre —
 *    only while on screen, one transform per animation frame, and never
 *    under reduced motion or on a coarse pointer (a phone composites its
 *    own scroll; a transform per frame on top of it judders).
 *
 * 3. Lazy sections: `[data-lazy-section][data-action]` are fetched with
 *    `window.rapid.swap(url, section)` when they come within their
 *    `data-lazy-margin` (default 200px) of the viewport. Without the
 *    runtime the section keeps what it holds (`data-lazy-inert`).
 *
 * 4. Reading progress: `[data-scroll-progress]` gets `--scroll-progress`
 *    (0–1, CSSOM) per scroll frame — the page's own progress, or that of
 *    the element the attribute's selector names. A page-wide bar is left
 *    to CSS where `animation-timeline: scroll()` exists.
 *
 * 5. Count-up: `[data-count-up]` counts from `data-count-from` to its
 *    value over `data-count-duration` ms the first time it is seen,
 *    writing `Intl.NumberFormat` output each frame and ending on the text
 *    the server rendered. Nothing moves under reduced motion.
 *
 * 6. Scroll steps: inside `[data-scroll-steps]`, the `[data-scroll-step]`
 *    whose text is nearest the middle of the viewport is current — `is-active` +
 *    `aria-current="step"` on it, `is-active` on the stage's matching
 *    `[data-scroll-step-media]`.
 */
(() => {
  const reduced = () => globalThis.uiMotion.reduced(); // shared/js/motion.js
  const coarse = () => typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
  const hasIO = typeof IntersectionObserver === "function";

  /* ------------------------------------------------------------ reveal */
  function reveal(el) {
    el.classList.add("is-revealed");
  }

  // Blocks still waiting for their first reveal (not `data-reveal-repeat`).
  const pending = new Set();

  function revealed(el) {
    reveal(el);
    if (el.hasAttribute("data-reveal-repeat")) return;
    pending.delete(el);
    revealObserver?.unobserve(el);
  }

  // A jump (an anchor link, Home, a scrollbar drag) can carry a block from
  // below the viewport to above it without it ever intersecting, so the
  // observer never fires for it — and a fade block would stay invisible.
  // Anything whose top is above the viewport has been passed: reveal it.
  // Runs on every observer callback and when a scroll settles.
  function sweep() {
    for (const el of pending) {
      if (!el.isConnected) {
        pending.delete(el);
        continue;
      }
      if (el.getBoundingClientRect().top < 0) revealed(el);
    }
  }

  const revealObserver = hasIO
    ? new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) revealed(e.target);
        else if (e.target.hasAttribute("data-reveal-repeat")) e.target.classList.remove("is-revealed");
      }
      sweep();
    }, { rootMargin: "0px 0px -10% 0px", threshold: 0.05 })
    : null;

  let sweepTimer = 0;
  const scheduleSweep = () => {
    if (!pending.size) return;
    clearTimeout(sweepTimer);
    sweepTimer = setTimeout(sweep, 100);
  };
  if (revealObserver) {
    addEventListener("scroll", scheduleSweep, { passive: true });
    addEventListener("hashchange", () => requestAnimationFrame(sweep));
  }

  const watched = new WeakSet();
  function initReveal(root) {
    root.querySelectorAll?.("[data-reveal-stagger]").forEach((group) => {
      Array.from(group.children).forEach((child, i) => child.style.setProperty("--reveal-index", String(i)));
    });
    root.querySelectorAll?.("[data-reveal]").forEach((el) => {
      if (watched.has(el)) return;
      watched.add(el);
      if (!revealObserver || reduced()) {
        reveal(el);
        return;
      }
      const r = el.getBoundingClientRect();
      // Already on screen, or above it (a page opened at an anchor further
      // down): no reason to wait for a scroll.
      const repeat = el.hasAttribute("data-reveal-repeat");
      if (r.top < innerHeight && (r.bottom > 0 || !repeat)) {
        reveal(el);
        if (!repeat) return;
      }
      if (!repeat) pending.add(el);
      revealObserver.observe(el);
    });
  }

  /* ---------------------------------------------------------- parallax */
  const active = new Set();
  let frame = 0;

  function paint() {
    frame = 0;
    const vh = innerHeight;
    for (const el of active) {
      const factor = parseFloat(el.getAttribute("data-parallax")) || 0;
      const r = el.getBoundingClientRect();
      const centre = r.top + r.height / 2 - vh / 2;
      el.style.transform = `translate3d(0, ${Math.round(-centre * factor)}px, 0)`;
    }
  }

  const schedule = () => {
    if (!frame && active.size) frame = requestAnimationFrame(paint);
  };

  const parallaxObserver = hasIO
    ? new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) active.add(e.target);
        else {
          active.delete(e.target);
          e.target.style.removeProperty("transform");
        }
      }
      schedule();
    }, { rootMargin: "20% 0px" })
    : null;

  const parallaxed = new WeakSet();
  function initParallax(root) {
    if (!parallaxObserver || reduced() || coarse()) return;
    root.querySelectorAll?.("[data-parallax]").forEach((el) => {
      if (parallaxed.has(el)) return;
      parallaxed.add(el);
      parallaxObserver.observe(el);
    });
  }

  addEventListener("scroll", schedule, { passive: true });
  addEventListener("resize", schedule, { passive: true });

  /* ------------------------------------------------------ lazy sections */
  const lazyObservers = new Map(); // rootMargin → observer

  function load(section) {
    const url = section.getAttribute("data-action");
    const rapid = globalThis.rapid;
    if (!url || typeof rapid?.swap !== "function") {
      section.setAttribute("data-lazy-inert", "");
      return;
    }
    section.setAttribute("data-lazy-loading", "");
    Promise.resolve(rapid.swap(url, section)).catch(() => {}).then(() => {
      section.removeAttribute("data-lazy-loading");
    });
  }

  const lazied = new WeakSet();
  function initLazy(root) {
    root.querySelectorAll?.("[data-lazy-section][data-action]").forEach((section) => {
      if (lazied.has(section) || section.hasAttribute("data-lazy-inert")) return;
      lazied.add(section);
      if (!hasIO) {
        load(section);
        return;
      }
      const margin = section.getAttribute("data-lazy-margin") || "200px 0px";
      let observer = lazyObservers.get(margin);
      if (!observer) {
        observer = new IntersectionObserver((entries) => {
          for (const e of entries) {
            if (!e.isIntersecting) continue;
            observer.unobserve(e.target);
            load(e.target);
          }
        }, { rootMargin: margin });
        lazyObservers.set(margin, observer);
      }
      observer.observe(section);
    });
  }

  /* --------------------------------------------------- scroll progress */
  const progressBars = new Set();
  const cssProgress = typeof CSS !== "undefined" && CSS.supports?.("animation-timeline: scroll()");

  function paintProgress() {
    const doc = document.documentElement;
    for (const bar of progressBars) {
      if (!bar.isConnected) {
        progressBars.delete(bar);
        continue;
      }
      const sel = bar.getAttribute("data-scroll-progress");
      let p;
      if (sel) {
        const target = document.querySelector(sel);
        if (!target) continue;
        const r = target.getBoundingClientRect();
        const span = r.height - innerHeight;
        // Taller than the viewport: how much of it has been read. Shorter:
        // how far it has travelled up through the viewport.
        p = span > 0 ? -r.top / span : (innerHeight - r.top) / (innerHeight + r.height);
      } else {
        const span = doc.scrollHeight - innerHeight;
        p = span <= 0 ? 1 : doc.scrollTop / span;
      }
      bar.style.setProperty("--scroll-progress", String(Math.min(1, Math.max(0, p))));
    }
  }

  let progressFrame = 0;
  const scheduleProgress = () => {
    if (!progressFrame && progressBars.size) {
      progressFrame = requestAnimationFrame(() => {
        progressFrame = 0;
        paintProgress();
      });
    }
  };

  function initProgress(root) {
    root.querySelectorAll?.("[data-scroll-progress]").forEach((bar) => {
      // A page-wide bar draws itself where the browser has scroll timelines.
      if (cssProgress && bar.getAttribute("data-scroll-progress") === "") return;
      progressBars.add(bar);
    });
    if (root.matches?.("[data-scroll-progress]")) progressBars.add(root);
    paintProgress();
  }

  addEventListener("scroll", scheduleProgress, { passive: true });
  addEventListener("resize", scheduleProgress, { passive: true });

  /* ---------------------------------------------------------- count-up */
  function formatter(el, decimals) {
    const format = el.getAttribute("data-count-format") || "number";
    const locale = el.getAttribute("data-count-locale") || document.documentElement.lang || "en";
    const opts = { maximumFractionDigits: decimals, minimumFractionDigits: decimals };
    if (format === "compact") {
      Object.assign(opts, { notation: "compact", maximumFractionDigits: 1, minimumFractionDigits: 0 });
    } else if (format === "percent") opts.style = "percent";
    else if (format.startsWith("currency:")) Object.assign(opts, { style: "currency", currency: format.slice(9) });
    try {
      return new Intl.NumberFormat(locale, opts);
    } catch {
      return new Intl.NumberFormat("en", { maximumFractionDigits: decimals, minimumFractionDigits: decimals });
    }
  }

  function countUp(el) {
    const to = parseFloat(el.getAttribute("data-count-up"));
    const from = parseFloat(el.getAttribute("data-count-from")) || 0;
    const ms = parseInt(el.getAttribute("data-count-duration"), 10) || 1200;
    const decimals = parseInt(el.getAttribute("data-count-decimals"), 10) || 0;
    const final = el.textContent;
    if (!Number.isFinite(to) || reduced()) return;
    const fmt = formatter(el, decimals);
    const start = performance.now();
    el.setAttribute("data-counting", "");
    const tick = (now) => {
      const t = Math.min(1, (now - start) / ms);
      const eased = 1 - Math.pow(1 - t, 3);
      if (t < 1) {
        el.textContent = fmt.format(from + (to - from) * eased);
        requestAnimationFrame(tick);
      } else {
        el.textContent = final;
        el.removeAttribute("data-counting");
      }
    };
    requestAnimationFrame(tick);
  }

  const countObserver = hasIO
    ? new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        countObserver.unobserve(e.target);
        countUp(e.target);
      }
    }, { threshold: 0.5 })
    : null;

  const counted = new WeakSet();
  function initCountUp(root) {
    root.querySelectorAll?.("[data-count-up]").forEach((el) => {
      if (counted.has(el)) return;
      counted.add(el);
      if (countObserver) countObserver.observe(el);
    });
  }

  /* ------------------------------------------------------ scroll steps */
  // A faded picture cannot hold focus, so focus inside it moves with the
  // step: to the control at the same place in the new picture, or to the
  // step itself when that picture has no controls. The place is remembered
  // while focus is being carried, so a picture with fewer controls does not
  // lose it for the way back. Never scrolls: the reader is mid-scroll.
  const FOCUSABLE = "a[href],button:not([disabled]),input:not([disabled]),select:not([disabled])," +
    'textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
  const controlsIn = (media) => [...media.querySelectorAll(FOCUSABLE)].filter((el) => el.getClientRects().length > 0);
  const carried = new WeakMap();
  function carryFocus(section, index, place) {
    const media = section.querySelector(`[data-scroll-step-media="${index}"]`);
    const controls = media ? controlsIn(media) : [];
    let target = controls[Math.min(place, controls.length - 1)];
    if (!target) {
      target = section.querySelector(`[data-scroll-step="${index}"]`);
      if (!target) return;
      target.setAttribute("tabindex", "-1");
    }
    target.focus({ preventScroll: true });
    carried.set(section, { el: target, place });
  }

  function activate(section, index) {
    const active = document.activeElement;
    const outgoing = active?.closest?.(".scroll-steps__media.is-active");
    const memory = carried.get(section);
    const held = memory?.el === active;
    const place = held
      ? memory.place
      : outgoing && section.contains(outgoing)
      ? controlsIn(outgoing).indexOf(active)
      : -1;
    section.querySelectorAll("[data-scroll-step]").forEach((step) => {
      const on = step.getAttribute("data-scroll-step") === index;
      step.classList.toggle("is-active", on);
      if (on) step.setAttribute("aria-current", "step");
      else step.removeAttribute("aria-current");
    });
    section.querySelectorAll("[data-scroll-step-media]").forEach((media) => {
      media.classList.toggle("is-active", media.getAttribute("data-scroll-step-media") === index);
    });
    if (place >= 0) carryFocus(section, index, place);
  }

  // The current step is the one whose text is nearest the middle of the
  // viewport (0 while the text spans it) — measured on the text, not the
  // step's tall band, so the stage never shows the previous step's media
  // while the next step's text is the one on screen. Measured on scroll,
  // one frame at a time, only for sections that are in view.
  const visibleSteps = new Set();
  let queued = false;
  function pickStep(section) {
    const middle = innerHeight / 2;
    let best = null;
    let distance = Infinity;
    section.querySelectorAll("[data-scroll-step]").forEach((step) => {
      const r = (step.querySelector(".scroll-steps__text") ?? step).getBoundingClientRect();
      const d = r.bottom < middle ? middle - r.bottom : r.top > middle ? r.top - middle : 0;
      if (d < distance) {
        distance = d;
        best = step;
      }
    });
    if (best && !best.classList.contains("is-active")) activate(section, best.getAttribute("data-scroll-step"));
  }
  function scheduleSteps() {
    if (queued || visibleSteps.size === 0) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      for (const section of visibleSteps) {
        if (section.isConnected) pickStep(section);
        else visibleSteps.delete(section);
      }
    });
  }
  const stepObserver = hasIO
    ? new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) visibleSteps.add(e.target);
        else visibleSteps.delete(e.target);
      }
      scheduleSteps();
    })
    : null;
  if (stepObserver) {
    addEventListener("scroll", scheduleSteps, { passive: true });
    addEventListener("resize", scheduleSteps);
  }

  const stepped = new WeakSet();
  function initSteps(root) {
    if (!stepObserver) return;
    root.querySelectorAll?.("[data-scroll-steps]").forEach((section) => {
      if (stepped.has(section)) return;
      stepped.add(section);
      stepObserver.observe(section);
    });
  }

  /* -------------------------------------------------------------- init */
  function initAll(root = document) {
    initReveal(root);
    initParallax(root);
    initLazy(root);
    initProgress(root);
    initCountUp(root);
    initSteps(root);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => initAll());
  else initAll();
  document.addEventListener(
    "rapid:swapped",
    (event) => initAll(event.target instanceof Element ? event.target : document),
  );
})();
