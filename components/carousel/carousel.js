/*
 * Carousel: drives a snapping scroll track (`[data-carousel-track]`).
 * Prev/next scroll one slide (smoothly; instantly under reduced motion),
 * dots jump to a slide, Left/Right and Home/End on the focused track or on
 * one of the carousel's own buttons do the same (keys pressed in a slide's
 * content are that content's). The active slide is worked out from where
 * the track stands, on every scroll and resize, so the dots and the
 * end-state of the buttons stay right however it got there.
 * `data-carousel-loop` wraps at the ends; `data-carousel-autoplay="<ms>"`
 * advances on a timer that pauses while the region is hovered or holds
 * focus, and while it is off screen. Its `[data-pause]` button (the kit's
 * pause control, shared/js/pause.js: `aria-pressed="true"` is paused) stops
 * it for good (the root gets `data-carousel-stopped`) and starts it again:
 * that start holds, with
 * the pointer and focus still on the button, until either next enters the
 * slides. A slide change is announced once the track settles (`uiLive`, in
 * the words of `data-label-position`) — never while the slides rotate by
 * themselves.
 *
 * While every slide fits there is nothing to go to: the root gets
 * `data-carousel-fits` (the stylesheet hides the buttons and dots), and the
 * track is no tab stop then, nor while it is stacked.
 *
 * A stacked carousel (`stack*`: the stylesheet turns the track into a
 * grid) is left alone — no keys, no autoplay. `data-carousel-scroll="page"`
 * drives the track from the page's scroll instead: while it applies (not
 * stacked, not reduced motion, more than one slide) the root gets
 * `data-carousel-pinned` and `--carousel-page-count`, the track's
 * scrollLeft follows the page (each slide holds for `data-carousel-hold`,
 * default 80%, of its screen; the outgoing slide fades while it moves), and buttons, dots and keys scroll the page to a slide's place.
 */
