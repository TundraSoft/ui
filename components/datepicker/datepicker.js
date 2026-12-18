/*
 * Date picker.
 *
 * Always: toggle the panel from its trigger; a floating panel closes on
 * Escape or an outside click (uiLayer, shared/js/layer.js), focus back to
 * the trigger after Escape.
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
 * back, so focus is never left on a node that is gone. Each new cell is
 * a clone of the empty one the template rendered into the panel's
 * <template data-datepicker-day> (week mode: the row, with its number
 * cell, from <template data-datepicker-week>), so a cell is drawn in one
 * place; the few lines that build one here are for hand-written markup
 * that has no template.
 *
 * Words come from the root's data-label-* (DatePicker({ labels })):
 * data-label-placeholder, data-label-start / data-label-end (a range's
 * trigger), data-label-incomplete (a required range without its end),
 * data-label-week and data-label-week-day (week mode), the month names
 * data-label-months / data-label-months-short ("January|February|…") and
 * the word order data-label-date (the trigger: {day} {month} {year},
 * short month), data-label-day (a day's accessible name, full month) and
 * data-label-heading ({month} {year}). The names the template rendered
 * are what is shown — except while they are the untouched English ones
 * (no data-datepicker-fixed-names, no word order set) on a page that
 * declares another language: then dates, the heading and the weekday
 * initials are written by Intl in that language, on load and from then
 * on. Markup with no names at all gets Intl's English ones.
 */
