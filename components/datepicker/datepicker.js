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
 *
 * Week mode (`data-datepicker-week`, client mode): the value is an ISO
 * 8601 week, `YYYY-Www`, in the week-numbering year (the year the week's
 * Thursday is in). Each row is a `[data-week]` with the week number
 * first; a press on any day of it — or on the number — takes the week,
 * and the trigger reads `data-label-week` ("Week {week}, {year}"). The
 * arrow keys walk the days (←/→) and the weeks (↑/↓), into the month
 * before or after when they run out.
 *
 * A repaint replaces the day buttons; the one that had focus gets it
 * back, so focus is never left on a node that is gone.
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

  /* -------------------------------------------------------- ISO weeks */
  const DAY = 86400000;
  const WEEK = /^(\d{4})-W(\d{2})$/;
  /** The week a day (yyyy-mm-dd) is in. Its Thursday names the year: 2027-01-01 is in 2026-W53. */
  function weekOf(key) {
    const [y, m, d] = key.split("-").map(Number);
    const at = new Date(Date.UTC(y, m - 1, d));
    at.setUTCDate(at.getUTCDate() - ((at.getUTCDay() + 6) % 7) + 3);
    const year = at.getUTCFullYear();
    const week = Math.floor((at.getTime() - Date.UTC(year, 0, 1)) / (7 * DAY)) + 1;
    return `${String(year).padStart(4, "0")}-W${pad(week)}`;
  }
  /** The month a week is shown in — its Thursday's — as [year, month]; null for anything that is not a week. */
  function weekMonth(week) {
    const m = WEEK.exec(week ?? "");
    if (!m) return null;
    const jan4 = Date.UTC(Number(m[1]), 0, 4); // always in week 1
    const monday = jan4 - ((new Date(jan4).getUTCDay() + 6) % 7) * DAY + (Number(m[2]) - 1) * 7 * DAY;
    const thursday = new Date(monday + 3 * DAY);
    return [thursday.getUTCFullYear(), thursday.getUTCMonth()];
  }
  /** "2026-W49" as the template words it ("Week 49, 2026"); the value itself where no wording was rendered. */
  function fmtWeek(dp, week) {
    const m = WEEK.exec(week ?? "");
    if (!m) return "";
    const template = dp.getAttribute("data-label-week");
    return template ? template.replace("{week}", String(Number(m[2]))).replace("{year}", m[1]) : week;
  }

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
      week: dp.hasAttribute("data-datepicker-week"),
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
    const focused = days.contains(document.activeElement) ? document.activeElement.getAttribute("data-day") : null;
    days.replaceChildren();
    if (heading) heading.textContent = `${MONTHS[month]} ${year}`;
    dp.setAttribute("data-datepicker-view", `${year}-${month}`);

    const len = new Date(year, month + 1, 0).getDate();
    const lead = (new Date(year, month, 1).getDay() + 6) % 7;
    const prevLen = new Date(year, month, 0).getDate();
    const cells = Math.ceil((lead + len) / 7) * 7;

    let row = days;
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
      if (s.week) {
        // A row per week, its number first; the picked row is drawn as a
        // Monday-to-Sunday range.
        const week = weekOf(key);
        const off = Boolean((s.min && week < s.min) || (s.max && week > s.max));
        if (i % 7 === 0) {
          row = document.createElement("div");
          row.className = "datepicker__week";
          row.classList.toggle("datepicker__week--selected", week === s.start);
          row.classList.toggle("datepicker__week--disabled", off);
          row.setAttribute("data-week", week);
          const number = document.createElement("span");
          number.className = "datepicker__weeknumber";
          number.setAttribute("aria-hidden", "true");
          number.textContent = String(Number(week.slice(6)));
          row.append(number);
          days.append(row);
        }
        if (week === s.start) {
          btn.classList.add(`datepicker__day--${i % 7 === 0 ? "start" : i % 7 === 6 ? "end" : "in-range"}`);
          btn.setAttribute("aria-pressed", "true");
        }
        if (off) btn.disabled = true;
        btn.setAttribute("data-day", key);
        btn.setAttribute("aria-label", `${d} ${MONTHS[m]} ${y}, ${fmtWeek(dp, week)}`);
        btn.textContent = String(d);
        row.append(btn);
        continue;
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
    // The buttons are new: the day that had focus gets it back.
    if (focused) {
      const again = Array.from(days.querySelectorAll("button[data-day]")).filter((btn) => !btn.disabled);
      (again.find((btn) => btn.getAttribute("data-day") === focused) ?? again[0])?.focus();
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
    if (s.week) {
      const at = weekMonth(s.start);
      if (at) return at;
    }
    const anchor = (!s.week && s.start) || s.today;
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
    if (s.week) start = weekOf(key);
    else if (s.range) {
      if (s.start && !s.end && key >= s.start) {
        start = s.start;
        end = key;
      }
    }
    if (startInput) startInput.value = start;
    if (endInput) endInput.value = end;
    if (label) {
      label.textContent = s.week
        ? fmtWeek(dp, start)
        : s.range
        ? `${fmt(start) || "Start date"} – ${fmt(end) || "End date"}`
        : fmt(start);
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
      // Week mode: the week number takes its row's week too.
      const week = !day && dp.hasAttribute("data-datepicker-week") && event.target.closest("[data-week]");
      const first = week && week.querySelector("button[data-day]:not(:disabled)");
      if (first) {
        pick(dp, first.getAttribute("data-day"));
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
      if (label) {
        label.textContent = dp.hasAttribute("data-datepicker-week")
          ? fmtWeek(dp, value) || dp.getAttribute("data-label-placeholder") || ""
          : fmt(value) || "Pick a date";
      }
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

  // Week mode: ←/→ walk the days and ↑/↓ the weeks, turning the month
  // when they run out; never onto a week outside min–max.
  const STEPS = new Map([["ArrowLeft", -1], ["ArrowRight", 1], ["ArrowUp", -7], ["ArrowDown", 7]]);
  document.addEventListener("keydown", (event) => {
    const by = STEPS.get(event.key);
    if (!by || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    const day = event.target.closest?.("button[data-day]");
    const dp = day?.closest("[data-datepicker][data-datepicker-week]");
    if (!dp) return;
    event.preventDefault();
    const step = Math.abs(by) === 1 && getComputedStyle(dp).direction === "rtl" ? -by : by;
    const [y, m, d] = day.getAttribute("data-day").split("-").map(Number);
    const at = new Date(Date.UTC(y, m - 1, d + step));
    const key = iso(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate());
    const s = state(dp);
    const week = weekOf(key);
    if ((s.min && week < s.min) || (s.max && week > s.max)) return;
    const find = () => dp.querySelector(`button[data-day="${key}"]`);
    if (!find()) {
      renderDays(dp, at.getUTCFullYear(), at.getUTCMonth());
      retarget(dp, at.getUTCFullYear(), at.getUTCMonth());
    }
    find()?.focus();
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
