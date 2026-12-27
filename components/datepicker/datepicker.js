/*
 * Date picker.
 *
 * Always: toggle the panel from its trigger (a typed field's calendar
 * button); a floating panel closes on
 * Escape or an outside click (uiLayer, shared/js/layer.js), focus back to
 * the trigger after Escape.
 *
 * Server mode (`data-datepicker-server`): month nav, day picks and
 * presets are GET links carrying data-action/data-target — rAPId swaps
 * the re-rendered DatePicker in; nothing here computes dates.
 *
 * Client mode (no build*Href): the calendar runs here — month nav
 * re-renders the day grid, a pick writes the hidden input(s) and the
 * field, and in range mode the first pick is the start and the second the
 * end (Escape between the two drops the half range: the field gets back
 * what it held; the next Escape closes). Same classes and ARIA as the
 * server-rendered panel.
 * Client mode's value inputs are native date fields (the no-JS control),
 * turned into hidden inputs here on init and after every swap.
 * A date typed or picked (or the ×) that changes the value fires `change` on the value
 * input, then `datepicker:change` (`detail: { value, valueEnd }`; the end
 * only for a range) on the root; a form reset and a refresh do not.
 * `datepicker:refresh` on the root repaints after a wrapper changed the
 * bounds or (with `detail: { value }`) the date.
 *
 * The typed field (`data-datepicker-typed`: client mode, days): day, month
 * and year are number boxes ([data-datepicker-part]) in the order and with
 * the separator the template rendered, one [data-datepicker-group] per
 * date. The value input holds ISO, and nothing while a date is incomplete
 * or impossible.
 *  - digits fill a part and move on once no further digit fits (a "4" in
 *    the day, not a "1", which is no day until its part is left or Enter); "/", ".", "-" and space move on; one typed right
 *    after the field moved on by itself is swallowed, so "25/12/2026" can
 *    be typed straight through
 *  - a number that is no day or month (35, 25) stays as typed and is
 *    reported: changing it to the nearest one would be a wrong date
 *  - ↑/↓ step a part and wrap (an empty one starts at today's); ←/→ move
 *    between parts, left to right on any page, as the date reads;
 *    Home/End go to the first and last; Backspace empties a part, then
 *    walks back
 *  - a pasted date fills all three: the field's own order, ISO, or a named
 *    month; in a range both dates at once
 *  - Alt+↓ or F4 opens the calendar; a pick or Escape comes back here
 *    (after a tap focus stays on the button: a part would raise the
 *    keyboard); a whole date typed turns the calendar to its month
 *  - the first part reports for the field, as a custom validity, once focus
 *    leaves it: data-msg-<rule> on the root, else data-label-<rule>. A
 *    wrapper's own complaint about an empty date is data-datepicker-error.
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
 * data-label-<rule> (what the typed field reports: required, incomplete,
 * impossible, min, max, unavailable, start-missing, end-missing,
 * end-before-start), data-label-placeholder, data-label-week and data-label-week-day (week mode), the month names
 * data-label-months / data-label-months-short ("January|February|…") and
 * the word order data-label-date (a date in a message: {day} {month}
 * {year}, short month), data-label-day (a day's accessible name, full month) and
 * data-label-heading ({month} {year}). The names the template rendered
 * are what is shown — except while they are the untouched English ones
 * (no data-datepicker-fixed-names, no word order set) on a page that
 * declares another language: then dates, the heading and the weekday
 * initials are written by Intl in that language, on load and from then
 * on. Markup with no names at all gets Intl's English ones.
 *
 * @event datepicker:change { value, valueEnd }: on the root when a person
 *   changes the date, "" while it is not a whole one; `valueEnd` is there
 *   for a range only
 * @listens datepicker:refresh { value }: takes `detail.value` in when given,
 *   then draws the calendar again
 */
