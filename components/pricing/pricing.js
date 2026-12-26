/*
 * Pricing toggle: the monthly / yearly radios (`[data-pricing-period]`)
 * mirror their value onto `data-billing` on the `[data-pricing]` root,
 * and the stylesheet shows the matching price. The radios are real form
 * controls, so the choice also submits; without this script both prices
 * show (pricing.css labels the yearly one).
 *
 * A numeric plan (`[data-pricing-plan]`, its amounts in
 * `data-amount-monthly|yearly`) prints its price as a RollingNumber: a
 * period change rolls it to the other amount (`uiRollingNumber.set`). A seat
 * field inside `[data-pricing-seats]` multiplies the plan's current amount
 * by the count and rolls `[data-pricing-total]` on every `input`. The
 * saving badge (`[data-pricing-save]`) pops in while yearly is picked and
 * leaves through `uiMotion.exit`, and the change is announced
 * (`data-label-period-shown`, `{period}` the option's own words). A plan's `[data-pricing-billed]` line
 * (what the year costs) follows its seat count; the stylesheet shows it
 * only while yearly is picked.
 */
(() => {
  const SEAT = "[data-pricing-seats] input:not([type=hidden])";

  const yearlyOf = (root) => root?.getAttribute("data-billing") === "yearly";

  /** The rolling number's own text, when rolling-number.js is not in the build. */
  function write(el, n) {
    let options = { maximumFractionDigits: 0 };
    try {
      if (el.dataset.format) options = JSON.parse(el.dataset.format);
    } catch { /* the default */ }
    const locale = el.dataset.locale || document.documentElement.lang || undefined;
    let text = String(n);
    try {
      text = new Intl.NumberFormat(locale, options).format(n);
    } catch { /* options Intl refuses: the plain figure */ }
    el.dataset.value = String(n);
    el.textContent = text;
  }

  function roll(el, n) {
    if (!el || !Number.isFinite(n)) return;
    if (globalThis.uiRollingNumber) globalThis.uiRollingNumber.set(el, n);
    else write(el, n);
  }

  function amountOf(plan) {
    const monthly = Number(plan.dataset.amountMonthly);
    const yearly = plan.dataset.amountYearly === undefined ? monthly : Number(plan.dataset.amountYearly);
    return yearlyOf(plan.closest("[data-pricing]")) ? yearly : monthly;
  }

  /** The seat count the field holds, kept inside its bounds; null while it holds none. */
  function seatsOf(plan) {
    const field = plan.querySelector(SEAT);
    if (!field || field.value.trim() === "") return null;
    let n = Number(field.value);
    if (!Number.isFinite(n)) return null;
    if (field.min !== "") n = Math.max(Number(field.min), n);
    if (field.max !== "") n = Math.min(Number(field.max), n);
    return n;
  }

  function paint(plan) {
    const amount = amountOf(plan);
    roll(plan.querySelector("[data-pricing-price] [data-rolling-number]"), amount);
    const seats = seatsOf(plan);
    if (seats !== null) {
      roll(plan.querySelector("[data-pricing-total] [data-rolling-number]"), Math.round(amount * seats * 100) / 100);
    }
    // What the year costs (toggle.billedYearly): the yearly monthly figure
    // × 12, × the seats. CSS shows it only while Yearly is picked.
    const billed = plan.querySelector("[data-pricing-billed] [data-rolling-number]");
    const yearly = Number(plan.dataset.amountYearly);
    const count = plan.querySelector(SEAT) ? seats : 1;
    if (billed && Number.isFinite(yearly) && count !== null) roll(billed, Math.round(yearly * 12 * count * 100) / 100);
  }

  function showSave(save, show, { animate }) {
    if (!save) return;
    if (show) {
      if (!save.hidden && !globalThis.uiMotion.isExiting(save)) return;
      globalThis.uiMotion.cancelExit(save);
      save.hidden = false;
      if (!animate) return;
      save.classList.remove("is-entering");
      void save.offsetWidth; // replay when it comes straight back
      save.classList.add("is-entering");
      const done = (event) => {
        if (event && event.target !== save) return;
        save.classList.remove("is-entering");
        save.removeEventListener("animationend", done);
        save.removeEventListener("animationcancel", done);
      };
      save.addEventListener("animationend", done);
      save.addEventListener("animationcancel", done);
    } else if (!save.hidden) {
      save.classList.remove("is-entering");
      if (animate) globalThis.uiMotion.exit(save, () => (save.hidden = true));
      else save.hidden = true;
    }
  }

  /** `data-billing` follows the checked period radio. */
  function mirror(root) {
    const checked = root.querySelector("[data-pricing-period]:checked");
    if (checked) root.setAttribute("data-billing", checked.value);
  }

  function sync(root, { animate }) {
    mirror(root);
    showSave(root.querySelector("[data-pricing-save]"), yearlyOf(root), { animate });
    root.querySelectorAll("[data-pricing-plan]").forEach(paint);
  }

  document.addEventListener("change", (event) => {
    if (!event.target.matches?.("[data-pricing-period]")) return;
    const root = event.target.closest("[data-pricing]");
    if (!root) return;
    sync(root, { animate: true });
    const period = event.target.labels?.[0]?.textContent.replace(/\s+/g, " ").trim();
    if (!period) return;
    const words = root.getAttribute("data-label-period-shown") || "{period} prices shown";
    globalThis.uiLive.announce(globalThis.uiFormat.fill(words, { period }));
  });

  document.addEventListener("input", (event) => {
    if (!event.target.matches?.(SEAT)) return;
    const plan = event.target.closest("[data-pricing-plan]");
    if (plan) paint(plan);
  });

  globalThis.uiInit("[data-pricing]", (root) => {
    mirror(root);
    // Once this task's setups are done (rolling-number.js has painted its
    // columns), follow what the browser restored — a period or a seat
    // count put back by the back button — and make each total a polite
    // live region: an announcement after load, never during it.
    setTimeout(() => {
      sync(root, { animate: false });
      root.querySelectorAll("[data-pricing-total]").forEach((total) => total.setAttribute("aria-live", "polite"));
    });
  });
})();