(() => {
  const pad = (n) => String(n).padStart(2, "0");
  const iso = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
  const fill = (text, values) =>
    text.replace(/\{(\w+)\}/g, (all, key) => (Object.hasOwn(values, key) ? String(values[key]) : all));
  /** A label the template rendered on the picker; the English is for markup that left it out. */
  const label = (dp, name, fallback) => dp.getAttribute(name) || fallback;

  /* ------------------------------------------------------------ words */
  const ENGLISH = /^en(-|$)/i;
  const formats = new Map();
  /** Intl's way of writing dates in a language, or null (no Intl, not a language tag). */
  function intlFor(lang) {
    if (!formats.has(lang)) {
      let made = null;
      try {
        const at = (y, m, d) => {
          const t = new Date(Date.UTC(2000, m, d));
          t.setUTCFullYear(Number(y));
          return t;
        };
        const format = (options) => {
          const f = new Intl.DateTimeFormat(lang, { timeZone: "UTC", ...options });
          return (y, m, d = 15) => f.format(at(y, m, d));
        };
        const month = (width) => {
          const name = format({ month: width });
          return Array.from({ length: 12 }, (_, m) => name(2001, m));
        };
        const weekday = format({ weekday: "narrow" });
        made = {
          date: format({ day: "numeric", month: "short", year: "numeric" }),
          day: format({ day: "numeric", month: "long", year: "numeric" }),
          heading: format({ month: "long", year: "numeric" }),
          // 1 January 2001 was a Monday.
          weekdays: Array.from({ length: 7 }, (_, i) => weekday(2001, 0, 1 + i)),
          names: { long: month("long"), short: month("short") },
        };
      } catch {
        // The words the template rendered stay.
      }
      formats.set(lang, made);
    }
    return formats.get(lang);
  }

  const WORD_ORDER = ["data-label-date", "data-label-day", "data-label-heading"];
  const list = (dp, name) => {
    const text = dp.getAttribute(name);
    return text ? text.split("|") : null;
  };
  /**
   * How this picker writes a date on the trigger (`date`), a day's
   * accessible name (`day`) and the heading: with the names and word order
   * the template rendered, or — those untouched, the page in another
   * language — as Intl does (`weekdays` is then its initials, Monday first).
   */
  function wordsFor(dp) {
    const long = list(dp, "data-label-months");
    const short = list(dp, "data-label-months-short");
    const lang = dp.closest("[lang]")?.getAttribute("lang") || "";
    const set = dp.hasAttribute("data-datepicker-fixed-names") || WORD_ORDER.some((name) => dp.hasAttribute(name));
    const intl = !set && lang && !ENGLISH.test(lang) ? intlFor(lang) : null;
    if (intl) return intl;
    // Hand-written markup may carry no names: Intl's English ones, else the month's number.
    const names = long || short ? { long: long ?? short, short: short ?? long } : intlFor("en")?.names;
    const name = (width, m) => names?.[width][m] ?? pad(m + 1);
    const date = label(dp, "data-label-date", "{day} {month} {year}");
    const day = label(dp, "data-label-day", "{day} {month} {year}");
    const heading = label(dp, "data-label-heading", "{month} {year}");
    return {
      date: (y, m, d) => fill(date, { day: d, month: name("short", m), year: y }),
      day: (y, m, d) => fill(day, { day: d, month: name("long", m), year: y }),
      heading: (y, m) => fill(heading, { month: name("long", m), year: y }),
      weekdays: null,
    };
  }

  /** "2026-09-14" as the trigger writes it ("14 Sep 2026"); "" for anything else. */
  const fmt = (dp, v) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v ?? "");
    return m ? wordsFor(dp).date(m[1], Number(m[2]) - 1, Number(m[3])) : "";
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
  /** The seven days (yyyy-mm-dd, Monday first) of a week; null for anything that is not one. */
  function weekDays(week) {
    const m = WEEK.exec(week ?? "");
    if (!m) return null;
    const jan4 = Date.UTC(Number(m[1]), 0, 4);
    const monday = jan4 - ((new Date(jan4).getUTCDay() + 6) % 7) * DAY + (Number(m[2]) - 1) * 7 * DAY;
    return Array.from({ length: 7 }, (_, i) => {
      const at = new Date(monday + i * DAY);
      return iso(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate());
    });
  }

  /** "2026-W49" as the template words it ("Week 49, 2026"); the value itself where no wording was rendered. */
  function fmtWeek(dp, week) {
    const m = WEEK.exec(week ?? "");
    if (!m) return "";
    const template = dp.getAttribute("data-label-week");
    return template ? template.replace("{week}", String(Number(m[2]))).replace("{year}", m[1]) : week;
  }

  /** The tab stop of the day grid: the day the arrow keys start from. */
  const stopDay = (dp) =>
    dp.querySelector(".datepicker__days [data-day][tabindex='0']:not(:disabled)") ??
      dp.querySelector(".datepicker__days [data-day]:not(:disabled):not(.datepicker__day--outside)");

  /** The picker shell's view of this picker (shared/js/picker.js). */
  const shell = (dp) => ({
    panel: dp.querySelector(".datepicker__panel"),
    trigger: dp.querySelector("[data-datepicker-trigger]"),
    openClass: "datepicker--open",
    aboveClass: "datepicker--above",
    align: dp.classList.contains("datepicker--end") ? "end" : "start",
    close: (why) => setOpen(dp, false, why === "escape"),
  });

  /**
   * Open or close the panel. A floating one goes through the picker shell
   * (flip above, fit the viewport, escape a box that would clip it, the
   * open layers); `focusDay` moves focus to the grid's tab stop, without
   * scrolling the page. An inline panel is page content: its trigger only
   * shows and hides it.
   */
  function setOpen(dp, on, restoreFocus, focusDay = false) {
    const o = shell(dp);
    if (!o.panel) return;
    if (dp.classList.contains("datepicker--inline") || !globalThis.uiPicker) {
      o.panel.hidden = !on;
      dp.classList.toggle("datepicker--open", !!on);
      o.trigger?.setAttribute("aria-expanded", on ? "true" : "false");
      if (on && focusDay) stopDay(dp)?.focus({ preventScroll: true });
      else if (!on && restoreFocus) o.trigger?.focus({ preventScroll: true });
      return;
    }
    if (on) globalThis.uiPicker.open(dp, { ...o, focus: focusDay ? stopDay(dp) : null });
    else globalThis.uiPicker.close(dp, { ...o, refocus: restoreFocus });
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
      sunday: dp.getAttribute("data-datepicker-week-start") === "sunday" && !dp.hasAttribute("data-datepicker-week"),
      off: new Set((dp.getAttribute("data-datepicker-disabled") || "").split(/\s+/).filter(Boolean)),
      offDays: new Set((dp.getAttribute("data-datepicker-disabled-days") || "").split(/\s+/).filter(Boolean)),
    };
  }

  /** Can this day (yyyy-mm-dd) be taken? Its week's bounds in week mode; the bounds, the disabled dates and weekdays otherwise. */
  function allowed(s, key) {
    if (s.week) {
      const week = weekOf(key);
      return !((s.min && week < s.min) || (s.max && week > s.max));
    }
    if ((s.min && key < s.min) || (s.max && key > s.max) || s.off.has(key)) return false;
    const [y, m, d] = key.split("-").map(Number);
    return !s.offDays.has(String(new Date(Date.UTC(y, m - 1, d)).getUTCDay()));
  }

  /** An empty day cell: the one the template rendered, else built here (hand-written markup). */
  function blankDay(dp) {
    const made = dp.querySelector("template[data-datepicker-day]")?.content?.querySelector("[data-day]");
    if (made) return made.cloneNode(true);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "datepicker__day";
    return btn;
  }

  /** An empty week row, its number cell first: the template's, else built here. */
  function blankWeek(dp) {
    const made = dp.querySelector("template[data-datepicker-week]")?.content?.querySelector("[data-week]");
    if (made) return made.cloneNode(true);
    const row = document.createElement("div");
    row.className = "datepicker__week";
    const number = document.createElement("span");
    number.className = "datepicker__weeknumber";
    number.setAttribute("aria-hidden", "true");
    row.append(number);
    return row;
  }

  function renderDays(dp, year, month) {
    const s = state(dp);
    const days = dp.querySelector(".datepicker__days");
    const heading = dp.querySelector(".datepicker__month");
    if (!days) return;
    const focused = days.contains(document.activeElement) ? document.activeElement.getAttribute("data-day") : null;
    const words = wordsFor(dp);
    const cell = blankDay(dp);
    const weekRow = s.week ? blankWeek(dp) : null;
    const inWeek = label(dp, "data-label-week-day", "{day}, {week}");
    days.replaceChildren();
    if (heading) heading.textContent = words.heading(year, month);
    dp.setAttribute("data-datepicker-view", `${year}-${month}`);

    const len = new Date(year, month + 1, 0).getDate();
    const first = new Date(year, month, 1).getDay();
    const lead = s.sunday ? first : (first + 6) % 7;
    const prevLen = new Date(year, month, 0).getDate();
    const cells = Math.ceil((lead + len) / 7) * 7;

    // The tab stop: the day that had focus, else the pick, else today, else the first day that can be taken.
    const mine = (key) => key && key.slice(0, 7) === iso(year, month, 1).slice(0, 7) && allowed(s, key);
    const firstOpen = Array.from({ length: len }, (_, i) => iso(year, month, i + 1)).find((k) => allowed(s, k));
    const pickDay = s.week ? weekDays(s.start)?.[0] : s.start;
    const stop = [focused, pickDay, s.today, firstOpen].find(mine) ?? firstOpen;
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
      const btn = cell.cloneNode(true);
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
          row = weekRow.cloneNode(true);
          row.classList.toggle("datepicker__week--selected", week === s.start);
          row.classList.toggle("datepicker__week--disabled", off);
          row.setAttribute("data-week", week);
          const number = row.querySelector(".datepicker__weeknumber");
          if (number) number.textContent = String(Number(week.slice(6)));
          days.append(row);
        }
        if (week === s.start) {
          btn.classList.add(`datepicker__day--${i % 7 === 0 ? "start" : i % 7 === 6 ? "end" : "in-range"}`);
          btn.setAttribute("aria-pressed", "true");
        }
        if (off) btn.disabled = true;
        btn.tabIndex = key === stop ? 0 : -1;
        btn.setAttribute("data-day", key);
        btn.setAttribute("aria-label", fill(inWeek, { day: words.day(y, m, d), week: fmtWeek(dp, week) }));
        btn.textContent = String(d);
        row.append(btn);
        continue;
      }
      if (s.start && s.end && key > s.start && key < s.end) btn.classList.add("datepicker__day--in-range");
      if (key === s.start) btn.classList.add("datepicker__day--start");
      if (key === s.end) btn.classList.add("datepicker__day--end");
      if (key === s.start || key === s.end) btn.setAttribute("aria-pressed", "true");
      if (!allowed(s, key)) btn.disabled = true;
      btn.tabIndex = key === stop ? 0 : -1;
      btn.setAttribute("data-day", key);
      btn.setAttribute("aria-label", words.day(y, m, d));
      btn.textContent = String(d);
      days.append(btn);
    }
    // The buttons are new: the day that had focus gets it back.
    if (focused) {
      const again = Array.from(days.querySelectorAll("button[data-day]")).filter((btn) => !btn.disabled);
      (again.find((btn) => btn.getAttribute("data-day") === focused) ?? again[0])?.focus({ preventScroll: true });
    }
    // Six weeks take more room than five: the panel is placed again (it may now need to open above).
    if (dp.classList.contains("datepicker--open")) globalThis.uiPicker?.place(dp);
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
    input.setCustomValidity(
      half
        ? input.getAttribute("data-msg-incomplete") || dp.getAttribute("data-label-incomplete") || "Pick an end date."
        : "",
    );
  }

  /** The trigger says what is picked — or, with nothing picked, the placeholder, which is then its name too. */
  function relabel(dp) {
    const s = state(dp);
    const text = dp.querySelector("[data-datepicker-label]");
    const trigger = dp.querySelector("[data-datepicker-trigger]");
    const placeholder = label(dp, "data-label-placeholder", s.week ? "Pick a week" : "Pick a date");
    let shown = "";
    if (s.week) shown = fmtWeek(dp, s.start);
    else if (s.range) {
      shown = `${fmt(dp, s.start) || label(dp, "data-label-start", "Start date")} – ${
        fmt(dp, s.end) || label(dp, "data-label-end", "End date")
      }`;
    } else shown = fmt(dp, s.start);
    if (text) text.textContent = shown || placeholder;
    const clear = dp.querySelector("[data-datepicker-clear]");
    if (clear) clear.hidden = !(s.start || s.end) || clear.disabled;
    if (!trigger || trigger.hasAttribute("aria-labelledby")) return;
    if (shown) trigger.removeAttribute("aria-label");
    else trigger.setAttribute("aria-label", placeholder);
  }

  /** Clearable: back to nothing picked (a range: both ends), and `change` for whoever listens. */
  function clearValue(dp) {
    const startInput = dp.querySelector("[data-datepicker-start]");
    const endInput = dp.querySelector("[data-datepicker-end]");
    if (startInput) startInput.value = "";
    if (endInput) endInput.value = "";
    relabel(dp);
    completeness(dp);
    startInput?.dispatchEvent(new Event("change", { bubbles: true }));
    const [y, m] = currentView(dp);
    renderDays(dp, y, m);
    setOpen(dp, false);
    dp.querySelector("[data-datepicker-trigger]")?.focus({ preventScroll: true });
  }

  function pick(dp, key) {
    const s = state(dp);
    const startInput = dp.querySelector("[data-datepicker-start]");
    const endInput = dp.querySelector("[data-datepicker-end]");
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
    relabel(dp);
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
      // Opening moves focus to the day the arrow keys start from (a press
      // and Enter alike), so the grid is one Tab stop, not forty.
      if (panel) setOpen(dp, panel.hidden, true, panel.hidden);
      return;
    }
    const clear = event.target.closest?.("[data-datepicker-clear]");
    if (clear) {
      const dp = clear.closest("[data-datepicker]");
      if (dp && !clear.disabled) clearValue(dp);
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
  });

  // A wrapper (the DateTimePicker) moved min/max, or sets the date
  // (`detail: { value: "yyyy-mm-dd" | "" }`, single mode): repaint.
  document.addEventListener("datepicker:refresh", (event) => {
    const dp = event.target?.closest?.("[data-datepicker]");
    if (!dp || dp.hasAttribute("data-datepicker-server")) return;
    const value = event.detail?.value;
    if (typeof value === "string") {
      const startInput = dp.querySelector("[data-datepicker-start]");
      if (startInput) startInput.value = value;
      dp.removeAttribute("data-datepicker-view");
    }
    const [y, m] = currentView(dp);
    headWeekdays(dp);
    renderDays(dp, y, m);
    retarget(dp, y, m);
    relabel(dp);
  });

  /* The month the panel shows before anything was turned: the one the nav buttons step away from. */
  function shownView(dp) {
    const next = dp.getAttribute("data-datepicker-view")
      ? null
      : dp.querySelector('button[data-nav="next"][data-month]')?.getAttribute("data-month");
    if (!next) return currentView(dp);
    const [y, m] = next.split("-").map(Number);
    return m === 0 ? [y - 1, 11] : [y, m - 1];
  }

  /* The weekday initials as Intl writes them, where this picker's words are Intl's. */
  function headWeekdays(dp) {
    const initials = wordsFor(dp).weekdays;
    if (!initials) return false;
    // (Week mode's first heading is the week-number column's.)
    Array.from(dp.querySelectorAll(".datepicker__weekdays > *")).slice(-7).forEach((head, i) => {
      head.textContent = initials[i];
    });
    return true;
  }

  // A page in another language, the template's names untouched: what the
  // server wrote in English is written again the way Intl writes it — the
  // weekday initials, the month shown, the trigger. Once per picker, on
  // load; `datepicker:refresh` does it again for a page whose language
  // changed later.
  const localised = new WeakSet();
  function localise(dp) {
    if (localised.has(dp)) return;
    localised.add(dp);
    if (!headWeekdays(dp)) return;
    const turned = dp.hasAttribute("data-datepicker-view");
    const [y, m] = shownView(dp);
    renderDays(dp, y, m);
    // Nothing was turned: the month shown still follows the pick, as before.
    if (!turned) dp.removeAttribute("data-datepicker-view");
    relabel(dp);
  }

  // Client mode renders native date fields (the no-JS control); from here
  // on the calendar sets them, so they become hidden inputs — a hidden
  // native field with min/max could block a submit with nothing to show.
  // A form reset. The browser does not put a hidden input back (its value
  // is its attribute), so the picker restores what it rendered with.
  document.addEventListener("reset", (event) => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) return;
    setTimeout(() => {
      if (event.defaultPrevented) return;
      const seen = new Set();
      for (const control of form.elements) {
        const dp = control.closest?.("[data-datepicker]:not([data-datepicker-server])");
        // Inside a DateTimePicker the wrapper restores both halves.
        if (!dp || seen.has(dp) || dp.closest("[data-datetimepicker]")) continue;
        seen.add(dp);
        dp.querySelectorAll("[data-datepicker-start], [data-datepicker-end]").forEach((input) => {
          if (input.hasAttribute("data-initial")) input.value = input.getAttribute("data-initial");
        });
        dp.removeAttribute("data-datepicker-view");
        completeness(dp);
        dp.dispatchEvent(new CustomEvent("datepicker:refresh", { bubbles: true }));
      }
    }, 0);
  });

  const CLIENT = "[data-datepicker]:not([data-datepicker-server])";
  globalThis.uiInit(`${CLIENT} :is([data-datepicker-start], [data-datepicker-end])`, (input) => {
    // What a form reset goes back to.
    if (!input.hasAttribute("data-initial")) input.setAttribute("data-initial", input.value);
  });
  globalThis.uiInit(`${CLIENT} input.datepicker__native`, (input) => {
    // A required picker's reporting field stays a date input (hidden by
    // CSS) so the browser still checks it; the validator shows its message
    // on the trigger (data-validate-proxy).
    if (input.type === "hidden" || input.hasAttribute("data-validate-proxy")) return;
    const value = input.value;
    input.type = "hidden";
    input.value = value;
  });
  globalThis.uiInit("[data-datepicker][data-datepicker-range]", completeness);
  globalThis.uiInit(CLIENT, localise);
  // A floating picker rendered open (DatePicker({ open }), or a server-mode
  // month link that swapped the whole picker back in): its panel joins the
  // open layers, so an outside click or Escape closes it.
  globalThis.uiInit("[data-datepicker].datepicker--open:not(.datepicker--inline)", (dp) => {
    if (dp.querySelector(".datepicker__panel")?.hidden === false) setOpen(dp, true);
  });

  // Tabbing (or clicking into another field) out of a floating picker
  // closes it; a click on nothing focusable (focus moves to nothing, or to
  // a focusable ancestor such as a <dialog>) is the outside-click handler's.
  document.addEventListener("focusout", (event) => {
    const dp = event.target?.closest?.("[data-datepicker]:not(.datepicker--inline)");
    const to = event.relatedTarget;
    if (!dp || !to || dp.contains(to) || to.contains(dp)) return;
    if (dp.classList.contains("datepicker--open")) setOpen(dp, false);
  });

  /*
   * The day grid's keyboard (the APG date picker dialog): one Tab stop, the
   * arrow keys move it — ←/→ a day (mirrored right to left), ↑/↓ a week,
   * Home/End the row's first and last day, PageUp/PageDown a month,
   * Shift+PageUp/PageDown a year — turning the month when they run out and
   * stepping over days that cannot be taken (outside min–max, disabled
   * dates and weekdays; week mode: weeks outside its bounds). Enter and
   * Space are the button's own click. A server-mode picker's days are
   * links: the arrow keys move within the month it rendered.
   */
  const STEPS = new Map([["ArrowLeft", -1], ["ArrowRight", 1], ["ArrowUp", -7], ["ArrowDown", 7]]);
  const GRID_KEYS = new Set([...STEPS.keys(), "Home", "End", "PageUp", "PageDown"]);
  const shiftKey = (key, days) => {
    const [y, m, d] = key.split("-").map(Number);
    const at = new Date(Date.UTC(y, m - 1, d + days));
    return iso(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate());
  };
  const shiftMonths = (key, months) => {
    const [y, m, d] = key.split("-").map(Number);
    const first = new Date(Date.UTC(y, m - 1 + months, 1));
    const len = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
    return iso(first.getUTCFullYear(), first.getUTCMonth(), Math.min(d, len));
  };

  /** Move the grid's one tab stop to `day` (and focus it). */
  function rove(dp, day) {
    dp.querySelectorAll(".datepicker__days [data-day][tabindex='0']").forEach((el) => {
      if (el !== day) el.tabIndex = -1;
    });
    day.tabIndex = 0;
    day.focus({ preventScroll: true });
  }

  // A click on a day (or focus by any other means) makes it the tab stop.
  document.addEventListener("focusin", (event) => {
    const day = event.target.closest?.(".datepicker__days [data-day]");
    const dp = day?.closest("[data-datepicker]");
    if (dp && day.tabIndex !== 0) {
      dp.querySelectorAll(".datepicker__days [data-day][tabindex='0']").forEach((el) => (el.tabIndex = -1));
      day.tabIndex = 0;
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    // The trigger: ↓ or ↑ opens a floating picker with focus on its day (Enter and Space are a click).
    const trigger = event.target.closest?.("[data-datepicker-trigger]");
    if (trigger && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
      const dp = trigger.closest("[data-datepicker]");
      if (dp && !trigger.disabled) {
        event.preventDefault();
        if (dp.classList.contains("datepicker--open")) stopDay(dp)?.focus({ preventScroll: true });
        else setOpen(dp, true, false, true);
      }
      return;
    }
    if (!GRID_KEYS.has(event.key)) return;
    const day = event.target.closest?.(".datepicker__days [data-day]");
    const dp = day?.closest("[data-datepicker]");
    if (!dp) return;
    event.preventDefault();
    const from = day.getAttribute("data-day");
    const client = dp.matches(CLIENT);
    const s = client ? state(dp) : null;
    const can = (key) => {
      if (client) return allowed(s, key);
      const el = dp.querySelector(`.datepicker__days [data-day="${key}"]`);
      return !!el && !el.disabled && el.getAttribute("aria-disabled") !== "true";
    };
    const rtl = getComputedStyle(dp).direction === "rtl";
    const by = STEPS.get(event.key);
    let target = null;
    if (by) {
      const step = Math.abs(by) === 1 && rtl ? -by : by;
      // Step over what cannot be taken, a year at most, and never past the bounds.
      let key = from;
      for (let n = 0; n < 53; n++) {
        key = shiftKey(key, step);
        if (s && ((s.min && !s.week && key < s.min) || (s.max && !s.week && key > s.max))) break;
        if (can(key)) {
          target = key;
          break;
        }
        if (!client && !dp.querySelector(`.datepicker__days [data-day="${key}"]`)) break;
      }
    } else if (event.key === "Home" || event.key === "End") {
      const cells = [
        ...(day.parentElement?.matches("[data-week]") ? day.parentElement : dp.querySelector(".datepicker__days"))
          .querySelectorAll("[data-day]"),
      ];
      const i = cells.indexOf(day);
      const row = day.parentElement?.matches("[data-week]") ? cells : cells.slice(i - (i % 7), i - (i % 7) + 7);
      const order = event.key === "Home" ? row : [...row].reverse();
      target = order.map((el) => el.getAttribute("data-day")).find(can) ?? null;
    } else if (client) {
      const months = (event.key === "PageUp" ? -1 : 1) * (event.shiftKey ? 12 : 1);
      const key = shiftMonths(from, months);
      const len = new Date(Date.UTC(Number(key.slice(0, 4)), Number(key.slice(5, 7)), 0)).getUTCDate();
      const inMonth = Array.from({ length: len }, (_, i) => `${key.slice(0, 8)}${String(i + 1).padStart(2, "0")}`);
      // The same day if it can be taken, else the nearest one in that month that can.
      target = [key, ...inMonth.slice(Number(key.slice(8))), ...inMonth.slice(0, Number(key.slice(8)) - 1).reverse()]
        .find(can) ?? null;
    }
    if (!target || target === from) return;
    const find = () => dp.querySelector(`.datepicker__days [data-day="${target}"]`);
    const view = `${Number(target.slice(0, 4))}-${Number(target.slice(5, 7)) - 1}`;
    if (
      client && (!find() || find().classList.contains("datepicker__day--outside")) &&
      dp.getAttribute("data-datepicker-view") !== view
    ) {
      const y = Number(target.slice(0, 4)), m = Number(target.slice(5, 7)) - 1;
      renderDays(dp, y, m);
      retarget(dp, y, m);
    }
    const el = find();
    if (el) rove(dp, el);
  });
})();