(() => {
  const { uiPicker } = globalThis;
  const { fill, pad } = globalThis.uiFormat;
  const iso = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
  /** A day (yyyy-mm-dd), `days` later, as a UTC date. */
  const dateOf = (key, days = 0) => {
    const [y, m, d] = key.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, d + days));
  };
  const keyOf = (at) => iso(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate());
  /** A day's [year, month] (month from 0). */
  const monthOf = (key) => [Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1];
  /** "2026-8" (a view, a nav button's data-month) as [year, month]. */
  const viewOf = (text) => text.split("-").map(Number);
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
   * How this picker writes a date in a message (`date`), a day's
   * accessible name (`day`) and the heading: with the names and word order
   * the template rendered, or — those untouched, the page in another
   * language — as Intl does (`weekdays` is then its initials, Monday
   * first). `names` are the months, long and short.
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
      names,
    };
  }

  /** "2026-09-14" as a message writes it ("14 Sep 2026"); "" for anything else. */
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
    const at = dateOf(key);
    at.setUTCDate(at.getUTCDate() - ((at.getUTCDay() + 6) % 7) + 3);
    const year = at.getUTCFullYear();
    const week = Math.floor((at.getTime() - Date.UTC(year, 0, 1)) / (7 * DAY)) + 1;
    return `${pad(year, 4)}-W${pad(week)}`;
  }
  /** The seven days (yyyy-mm-dd, Monday first) of a week; null for anything that is not one. */
  function weekDays(week) {
    const m = WEEK.exec(week ?? "");
    if (!m) return null;
    const jan4 = Date.UTC(Number(m[1]), 0, 4); // always in week 1
    const monday = jan4 - ((new Date(jan4).getUTCDay() + 6) % 7) * DAY + (Number(m[2]) - 1) * 7 * DAY;
    return Array.from({ length: 7 }, (_, i) => keyOf(new Date(monday + i * DAY)));
  }

  /** "2026-W49" as the template words it ("Week 49, 2026"); the value itself where no wording was rendered. */
  function fmtWeek(dp, week) {
    const m = WEEK.exec(week ?? "");
    if (!m) return "";
    const template = dp.getAttribute("data-label-week");
    return template ? fill(template, { week: Number(m[2]), year: m[1] }) : week;
  }

  /** The tab stop of the day grid: the day the arrow keys start from. */
  const stopDay = (dp) =>
    dp.querySelector(".datepicker__days [data-day][tabindex='0']:not(:disabled)") ??
      dp.querySelector(".datepicker__days [data-day]:not(:disabled):not(.datepicker__day--outside)");

  /** The picker shell's view of this picker (shared/js/picker.js). */
  const shell = (dp) => ({
    panel: dp.querySelector(".datepicker__panel"),
    trigger: dp.querySelector("[data-datepicker-trigger]"),
    openClass: "is-open",
    aboveClass: "datepicker--above",
    align: dp.classList.contains("datepicker--end") ? "end" : "start",
    close: (why) => setOpen(dp, false, why === "escape" && (cameFrom.get(dp) ?? true)),
  });

  /**
   * Open or close the panel. A floating one goes through the picker shell
   * (flip above, fit the viewport, escape a box that would clip it, the
   * open layers); `back` returns focus to the trigger, or to the element
   * given; `focusDay` moves focus to the grid's tab stop, without
   * scrolling the page. An inline panel is page content: its trigger only
   * shows and hides it.
   */
  function setOpen(dp, on, back, focusDay = false) {
    const o = shell(dp);
    const to = back instanceof Element ? back : back ? o.trigger : null;
    if (!on) {
      cameFrom.delete(dp);
      half.delete(dp);
    }
    if (!o.panel) return;
    if (dp.classList.contains("datepicker--inline")) {
      o.panel.hidden = !on;
      dp.classList.toggle("is-open", !!on);
      o.trigger?.setAttribute("aria-expanded", on ? "true" : "false");
      if (on && focusDay) stopDay(dp)?.focus({ preventScroll: true });
      else if (!on && to) goTo(to);
      return;
    }
    if (on) uiPicker.open(dp, { ...o, focus: focusDay ? stopDay(dp) : null });
    else {
      uiPicker.close(dp, o);
      if (to) goTo(to);
    }
  }
  const cameFrom = new WeakMap(); // picker → the part whose key opened its calendar
  const half = new Map(); // range picker → what its parts held before the first pick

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
    return !s.offDays.has(String(dateOf(key).getUTCDay()));
  }

  const box = (className, role) => {
    const el = document.createElement("div");
    el.className = className;
    el.setAttribute("role", role);
    return el;
  };

  /** An empty day cell, its button inside: the one the template rendered, else built here (hand-written markup). */
  function blankDay(dp) {
    const made = dp.querySelector("template[data-datepicker-day]")?.content?.querySelector(".datepicker__cell");
    if (made) return made.cloneNode(true);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "datepicker__day";
    const cell = box("datepicker__cell", "gridcell");
    cell.append(btn);
    return cell;
  }

  /** An empty week row, its number cell first: the template's, else built here. */
  function blankWeek(dp) {
    const made = dp.querySelector("template[data-datepicker-week]")?.content?.querySelector("[data-week]");
    if (made) return made.cloneNode(true);
    const row = box("datepicker__week", "row");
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
    const cells = Math.ceil((lead + len) / 7) * 7;

    // The tab stop: the day that had focus, else the pick, else today, else the first day that can be taken.
    const mine = (key) => key && key.slice(0, 7) === iso(year, month, 1).slice(0, 7) && allowed(s, key);
    const firstOpen = Array.from({ length: len }, (_, i) => iso(year, month, i + 1)).find((k) => allowed(s, k));
    const pickDay = s.week ? weekDays(s.start)?.[0] : s.start;
    const stop = [focused, pickDay, s.today, firstOpen].find(mine) ?? firstOpen;
    let row = days;
    for (let i = 0; i < cells; i++) {
      // Days before the 1st and after the last belong to the months around it.
      const at = new Date(Date.UTC(year, month, i - lead + 1));
      const y = at.getUTCFullYear(), m = at.getUTCMonth(), d = at.getUTCDate();
      const key = iso(y, m, d);
      const day = cell.cloneNode(true);
      const btn = day.querySelector("button");
      if (!s.week && i % 7 === 0) {
        row = box("datepicker__row", "row");
        days.append(row);
      }
      if (m !== month) btn.classList.add("datepicker__day--outside");
      if (key === s.today) {
        btn.classList.add("datepicker__day--today");
        btn.setAttribute("aria-current", "date");
      }
      // (Week mode: `allowed` is the week's bounds.)
      const open = allowed(s, key);
      let name = words.day(y, m, d);
      if (s.week) {
        // A row per week, its number first; the picked row is drawn as a
        // Monday-to-Sunday range.
        const week = weekOf(key);
        if (i % 7 === 0) {
          row = weekRow.cloneNode(true);
          row.classList.toggle("datepicker__week--selected", week === s.start);
          row.classList.toggle("datepicker__week--disabled", !open);
          row.setAttribute("data-week", week);
          const number = row.querySelector(".datepicker__weeknumber");
          if (number) number.textContent = String(Number(week.slice(6)));
          days.append(row);
        }
        if (week === s.start) {
          btn.classList.add(`datepicker__day--${i % 7 === 0 ? "start" : i % 7 === 6 ? "end" : "in-range"}`);
          btn.setAttribute("aria-pressed", "true");
        }
        name = fill(inWeek, { day: name, week: fmtWeek(dp, week) });
      } else {
        if (s.start && s.end && key > s.start && key < s.end) btn.classList.add("datepicker__day--in-range");
        if (key === s.start) btn.classList.add("datepicker__day--start");
        if (key === s.end) btn.classList.add("datepicker__day--end");
        if (key === s.start || key === s.end) btn.setAttribute("aria-pressed", "true");
      }
      if (!open) btn.disabled = true;
      btn.tabIndex = key === stop ? 0 : -1;
      btn.setAttribute("data-day", key);
      btn.setAttribute("aria-label", name);
      btn.textContent = String(d);
      day.setAttribute("aria-selected", String(btn.hasAttribute("aria-pressed")));
      row.append(day);
    }
    // The buttons are new: the day that had focus gets it back.
    if (focused) {
      const again = Array.from(days.querySelectorAll("button[data-day]")).filter((btn) => !btn.disabled);
      (again.find((btn) => btn.getAttribute("data-day") === focused) ?? again[0])?.focus({ preventScroll: true });
    }
    // Six weeks take more room than five: the panel is placed again (it may now need to open above).
    if (dp.classList.contains("is-open")) uiPicker.place(dp);
  }

  /** Does this month lie wholly before min (`back`) or after max? */
  function beyond(s, y, m, back) {
    const edge = back ? iso(y, m, new Date(y, m + 1, 0).getDate()) : iso(y, m, 1);
    const at = s.week ? weekOf(edge) : edge;
    return back ? !!s.min && at < s.min : !!s.max && at > s.max;
  }

  /* Every nav button's target moves with the view; one with nothing to pick there says so. */
  function retarget(dp, y, m) {
    const s = state(dp);
    const targets = {
      "prev-year": [y - 1, m],
      prev: m === 0 ? [y - 1, 11] : [y, m - 1],
      next: m === 11 ? [y + 1, 0] : [y, m + 1],
      "next-year": [y + 1, m],
    };
    dp.querySelectorAll("button[data-month][data-nav]").forEach((btn) => {
      const nav = btn.getAttribute("data-nav");
      const t = targets[nav];
      if (!t) return;
      btn.setAttribute("data-month", `${t[0]}-${t[1]}`);
      if (beyond(s, t[0], t[1], nav.startsWith("prev"))) btn.setAttribute("aria-disabled", "true");
      else btn.removeAttribute("aria-disabled");
    });
  }

  /** Show a month and move the nav buttons with it. */
  function turn(dp, y, m) {
    renderDays(dp, y, m);
    retarget(dp, y, m);
  }

  function currentView(dp) {
    const v = dp.getAttribute("data-datepicker-view");
    if (v) return viewOf(v);
    const s = state(dp);
    // Week mode: the month the picked week is shown in, its Thursday's.
    const thursday = s.week ? weekDays(s.start)?.[3] : s.start;
    // With nothing picked: today, or the nearest day that is allowed.
    const near = s.week ? s.today : s.max && s.today > s.max ? s.max : s.today < s.min ? s.min : s.today;
    return monthOf(thursday || near);
  }

  /* ------------------------------------------------------- typed field */
  const PART = "[data-datepicker-part]";
  const TYPED = "[data-datepicker-typed]";
  const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;
  const typedRoot = (part) => part?.matches?.(PART) ? part.closest(TYPED) : null;
  const partsOf = (box) => Array.from(box.querySelectorAll(PART));
  const kindOf = (part) => part.getAttribute("data-datepicker-part");
  const groupsOf = (dp) => Array.from(dp.querySelectorAll("[data-datepicker-group]"));
  const inputOf = (dp, group) => dp.querySelector(`[data-datepicker-${group.getAttribute("data-datepicker-group")}]`);
  const daysIn = (year, month) => new Date(Date.UTC(year, month, 0)).getUTCDate();

  /** A day or a month one digit long while it is typed: "1" may be on its way to "15", so it is no number yet. */
  const halfTyped = (part) => part.value.length === 1 && kindOf(part) !== "year" && part === document.activeElement;

  /** What a date holds: "empty", "incomplete", "impossible" (on no calendar) or ISO. */
  function read(group) {
    const at = {};
    const parts = partsOf(group);
    parts.forEach((part) => (at[kindOf(part)] = part.value));
    if (parts.every((part) => !part.value)) return "empty";
    if (parts.some(halfTyped)) return "incomplete";
    const [year, month, day] = [Number(at.year), Number(at.month), Number(at.day)];
    // (A number out of range is said even before the rest is there.)
    if (at.month.length === 2 && (month < 1 || month > 12)) return "impossible";
    if (at.day.length === 2 && (day < 1 || day > 31)) return "impossible";
    if (parts.some((part) => !part.value) || year < 1000) return "incomplete";
    if (month < 1 || day < 1 || day > daysIn(year, month)) return "impossible";
    return `${at.year}-${pad(month)}-${pad(day)}`;
  }
  const isoOf = (group) => {
    const at = read(group);
    return ISO.test(at) ? at : "";
  };

  /** Each rule's label attribute, and the English for markup that carries no words of its own. */
  const REPORTS = {
    required: ["data-label-required", "Enter a date."],
    incomplete: ["data-label-incomplete", "Enter a full date."],
    impossible: ["data-label-impossible", "That date does not exist."],
    min: ["data-label-min", "Pick {min} or later."],
    max: ["data-label-max", "Pick {max} or earlier."],
    unavailable: ["data-label-unavailable", "That day is not available."],
    "start-missing": ["data-label-start-missing", "Enter the start date."],
    "end-missing": ["data-label-end-missing", "Enter the end date."],
    "end-before-start": ["data-label-end-before-start", "The end date is before the start date."],
  };

  /** What is wrong with the field, in words; "" when nothing is. */
  function problem(dp) {
    if (readonly(dp)) return "";
    const say = (rule, values = {}) => fill(dp.getAttribute(`data-msg-${rule}`) || label(dp, ...REPORTS[rule]), values);
    const s = state(dp);
    const found = groupsOf(dp).map(read);
    for (const rule of ["impossible", "incomplete"]) if (found.includes(rule)) return say(rule);
    for (const key of found) {
      if (key === "empty" || allowed(s, key)) continue;
      if (s.min && key < s.min) return say("min", { min: fmt(dp, s.min) });
      if (s.max && key > s.max) return say("max", { max: fmt(dp, s.max) });
      return say("unavailable");
    }
    const [start, end] = found;
    const required = dp.hasAttribute("data-datepicker-required");
    if (start === "empty") {
      if (end && end !== "empty") return say("start-missing");
      return dp.getAttribute("data-datepicker-error") || (required ? say("required") : "");
    }
    if (end === "empty") return required ? say("end-missing") : "";
    return end && end < start ? say("end-before-start") : "";
  }

  /**
   * The first part carries the field's validity. While a message is up and
   * the person is typing the correction it keeps its words, until the date
   * is right; the next one is worded when they leave. With none up, the
   * first digit of two brings none.
   */
  function report(dp, typing = false) {
    const first = dp.querySelector(PART);
    if (!first) return;
    const up = first.getAttribute("aria-invalid") === "true" && first.validationMessage;
    const text = typing && !up && partsOf(dp).some(halfTyped) ? "" : problem(dp);
    first.setCustomValidity(text && typing && up ? up : text);
  }

  /** The date is right (or gone, and may be): a message about it comes down now, not on the next blur. */
  function settled(dp) {
    const first = dp.querySelector(PART);
    if (first?.getAttribute("aria-invalid") !== "true" || !first.validity.valid) return;
    first.dispatchEvent(new Event("validate:check", { bubbles: true }));
  }

  function describePart(dp, part) {
    if (!part.value) {
      part.removeAttribute("aria-valuenow");
      part.removeAttribute("aria-valuetext");
      return;
    }
    const n = Number(part.value);
    part.setAttribute("aria-valuenow", String(n));
    // A month is typed as a number and read out with its name.
    const name = kindOf(part) === "month" ? wordsFor(dp).names?.long[n - 1] : "";
    if (name) part.setAttribute("aria-valuetext", `${n}, ${name}`);
    else part.removeAttribute("aria-valuetext");
  }

  /** The value inputs → the parts. One that is half typed over an empty value stays, unless `all`. */
  function fillParts(dp, all = true) {
    for (const group of groupsOf(dp)) {
      const value = inputOf(dp, group)?.value ?? "";
      if (!all && isoOf(group) === value) continue;
      const m = ISO.exec(value);
      const at = m ? { year: m[1], month: m[2], day: m[3] } : {};
      for (const part of partsOf(group)) {
        part.value = at[kindOf(part)] || "";
        describePart(dp, part);
      }
    }
  }

  /** The parts → the value inputs, the calendar, the validity. */
  function takeParts(dp, typing = true) {
    const groups = groupsOf(dp);
    partsOf(dp).forEach((part) => describePart(dp, part));
    const values = groups.map(isoOf);
    const moved = groups.map((group, i) => (inputOf(dp, group)?.value === values[i] ? null : values[i]))
      .filter((value) => value !== null);
    if (!moved.length) {
      relabel(dp);
      report(dp, typing);
      settled(dp);
      return;
    }
    half.delete(dp);
    // A whole date turns the calendar to its month; an emptied one leaves the month shown.
    const [y, m] = moved.some(Boolean) ? monthOf(moved.find(Boolean)) : shownView(dp);
    dp.setAttribute("data-datepicker-view", `${y}-${m}`);
    commit(dp, values[0], values[1] ?? "", typing);
    retarget(dp, y, m);
  }

  /** Focus an element; a part takes it with its number selected, so typing replaces it. */
  function goTo(el) {
    if (!el || el.disabled) return;
    el.focus({ preventScroll: true });
    if (el.matches(PART)) el.select();
  }
  /** Where focus goes when the calendar is done: the field, or its trigger. */
  const fieldOf = (dp) => dp.querySelector(PART) ?? dp.querySelector("[data-datepicker-trigger]");

  /** Has the picker anything to clear? (In a DateTimePicker the × empties the time too.) */
  function holds(dp) {
    const box = dp.closest("[data-datetimepicker]") ?? dp;
    const s = state(dp);
    return Boolean(s.start || s.end) ||
      Array.from(box.querySelectorAll(`${PART}, [data-timepicker-part]`)).some((part) => part.value);
  }

  /** What the field says besides its parts: the × and, in week mode, the week on the trigger (or the placeholder, which is then its name too). */
  function relabel(dp) {
    showClear(dp, holds(dp));
    const text = dp.querySelector("[data-datepicker-label]");
    if (!text) return;
    const { start } = state(dp);
    const trigger = dp.querySelector("[data-datepicker-trigger]");
    const placeholder = label(dp, "data-label-placeholder", "Pick a week");
    const shown = fmtWeek(dp, start);
    text.textContent = shown || placeholder;
    text.classList.toggle("datepicker__text--placeholder", !start);
    if (!trigger || trigger.hasAttribute("aria-labelledby")) return;
    if (shown) trigger.removeAttribute("aria-label");
    else trigger.setAttribute("aria-label", placeholder);
  }

  /** Write the value, say so (`change` for whoever listens) and repaint the month shown. `typing`: the parts are its source. */
  function commit(dp, start, end, typing) {
    const startInput = dp.querySelector("[data-datepicker-start]");
    const endInput = dp.querySelector("[data-datepicker-end]");
    const moved = startInput?.value !== start || (!!endInput && endInput.value !== end);
    if (startInput) startInput.value = start;
    if (endInput) endInput.value = end;
    if (typing === undefined) fillParts(dp);
    relabel(dp);
    report(dp, typing);
    startInput?.dispatchEvent(new Event("change", { bubbles: true }));
    if (moved) {
      const detail = endInput ? { value: start, valueEnd: end } : { value: start };
      dp.dispatchEvent(new CustomEvent("datepicker:change", { bubbles: true, detail }));
    }
    settled(dp);
    const [y, m] = currentView(dp);
    renderDays(dp, y, m);
  }

  /** Clearable: back to nothing (a range: both ends). */
  const showClear = uiPicker.clearable("[data-datepicker]", {
    button: "[data-datepicker-clear]",
    clear: (dp) => {
      commit(dp, "", "");
      setOpen(dp, false);
    },
    focus: fieldOf,
  });

  /** Read-only: the date stays, the calendar does not open and takes no pick. */
  const readonly = (dp) => dp.hasAttribute("data-datepicker-readonly");

  function pick(dp, key, tapped = false) {
    if (readonly(dp)) return;
    const s = state(dp);
    let start = key, end = "";
    if (s.week) start = weekOf(key);
    else if (s.range && s.start && !s.end && key >= s.start) {
      start = s.start;
      end = key;
    }
    if (s.range && !end && !half.has(dp)) half.set(dp, partsOf(dp).map((part) => part.value));
    commit(dp, start, end);
    // (After a tap focus stays off the parts: one would raise the keyboard.)
    if (!s.range || end) setOpen(dp, false, tapped ? true : fieldOf(dp));
  }

  /** A range with only its first pick: back to what the field held before it. */
  function dropHalf(dp) {
    const held = half.get(dp);
    if (!held) return false;
    half.delete(dp);
    partsOf(dp).forEach((part, i) => (part.value = held[i]));
    const [y, m] = shownView(dp);
    takeParts(dp, false);
    turn(dp, y, m);
    return true;
  }

  /* ----------------------------------------------------------- events */
  document.addEventListener("click", (event) => {
    const trigger = event.target.closest?.("[data-datepicker-trigger]");
    if (trigger) {
      const dp = trigger.closest("[data-datepicker]");
      const panel = dp?.querySelector(".datepicker__panel");
      // Opening moves focus to the day the arrow keys start from (a press
      // and Enter alike), so the grid is one Tab stop, not forty.
      if (panel && !uiPicker.blocked(dp, trigger)) setOpen(dp, panel.hidden, true, panel.hidden);
      return;
    }
    const dp = event.target.closest?.("[data-datepicker]");
    if (dp && !dp.hasAttribute("data-datepicker-server")) {
      const day = event.target.closest("button[data-day]");
      if (day && !day.disabled) {
        pick(dp, day.getAttribute("data-day"), globalThis.uiPointer.touch(event));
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
        if (nav.getAttribute("aria-disabled") === "true") return;
        const [y, m] = viewOf(nav.getAttribute("data-month"));
        turn(dp, y, m);
        return;
      }
    }
  });

  // A wrapper (the DateTimePicker) moved min/max or its error, or sets the
  // date (`detail: { value: "yyyy-mm-dd" | "" }`, single mode): repaint.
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
    turn(dp, y, m);
    fillParts(dp, typeof value === "string");
    partsOf(dp).forEach((part) => describePart(dp, part));
    relabel(dp);
    report(dp, partsOf(dp).includes(document.activeElement));
  });

  /* The month the panel shows before anything was turned: the one the nav buttons step away from. */
  function shownView(dp) {
    const next = dp.getAttribute("data-datepicker-view")
      ? null
      : dp.querySelector('button[data-nav="next"][data-month]')?.getAttribute("data-month");
    if (!next) return currentView(dp);
    const [y, m] = viewOf(next);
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

  // A form reset. The browser does not put a hidden input back (its value
  // is its attribute), so the picker restores what it rendered with.
  globalThis.uiReset("[data-datepicker]:not([data-datepicker-server])", (dp) => {
    // Inside a DateTimePicker the wrapper restores both halves.
    if (dp.closest("[data-datetimepicker]")) return;
    dp.querySelectorAll("[data-datepicker-start], [data-datepicker-end]").forEach((input) => {
      if (input.hasAttribute("data-initial")) input.value = input.getAttribute("data-initial");
    });
    dp.removeAttribute("data-datepicker-view");
    half.delete(dp);
    dp.dispatchEvent(new CustomEvent("datepicker:refresh", { bubbles: true }));
  });

  const CLIENT = "[data-datepicker]:not([data-datepicker-server])";
  globalThis.uiInit(`${CLIENT} :is([data-datepicker-start], [data-datepicker-end])`, (input) => {
    if (uiPicker.keep(input)) input.removeAttribute("aria-invalid"); // the field on show says it
  });
  globalThis.uiInit(CLIENT, localise);
  globalThis.uiInit(TYPED, (dp) => {
    // A plain <label for> around the root named the first part (shared/js/
    // label-control.js): it names the field and the other parts too.
    const first = dp.querySelector(PART);
    const field = first?.closest(".datepicker__field");
    const [by] = (first?.getAttribute("aria-labelledby") || "").split(" ");
    if (field && by && !field.hasAttribute("aria-labelledby") && document.getElementById(by)?.matches("label")) {
      field.setAttribute("aria-labelledby", by);
      field.removeAttribute("aria-label");
      for (const part of partsOf(dp).slice(1)) {
        part.setAttribute("aria-labelledby", `${by} ${part.getAttribute("aria-labelledby") || part.id}`);
      }
    }
    partsOf(dp).forEach((part) => describePart(dp, part));
    report(dp);
  });
  // A floating picker rendered open (DatePicker({ open }), or a server-mode
  // month link that swapped the whole picker back in): its panel joins the
  // open layers, so an outside click or Escape closes it.
  globalThis.uiInit("[data-datepicker].is-open:not(.datepicker--inline)", (dp) => {
    if (dp.querySelector(".datepicker__panel")?.hidden === false) setOpen(dp, true);
  });

  /* ----------------------------------------------------------- typing */
  const beside = (dp, part, by) => {
    const all = partsOf(dp);
    return all[all.indexOf(part) + by];
  };

  /** A lone digit becomes two ("4" → "04") when its part is left. */
  function padPart(part) {
    if (kindOf(part) !== "year" && /^[1-9]$/.test(part.value)) part.value = pad(part.value);
  }

  /** Can this part take no further digit? */
  function full(part) {
    const kind = kindOf(part);
    if (kind === "year") return part.value.length === 4;
    return part.value.length === 2 || Number(part.value) > (kind === "day" ? 3 : 1);
  }

  // The part the field moved to by itself: a separator typed there was
  // meant for the part before.
  let arrived = null;
  function moveOn(dp, part) {
    const next = beside(dp, part, 1);
    goTo(next ?? part);
    return next ?? null;
  }

  function separate(dp, part) {
    if (arrived === part) {
      arrived = null;
      return;
    }
    padPart(part);
    takeParts(dp);
    moveOn(dp, part);
  }

  const SEPARATOR = /[/.\-\s]/;
  document.addEventListener("beforeinput", (event) => {
    const part = event.target;
    const dp = typedRoot(part);
    if (!dp || !event.data || !event.cancelable || event.inputType === "insertFromPaste") return;
    if (event.data.length === 1 && SEPARATOR.test(event.data)) {
      event.preventDefault();
      separate(dp, part);
    } else if (/^\D+$/.test(event.data)) event.preventDefault(); // a letter does not empty the part
    else arrived = null;
  });

  // Capture: the validity is fresh before the validator's own listener reads it.
  document.addEventListener("input", (event) => {
    const part = event.target;
    const dp = typedRoot(part);
    if (!dp) return;
    // (A phone's keyboard may compose, which `beforeinput` cannot stop.)
    const separated = SEPARATOR.test(part.value);
    const digits = part.value.replace(/\D/g, "").slice(0, part.maxLength);
    if (part.value !== digits) part.value = digits;
    // The browser fills a part it is not in (a birth date): focus stays put.
    const here = document.activeElement === part;
    if (separated) separate(dp, part);
    else if (full(part) || !here) {
      padPart(part);
      takeParts(dp);
      arrived = here ? moveOn(dp, part) : null;
    } else takeParts(dp);
  }, true);

  /** A pasted text as { year, month, day } strings, or null. */
  function readDate(dp, text) {
    const t = text.trim();
    let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T\s].*)?$/.exec(t);
    if (m) return { year: m[1], month: m[2], day: m[3] };
    const order = partsOf(groupsOf(dp)[0]).map(kindOf);
    m = /^(\d{1,4})(?:\s*[-/.]\s*|\s+)(\d{1,4})(?:\s*[-/.]\s*|\s+)(\d{1,4})$/.exec(t) ||
      (order[0] === "year" ? /^(\d{4})(\d{2})(\d{2})$/ : /^(\d{2})(\d{2})(\d{4})$/).exec(t);
    if (m) {
      const at = { [order[0]]: m[1], [order[1]]: m[2], [order[2]]: m[3] };
      return at.day.length < 3 && at.month.length < 3 && at.year.length === 4 ? at : null;
    }
    // "25 Dec 2026", "Dec 25, 2026", with the picker's own month names.
    const dayFirst = /^(\d{1,2})\s+([^\d\s,.]+)[.,]?\s+(\d{4})$/.exec(t);
    const monthFirst = /^([^\d\s,.]+)\.?\s+(\d{1,2}),?\s+(\d{4})$/.exec(t);
    const word = dayFirst?.[2] ?? monthFirst?.[1];
    if (!word) return null;
    const plain = (name) => name.toLowerCase().replace(/\.$/, "");
    const { long = [], short = [] } = wordsFor(dp).names ?? {};
    const i = Math.max(...[long, short].map((names) => names.findIndex((name) => plain(name) === plain(word))));
    return i < 0
      ? null
      : { year: (dayFirst ?? monthFirst)[3], month: String(i + 1), day: dayFirst?.[1] ?? monthFirst[2] };
  }

  document.addEventListener("paste", (event) => {
    const part = event.target;
    const dp = typedRoot(part);
    if (!dp || part.readOnly) return;
    const text = (event.clipboardData?.getData("text") ?? "").trim();
    if (/^\d+$/.test(text) && text.length <= part.maxLength) return; // one part's digits
    event.preventDefault();
    const groups = groupsOf(dp);
    // Both ends of a range in one text ("1/12/2026 – 5/12/2026").
    const ends = groups.length > 1 ? text.split(/\s*[–—]\s*|\s+(?:-|to)\s+/i) : [text];
    const targets = ends.length === 2 ? groups : [part.closest("[data-datepicker-group]")];
    const dates = ends.length === targets.length ? ends.map((end) => readDate(dp, end)) : [null];
    if (dates.some((date) => !date)) return;
    targets.forEach((group, i) => {
      for (const p of partsOf(group)) {
        p.value = dates[i][kindOf(p)];
        padPart(p);
      }
    });
    arrived = null;
    takeParts(dp);
    goTo(partsOf(targets[targets.length - 1])[2]);
  });

  /** ↑/↓: one up or down, wrapping; an empty part (a year half typed) starts at today's. */
  function stepPart(dp, part, by) {
    const kind = kindOf(part);
    const s = state(dp);
    const near = s.max && s.today > s.max ? s.max : s.today < s.min ? s.min : s.today;
    const [year, month, day] = near.split("-").map(Number);
    const at = {};
    partsOf(part.closest("[data-datepicker-group]")).forEach((p) => (at[kindOf(p)] = Number(p.value)));
    let lo = 1;
    let hi = 12;
    if (kind === "day") {
      // (29 February until a year says otherwise.)
      hi = at.month >= 1 && at.month <= 12 ? daysIn(at.year >= 1000 ? at.year : 2000, at.month) : 31;
    } else if (kind === "year") {
      lo = Number((s.min || "1000").slice(0, 4));
      hi = Number((s.max || "9999").slice(0, 4));
    }
    const now = Number(part.value);
    let n = now + by;
    if (!part.value || (kind === "year" && now < 1000)) n = { year, month, day }[kind];
    else if (now > hi) n = by > 0 ? lo : hi;
    else if (now < lo) n = by > 0 ? lo : hi;
    else if (n > hi) n = lo;
    else if (n < lo) n = hi;
    part.value = pad(n, kind === "year" ? 4 : 2);
    takeParts(dp);
    part.select();
  }

  document.addEventListener("keydown", (event) => {
    const part = event.target;
    const dp = typedRoot(part);
    if (!dp || event.defaultPrevented || event.isComposing) return;
    if ((event.altKey && event.key === "ArrowDown") || event.key === "F4") {
      event.preventDefault();
      const trigger = dp.querySelector("[data-datepicker-trigger]");
      if (!trigger || uiPicker.blocked(dp, trigger)) return;
      if (dp.classList.contains("is-open")) {
        stopDay(dp)?.focus({ preventScroll: true });
        return;
      }
      setOpen(dp, true, false, true);
      cameFrom.set(dp, part);
      return;
    }
    if (globalThis.uiKeys.modified(event)) return;
    if (event.key === "Enter") {
      padPart(part);
      takeParts(dp, false); // the submit this key causes reads a fresh validity
      return;
    }
    const all = partsOf(dp);
    // Left to right on any page: the parts read that way.
    const to = {
      ArrowLeft: beside(dp, part, -1) ?? part,
      ArrowRight: beside(dp, part, 1) ?? part,
      Home: all[0],
      End: all[all.length - 1],
    }[event.key];
    if (to) {
      event.preventDefault();
      arrived = null;
      goTo(to);
      return;
    }
    if (part.readOnly) return;
    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      arrived = null;
      stepPart(dp, part, event.key === "ArrowUp" ? 1 : -1);
    } else if (event.key === "Backspace" || event.key === "Delete") {
      event.preventDefault();
      arrived = null;
      if (part.value) {
        part.value = "";
        takeParts(dp);
      } else if (event.key === "Backspace") goTo(beside(dp, part, -1));
    }
  });

  // Escape, before the open layers hear it (they listen on `window`): a
  // half-picked range is dropped first; a calendar a part's key opened
  // hands focus back to that part.
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || event.defaultPrevented) return;
    let dp = event.target.closest?.("[data-datepicker]");
    // (Safari: a clicked day took no focus, so the key lands on the page.)
    if (!dp && event.target === document.body) dp = [...half.keys()].reverse().find((el) => el.isConnected);
    if (!dp) return;
    const from = cameFrom.get(dp);
    if (dropHalf(dp)) arrived = null;
    else if (from && dp.classList.contains("is-open")) setOpen(dp, false, from);
    else return;
    event.preventDefault();
    event.stopPropagation();
  });

  document.addEventListener("focusin", (event) => {
    if (typedRoot(event.target)) event.target.select();
  });
  // Safari ends a press inside a selection by putting the caret there: the
  // part would stay full, and the first digit typed would be lost.
  document.addEventListener("mouseup", (event) => {
    if (typedRoot(event.target)) event.preventDefault();
  });

  // Leaving the whole field, not moving between its parts, is the blur the
  // validator hears. (Capture: before its own focusout listener.)
  document.addEventListener("focusout", (event) => {
    const dp = event.target.closest?.(TYPED);
    if (!dp) return;
    const to = event.relatedTarget;
    if (event.target.matches(PART)) {
      if (arrived === event.target) arrived = null;
      const before = event.target.value;
      padPart(event.target);
      if (event.target.value !== before) takeParts(dp);
    }
    if (!uiPicker.left(dp, event)) return;
    report(dp);
    // Beside a time half, an empty date waits until both are left (datetimepicker.js asks).
    if (to && dp.closest("[data-datetimepicker]")?.contains(to) && !partsOf(dp).some((part) => part.value)) return;
    dp.querySelector(PART)?.dispatchEvent(new Event("validate:check", { bubbles: true }));
  }, true);

  // A click in the frame, beside the parts, goes to the first empty one.
  document.addEventListener("click", (event) => {
    const field = event.target.closest?.(".datepicker__field");
    if (!field) return;
    arrived = null;
    if (event.target.matches(PART)) event.target.select();
    else if (!event.target.closest("button")) {
      const all = partsOf(field);
      goTo(all.find((part) => !part.value) ?? all[0]);
    }
  });

  // Tabbing (or clicking into another field) out of a floating picker closes it.
  uiPicker.movedOn("[data-datepicker]:not(.datepicker--inline)", (dp) => {
    if (dp.classList.contains("is-open")) setOpen(dp, false);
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
  /** Make `day` the grid's one tab stop. */
  function rove(dp, day) {
    dp.querySelectorAll(".datepicker__days [data-day][tabindex='0']").forEach((el) => {
      if (el !== day) el.tabIndex = -1;
    });
    day.tabIndex = 0;
  }

  // A click on a day (or focus by any other means) makes it the tab stop.
  document.addEventListener("focusin", (event) => {
    const day = event.target.closest?.(".datepicker__days [data-day]");
    const dp = day?.closest("[data-datepicker]");
    if (dp && day.tabIndex !== 0) rove(dp, day);
  });

  document.addEventListener("keydown", (event) => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    // The trigger: ↓ or ↑ opens a floating picker with focus on its day (Enter and Space are a click).
    const trigger = event.target.closest?.("[data-datepicker-trigger]");
    if (trigger && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
      const dp = trigger.closest("[data-datepicker]");
      if (dp && !uiPicker.blocked(dp, trigger)) {
        event.preventDefault();
        if (dp.classList.contains("is-open")) stopDay(dp)?.focus({ preventScroll: true });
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
    const rtl = globalThis.uiKeys.rtl(dp);
    const by = STEPS.get(event.key);
    let target = null;
    if (by) {
      const step = Math.abs(by) === 1 && rtl ? -by : by;
      // Step over what cannot be taken, a year at most, and never past the bounds.
      let key = from;
      for (let n = 0; n < 53; n++) {
        key = keyOf(dateOf(key, step));
        if (s && ((s.min && !s.week && key < s.min) || (s.max && !s.week && key > s.max))) break;
        if (can(key)) {
          target = key;
          break;
        }
        if (!client && !dp.querySelector(`.datepicker__days [data-day="${key}"]`)) break;
      }
    } else if (event.key === "Home" || event.key === "End") {
      const row = [...(day.closest('[role="row"]')?.querySelectorAll("[data-day]") ?? [day])];
      const order = event.key === "Home" ? row : [...row].reverse();
      target = order.map((el) => el.getAttribute("data-day")).find(can) ?? null;
    } else if (client) {
      const months = (event.key === "PageUp" ? -1 : 1) * (event.shiftKey ? 12 : 1);
      const [y, m, d] = from.split("-").map(Number);
      const first = new Date(Date.UTC(y, m - 1 + months, 1));
      const len = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
      const inMonth = Array.from({ length: len }, (_, i) => iso(first.getUTCFullYear(), first.getUTCMonth(), i + 1));
      const same = Math.min(d, len);
      // The same day if it can be taken, else the nearest later one in that month, else the nearest earlier one.
      target = [...inMonth.slice(same - 1), ...inMonth.slice(0, same - 1).reverse()].find(can) ?? null;
    }
    if (!target || target === from) return;
    const find = () => dp.querySelector(`.datepicker__days [data-day="${target}"]`);
    const [y, m] = monthOf(target);
    const shown = find();
    if (
      client && (!shown || shown.classList.contains("datepicker__day--outside")) &&
      dp.getAttribute("data-datepicker-view") !== `${y}-${m}`
    ) turn(dp, y, m);
    const el = find();
    if (el) {
      rove(dp, el);
      el.focus({ preventScroll: true });
    }
  });
})();
