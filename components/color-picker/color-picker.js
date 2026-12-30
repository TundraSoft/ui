/*
 * Colour picker ([data-color-picker]): the panel's square, hue and alpha
 * sliders, text field and presets all edit one HSV + alpha state; every
 * change paints the swatch, thumb and tracks through CSSOM custom
 * properties (--color-picker-hue, --color-picker-color, --color-picker-x, --color-picker-y), writes the native
 * <input type="color"> (#rrggbb; `input` fired on it while the value moves,
 * `change` once it is committed — a release, Enter, a key on the square, a
 * preset — as the native control does), fills the hidden
 * input a non-hex `format` or `alpha` needs, updates the contrast ratio
 * against the panel's surface and fires `color-picker:change` on the root
 * (detail: { hex, rgb, hsl, alpha, value }). The square takes pointer drags
 * and arrow keys (Shift: ten steps). The trigger toggles the panel; it is
 * fitted to the viewport (shared/js/float.js), closes on outside click or
 * Escape (uiLayer, shared/js/layer.js), which returns focus to the trigger,
 * and when focus moves on to another control. The value the server rendered
 * is posted as written until the colour changes, and a form reset goes back
 * to it. What the square reads as its
 * value is the root's `data-label-area-value` (`{s}` and `{b}` filled in);
 * the English here is for hand-written markup. `data-color-picker-clearable`:
 * the field may hold no colour (`[data-color-picker-clear]` empties it, any
 * colour fills it again); the value then posts from the hidden input, "" for
 * none. With `data-color-picker-required` as well, no colour is reported as the
 * native input's custom validity: its `data-msg-required`, else the root's
 * `data-label-required`.
 *
 * Text typed that is no colour is kept: once the field is left (or Enter),
 * the field and the trigger are invalid and show it, the message rendered
 * with the panel (`[data-color-picker-error]`) says which formats are read,
 * and the native input's custom validity holds the form back. It is moved
 * out under the trigger while the panel is shut. A colour from anywhere (typing, the
 * square, a preset, a reset) ends it; an emptied field goes back to its
 * colour, or clears a `clearable` one.
 *
 * Contrast: the ratio is measured against the panel's own surface, or
 * against `data-contrast-with`: a colour, else a selector of the field that
 * holds one (another picker, any input), followed through its `input` and
 * `change` (and a swap that replaces it). While that field holds no colour
 * there is no ratio. A colour under `data-min-contrast` is the native
 * input's custom validity, worded by `data-label-low-contrast` ({ratio},
 * {min}); the ratio's tooltip is `data-label-contrast-with` ({colour}).
 * Following only measures again, so two pickers may name each other.
 *
 * @event color-picker:change { hex, rgb, hsl, alpha, value }: on the root for
 *   every colour, while a slider is dragged too; once cleared `alpha` is null
 *   and the rest are ""
 * @event validate:check: on the native input, once reported, when a change of
 *   the field in `data-contrast-with` changed its answer; form.js looks again
 */
