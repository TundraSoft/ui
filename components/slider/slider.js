/*
 * Slider: sync the painted track to the native <input type="range">.
 * --slider-pct is the only channel; the CSS owns everything visual. Runs
 * on load and after every rAPId swap, because a swapped-in fragment
 * arrives with no inline state (CSP: the template never emits one).
 *
 * The <output> text is server-rendered (possibly via a `format()` the
 * browser cannot run), so it is only rewritten on user input — using
 * `data-slider-labels` for stepped sliders or `data-slider-unit` for
 * counted ones.
 *
 * A range slider (`data-slider-range`) is two native inputs over one
 * track, `[data-slider-from]` and `[data-slider-to]`. The browser moves
 * them; this script paints the span between them (--slider-from,
 * --slider-to), keeps them `data-slider-min-gap` apart so they never
 * cross, writes both values into the output (`data-label-range`), and
 * moves the nearer thumb to a press on the track. Every change a person
 * makes is announced as `slider:change` on the root.
 */
(() => {
  const RANGE = "[data-slider-range]";
  const THUMB = "[data-slider-from], [data-slider-to]";
  /** What the server rendered into each slider, for a form reset. */
  const rendered = new WeakMap();
  /** The range thumb a pointer holds, and where both thumbs stood when it went down. */
  let drag = null;
  /** True while this script announces a value it wrote itself. */
  let relaying = false;
  /** True when the last press began on a range thumb: the click that ends it is the drag's, not a press on the track. */
  let onThumb = false;

  function paint(input) {
    const root = input.closest("[data-slider]");
    if (!root) return null;
    const min = Number(input.min || 0);
    const max = Number(input.max || 100);
    const pct = max === min ? 0 : ((Number(input.value) - min) / (max - min)) * 100;
    root.style.setProperty("--slider-pct", `${pct.toFixed(2)}%`);
    return root;
  }

  function label(root, input) {
    const out = root.querySelector("[data-slider-output]");
    if (!out) return;
    const value = Number(input.value);
    const labels = root.getAttribute("data-slider-labels");
    if (labels) {
      const step = Number(input.step || 1);
      const i = Math.round((value - Number(input.min || 0)) / step);
      let parsed = [];
      try {
        parsed = JSON.parse(labels);
      } catch { /* malformed — fall through to the number */ }
      out.textContent = parsed[i] ?? input.value;
      root.querySelectorAll(".slider__scale-item").forEach((el, n) => {
        el.classList.toggle("slider__scale-item--active", n === i);
      });
      return;
    }
    const unit = root.getAttribute("data-slider-unit");
    const one = root.getAttribute("data-slider-unit-one") || unit;
    out.textContent = unit ? `${input.value} ${value === 1 ? one : unit}` : input.value;
  }

  function announce(root, detail) {
    root.dispatchEvent(new CustomEvent("slider:change", { bubbles: true, detail }));
  }

  /* ------------------------------------------------------------ range */

  /** A range slider's two inputs, lower first. */
  function thumbs(root) {
    const from = root.querySelector("[data-slider-from]");
    const to = root.querySelector("[data-slider-to]");
    return from && to ? [from, to] : null;
  }

  function bounds(input) {
    const min = Number(input.min || 0);
    const max = Number(input.max || 100);
    return { min, max, step: Number(input.step) > 0 ? Number(input.step) : 1 };
  }

  const gapOf = (root) => Math.max(0, Number(root.getAttribute("data-slider-min-gap")) || 0);

  const decimals = (n) => (String(n).split(".")[1] || "").length;

  /** `value` on the input's step grid: the nearest step, or the next one down (Math.floor) or up (Math.ceil). */
  function onStep(input, value, round = Math.round) {
    const { min, max, step } = bounds(input);
    const steps = round(Number(((value - min) / step).toFixed(6)));
    const snapped = Number((min + steps * step).toFixed(Math.max(decimals(min), decimals(step))));
    return Math.min(max, Math.max(min, snapped));
  }

  function percent(input) {
    const { min, max } = bounds(input);
    return max === min ? 0 : ((Number(input.value) - min) / (max - min)) * 100;
  }

  function paintRange(root) {
    const pair = thumbs(root);
    if (!pair) return;
    const [from, to] = pair;
    root.style.setProperty("--slider-from", `${percent(from).toFixed(2)}%`);
    root.style.setProperty("--slider-to", `${percent(to).toFixed(2)}%`);
    // Met at an end of the track, one thumb has nowhere left to go: mark
    // it, and the CSS lets a press through to the thumb beneath, which is
    // the one that can still move.
    const { min, max } = bounds(from);
    const met = Number(to.value) - Number(from.value) <= gapOf(root);
    const pinned = met && Number(to.value) >= max ? "to" : met && Number(from.value) <= min ? "from" : "";
    if (pinned) root.setAttribute("data-slider-pinned", pinned);
    else root.removeAttribute("data-slider-pinned");
  }

  /** What one value reads as: its scale label or its number and unit; `spoken` when that says more than the number. */
  function wording(root, input) {
    const value = Number(input.value);
    const labels = root.getAttribute("data-slider-labels");
    if (labels) {
      const { min, step } = bounds(input);
      const index = Math.round((value - min) / step);
      let parsed = [];
      try {
        parsed = JSON.parse(labels);
      } catch { /* malformed — fall through to the number */ }
      if (parsed[index] !== undefined) return { text: String(parsed[index]), index, spoken: true };
    }
    const unit = root.getAttribute("data-slider-unit");
    if (!unit) return { text: input.value, spoken: false };
    const one = root.getAttribute("data-slider-unit-one") || unit;
    return { text: `${input.value} ${value === 1 ? one : unit}`, spoken: true };
  }

  function labelRange(root) {
    const pair = thumbs(root);
    if (!pair) return;
    const words = pair.map((input) => wording(root, input));
    pair.forEach((input, i) => {
      // A server `format()` cannot run here: the words come from the scale
      // or the unit, and without either the number speaks for itself.
      if (words[i].spoken) input.setAttribute("aria-valuetext", words[i].text);
      else input.removeAttribute("aria-valuetext");
    });
    const out = root.querySelector("[data-slider-output]");
    if (out) {
      const shape = root.getAttribute("data-label-range") || "{from} – {to}";
      out.textContent = shape.replace("{from}", () => words[0].text).replace("{to}", () => words[1].text);
    }
    const active = words.map((word) => word.index);
    root.querySelectorAll(".slider__scale-item").forEach((el, n) => {
      el.classList.toggle("slider__scale-item--active", active.includes(n));
    });
  }

  /** The value under a pointer. The track is the inputs' parent: a thumb's centre runs its whole width. */
  function valueAt(input, clientX) {
    const { min, max } = bounds(input);
    const rect = input.parentElement.getBoundingClientRect();
    if (!rect.width) return min;
    let part = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    if (getComputedStyle(input).direction === "rtl") part = 1 - part;
    return onStep(input, min + part * (max - min));
  }

  /** True when the thumbs sit so nearly on each other that a press cannot choose between them. */
  function stacked(from, to) {
    const { min, max } = bounds(from);
    const track = from.parentElement.getBoundingClientRect().width;
    const apart = max === min ? 0 : ((Number(to.value) - Number(from.value)) / (max - min)) * track;
    return apart < from.getBoundingClientRect().height / 2;
  }

  /** Writes a value this script chose into a thumb; true when that changed it. */
  function write(input, value) {
    if (Number(input.value) === value) return false;
    input.value = String(value);
    return true;
  }

  /** Tells the page about a thumb this script moved, as the browser would have. */
  function relay(input, type) {
    relaying = true;
    try {
      input.dispatchEvent(new Event(type, { bubbles: true }));
    } finally {
      relaying = false;
    }
  }

  /**
   * Holds the pair after `moved` changed to `value`. Normally the thumb
   * stops `data-slider-min-gap` short of the other one. A drag that began
   * on stacked thumbs is different: the press could not choose one, so the
   * direction does — pulled away from its partner the held thumb moves;
   * pulled into it, the held thumb stays and the partner travels instead.
   * Returns the other input when this moved it.
   */
  function hold(root, moved, value) {
    const [from, to] = thumbs(root);
    const lower = moved === from;
    const other = lower ? to : from;
    if (drag?.input === moved && drag.stacked) {
      const mine = lower ? drag.from : drag.to;
      const theirs = lower ? drag.to : drag.from;
      if (lower ? value <= mine : value >= mine) {
        write(moved, value);
        return write(other, theirs) ? other : null;
      }
      write(moved, mine);
      return write(other, onStep(other, theirs + (value - mine))) ? other : null;
    }
    write(moved, stop(root, moved, value));
    return null;
  }

  /** `value` for a thumb, no nearer its partner than `data-slider-min-gap` allows. */
  function stop(root, input, value) {
    const [from, to] = thumbs(root);
    const gap = gapOf(root);
    return input === from
      ? Math.min(value, onStep(from, Number(to.value) - gap, Math.floor))
      : Math.max(value, onStep(to, Number(from.value) + gap, Math.ceil));
  }

  /** Everything that follows a person moving a range thumb to `value`. */
  function changed(root, moved, value) {
    const other = hold(root, moved, value);
    paintRange(root);
    labelRange(root);
    if (other) {
      if (drag) drag.relayed = other;
      relay(other, "input");
    }
    const [from, to] = thumbs(root);
    announce(root, { value: Number(from.value), valueEnd: Number(to.value) });
  }

  // Capture: the pair is held before any listener of the page reads a
  // value, so nothing ever sees the thumbs crossed.
  document.addEventListener("input", (event) => {
    if (relaying || !event.target.matches?.(THUMB)) return;
    const root = event.target.closest(RANGE);
    if (root && thumbs(root)) changed(root, event.target, Number(event.target.value));
  }, true);

  document.addEventListener("pointerdown", (event) => {
    drag = null;
    onThumb = false;
    const input = event.target.closest?.(THUMB);
    const root = input?.closest(RANGE);
    const pair = root && thumbs(root);
    if (!pair) return;
    const [from, to] = pair;
    onThumb = true;
    drag = { input, from: Number(from.value), to: Number(to.value), stacked: stacked(from, to), relayed: null };
  }, true);

  // A held thumb that is back where it went down fires no `input` (its
  // value did not change), so the partner it moved would stay a step out.
  document.addEventListener("pointermove", (event) => {
    if (!drag?.stacked || !drag.relayed) return;
    const root = drag.input.closest(RANGE);
    const lower = drag.input.matches("[data-slider-from]");
    const mine = lower ? drag.from : drag.to;
    const value = valueAt(drag.input, event.clientX);
    if (root && Number(drag.input.value) === mine && (lower ? value <= mine : value >= mine)) {
      if (Number(drag.relayed.value) !== (lower ? drag.to : drag.from)) changed(root, drag.input, mine);
    }
  }, true);

  function release() {
    const moved = drag?.relayed;
    drag = null;
    // The browser reports the thumb it dragged; the partner is ours to report.
    if (moved?.isConnected) relay(moved, "change");
  }
  document.addEventListener("pointerup", release, true);
  document.addEventListener("pointercancel", release, true);
  // A drag whose end never arrived (the pointer let go outside the window)
  // must not colour what the keyboard does next.
  document.addEventListener("keydown", (event) => {
    if (drag && event.target === drag.input) release();
  }, true);

  // A press on the track, where only the native thumbs take the pointer.
  document.addEventListener("click", (event) => {
    const root = event.target.closest?.(RANGE);
    const pair = root && thumbs(root);
    if (!pair || pair[0].disabled || !pair[0].parentElement.contains(event.target)) return;
    // The click that ends a thumb drag is not a press on the track. Engines
    // capture the pointer for the drag, so it lands on the input; one that
    // did not would send it to their common parent, the track itself.
    if (onThumb || event.target.closest("input, label")) return;
    const [from, to] = pair;
    const value = valueAt(from, event.clientX);
    const toFrom = Math.abs(value - Number(from.value));
    const toTo = Math.abs(value - Number(to.value));
    const input = toFrom < toTo || (toFrom === toTo && value < Number(from.value)) ? from : to;
    if (!write(input, stop(root, input, value))) return;
    input.focus({ preventScroll: true });
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });

  /* ------------------------------------------------------------- both */

  function init(root) {
    const pair = root.matches(RANGE) && thumbs(root);
    if (pair) paintRange(root);
    else root.querySelectorAll(".slider__input").forEach(paint);
    if (rendered.has(root)) return;
    rendered.set(root, {
      output: root.querySelector("[data-slider-output]")?.textContent,
      spoken: [...root.querySelectorAll(".slider__input")].map((input) => input.getAttribute("aria-valuetext")),
      active: [...root.querySelectorAll(".slider__scale-item")].map((el) =>
        el.classList.contains("slider__scale-item--active")
      ),
    });
  }

  function initAll() {
    document.querySelectorAll("[data-slider]").forEach(init);
  }

  // A reset puts the inputs back; the paint and the server's words follow.
  function restore(root) {
    const was = rendered.get(root);
    init(root);
    if (!was) return;
    const out = root.querySelector("[data-slider-output]");
    if (out && was.output !== undefined) out.textContent = was.output;
    root.querySelectorAll(".slider__input").forEach((input, i) => {
      if (was.spoken[i] == null) input.removeAttribute("aria-valuetext");
      else input.setAttribute("aria-valuetext", was.spoken[i]);
    });
    root.querySelectorAll(".slider__scale-item").forEach((el, i) => {
      el.classList.toggle("slider__scale-item--active", Boolean(was.active[i]));
    });
  }

  document.addEventListener("input", (event) => {
    if (!event.target.matches?.("[data-slider] .slider__input") || event.target.matches(THUMB)) return;
    const root = paint(event.target);
    if (!root) return;
    label(root, event.target);
    announce(root, { value: Number(event.target.value) });
  });

  document.addEventListener("reset", (event) => {
    const form = event.target;
    // The values change after the event has run its course.
    setTimeout(() => form.querySelectorAll?.("[data-slider]").forEach(restore));
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initAll);
  } else {
    initAll();
  }
  document.addEventListener("rapid:swapped", initAll);
})();