(() => {
  const reduced = () => globalThis.uiMotion.reduced(); // shared/js/motion.js
  const state = new WeakMap();

  const slidesOf = (root) => Array.from(root.querySelectorAll("[data-carousel-slide]"));
  const trackOf = (root) => root.querySelector("[data-carousel-track]");
  const stacked = (root) => {
    const track = trackOf(root);
    return !!track && getComputedStyle(track).display === "grid";
  };
  const pinned = (root) => root.hasAttribute("data-carousel-pinned");
  /** The scrollLeft that brings a slide to the track's start edge. */
  function targetOf(track, slide) {
    const css = getComputedStyle(track);
    const pad = parseFloat(css.paddingInlineStart) || 0;
    const t = track.getBoundingClientRect();
    const r = slide.getBoundingClientRect();
    return track.scrollLeft + (css.direction === "rtl" ? r.right - t.right + pad : r.left - t.left - pad);
  }

  /* ----------------------------------------------------- side buttons */
  // Each side button goes outside the slides by its own size plus a gap
  // when the viewport has that room beside the carousel, otherwise as far
  // out as fits, and at most --space-2 inside the edge.
  const sided = new Set();
  function placeSides(root) {
    const button = root.querySelector(".carousel__side");
    const frame = root.querySelector(".carousel__frame");
    if (!button || !frame) return;
    const size = button.offsetWidth;
    const gap = 12;
    const inside = 8;
    const r = frame.getBoundingClientRect();
    const vw = document.documentElement.clientWidth;
    const rtl = getComputedStyle(root).direction === "rtl";
    const outset = (room) => Math.min(size + gap, Math.max(-inside, room - size - inside));
    const left = outset(r.left);
    const right = outset(vw - r.right);
    root.style.setProperty("--carousel-side-outset-start", `${rtl ? right : left}px`);
    root.style.setProperty("--carousel-side-outset-end", `${rtl ? left : right}px`);
  }

  /* ------------------------------------------------------ page scroll */
  const paged = new Set();
  /** Where the pinned band starts and how far the page scrolls through it. */
  function band(root) {
    const pin = root.querySelector("[data-carousel-pin]");
    const offset = pin ? parseFloat(getComputedStyle(pin).top) || 0 : 0;
    const start = root.getBoundingClientRect().top + scrollY - offset;
    return { start, length: Math.max(1, root.offsetHeight - (pin?.offsetHeight ?? 0)) };
  }

  /**
   * Measure the carousel as a plain row (the measuring class undoes the
   * pin's stretch and an "unfit" stack for one layout, never painted):
   * whether the page's own stack rules apply, and whether the tallest
   * slide fits the pinned frame — the screen under the header minus the
   * bar.
   */
  function measure(root) {
    const pin = root.querySelector("[data-carousel-pin]");
    const track = trackOf(root);
    if (!pin || !track) return { stack: true, fits: false };
    const stack = getComputedStyle(root).getPropertyValue("--carousel-stacked").trim() === "1";
    root.classList.add("carousel--measuring");
    const natural = track.offsetHeight;
    root.classList.remove("carousel--measuring");
    const bar = root.querySelector(".carousel__bar");
    const barHeight = bar && bar.offsetHeight ? bar.offsetHeight + (parseFloat(getComputedStyle(pin).rowGap) || 0) : 0;
    const top = parseFloat(getComputedStyle(pin).top) || 0;
    return { stack, fits: natural <= smallViewport() - top - barHeight + 1 };
  }

  // The pin is sized in svh (the viewport with a phone's toolbars shown),
  // so it fits against that. innerHeight grows when the toolbar hides on
  // scroll, which flipped a carousel between pinned and stacked mid-scroll.
  const hasSvh = CSS.supports("height", "100svh");
  function smallViewport() {
    if (!hasSvh) return innerHeight;
    const probe = document.createElement("div");
    probe.style.cssText = "position:fixed;top:0;width:0;height:100svh;visibility:hidden";
    document.body.append(probe);
    const height = probe.offsetHeight;
    probe.remove();
    return height || innerHeight;
  }

  function layoutPage(root) {
    const n = slidesOf(root).length;
    const m = measure(root);
    const want = n > 1 && !reduced() && !m.stack;
    // Too tall for the frame: a list of the slides, not a clipped pin.
    const unfit = want && !m.fits;
    const on = want && m.fits;
    root.toggleAttribute("data-carousel-unfit", unfit);
    if (on !== pinned(root)) {
      if (on) {
        root.setAttribute("data-carousel-pinned", "");
        root.style.setProperty("--carousel-page-count", String(n));
      } else {
        root.removeAttribute("data-carousel-pinned");
        root.style.removeProperty("--carousel-page-count");
        slidesOf(root).forEach((slide) => slide.style.removeProperty("opacity"));
      }
    }
    if (on) followPage(root);
  }

  /** The share of each slide's screen it stays still (`data-carousel-hold`, 0–0.95). */
  const holdOf = (root) => {
    const h = Number(root.getAttribute("data-carousel-hold"));
    return Number.isFinite(h) && root.hasAttribute("data-carousel-hold") ? Math.max(0, Math.min(0.95, h)) : 0.8;
  };

  function followPage(root) {
    const slides = slidesOf(root);
    const track = trackOf(root);
    const n = slides.length;
    if (!track || n < 2) return;
    const { start, length } = band(root);
    const p = Math.max(0, Math.min(1, (scrollY - start) / length));
    const at = p * (n - 1);
    const i = Math.min(n - 2, Math.floor(at));
    // Each screen between two slides holds half the hold on the one, moves,
    // and holds the other half on the next: the first and last slides get
    // half a hold at the band's ends, the rest a whole one, and the move —
    // two half slides in the frame — is brief.
    const hold = holdOf(root);
    const t = Math.max(0, Math.min(1, (at - i - hold / 2) / (1 - hold)));
    const a = targetOf(track, slides[i]);
    const b = targetOf(track, slides[i + 1]);
    track.scrollLeft = a + (b - a) * t;
    // The outgoing slide fades as it leaves; the incoming one is opaque.
    slides.forEach((slide, k) => {
      if (k === i && t > 0 && t < 1) slide.style.opacity = String(1 - t);
      else slide.style.removeProperty("opacity");
    });
    setActive(root, Math.round(i + t));
  }

  let framed = false;
  function onPageScroll() {
    if (framed || paged.size === 0) return;
    framed = true;
    requestAnimationFrame(() => {
      framed = false;
      for (const root of paged) {
        if (!root.isConnected) paged.delete(root);
        else if (pinned(root)) followPage(root);
      }
    });
  }
  addEventListener("scroll", onPageScroll, { passive: true });
  addEventListener("resize", () => {
    paged.forEach(layoutPage);
    sided.forEach((root) => (root.isConnected ? placeSides(root) : sided.delete(root)));
  });
  matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", () => paged.forEach(layoutPage));

  function goTo(root, index, { smooth = true } = {}) {
    const slides = slidesOf(root);
    const track = trackOf(root);
    if (!slides.length || !track || stacked(root)) return;
    const behavior = smooth && !reduced() ? "smooth" : "instant";
    const last = slides.length - 1;
    if (pinned(root)) {
      // The page owns the track: scroll the page to the slide's place.
      const { start, length } = band(root);
      scrollTo({ top: start + (Math.max(0, Math.min(last, index)) / last) * length, behavior });
      return;
    }
    const i = root.hasAttribute("data-carousel-loop")
      ? (index + slides.length) % slides.length
      : Math.max(0, Math.min(last, index));
    if (depthy(root)) {
      // Depth: slides snap to the middle, so the target is the slide's
      // centre on the track's (measured, right to left included).
      const t = track.getBoundingClientRect();
      const r = slides[i].getBoundingClientRect();
      track.scrollTo({ left: track.scrollLeft + (r.left + r.width / 2) - (t.left + t.width / 2), behavior });
      return;
    }
    track.scrollTo({ left: targetOf(track, slides[i]), behavior });
  }

  /* ------------------------------------------------------------ depth */
  // `.carousel--depth`: every slide's offset from the track's middle, in
  // slides (--carousel-p, signed, at most ±1.5; --carousel-d its size up
  // to 1; --carousel-a the same up to 2, for coverflow, which reaches ±3;
  // --carousel-z the stacking), written per scroll frame; CSS turns
  // the slide's content away and shrinks and dims it. The slide itself
  // stays untransformed — it is the snap target, and snapping measures
  // transformed boxes. The slide nearest the middle is the active one.
  const depthy = (root) => root.classList.contains("carousel--depth");
  /** What to run on each scroll frame of a depth carousel. */
  function depth(root, track, slides) {
    return () => {
      if (stacked(root)) {
        slides.forEach((slide) => {
          slide.style.removeProperty("--carousel-p");
          slide.style.removeProperty("--carousel-d");
          slide.style.removeProperty("--carousel-a");
          slide.style.removeProperty("--carousel-z");
        });
        return;
      }
      const t = track.getBoundingClientRect();
      const middle = t.left + t.width / 2;
      const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
      let best = 0;
      let nearest = Infinity;
      // Coverflow pulls the further slides in, so they need their real
      // distance (up to three away) and a stacking order per step.
      const flow = root.classList.contains("carousel--coverflow");
      const reach = flow ? 3 : 1.5;
      slides.forEach((slide, i) => {
        const r = slide.getBoundingClientRect();
        const off = (r.left + r.width / 2 - middle) / ((r.width + gap) || 1);
        const p = Math.max(-reach, Math.min(reach, off));
        const d = Math.min(1, Math.abs(p));
        slide.style.setProperty("--carousel-p", p.toFixed(3));
        slide.style.setProperty("--carousel-d", d.toFixed(3));
        slide.style.setProperty("--carousel-a", Math.min(2, Math.abs(p)).toFixed(3));
        slide.style.setProperty("--carousel-z", String(10 - Math.round((flow ? Math.abs(p) : d) * 3)));
        if (Math.abs(off) < nearest) {
          nearest = Math.abs(off);
          best = i;
        }
      });
      setActive(root, best);
    };
  }

  /* ----------------------------------------------------- where it stands */
  /** The slide at the track's start edge; `active` is the last one once the track is at its end. */
  function standing(track, slides) {
    const max = track.scrollWidth - track.clientWidth;
    const x = Math.abs(track.scrollLeft);
    if (x <= 2) return { first: 0, active: 0 };
    let first = 0;
    let nearest = Infinity;
    slides.forEach((slide, i) => {
      const off = Math.abs(targetOf(track, slide) - track.scrollLeft);
      if (off < nearest - 1) {
        nearest = off;
        first = i;
      }
    });
    // With several slides per view the last ones never reach the start
    // edge: the scroll end counts as the last slide, so the dots and the
    // buttons agree with the track.
    return { first, active: x >= max - 2 ? slides.length - 1 : first };
  }

  /** Whether there is anything to scroll to: the buttons, the dots and the tab stop follow. */
  function fit(root, track) {
    const list = stacked(root);
    const fits = !list && !pinned(root) && track.scrollWidth - track.clientWidth <= 2;
    root.toggleAttribute("data-carousel-fits", fits);
    if (list || fits) track.removeAttribute("tabindex");
    else track.setAttribute("tabindex", "0");
    schedule(root);
  }

  function current(root) {
    return state.get(root)?.index ?? 0;
  }

  /** Whether the slides are turning by themselves right now. */
  const rotating = (root) => {
    const s = state.get(root);
    return !!s?.autoplay && !root.hasAttribute("data-carousel-paused");
  };

  // Said once the track has settled: a jump passes every slide between.
  const SETTLE_MS = 250;
  function announce(root) {
    const s = state.get(root);
    clearTimeout(s.saying);
    s.saying = setTimeout(() => {
      if (!root.isConnected) return;
      s.asked = false;
      const text = root.getAttribute("data-label-position") || "{n} of {total}";
      globalThis.uiLive.announce(
        globalThis.uiFormat.fill(text, { n: current(root) + 1, total: slidesOf(root).length }),
      );
    }, SETTLE_MS);
  }

  function setActive(root, index) {
    const s = state.get(root);
    if (!s || s.index === index) return;
    const first = s.index < 0;
    s.index = index;
    // The first pick is the page loading, not a change; a rotation nobody
    // asked for is not announced either.
    if (!first && (s.asked || !rotating(root))) announce(root);
    const slides = slidesOf(root);
    root.querySelectorAll("[data-carousel-to]").forEach((dot) => {
      if (Number(dot.getAttribute("data-carousel-to")) === index) dot.setAttribute("aria-current", "true");
      else dot.removeAttribute("aria-current");
    });
    const loop = root.hasAttribute("data-carousel-loop") && !pinned(root);
    const prev = root.querySelector("[data-carousel-prev]");
    const next = root.querySelector("[data-carousel-next]");
    const off = [[prev, !loop && index <= 0], [next, !loop && index >= slides.length - 1]];
    for (const [button, disabled] of off) {
      if (!button) continue;
      // A disabled button drops focus: the track takes it, where the arrows
      // go on and another Enter does nothing.
      if (disabled && button === document.activeElement) globalThis.uiFocus.to(trackOf(root));
      button.disabled = disabled;
    }
  }

  /* -------------------------------------------------------- autoplay */
  function schedule(root) {
    const s = state.get(root);
    if (!s || !s.autoplay) return;
    clearTimeout(s.timer);
    const held = !s.started && (s.hovered || s.focused);
    const still = reduced() || stacked(root) || pinned(root) || root.hasAttribute("data-carousel-fits");
    if (s.stopped || held || !s.visible || still) {
      root.setAttribute("data-carousel-paused", "");
      return;
    }
    root.removeAttribute("data-carousel-paused");
    s.timer = setTimeout(() => {
      s.asked = false;
      const n = slidesOf(root).length;
      const next = current(root) + 1;
      goTo(root, next >= n && !root.hasAttribute("data-carousel-loop") ? 0 : next);
      schedule(root);
    }, s.autoplay);
  }

  /* ------------------------------------------------------------ init */
  function init(root) {
    const s = {
      index: -1,
      autoplay: Number(root.getAttribute("data-carousel-autoplay")) || 0,
      hovered: false,
      focused: false,
      visible: true,
      stopped: false,
      started: false, // by hand, the pause button pressed again
      asked: false, // the move under way was asked for
      first: 0,
      timer: 0,
      saying: 0,
    };
    state.set(root, s);
    const slides = slidesOf(root);
    const track = trackOf(root);
    const pause = (key, on) => {
      s[key] = on;
      schedule(root);
    };
    if (track) {
      // A pinned carousel's active slide follows the page (followPage), a
      // depth one's the middle (depth).
      const paint = depthy(root) ? depth(root, track, slides) : () => {
        if (pinned(root)) return;
        const at = standing(track, slides);
        s.first = at.first;
        setActive(root, at.active);
      };
      let frame = 0;
      let resized = false;
      const later = () => {
        frame ||= requestAnimationFrame(() => {
          frame = 0;
          if (resized) fit(root, track);
          resized = false;
          paint();
        });
      };
      track.addEventListener("scroll", later, { passive: true });
      const box = new ResizeObserver(() => {
        resized = true;
        later();
      });
      [track, ...slides].forEach((el) => box.observe(el));
      paint();
      track.addEventListener("pointerenter", () => pause("started", false));
      track.addEventListener("focusin", () => pause("started", false));
      const vis = new IntersectionObserver((entries) => {
        s.visible = entries.some((e) => e.isIntersecting);
        schedule(root);
      }, { threshold: 0.2 });
      vis.observe(root);
    } else {
      setActive(root, 0);
    }
    root.addEventListener("pointerenter", () => pause("hovered", true));
    root.addEventListener("pointerleave", () => pause("hovered", false));
    root.addEventListener("focusin", () => pause("focused", true));
    root.addEventListener("focusout", (event) => {
      if (!root.contains(event.relatedTarget)) pause("focused", false);
    });
    if (root.querySelector(".carousel__side")) {
      sided.add(root);
      placeSides(root);
    }
    if (root.getAttribute("data-carousel-scroll") === "page") {
      paged.add(root);
      layoutPage(root);
    }
    if (track) fit(root, track);
  }

  /** A move someone asked for: announced even while the slides rotate. */
  function ask(root, index) {
    const s = state.get(root);
    if (s) s.asked = true;
    goTo(root, index);
  }

  /**
   * One slide on or back. Back counts from the slide at the start edge: at
   * the end of a row that shows several, the active slide is the last one
   * and the one before it is on screen already.
   */
  function turn(root, by) {
    const row = by < 0 && !pinned(root) && !depthy(root) && current(root) > 0;
    ask(root, (row ? state.get(root).first : current(root)) + by);
  }

  /** The pause button (pause.js has just flipped it): a person's stop holds whatever the pointer does next. */
  function toggleRotation(root, button) {
    const s = state.get(root);
    if (!s) return;
    s.stopped = button.getAttribute("aria-pressed") === "true";
    s.started = !s.stopped;
    root.toggleAttribute("data-carousel-stopped", s.stopped);
    schedule(root);
  }

  document.addEventListener("click", (event) => {
    const rotate = event.target.closest?.("[data-pause]");
    const turning = rotate?.closest("[data-carousel]");
    // Not a marquee's own button on a slide.
    if (turning && !rotate.closest("[data-carousel-track]")) return toggleRotation(turning, rotate);
    const prev = event.target.closest?.("[data-carousel-prev]");
    const next = event.target.closest?.("[data-carousel-next]");
    const dot = event.target.closest?.("[data-carousel-to]");
    const root = (prev ?? next ?? dot)?.closest("[data-carousel]");
    if (!root) return;
    if (dot) ask(root, Number(dot.getAttribute("data-carousel-to")));
    else turn(root, prev ? -1 : 1);
  });

  const OWN = "[data-carousel-track], [data-carousel-prev], [data-carousel-next], [data-carousel-to], " +
    ".carousel__rotate";
  document.addEventListener("keydown", (event) => {
    if (!event.target.matches?.(OWN)) return;
    const root = event.target.closest("[data-carousel]");
    if (!root || stacked(root) || root.hasAttribute("data-carousel-fits")) return;
    const edge = globalThis.uiKeys.edge(event);
    const by = globalThis.uiKeys.step(event, { within: root });
    if (!edge && !by) return;
    event.preventDefault();
    if (by) turn(root, by);
    else ask(root, edge === "first" ? 0 : slidesOf(root).length - 1);
  });

  globalThis.uiInit("[data-carousel]", init);
})();
