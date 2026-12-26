/*
 * RollingNumber ([data-rolling-number]): the server's text becomes the
 * visually hidden reading, and a row of aria-hidden columns shows the same
 * characters — a digit column is a 0–9 strip moved by --digit (CSSOM), any
 * other character (a separator, a sign, a unit) is plain. A new value
 * re-formats with the same Intl options (`data-format`, `data-locale`, else `<html lang>`),
 * keeps the columns of unchanged positions and rolls the changed ones;
 * the whole number pops once. New values come from `data-value` changing,
 * `uiRollingNumber.set(el, n)`, a `rapid:push` on `data-live-channel` (the field
 * `data-live-key`), or a swap that brings in a RollingNumber with the same
 * id — it starts from the value the old one showed.
 *
 * `data-rolling-effect="odometer"`: a digit's strip holds 0–9 nine times
 * over and rests in the middle lap, so each column can turn as far as its
 * place really travelled — the change in "how many tens", "how many
 * hundreds" — at most four laps either way, a longer turn taking longer
 * (--rolling-ms). After the turn every strip snaps back to the middle lap
 * on the same digit, unseen. A change of shape (a digit more or fewer)
 * rolls the plain way.
 */
(() => {
  const last = new Map(); // id → value the element showed when it left
  const formats = new WeakMap();

  function formatter(el) {
    let f = formats.get(el);
    if (!f) {
      const plain = { maximumFractionDigits: 0 };
      const locale = el.dataset.locale || document.documentElement.lang || undefined;
      try {
        f = new Intl.NumberFormat(locale, el.dataset.format ? JSON.parse(el.dataset.format) : plain);
      } catch (error) { // options or a locale this browser does not know: a plain number
        console.warn(`rolling number: ${error.message}`);
        f = new Intl.NumberFormat("en", plain);
      }
      formats.set(el, f);
    }
    return f;
  }

  const LAPS = 9; // an odometer strip holds 0–9 this many times
  const MID = 40; // …and rests at the start of the fifth lap
  const odometer = (el) => el.dataset.rollingEffect === "odometer";
  /** The --digit a strip rests on to show `digit`. */
  const at = (el, digit) => String(odometer(el) ? MID + Number(digit) : Number(digit));
  /** Put a strip on `digit` at once, with no transition. */
  const jump = (strip, digit) => {
    strip.style.transition = "none";
    strip.style.setProperty("--digit", digit);
    void strip.offsetWidth;
    strip.style.removeProperty("transition");
  };

  const column = (char, el) => {
    const col = document.createElement("span");
    col.className = "rolling-number__column";
    if (!/\d/.test(char)) {
      col.textContent = char;
      return col;
    }
    const strip = document.createElement("span");
    strip.className = "rolling-number__strip";
    const count = odometer(el) ? 10 * LAPS : 10;
    for (let d = 0; d < count; d++) {
      const s = document.createElement("span");
      s.textContent = String(d % 10);
      strip.append(s);
    }
    col.append(strip);
    col.dataset.digit = char;
    strip.style.setProperty("--digit", at(el, char));
    return col;
  };

  function paint(el, text, { roll }) {
    let reading = el.querySelector(":scope > .rolling-number__text");
    let row = el.querySelector(":scope > .rolling-number__digits");
    if (!reading) {
      el.textContent = "";
      reading = document.createElement("span");
      reading.className = "rolling-number__text";
      row = document.createElement("span");
      row.className = "rolling-number__digits";
      row.setAttribute("aria-hidden", "true");
      el.append(reading, row);
    }
    reading.textContent = text;
    const old = [...row.children];
    // Align from the right: the ones stay the ones when a digit is added.
    const chars = [...text];
    const keep = old.slice(Math.max(0, old.length - chars.length));
    old.slice(0, Math.max(0, old.length - chars.length)).forEach((c) => c.remove());
    const missing = chars.length - keep.length;
    for (let i = missing - 1; i >= 0; i--) {
      const col = column(roll ? "0" : chars[i], el);
      if (roll) col.classList.add("is-new");
      row.prepend(col);
    }
    [...row.children].forEach((col, i) => {
      const char = chars[i];
      const digit = /\d/.test(char);
      // A new digit column still stands at 0: it rolls on the next frame (below).
      if (roll && digit && i < missing) return;
      const wasDigit = col.dataset.digit !== undefined;
      if (digit !== wasDigit || (!digit && col.textContent !== char)) {
        const fresh = column(char, el);
        col.replaceWith(fresh);
        return;
      }
      if (digit && col.dataset.digit !== char) {
        col.dataset.digit = char;
        const strip = col.firstElementChild;
        if (roll) strip.style.setProperty("--digit", at(el, char));
        else jump(strip, at(el, char));
      }
    });
    // A column added at "0" rolls to its digit on the next frame.
    if (roll && missing > 0) {
      requestAnimationFrame(() => {
        if (reading.textContent !== text) return; // set again since
        [...row.children].slice(0, missing).forEach((col, i) => {
          const strip = col.firstElementChild;
          if (strip && /\d/.test(chars[i])) {
            col.dataset.digit = chars[i];
            strip.style.setProperty("--digit", at(el, chars[i]));
          }
        });
      });
    }
  }

  /** The same characters in the same places, digits aside: the wheels can turn in place. */
  const sameShape = (a, b) =>
    a.length === b.length && [...a].every((c, i) => /\d/.test(c) === /\d/.test(b[i]) && (/\d/.test(c) || c === b[i]));

  /** Odometer: every digit column turns as far as its place travelled from `from` to `to`. */
  function spin(el, from, to) {
    const row = el.querySelector(":scope > .rolling-number__digits");
    const reading = el.querySelector(":scope > .rolling-number__text");
    if (!row || !reading) return false;
    const a = Number(from.replace(/\D/g, ""));
    const b = Number(to.replace(/\D/g, ""));
    reading.textContent = to;
    const cols = [...row.children].filter((col) => col.dataset.digit !== undefined);
    const chars = [...to].filter((c) => /\d/.test(c));
    let longest = 0;
    cols.forEach((col, i) => {
      const place = 10 ** (cols.length - 1 - i);
      const real = Math.floor(b / place) - Math.floor(a / place);
      // At most four laps, still landing on the right digit: a longer
      // turn keeps its last digit and drops whole laps.
      const travel = Math.abs(real) > MID ? Math.sign(real) * (MID - 10 + (Math.abs(real) % 10)) : real;
      col.dataset.digit = chars[i];
      if (!travel) return;
      const strip = col.firstElementChild;
      const start = MID + (Math.floor(a / place) % 10);
      const ms = 600 + Math.min(Math.abs(travel), 30) * 22;
      longest = Math.max(longest, ms);
      jump(strip, String(start));
      strip.style.setProperty("--rolling-ms", `${ms}ms`);
      strip.style.setProperty("--digit", String(start + travel));
    });
    el.classList.add("is-spinning");
    clearTimeout(el._spin);
    // Back to the middle lap on the same digit, with no transition: unseen.
    el._spin = setTimeout(() => {
      el.classList.remove("is-spinning");
      cols.forEach((col) => {
        const strip = col.firstElementChild;
        strip.style.removeProperty("--rolling-ms");
        jump(strip, String(MID + Number(col.dataset.digit)));
      });
    }, longest + 60);
    return true;
  }

  function set(el, value) {
    const n = Number(value);
    if (!el || !Number.isFinite(n)) return;
    const before = Number(el.dataset.shown);
    el.dataset.shown = String(n);
    if (el.dataset.value !== String(n)) {
      el.dataset.syncing = "";
      el.dataset.value = String(n);
      delete el.dataset.syncing;
    }
    const roll = Number.isFinite(before) && before !== n && !globalThis.uiMotion.reduced();
    const text = formatter(el).format(n);
    const was = el.querySelector(":scope > .rolling-number__text")?.textContent ?? "";
    if (!(roll && odometer(el) && sameShape(was, text) && spin(el, was, text))) paint(el, text, { roll });
    if (roll) globalThis.uiMotion.beat(el.closest(".badge") ?? el, "is-popping");
    if (el.id) last.set(el.id, n);
  }

  globalThis.uiInit("[data-rolling-number]", (el) => {
    const value = Number(el.dataset.value);
    const text = el.textContent.trim();
    const from = el.id ? last.get(el.id) : undefined;
    if (from !== undefined && from !== value && !globalThis.uiMotion.reduced()) {
      // Swapped in with a new value: start from the old one, then roll.
      el.dataset.shown = String(from);
      paint(el, formatter(el).format(from), { roll: false });
      requestAnimationFrame(() => set(el, value));
    } else {
      el.dataset.shown = String(value);
      paint(el, text || formatter(el).format(value), { roll: false });
      if (el.id) last.set(el.id, value);
    }
    new MutationObserver(() => {
      if (el.dataset.syncing === undefined && Number(el.dataset.value) !== Number(el.dataset.shown)) {
        set(el, el.dataset.value);
      }
    }).observe(el, { attributes: true, attributeFilter: ["data-value"] });
    if (el.dataset.liveChannel) globalThis.uiLive.connect(el.dataset.liveChannel);
  });

  document.addEventListener("rapid:push", (event) => {
    const { channel, data } = event.detail ?? {};
    if (!channel) return;
    document.querySelectorAll("[data-rolling-number][data-live-channel]").forEach((el) => {
      if (el.dataset.liveChannel !== channel) return;
      const key = el.dataset.liveKey || "value";
      const value = data && typeof data === "object" ? data[key] : undefined;
      if (typeof value === "number") set(el, value);
    });
  });

  globalThis.uiRollingNumber = { set };
})();
