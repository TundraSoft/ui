/*
 * RollingNumber ([data-rolling-number]): the server's text becomes the
 * visually hidden reading, and a row of aria-hidden columns shows the same
 * characters — a digit column is a 0–9 strip moved by --digit (CSSOM), any
 * other character (a separator, a sign, a unit) is plain. A new value
 * re-formats with the same Intl options (`data-format`, `<html lang>`),
 * keeps the columns of unchanged positions and rolls the changed ones;
 * the whole number pops once. New values come from `data-value` changing,
 * `uiRolling.set(el, n)`, a `rapid:push` on `data-live-channel` (the field
 * `data-live-key`), or a swap that brings in a RollingNumber with the same
 * id — it starts from the value the old one showed.
 */
(() => {
  const last = new Map(); // id → value the element showed when it left
  const formats = new WeakMap();

  function formatter(el) {
    let f = formats.get(el);
    if (!f) {
      let options = { maximumFractionDigits: 0 };
      try {
        if (el.dataset.format) options = JSON.parse(el.dataset.format);
      } catch { /* the default */ }
      f = new Intl.NumberFormat(document.documentElement.lang || undefined, options);
      formats.set(el, f);
    }
    return f;
  }

  const column = (char) => {
    const col = document.createElement("span");
    col.className = "rolling-number__column";
    if (!/\d/.test(char)) {
      col.textContent = char;
      return col;
    }
    const strip = document.createElement("span");
    strip.className = "rolling-number__strip";
    for (let d = 0; d < 10; d++) {
      const s = document.createElement("span");
      s.textContent = String(d);
      strip.append(s);
    }
    col.append(strip);
    col.dataset.digit = char;
    strip.style.setProperty("--digit", char);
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
      const col = column(roll ? "0" : chars[i]);
      if (roll) col.classList.add("is-new");
      row.prepend(col);
    }
    [...row.children].forEach((col, i) => {
      const char = chars[i];
      const digit = /\d/.test(char);
      const wasDigit = col.dataset.digit !== undefined;
      if (digit !== wasDigit || (!digit && col.textContent !== char)) {
        const fresh = column(char);
        col.replaceWith(fresh);
        return;
      }
      if (digit && col.dataset.digit !== char) {
        col.dataset.digit = char;
        const strip = col.firstElementChild;
        if (roll) strip.style.setProperty("--digit", char);
        else {
          strip.style.transition = "none";
          strip.style.setProperty("--digit", char);
          void strip.offsetWidth;
          strip.style.removeProperty("transition");
        }
      }
    });
    // A column added at "0" rolls to its digit on the next frame.
    if (roll && missing > 0) {
      requestAnimationFrame(() => {
        [...row.children].slice(0, missing).forEach((col, i) => {
          const strip = col.firstElementChild;
          if (strip && /\d/.test(chars[i])) {
            col.dataset.digit = chars[i];
            strip.style.setProperty("--digit", chars[i]);
          }
        });
      });
    }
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
    const roll = Number.isFinite(before) && before !== n && !globalThis.uiMotion?.reduced();
    paint(el, formatter(el).format(n), { roll });
    if (roll) globalThis.uiMotion?.beat(el.closest(".badge") ?? el, "is-popping");
    if (el.id) last.set(el.id, n);
  }

  globalThis.uiInit("[data-rolling-number]", (el) => {
    const value = Number(el.dataset.value);
    const text = el.textContent.trim();
    const from = el.id ? last.get(el.id) : undefined;
    if (from !== undefined && from !== value && !globalThis.uiMotion?.reduced()) {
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
    if (el.dataset.liveChannel) globalThis.uiLive?.connect(el.dataset.liveChannel);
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

  globalThis.uiRolling = { set };
})();
