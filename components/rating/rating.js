/*
 * Rating: the radios do the work. This dispatches `rating:change`
 * ({ value }) on the group, moves the arrow keys the way the stars read,
 * and with data-rating-clearable lets a click on the already-picked star,
 * Delete or Backspace clear the rating. A form reset fires no event.
 *
 * Effects (rating--pop|sweep|spark|liquid): a pick marks each newly
 * filled star's label `is-filling` and the picked one `is-picked` (the
 * one-off animations hang off those), and the group `data-rating-live`
 * (the transitions do) — so the rendered value never replays on load.
 * Each star whose fill changes gets --rating-delay: filled stars one after
 * another from the lowest, emptied ones from the highest down.
 *
 * @event rating:change { value }: on the group when a star is picked
 */
(() => {
  const INPUT = ".rating__input";
  const groupOf = (el) => el?.closest?.("[data-rating]");
  /** The stars that can be picked, lowest first: they sit reversed in the DOM (so CSS can fill "up to the pick"). */
  const starsOf = (group) => [...group.querySelectorAll(`${INPUT}:not(:disabled)`)].reverse();
  const valueOf = (group) => Number(group.querySelector(`${INPUT}:checked`)?.value ?? 0);

  function check(input, on) {
    input.checked = on;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }

  document.addEventListener("click", (event) => {
    const label = event.target.closest?.("[data-rating-clearable] .rating__label");
    if (!label) return;
    const input = document.getElementById(label.getAttribute("for") ?? "");
    if (!(input instanceof HTMLInputElement) || input.disabled || !input.checked) return;
    event.preventDefault();
    check(input, false);
  });

  // The browser's own arrow keys follow the DOM order, which is reversed:
  // these go the way the stars read (mirrored right to left), ↑ one up and
  // ↓ one down, Home / End to the ends. A rating is an amount, so they stop
  // at one star and at the last rather than wrapping from most to least.
  document.addEventListener("keydown", (event) => {
    const input = event.target;
    const group = input.matches?.(INPUT) && groupOf(input);
    if (!group) return;
    const keys = globalThis.uiKeys;
    if ((event.key === "Delete" || event.key === "Backspace") && !keys.modified(event)) {
      if (!group.hasAttribute("data-rating-clearable")) return;
      event.preventDefault();
      const picked = group.querySelector(`${INPUT}:checked`);
      if (picked) check(picked, false);
      return;
    }
    const step = keys.step(event, { within: group }) || -keys.step(event, { axis: "y" });
    const edge = keys.edge(event);
    if (!step && !edge) return;
    event.preventDefault();
    const all = starsOf(group);
    const next = edge ? all.at(edge === "first" ? 0 : -1) : all[all.indexOf(input) + step];
    if (!next || next.checked) return;
    next.focus();
    check(next, true);
  });

  // Nothing picked: Tab would land on the first radio in the DOM, the last
  // star. Focus that comes from outside goes on to the first one. (A press
  // on a star focuses that star, and stays.)
  document.addEventListener("focusin", (event) => {
    const group = event.target.matches?.(INPUT) && groupOf(event.target);
    if (!group || group.contains(event.relatedTarget) || globalThis.uiPointer.pressedIn(group)) return;
    const first = starsOf(group)[0];
    if (first && first !== event.target && !valueOf(group)) first.focus({ preventScroll: true });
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
    const all = timers.get(label) ?? {};
    clearTimeout(all[name]);
    all[name] = setTimeout(() => label.classList.remove(name), 2600 + delay);
    timers.set(label, all);
  }

  function stagger(group, next) {
    const effect = Object.keys(STEP).find((name) => group.classList.contains(`rating--${name}`));
    const prev = Number(group.dataset.ratingValue) || 0;
    group.dataset.ratingValue = String(next);
    if (!effect || globalThis.uiMotion.reduced()) return;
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

  // A form reset puts the radios back; the value goes with them, and no effect plays.
  globalThis.uiReset("[data-rating]", (group) => {
    group.dataset.ratingValue = String(valueOf(group));
    delete group.dataset.ratingLive;
    group.querySelectorAll(".rating__label").forEach((label) => label.classList.remove("is-filling", "is-picked"));
  });

  document.addEventListener("change", (event) => {
    const group = event.target.matches?.(INPUT) && groupOf(event.target);
    if (!group) return;
    const value = valueOf(group);
    stagger(group, value);
    group.dispatchEvent(new CustomEvent("rating:change", { bubbles: true, detail: { value } }));
  });
})();
