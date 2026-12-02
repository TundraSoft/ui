/*
 * Date picker.
 *
 * Always: toggle the panel from its trigger, close on Escape (scoped to
 * this picker) or outside click, focus back to the trigger on close.
 *
 * Server mode (`data-datepicker-server`): month nav, day picks and
 * presets are GET links carrying data-action/data-target — rAPId swaps
 * the re-rendered DatePicker in; nothing here computes dates.
 *
 * Client mode (no build*Href): the calendar runs here — month nav
 * re-renders the day grid, a pick writes the hidden input(s) and the
 * trigger label, and in range mode the first pick is the start and the
 * second the end. Same classes and ARIA as the server-rendered panel.
 * Client mode's value inputs are native date fields (the no-JS control),
 * turned into hidden inputs here on init and after every swap.
 * `datepicker:refresh` on the root repaints after a wrapper changed the
 * bounds or (with `detail: { value }`) the date.
 */
(() => {
  const MONTHS = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];
  const SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const pad = (n) => String(n).padStart(2, "0");
  const iso = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
  const fmt = (v) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v ?? "");
    return m ? `${Number(m[3])} ${SHORT[Number(m[2]) - 1]} ${m[1]}` : "";
  };
  const todayIso = () => {
    const t = new Date();
    return iso(t.getFullYear(), t.getMonth(), t.getDate());
  };

  function setOpen(dp, on, restoreFocus) {
    const panel = dp.querySelector(".datepicker__panel");
    const trigger = dp.querySelector("[data-datepicker-trigger]");
    const was = dp.classList.contains("datepicker--open");
    if (panel) {
      if (on) {
        globalThis.uiMotion?.cancelExit(panel);
        panel.hidden = false;
        if (!dp.classList.contains("datepicker--inline")) {
          globalThis.uiFloat?.escape(trigger ?? dp, panel, { onLeave: () => setOpen(dp, false) });
        }
      } else if (was && globalThis.uiMotion && !dp.classList.contains("datepicker--inline")) {
        globalThis.uiMotion.exit(panel, () => {
          panel.hidden = true;
          globalThis.uiFloat?.restore(panel);
        });
      } else {
        panel.hidden = true;
        globalThis.uiFloat?.restore(panel);
      }
    }
    dp.classList.toggle("datepicker--open", !!on);
    if (trigger) {
      trigger.setAttribute("aria-expanded", on ? "true" : "false");
      if (!on && restoreFocus) trigger.focus();
    }
  }

  /* ------------------------------------------------------ client mode */
  function state(dp) {
    return {
      range: dp.hasAttribute("data-datepicker-range"),
      min: dp.getAttribute("data-datepicker-min") || "",
      max: dp.getAttribute("data-datepicker-max") || "",
      today: dp.getAttribute("data-datepicker-today") || todayIso(),
      start: dp.querySelector("[data-datepicker-start]")?.value || "",
      end: dp.querySelector("[data-datepicker-end]")?.value || "",
    };
  }

  function renderDays(dp, year, month) {
    const s = state(dp);
    const days = dp.querySelector(".datepicker__days");
    const heading = dp.querySelector(".datepicker__month");
    if (!days) return;
    days.replaceChildren();
    if (heading) heading.textContent = `${MONTHS[month]} ${year}`;
    dp.setAttribute("data-datepicker-view", `${year}-${month}`);

    const len = new Date(year, month + 1, 0).getDate();
    const lead = (new Date(year, month, 1).getDay() + 6) % 7;
    const prevLen = new Date(year, month, 0).getDate();
    const cells = Math.ceil((lead + len) / 7) * 7;

    for (let i = 0; i < cells; i++) {
      const offset = i - lead + 1;
      let y = year, m = month, d = offset;
      if (offset < 1) {
        m = month - 1;
        d = prevLen + offset;
        if (m < 0) {
          m = 11;
          y--;
        }
      } else if (offset > len) {
        m = month + 1;
        d = offset - len;
        if (m > 11) {
          m = 0;
          y++;
        }
      }
      const key = iso(y, m, d);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "datepicker__day";
      if (offset < 1 || offset > len) btn.classList.add("datepicker__day--outside");
      if (key === s.today) {
        btn.classList.add("datepicker__day--today");
        btn.setAttribute("aria-current", "date");
      }
      if (s.start && s.end && key > s.start && key < s.end) btn.classList.add("datepicker__day--in-range");
      if (key === s.start) btn.classList.add("datepicker__day--start");
      if (key === s.end) btn.classList.add("datepicker__day--end");
      if (key === s.start || key === s.end) btn.setAttribute("aria-pressed", "true");
      if ((s.min && key < s.min) || (s.max && key > s.max)) btn.disabled = true;
      btn.setAttribute("data-day", key);
      btn.setAttribute("aria-label", `${d} ${MONTHS[m]} ${y}`);
      btn.textContent = String(d);
      days.append(btn);
    }
  }

  /* Every nav button's target moves with the view. */
  function retarget(dp, y, m) {
    const targets = {
      "prev-year": [y - 1, m],
      prev: m === 0 ? [y - 1, 11] : [y, m - 1],
      next: m === 11 ? [y + 1, 0] : [y, m + 1],
      "next-year": [y + 1, m],
    };
    dp.querySelectorAll("button[data-month][data-nav]").forEach((btn) => {
      const t = targets[btn.getAttribute("data-nav")];
      if (t) btn.setAttribute("data-month", `${t[0]}-${t[1]}`);
    });
  }

  function currentView(dp) {
    const v = dp.getAttribute("data-datepicker-view");
    if (v) {
      const [y, m] = v.split("-").map(Number);
      return [y, m];
    }
    const s = state(dp);
    const anchor = s.start || s.today;
    return [Number(anchor.slice(0, 4)), Number(anchor.slice(5, 7)) - 1];
  }

  // A required range with a start and no end is not an answer: the
  // reporting field carries that as a custom validity.
  function completeness(dp) {
    const input = dp.querySelector("[data-datepicker-start][data-validate-proxy]");
    const end = dp.querySelector("[data-datepicker-end]");
    if (!input || !end || typeof input.setCustomValidity !== "function") return;
    const half = Boolean(input.value) && !end.value;
    input.setCustomValidity(half ? input.getAttribute("data-msg-incomplete") || "Pick an end date." : "");
  }

  function pick(dp, key) {
    const s = state(dp);
    const startInput = dp.querySelector("[data-datepicker-start]");
    const endInput = dp.querySelector("[data-datepicker-end]");
    const label = dp.querySelector("[data-datepicker-label]");
    let start = key, end = "";
    if (s.range) {
      if (s.start && !s.end && key >= s.start) {
        start = s.start;
        end = key;
      }
    }
    if (startInput) startInput.value = start;
    if (endInput) endInput.value = end;
    if (label) {
      label.textContent = s.range ? `${fmt(start) || "Start date"} – ${fmt(end) || "End date"}` : fmt(start);
    }
    completeness(dp);
    startInput?.dispatchEvent(new Event("change", { bubbles: true }));
    const [y, m] = currentView(dp);
    renderDays(dp, y, m);
    if (!s.range || end) setOpen(dp, false, true);
  }

  /* ----------------------------------------------------------- events */
  document.addEventListener("click", (event) => {
    const trigger = event.target.closest?.("[data-datepicker-trigger]");
    if (trigger) {
      const dp = trigger.closest("[data-datepicker]");
      const panel = dp?.querySelector(".datepicker__panel");
      if (panel) setOpen(dp, panel.hidden);
      return;
    }

    const dp = event.target.closest?.("[data-datepicker]");
    if (dp && !dp.hasAttribute("data-datepicker-server")) {
      const day = event.target.closest("button[data-day]");
      if (day && !day.disabled) {
        pick(dp, day.getAttribute("data-day"));
        return;
      }
      const nav = event.target.closest("button[data-month]");
      if (nav) {
        const [y, m] = nav.getAttribute("data-month").split("-").map(Number);
        renderDays(dp, y, m);
        retarget(dp, y, m);
        return;
      }
    }

    // Outside click closes floating panels only — an inline picker is
    // page content (a docs or settings page that always shows the
    // calendar); its trigger still toggles it.
    document.querySelectorAll("[data-datepicker]:not(.datepicker--inline) .datepicker__panel:not([hidden])").forEach(
      (panel) => {
        const owner = panel.closest("[data-datepicker]");
        if (owner !== dp) setOpen(owner, false);
      },
    );
  });

  // A wrapper (the DateTimePicker) moved min/max, or sets the date
  // (`detail: { value: "yyyy-mm-dd" | "" }`, single mode): repaint.
  document.addEventListener("datepicker:refresh", (event) => {
    const dp = event.target?.closest?.("[data-datepicker]");
    if (!dp || dp.hasAttribute("data-datepicker-server")) return;
    const value = event.detail?.value;
    if (typeof value === "string") {
      const startInput = dp.querySelector("[data-datepicker-start]");
      const label = dp.querySelector("[data-datepicker-label]");
      if (startInput) startInput.value = value;
      if (label) label.textContent = fmt(value) || "Pick a date";
      dp.removeAttribute("data-datepicker-view");
    }
    const [y, m] = currentView(dp);
    renderDays(dp, y, m);
    retarget(dp, y, m);
  });

  // Client mode renders native date fields (the no-JS control); from here
  // on the calendar sets them, so they become hidden inputs — a hidden
  // native field with min/max could block a submit with nothing to show.
  function initAll() {
    document.querySelectorAll("[data-datepicker]:not([data-datepicker-server]) input.datepicker__native").forEach(
      (input) => {
        // A required picker's reporting field stays a date input (hidden
        // by CSS) so the browser still checks it; the validator shows its
        // message on the trigger (data-validate-proxy).
        if (input.type === "hidden" || input.hasAttribute("data-validate-proxy")) return;
        const value = input.value;
        input.type = "hidden";
        input.value = value;
      },
    );
    document.querySelectorAll("[data-datepicker][data-datepicker-range]").forEach(completeness);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initAll);
  else initAll();
  document.addEventListener("rapid:swapped", initAll);

  // Tabbing (or clicking into another field) out of a floating picker
  // closes it; a click on nothing focusable (focus moves to nothing, or to
  // a focusable ancestor such as a <dialog>) is the outside-click handler's.
  document.addEventListener("focusout", (event) => {
    const dp = event.target?.closest?.("[data-datepicker]:not(.datepicker--inline)");
    const to = event.relatedTarget;
    if (!dp || !to || dp.contains(to) || to.contains(dp)) return;
    if (dp.classList.contains("datepicker--open")) setOpen(dp, false);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || event.defaultPrevented) return;
    const dp = event.target.closest?.("[data-datepicker]");
    const panel = dp?.querySelector(".datepicker__panel");
    if (!panel || panel.hidden || dp.classList.contains("datepicker--inline")) return;
    event.preventDefault();
    setOpen(dp, false, true);
  });
})();