(() => {
  const state = new WeakMap();
  /** Each picker's state as rendered, for a form reset. */
  const rendered = new WeakMap();

  const { uiPicker } = globalThis;
  const { clamp, fill } = globalThis.uiFormat;
  const hex2 = (n) => Math.round(clamp(n, 0, 255)).toString(16).padStart(2, "0");

  function hsvToRgb(h, s, v) {
    const c = v * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = v - c;
    const [r, g, b] = h < 60
      ? [c, x, 0]
      : h < 120
      ? [x, c, 0]
      : h < 180
      ? [0, c, x]
      : h < 240
      ? [0, x, c]
      : h < 300
      ? [x, 0, c]
      : [c, 0, x];
    return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
  }

  function rgbToHsv(r, g, b) {
    r /= 255;
    g /= 255;
    b /= 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const d = max - min;
    let h = 0;
    if (d) {
      if (max === r) h = 60 * (((g - b) / d) % 6);
      else if (max === g) h = 60 * ((b - r) / d + 2);
      else h = 60 * ((r - g) / d + 4);
    }
    if (h < 0) h += 360;
    return [h, max ? d / max : 0, max];
  }

  function rgbToHsl(r, g, b) {
    r /= 255;
    g /= 255;
    b /= 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const l = (max + min) / 2;
    const d = max - min;
    let h = 0;
    let s = 0;
    if (d) {
      s = d / (1 - Math.abs(2 * l - 1));
      if (max === r) h = 60 * (((g - b) / d) % 6);
      else if (max === g) h = 60 * ((b - r) / d + 2);
      else h = 60 * ((r - g) / d + 4);
      if (h < 0) h += 360;
    }
    return [h, s * 100, l * 100];
  }

  function hslToRgb(h, s, l) {
    s /= 100;
    l /= 100;
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = l - c / 2;
    const [r, g, b] = h < 60
      ? [c, x, 0]
      : h < 120
      ? [x, c, 0]
      : h < 180
      ? [0, c, x]
      : h < 240
      ? [0, x, c]
      : h < 300
      ? [x, 0, c]
      : [c, 0, x];
    return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
  }

  /** Any of #rgb, #rgba, #rrggbb, #rrggbbaa, rgb(), rgba(), hsl(), hsla() → { r, g, b, a } or null. */
  function parse(text) {
    const c = read(text);
    return c && [c.r, c.g, c.b, c.a].every(Number.isFinite)
      ? { r: clamp(c.r, 0, 255), g: clamp(c.g, 0, 255), b: clamp(c.b, 0, 255), a: c.a }
      : null;
  }

  function read(text) {
    const t = String(text ?? "").trim().toLowerCase();
    let m = t.match(/^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/);
    if (m) {
      let h = m[1];
      if (h.length <= 4) h = h.split("").map((ch) => ch + ch).join("");
      const n = parseInt(h.slice(0, 6), 16);
      const a = h.length === 8 ? parseInt(h.slice(6), 16) / 255 : 1;
      return { r: n >> 16, g: (n >> 8) & 255, b: n & 255, a };
    }
    m = t.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/);
    if (m) return { r: +m[1], g: +m[2], b: +m[3], a: alphaOf(m[4]) };
    m = t.match(/^hsla?\(\s*([\d.]+)(?:deg)?[\s,]+([\d.]+)%?[\s,]+([\d.]+)%?(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/);
    if (m) {
      const [r, g, b] = hslToRgb(+m[1] % 360, clamp(+m[2], 0, 100), clamp(+m[3], 0, 100));
      return { r, g, b, a: alphaOf(m[4]) };
    }
    return null;
  }

  const alphaOf = (s) => s === undefined ? 1 : s.endsWith("%") ? clamp(parseFloat(s) / 100, 0, 1) : clamp(+s, 0, 1);

  const r = (n) => Math.round(n);
  /** Alpha to two places: the slider's own step is a hundredth. */
  const r2 = (n) => Math.round(n * 100) / 100;

  function formats(st) {
    const [R, G, B] = hsvToRgb(st.h, st.s, st.v);
    const hex = `#${hex2(R)}${hex2(G)}${hex2(B)}`;
    const a = st.alpha ? st.a : 1;
    const hexA = st.alpha ? `${hex}${hex2(a * 255)}` : hex;
    const rgb = st.alpha ? `rgb(${r(R)} ${r(G)} ${r(B)} / ${r2(a)})` : `rgb(${r(R)} ${r(G)} ${r(B)})`;
    const [H, S, L] = rgbToHsl(R, G, B);
    const hsl = st.alpha ? `hsl(${r(H)} ${r(S)}% ${r(L)}% / ${r2(a)})` : `hsl(${r(H)} ${r(S)}% ${r(L)}%)`;
    // Untouched, the value is what the server wrote, to the letter.
    const value = st.text ?? (st.format === "rgb" ? rgb : st.format === "hsl" ? hsl : hexA);
    return { hex, hexA, rgb, hsl, value, R, G, B, a };
  }

  function luminance(R, G, B) {
    const f = (c) => {
      c /= 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * f(R) + 0.7152 * f(G) + 0.0722 * f(B);
  }

  /** The field `data-contrast-with` names: the picker it belongs to, or the input itself. */
  function followed(root) {
    const by = root.getAttribute("data-contrast-with");
    if (!by || parse(by)) return null;
    const el = globalThis.uiFind(by);
    return el?.closest("[data-color-picker]") ?? el;
  }

  /** What the colour is measured against: { r, g, b, text }, or null while the other field holds no colour. */
  function ground(root) {
    const by = root.getAttribute("data-contrast-with");
    if (!by) {
      return parse(getComputedStyle(root.querySelector(".color-picker__panel") ?? root).backgroundColor) ??
        { r: 255, g: 255, b: 255 };
    }
    const other = followed(root);
    const text = other ? other.getAttribute("data-color") ?? other.value : by;
    const c = parse(text);
    if (!c) return null;
    const over = (n) => n * c.a + 255 * (1 - c.a);
    return { r: over(c.r), g: over(c.g), b: over(c.b), text };
  }

  function contrast(surface, R, G, B, a) {
    // Composite a translucent colour over the surface first.
    const cr = R * a + surface.r * (1 - a);
    const cg = G * a + surface.g * (1 - a);
    const cb = B * a + surface.b * (1 - a);
    const l1 = luminance(cr, cg, cb);
    const l2 = luminance(surface.r, surface.g, surface.b);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }

  function paint(root, { typing = false, notify = true } = {}) {
    const st = state.get(root);
    const f = formats(st);
    // Cleared: the panel keeps the last colour to start from, the field shows none.
    const value = st.empty ? "" : f.value;
    root.classList.toggle("is-empty", st.empty);
    root.style.setProperty("--color-picker-hue", String(r(st.h)));
    root.style.setProperty("--color-picker-color", f.hexA);
    const area = root.querySelector("[data-color-picker-area]");
    if (area) {
      area.style.setProperty("--color-picker-x", `${st.s * 100}%`);
      area.style.setProperty("--color-picker-y", `${(1 - st.v) * 100}%`);
      area.setAttribute("aria-valuenow", String(r(st.v * 100)));
      const text = root.getAttribute("data-label-area-value") || "Saturation {s}%, brightness {b}%";
      area.setAttribute(
        "aria-valuetext",
        fill(text, { s: r(st.s * 100), b: r(st.v * 100) }),
      );
    }
    const hue = root.querySelector("[data-color-picker-hue]");
    if (hue && document.activeElement !== hue) hue.value = String(r(st.h));
    const alpha = root.querySelector("[data-color-picker-alpha]");
    if (alpha && document.activeElement !== alpha) alpha.value = String(r(st.a * 100));
    const field = root.querySelector("[data-color-picker-field]");
    if (field && !typing && !st.bad) field.value = value;
    const text = root.querySelector("[data-color-picker-text]");
    if (text) {
      text.textContent = st.bad || value || root.getAttribute("data-label-placeholder") || "Pick a colour";
      text.classList.toggle("color-picker__text--placeholder", st.empty && !st.bad);
    }
    showClear(root, !st.empty);
    root.setAttribute("data-color", value);
    measure(root, f);
    root.querySelectorAll("[data-color-picker-preset]").forEach((btn) => {
      const p = parse(btn.getAttribute("data-color"));
      const same = !st.empty && p && r(p.r) === r(f.R) && r(p.g) === r(f.G) && r(p.b) === r(f.B);
      btn.setAttribute("aria-pressed", same ? "true" : "false");
    });
    validity(root);
    const native = root.querySelector(".color-picker__native");
    const hidden = root.querySelector("[data-color-picker-value]");
    if (hidden) hidden.value = value;
    let holder = hidden;
    if (native && native.value !== f.hex) {
      native.value = f.hex;
      holder = native;
    }
    if (notify && holder) {
      // Like the native control: `input` while the value moves (a drag, a
      // slider, typing), `change` once it is committed (a release, a key on
      // the square, a preset). A `change` per pointermove submitted an
      // autosubmit form on every pixel of a drag.
      fire(holder, "input");
      if (notify === "live") pending.add(root);
      else commit(root);
    }
    if (notify) {
      root.dispatchEvent(
        new CustomEvent("color-picker:change", {
          bubbles: true,
          detail: st.empty
            ? { hex: "", rgb: "", hsl: "", alpha: null, value: "" }
            : { hex: f.hexA, rgb: f.rgb, hsl: f.hsl, alpha: f.a, value },
        }),
      );
    }
    follow(root);
  }

  /** The contrast ratio, and whether it is under `data-min-contrast`. */
  function measure(root, f = formats(state.get(root))) {
    const st = state.get(root);
    const surface = ground(root);
    const min = Number(root.getAttribute("data-min-contrast")) || 0;
    const c = surface && contrast(surface, f.R, f.G, f.B, f.a);
    const low = !!c && !st.empty && c < min;
    // Rounded down when refused: 4.498 must not read as the 4.5 it misses.
    const shown = c ? (low ? Math.floor(c * 100) / 100 : c).toFixed(2) : "";
    st.low = low ? shown : "";
    const ratio = root.querySelector("[data-color-picker-contrast]");
    if (!ratio) return;
    ratio.textContent = c ? `${shown}:1` : "";
    if (c) ratio.setAttribute("data-pass", low ? "fail" : c >= 4.5 ? "aa" : c >= 3 || min ? "large" : "fail");
    else ratio.removeAttribute("data-pass");
    if (root.hasAttribute("data-contrast-with")) {
      const words = root.getAttribute("data-label-contrast-with") || "Contrast against {colour}";
      ratio.title = surface ? fill(words, { colour: surface.text }) : "";
    }
  }

  /** `source` (every field, without one) changed: the pickers measured against it measure again. */
  function follow(source) {
    document.querySelectorAll("[data-contrast-with]").forEach((root) => {
      if (root === source || !state.has(root)) return;
      const other = followed(root);
      if (!other || (source && other !== source)) return;
      const was = state.get(root).low;
      measure(root);
      if (state.get(root).low === was) return;
      validity(root);
      // Reported already: the message follows. Not a `change`, this field was not edited.
      const native = root.querySelector(".color-picker__native");
      if (native?.dataset.touched !== undefined) {
        native.dispatchEvent(new CustomEvent("validate:check", { bubbles: true }));
      }
    });
  }

  /** Text that is no colour holds the form back, and so does no colour in a field that must have one, or one too close to `data-contrast-with`. */
  function validity(root) {
    const st = state.get(root);
    const native = root.querySelector(".color-picker__native");
    const words = st.bad
      ? errorOf(root)?.textContent.trim() || "This is not a colour."
      : st.empty && root.hasAttribute("data-color-picker-required")
      ? native?.getAttribute("data-msg-required") || root.getAttribute("data-label-required") || "Pick a colour."
      : st.low
      ? fill(root.getAttribute("data-label-low-contrast") || "Contrast is {ratio}:1. It needs at least {min}:1.", {
        ratio: st.low,
        min: root.getAttribute("data-min-contrast"),
      })
      : "";
    native?.setCustomValidity(words);
  }

  /** The colour moved: from here on the value is written in the picker's `format`. */
  function moved(root, opts) {
    const st = state.get(root);
    st.text = null;
    st.empty = false;
    accept(root);
    paint(root, opts);
    if (opts?.notify !== "live" && pending.has(root)) commit(root);
  }

  /* ------------------------------------- typed text that is no colour */
  const errorOf = (root) => root.querySelector("[data-color-picker-error]");
  const fieldOf = (root) => root.querySelector("[data-color-picker-field]");

  /** The message under the text field while the panel is up, under the trigger while it is shut. */
  function placeError(root) {
    const error = errorOf(root);
    if (!error) return;
    const shut = triggerOf(root) && !uiPicker.isOpen(root);
    const after = shut ? panelOf(root) : root.querySelector(".color-picker__fields");
    if (after && error.previousElementSibling !== after) after.after(error);
  }

  /** Mark (or unmark) what shows the text: invalid, and described by the message. */
  function flag(root, on) {
    const st = state.get(root);
    const id = errorOf(root)?.id;
    for (const el of [fieldOf(root), triggerOf(root)]) {
      if (!el) continue;
      const ids = (el.getAttribute("aria-describedby") ?? "").split(/\s+/).filter((x) => x && x !== id);
      if (on && id) ids.push(id);
      if (ids.length) el.setAttribute("aria-describedby", ids.join(" "));
      else el.removeAttribute("aria-describedby");
      // An error the server rendered on the trigger outlives this one.
      if (on || (el === triggerOf(root) && st.served)) el.setAttribute("aria-invalid", "true");
      else el.removeAttribute("aria-invalid");
    }
  }

  /** The field was left holding `text`, which is no colour: keep it and say so. */
  function refuse(root, text) {
    const st = state.get(root);
    if (st.bad === text) return;
    const first = !st.bad;
    if (first) st.served = triggerOf(root)?.getAttribute("aria-invalid") === "true";
    st.bad = text;
    paint(root, { notify: false });
    if (!first) return;
    flag(root, true);
    const error = errorOf(root);
    const words = root.querySelector(".color-picker__native")?.validationMessage ?? "";
    const show = () => {
      if (!state.get(root)?.bad) return;
      if (error) error.hidden = false;
      placeError(root);
      globalThis.uiLive.announce(words);
    };
    // A press took the focus away: a line appearing now would move what is
    // being pressed (a preset, a button below) from under the pointer.
    if (globalThis.uiPointer.pressedIn(document.documentElement)) setTimeout(show, 350);
    else show();
  }

  /** The text is a colour again, or gone. */
  function accept(root) {
    const st = state.get(root);
    if (!st.bad) return;
    st.bad = "";
    flag(root, false);
    const error = errorOf(root);
    if (error) error.hidden = true;
    validity(root);
    // A report by form.js goes with the next `change`, due even when the
    // colour is the one it was.
    pending.add(root);
  }

  /** `clearable`: no colour, said once, and back to the trigger. */
  const showClear = uiPicker.clearable("[data-color-picker]", {
    button: "[data-color-picker-clear]",
    clear: (root) => {
      state.get(root).empty = true;
      accept(root);
      close(root, { refocus: false });
      paint(root);
    },
    focus: (root) => triggerOf(root),
  });

  // Committed `change` events, once per gesture; `input` re-entering this
  // script's own listener is ignored (re-parsing the hex would round the
  // state the drag is moving).
  const pending = new WeakSet();
  let emitting = false;
  function fire(el, type) {
    emitting = true;
    try {
      el.dispatchEvent(new Event(type, { bubbles: true }));
    } finally {
      emitting = false;
    }
  }
  function commit(root) {
    pending.delete(root);
    const holder = root.querySelector(".color-picker__native") ?? root.querySelector("[data-color-picker-value]");
    if (holder) fire(holder, "change");
  }

  function setColor(root, parsed, opts) {
    const st = state.get(root);
    const [h, s, v] = rgbToHsv(parsed.r, parsed.g, parsed.b);
    // A grey has no hue of its own: keep the one on the slider.
    if (s > 0 && v > 0) st.h = h;
    st.s = s;
    st.v = v;
    if (st.alpha) st.a = parsed.a;
    moved(root, opts);
  }

  function setup(root) {
    if (state.has(root)) return;
    const format = root.getAttribute("data-format") || "hex";
    const alpha = root.hasAttribute("data-alpha");
    const text = root.getAttribute("data-color");
    const valid = parse(text);
    const parsed = valid ?? { r: 59, g: 130, b: 246, a: 1 };
    const [h, s, v] = rgbToHsv(parsed.r, parsed.g, parsed.b);
    const clearable = root.hasAttribute("data-color-picker-clearable");
    const st = {
      h,
      s,
      v,
      a: alpha ? parsed.a : 1,
      alpha,
      format,
      text: valid && text,
      empty: clearable && !text,
      bad: "", // typed text that is no colour
      low: "", // the contrast ratio, when it is under `data-min-contrast`
    };
    state.set(root, st);
    rendered.set(root, { ...st });
    const native = root.querySelector(".color-picker__native");
    // A non-hex format, an alpha channel or no colour at all cannot ride the
    // native input: move the name to a hidden input the script keeps filled.
    if (native?.name && (format !== "hex" || alpha || clearable)) {
      const hidden = document.createElement("input");
      hidden.type = "hidden";
      hidden.name = native.name;
      hidden.setAttribute("data-color-picker-value", "");
      hidden.disabled = native.disabled;
      native.removeAttribute("name");
      native.after(hidden);
    }
    root.querySelectorAll("[data-color-picker-preset]").forEach((btn) => {
      const p = parse(btn.getAttribute("data-color"));
      if (p) btn.style.setProperty("--color-picker-preset", `rgb(${r(p.r)} ${r(p.g)} ${r(p.b)} / ${p.a})`);
    });
    paint(root, { notify: false });
  }

  /* ---------------------------------------------------- open / close */
  const rootOf = (el) => el?.closest?.("[data-color-picker]");
  const panelOf = (root) => root.querySelector(".color-picker__panel");
  const triggerOf = (root) => root.querySelector("[data-color-picker-trigger]");
  const disabled = (root) => root.classList.contains("color-picker--disabled");
  const isOpen = (root) => !panelOf(root)?.hidden && !root.classList.contains("color-picker--inline");

  /** The picker shell's view of this picker (shared/js/picker.js). */
  const shell = (root) => ({
    panel: panelOf(root),
    trigger: triggerOf(root),
    openClass: "is-open",
    aboveClass: "color-picker--above",
    inside: [root],
    close: (why) => close(root, { refocus: why === "escape" }),
  });

  /**
   * Through the picker shell: flips above the trigger, fits the viewport,
   * escapes a modal, a sheet or a table's scroll box that would clip it,
   * joins the open layers; focus goes to the area without scrolling.
   */
  function open(root) {
    const o = shell(root);
    if (!o.panel || !o.trigger) return;
    // Text to put right first, else the square.
    const focus = state.get(root)?.bad ? fieldOf(root) : root.querySelector("[data-color-picker-area]");
    uiPicker.open(root, { ...o, focus });
    placeError(root);
  }

  function close(root, { refocus = true } = {}) {
    const o = shell(root);
    if (!o.panel || o.panel.hidden || !o.trigger) return;
    uiPicker.close(root, { ...o, refocus: refocus && o.trigger.isConnected });
    placeError(root);
  }

  document.addEventListener("click", (event) => {
    const trigger = event.target.closest?.("[data-color-picker-trigger]");
    if (trigger) {
      const root = rootOf(trigger);
      if (!root || uiPicker.blocked(root, trigger)) return;
      if (isOpen(root)) close(root);
      else open(root);
      return;
    }
    const preset = event.target.closest?.("[data-color-picker-preset]");
    if (preset) {
      const root = rootOf(preset);
      const p = parse(preset.getAttribute("data-color"));
      if (root && p && !disabled(root)) setColor(root, p);
      return;
    }
    // An outside click and Escape close it through uiLayer.
  });

  document.addEventListener("keydown", (event) => {
    const root = rootOf(event.target);
    if (!root) return;
    const area = event.target.closest?.("[data-color-picker-area]");
    if (!area || event.altKey || event.ctrlKey || event.metaKey || disabled(root)) return;
    const st = state.get(root);
    const step = (event.shiftKey ? 10 : 1) / 100;
    let handled = true;
    switch (event.key) {
      case "ArrowLeft":
        st.s = clamp(st.s - step, 0, 1);
        break;
      case "ArrowRight":
        st.s = clamp(st.s + step, 0, 1);
        break;
      case "ArrowUp":
        st.v = clamp(st.v + step, 0, 1);
        break;
      case "ArrowDown":
        st.v = clamp(st.v - step, 0, 1);
        break;
      case "Home":
        st.s = 0;
        break;
      case "End":
        st.s = 1;
        break;
      default:
        handled = false;
    }
    if (!handled) return;
    event.preventDefault();
    moved(root);
  });

  /* ------------------------------------------------------- the square */
  function pick(root, area, event) {
    const st = state.get(root);
    const rect = area.getBoundingClientRect();
    st.s = clamp((event.clientX - rect.left) / rect.width, 0, 1);
    st.v = clamp(1 - (event.clientY - rect.top) / rect.height, 0, 1);
    moved(root, { notify: "live" });
  }

  document.addEventListener("pointerdown", (event) => {
    const area = event.target.closest?.("[data-color-picker-area]");
    const root = rootOf(area);
    if (!area || !root || disabled(root)) return;
    event.preventDefault();
    area.focus({ preventScroll: true });
    area.setPointerCapture(event.pointerId);
    pick(root, area, event);
    const gesture = new AbortController();
    const { signal } = gesture;
    const up = () => {
      gesture.abort();
      if (pending.has(root)) commit(root);
    };
    area.addEventListener("pointermove", (e) => pick(root, area, e), { signal });
    area.addEventListener("pointerup", up, { signal });
    area.addEventListener("pointercancel", up, { signal });
  });

  /* ------------------------------------------------ sliders and field */
  document.addEventListener("input", (event) => {
    if (emitting) return;
    const el = event.target;
    const root = rootOf(el);
    if (!root || !state.has(root)) return;
    const st = state.get(root);
    if (el.matches("[data-color-picker-hue]")) {
      st.h = clamp(+el.value, 0, 360) % 360;
      moved(root, { notify: "live" });
    } else if (el.matches("[data-color-picker-alpha]")) {
      st.a = clamp(+el.value / 100, 0, 1);
      moved(root, { notify: "live" });
    } else if (el.matches("[data-color-picker-field]")) {
      const p = parse(el.value);
      if (p) setColor(root, p, { typing: true, notify: "live" });
      // Half-typed text is not reported; text already reported stays so.
      else if (st.bad && el.value.trim()) refuse(root, el.value);
      else accept(root);
    } else if (el.matches(".color-picker__native")) {
      // The native input, changed by hand (a no-JS page turned JS, or a
      // script): follow it.
      const p = parse(el.value);
      if (p) setColor(root, p, { notify: false });
    }
  });

  // The sliders' and the field's own `change` (a release, Enter, a blur)
  // commits what their `input`s moved.
  document.addEventListener("change", (event) => {
    if (emitting) return;
    const el = event.target;
    if (!el?.matches?.("[data-color-picker-hue], [data-color-picker-alpha], [data-color-picker-field]")) return;
    const root = rootOf(el);
    if (!root || !state.has(root)) return;
    if (el.matches("[data-color-picker-field]")) settle(root, el);
    if (pending.has(root)) commit(root);
  });

  /** The text field was left, or Enter: a colour, nothing, or text to refuse. */
  function settle(root, el) {
    const st = state.get(root);
    if (parse(el.value)) return;
    if (el.value.trim()) refuse(root, el.value);
    else if (root.hasAttribute("data-color-picker-clearable") && !st.empty) {
      st.empty = true;
      paint(root);
    }
  }

  document.addEventListener("focusout", (event) => {
    const el = event.target;
    if (!el?.matches?.("[data-color-picker-field]")) return;
    const root = rootOf(el);
    if (root) paint(root, { notify: false });
  });

  // Tabbing (or clicking into another field) out of an open picker closes it.
  uiPicker.movedOn("[data-color-picker]", (root) => {
    if (isOpen(root)) close(root, { refocus: false });
  });

  // A form reset: the browser puts the native input back, the rest is here.
  globalThis.uiReset("[data-color-picker]", (root) => {
    if (!rendered.has(root)) return;
    accept(root);
    state.set(root, { ...rendered.get(root) });
    pending.delete(root);
    paint(root, { notify: false });
  });

  globalThis.uiInit("[data-color-picker]", setup);

  // A plain field a picker is measured against, edited or swapped in.
  for (const type of ["input", "change"]) {
    document.addEventListener(type, (event) => {
      if (!emitting && !rootOf(event.target)) follow(event.target);
    });
  }
  document.addEventListener("rapid:swapped", () => follow());
  // The contrast ratio follows the theme.
  new MutationObserver(() => {
    document.querySelectorAll("[data-color-picker]").forEach((root) => {
      if (state.has(root)) paint(root, { notify: false });
    });
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-theme-default"] });
})();
