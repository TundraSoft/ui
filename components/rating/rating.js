/*
 * Rating: the radios do the work. This dispatches `rating:change`
 * ({ value }) on the group and, with data-rating-clearable, lets a
 * click on the already-picked star clear the rating.
 *
 * Effects (rating--pop|sweep|spark|liquid): a pick marks each newly
 * filled star's label `is-filling` and the picked one `is-picked` (the
 * one-off animations hang off those), and the group `data-rating-live`
 * (the transitions do) — so the rendered value never replays on load.
 * Each star whose fill changes gets --rating-delay: filled stars one after
 * another from the lowest, emptied ones from the highest down.
 */
(() => {
  document.addEventListener("click", (event) => {
    const label = event.target.closest?.("[data-rating-clearable] .rating__label");
    if (!label) return;
    const input = document.getElementById(label.getAttribute("for") ?? "");
    if (!(input instanceof HTMLInputElement) || input.disabled || !input.checked) return;
    event.preventDefault();
    input.checked = false;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });

  // The radios sit reversed in the DOM (so CSS can fill "up to the pick"),
  // which would make Right/Up move to a lower star: move in visual order.
  document.addEventListener("keydown", (event) => {
    const keys = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 };
    const step = keys[event.key];
    const input = event.target;
    if (!step || !(input instanceof HTMLInputElement) || !input.classList.contains("rating__input")) return;
    const group = input.closest("[data-rating]");
    if (!group) return;
    const all = [...group.querySelectorAll(".rating__input:not(:disabled)")].reverse(); // visual order: 1 … max
    const i = all.indexOf(input);
    const next = all[(i + step + all.length) % all.length];
    if (!next) return;
    event.preventDefault();
    next.checked = true;
    next.focus();
    next.dispatchEvent(new Event("change", { bubbles: true }));
  });

  const STEP = { pop: 70, sweep: 150, spark: 0, liquid: 110 };

  const timers = new WeakMap();
  // A one-off class: removed and re-added so a second pick replays it,
  // cleared once its animations are over.
  function replay(label, name, on, delay) {
    label.classList.remove(name);
    if (!on) return;
    void label.offsetWidth;
    label.classList.add(name);
    const key = `${name}`;
    const all = timers.get(label) ?? {};
    clearTimeout(all[key]);
    all[key] = setTimeout(() => label.classList.remove(name), 2600 + delay);
    timers.set(label, all);
  }

  function stagger(group, next) {
    const effect = Object.keys(STEP).find((name) => group.classList.contains(`rating--${name}`));
    const prev = Number(group.dataset.ratingValue) || 0;
    group.dataset.ratingValue = String(next);
    if (!effect || globalThis.uiMotion?.reduced()) return;
    group.dataset.ratingLive = "";
    const step = STEP[effect];
    group.querySelectorAll(".rating__input").forEach((input) => {
      const n = Number(input.value);
      const label = input.nextElementSibling;
      if (!label) return;
      const filling = n > prev && n <= next;
      const delay = filling ? (n - prev - 1) * step : n > next && n <= prev ? (prev - n) * step : 0;
      label.style.setProperty("--rating-delay", `${delay}ms`);
      replay(label, "is-filling", filling, delay);
      replay(label, "is-picked", n === next, delay);
    });
  }

  document.addEventListener("change", (event) => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement) || !input.classList.contains("rating__input")) return;
    const group = input.closest("[data-rating]");
    const picked = group?.querySelector(".rating__input:checked");
    if (group) stagger(group, picked ? Number(picked.value) : 0);
    group?.dispatchEvent(
      new CustomEvent("rating:change", { bubbles: true, detail: { value: picked ? Number(picked.value) : 0 } }),
    );
  });
})();
