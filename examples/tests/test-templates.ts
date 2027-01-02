/**
 * Template and bundle rules, checked without a browser. The house rules a
 * component must keep (a caller's attributes survive, one `class` per tag,
 * no form inside a form, nothing a 2022 browser cannot parse in the
 * bundle) were prose until 2026-12, and prose was broken by code written
 * after it. Each rule here renders the real templates, or reads the built
 * bundle, and names what broke. Runs in a second; first in `deno task test`.
 */
import { type Html, html, render } from "@tundralibs/rapid/ui";
import { pathExists, readTextFile } from "@tundralibs/compat/file";
import { exit } from "@tundralibs/compat/runtime";
import postcss from "postcss";
import { Button } from "../../components/button/button.ts";
import { Combobox, ComboboxList } from "../../components/combobox/combobox.ts";
import {
  DataTable,
  DataTableCellEditor,
  type DataTableProps,
  DataTableRows,
  RowActions,
} from "../../components/data-table/data-table.ts";
import { DatePicker, formatWeek, isoWeek, weekDates } from "../../components/datepicker/datepicker.ts";
import { formatMonth, MonthPicker, YearPicker } from "../../components/monthpicker/monthpicker.ts";
import { Dropzone } from "../../components/dropzone/dropzone.ts";
import { FormField } from "../../components/form-field/form-field.ts";
import { Form } from "../../components/form/form.ts";
import { Input } from "../../components/input/input.ts";
import { Lightbox } from "../../components/lightbox/lightbox.ts";
import { Navbar, NAVBAR_LABELS } from "../../components/navbar/navbar.ts";
import { Sidebar } from "../../components/sidebar/sidebar.ts";
import { SiteFooter } from "../../components/site-footer/site-footer.ts";
import { Switch } from "../../components/switch/switch.ts";
import { TabLinks, Tabs } from "../../components/tabs/tabs.ts";
import { TimePicker } from "../../components/timepicker/timepicker.ts";
import { SplitLayout } from "../../layouts/split/split.ts";
import { picksFrom, tagsFrom } from "../../shared/compose.ts";
import { usage as monthpickerUsage } from "../docs/usage/monthpicker.ts";
import { entry as monthpickerEntry } from "../shared/catalogue/monthpicker.ts";
import { staticRoutes } from "../shared/data.ts";
import { Separator } from "../../components/separator/separator.ts";

const issues: string[] = [];
const check = (cond: unknown, message: string) => {
  if (!cond) issues.push(message);
};
const out = (markup: Html) => render(markup);
const count = (text: string, needle: string | RegExp) =>
  typeof needle === "string" ? text.split(needle).length - 1 : (text.match(needle) ?? []).length;
/**
 * Markup without its `<template>`s: what is on the page before a script
 * runs. (A template holds the one empty token, day cell or row a script
 * clones; it is not a token, a day or a row of the page.)
 */
const live = (markup: string) => markup.replace(/<template\b[^>]*>[\s\S]*?<\/template>/g, "");

/** `<form>` start tags that open while another form is still open (the parser drops them). */
export function nestedForms(markup: string): number {
  const text = markup.replace(/<script\b[\s\S]*?<\/script>/gi, "").replace(/<!--[\s\S]*?-->/g, "");
  let depth = 0;
  let nested = 0;
  for (const tag of text.matchAll(/<(\/?)form\b/gi)) {
    if (tag[1]) depth = Math.max(0, depth - 1);
    else if (depth++ > 0) nested++;
  }
  return nested;
}

/** Tags that carry the same attribute twice (the parser keeps the first and drops the rest). */
function doubledAttributes(markup: string, name: string): string[] {
  const twice = new RegExp(`\\s${name}=("[^"]*"|'[^']*')[^<>]*\\s${name}=`, "i");
  return (markup.match(/<[a-zA-Z][^<>]*>/g) ?? []).filter((tag) => twice.test(tag));
}

/* ------------------------------------------------ caller attributes survive */
{
  const text = out(Input({
    attrs: {
      id: "kept",
      placeholder: "Search",
      autocomplete: "off",
      required: "",
      min: "3",
      "aria-invalid": "true",
      "data-x": "1",
    },
  }));
  for (
    const attr of ['id="kept"', 'placeholder="Search"', 'autocomplete="off"', "required", 'min="3"', "aria-invalid"]
  ) {
    check(text.includes(attr), `Input drops attrs.${attr} when the matching prop is unset (${text})`);
  }
  const both = out(Input({ placeholder: "From the prop", attrs: { placeholder: "From attrs" } }));
  check(
    both.includes("From the prop") && !both.includes("From attrs"),
    `Input: a set prop must win over attrs (${both})`,
  );
}

/* ------------------------------------------ Input type date / time delegate */
{
  const date = out(Input({
    type: "date",
    id: "d",
    name: "starts",
    required: true,
    invalid: true,
    min: "2026-01-01",
    requiredMessage: "Pick a date.",
    attrs: { "aria-describedby": "d-help" },
  }));
  check(
    /<input[^>]*type="date"[^>]*required/.test(date),
    "Input type=date: `required` does not reach the native field",
  );
  check(
    /<input[^>]*id="d-day"[^>]*aria-required="true"[^>]*data-field-control/.test(date),
    "Input type=date: a required date has no part that reports",
  );
  check(date.includes('data-msg-required="Pick a date."'), "Input type=date: requiredMessage is dropped");
  check(
    /<input[^>]*id="d-day"[^>]*aria-invalid="true"/.test(date),
    "Input type=date: `invalid` is not on the first part",
  );
  check(
    /<input[^>]*id="d-day"[^>]*aria-describedby="d-help"/.test(date),
    "Input type=date: aria-describedby is dropped",
  );
  check(date.includes('min="2026-01-01"'), "Input type=date: the `min` prop is ignored");
  const plain = out(DatePicker({ id: "p", name: "p", today: "2026-09-14" }));
  check(
    !plain.includes("data-validate-proxy") && !/<input[^>]*required/.test(plain),
    "DatePicker: required leaks in unasked",
  );

  const slots = (text: string) => count(text, 'role="option"');
  const minute = out(Input({ type: "time", id: "t", name: "t", step: 60 }));
  check(slots(minute) === 96, `Input type=time step=60 renders ${slots(minute)} slots (expected the default 96)`);
  check(
    slots(out(Input({ type: "time", id: "t", name: "t", step: 1800 }))) === 48,
    "Input type=time: step 1800 is not 30-minute slots",
  );
  const finest = slots(out(TimePicker({ id: "t", name: "t", step: 1 })));
  check(finest <= 288, `TimePicker step=1 renders ${finest} slots (a list is never finer than 5 minutes)`);
  check(
    out(TimePicker({ id: "t", name: "t", step: 1 })).includes('data-step="1"'),
    "TimePicker: the key step must stay as given",
  );
}

/* ---------------------------------------------- month, year and week pickers */
{
  /** The start tag of the first element that carries `marker`. */
  const tag = (text: string, marker: string) =>
    (text.match(/<[a-zA-Z][^<>]*>/g) ?? []).find((t) => t.includes(marker)) ?? "";
  const cells = (text: string) => (text.match(/<button[^<>]*role="gridcell"[^<>]*>[^<]*/g) ?? []);

  // MonthPicker: a native month field (with a pattern and a placeholder
  // for the browsers that show a text box), twelve cells, one tab stop.
  const month = out(MonthPicker({ id: "m", name: "billing", value: "2026-09", min: "2026-03", today: "2026-09" }));
  const monthField = tag(month, "data-monthpicker-value");
  check(
    /type="month"/.test(monthField) && monthField.includes('name="billing"') &&
      monthField.includes('value="2026-09"') &&
      monthField.includes('min="2026-03"') && monthField.includes('pattern="\\d{4}-(0[1-9]|1[0-2])"') &&
      monthField.includes('placeholder="YYYY-MM"'),
    `MonthPicker: the no-script field is not a typeable month field (${monthField})`,
  );
  // The pattern as a browser compiles it: anchored, with the `v` flag.
  const patternOf = (fieldTag: string) => new RegExp(`^(?:${/pattern="([^"]*)"/.exec(fieldTag)?.[1] ?? "(?!)"})$`, "v");
  const monthPattern = patternOf(monthField);
  check(
    monthPattern.test("2026-09") && monthPattern.test("0001-12") &&
      !["2026-13", "2026-00", "2026-9", "26-09", "2026-09-01", "Sept 2026"].some((v) => monthPattern.test(v)),
    `MonthPicker: the pattern must take YYYY-MM and nothing else (${monthPattern})`,
  );
  const monthCells = cells(month);
  check(
    monthCells.length === 12 && count(month, 'role="row"') === 4 && count(month, 'tabindex="0"') === 1 &&
      /data-value="2026-09"[^>]*aria-selected="true"[^>]*aria-current="date"[^>]*tabindex="0"/.test(monthCells[8]) &&
      monthCells[8].endsWith(">Sep") && monthCells[8].includes('aria-label="September 2026"') &&
      /data-value="2026-02"[^>]*disabled/.test(monthCells[1]) && !/disabled/.test(monthCells[2]),
    `MonthPicker: the grid is not twelve labelled cells with one tab stop (${monthCells[8]} · ${monthCells[1]})`,
  );
  check(
    month.includes(">September 2026</span>") && month.includes('data-monthpicker-view="2026"') &&
      /data-monthpicker-nav="prev"[^>]*aria-disabled="true"/.test(month) &&
      !/data-monthpicker-nav="next"[^>]*aria-disabled/.test(month),
    "MonthPicker: trigger text, view or year buttons are wrong for 2026 with min 2026-03",
  );
  check(
    month === out(MonthPicker({ id: "m", name: "billing", value: "2026-09", min: "2026-03", today: "2026-09" })) &&
      !month.includes("data-validate-proxy") && !/<input[^>]*required/.test(month),
    "MonthPicker: the same props must render the same bytes, and nothing unasked",
  );
  check(formatMonth("2026-09") === "September 2026" && formatMonth("2026-13") === "", "formatMonth is wrong");
  check(
    out(MonthPicker({ id: "m", name: "m", value: "2026-9", today: "2026-09" })).includes(">Pick a month</span>"),
    "MonthPicker: a value that is not YYYY-MM must render empty",
  );
  // With nothing picked the year shown is one that can be picked in.
  check(
    out(MonthPicker({ id: "m", name: "m", min: "2028-04", today: "2026-09" })).includes('data-monthpicker-view="2028"'),
    "MonthPicker: an empty picker must open on a year inside min–max",
  );

  // A range posts `name` and `<name>_end`; a required one reports once,
  // through the trigger, and words a missing end.
  const span = out(MonthPicker({
    id: "r",
    name: "period",
    range: true,
    value: "2026-03",
    valueEnd: "2026-06",
    required: true,
    requiredMessage: "Pick the months.",
    today: "2026-09",
  }));
  check(
    span.includes('name="period"') && span.includes('name="period_end"') && span.includes(">Mar 2026 – Jun 2026<") &&
      count(span, "data-validate-proxy") === 1 && span.includes('data-validate-proxy="#r-trigger"') &&
      span.includes('data-msg-required="Pick the months."') &&
      span.includes('data-msg-incomplete="Pick an end month."') &&
      span.includes('aria-multiselectable="true"') && count(span, "monthpicker__cell--in-range") === 2 &&
      count(span, 'aria-selected="true"') === 2 && tag(span, 'id="r"').includes("data-validate-group"),
    `MonthPicker range: fields, reporting or the marked months are wrong (${tag(span, "data-monthpicker-value")})`,
  );

  // The root: a caller's attributes merge, the id prop wins, one class each.
  const custom = out(MonthPicker({
    id: "own",
    name: "m",
    today: "2026-09",
    ariaLabel: "Statement month",
    inline: true,
    align: "end",
    attrs: { class: "wide", id: "from-attrs", "data-test": "1" },
    labels: { placeholder: "Any month", months: ["Januar"], previous: "Zurück" },
  }));
  const customRoot = tag(custom, "data-monthpicker=");
  check(
    /class="monthpicker monthpicker--month datepicker datepicker--client datepicker--end datepicker--inline wide"/
      .test(customRoot) &&
      customRoot.includes('id="own"') && !custom.includes("from-attrs") &&
      customRoot.includes('data-test="1"') && customRoot.includes('role="group"') &&
      customRoot.includes('aria-label="Statement month"') && customRoot.includes("data-monthpicker-inline") &&
      customRoot.includes("data-monthpicker-fixed-names") && customRoot.includes('data-label-placeholder="Any month"'),
    `MonthPicker: root attributes (${customRoot})`,
  );
  check(
    custom.includes(">Any month</span>") && custom.includes('aria-label="Januar 2026"') &&
      custom.includes('aria-label="Zurück"') && tag(custom, "data-monthpicker-value").includes("Statement month"),
    "MonthPicker: labels or ariaLabel are not rendered",
  );
  for (const text of [month, span, custom]) {
    check(doubledAttributes(text, "class").length === 0, "MonthPicker writes a second class attribute");
    check(nestedForms(`<form>${text}</form>`) === 0, "MonthPicker renders a form (it is put inside one)");
  }

  // YearPicker: a number field with min / max / step, a page of twelve.
  const year = out(YearPicker({ id: "y", name: "tax", value: 2026, min: 2020, max: "2030", today: 2026 }));
  const yearField = tag(year, "data-monthpicker-value");
  const yearCells = cells(year);
  check(
    /type="number"/.test(yearField) && yearField.includes('min="2020"') && yearField.includes('max="2030"') &&
      yearField.includes('step="1"') && yearField.includes('value="2026"') && yearField.includes('name="tax"'),
    `YearPicker: the no-script field is not a bounded number field (${yearField})`,
  );
  check(
    yearCells.length === 12 && yearCells[0].endsWith(">2016") && yearCells[11].endsWith(">2027") &&
      /disabled/.test(yearCells[3]) && !/disabled/.test(yearCells[4]) && year.includes(">2016 – 2027<") &&
      year.includes('data-monthpicker="year"') && year.includes('data-monthpicker-view="2016"') &&
      count(year, 'tabindex="0"') === 1 && /data-value="2026"[^>]*aria-selected="true"/.test(yearCells[10]),
    `YearPicker: the page of twelve is wrong (${yearCells[0]} … ${yearCells[11]})`,
  );
  const open = tag(out(YearPicker({ id: "y", name: "y", today: 2026 })), "data-monthpicker-value");
  check(open.includes('min="1"') && open.includes('max="9999"'), `YearPicker: no bounds on the open field (${open})`);

  // ISO weeks: the year is the week's own. The two New Years the brief names.
  const weeks: [string, string][] = [
    ["2026-12-27", "2026-W52"],
    ["2026-12-28", "2026-W53"],
    ["2026-12-31", "2026-W53"],
    ["2027-01-01", "2026-W53"],
    ["2027-01-03", "2026-W53"],
    ["2027-01-04", "2027-W01"],
    ["2024-12-29", "2024-W52"],
    ["2024-12-30", "2025-W01"],
    ["2025-01-05", "2025-W01"],
    ["2026-01-01", "2026-W01"],
    ["2026-12-02", "2026-W49"],
  ];
  for (const [day, week] of weeks) check(isoWeek(day) === week, `isoWeek(${day}) is ${isoWeek(day)}, not ${week}`);
  check(
    JSON.stringify(weekDates("2026-W53")) === '{"start":"2026-12-28","end":"2027-01-03"}' &&
      JSON.stringify(weekDates("2025-W01")) === '{"start":"2024-12-30","end":"2025-01-05"}' &&
      weekDates("2025-W53") === undefined && weekDates("2026-12-28") === undefined && isoWeek("2026-W53") === "",
    "weekDates is wrong at New Year, or takes a week that year does not have",
  );
  check(
    formatWeek("2026-W49") === "Week 49, 2026" && formatWeek("2025-W01", "S{week}/{year}") === "S1/2025" &&
      formatWeek("x") === "",
    "formatWeek is wrong",
  );

  // Week mode: a native week field, a week-number column, the whole row picked.
  const week = out(DatePicker({ id: "w", name: "sheet", week: true, value: "2026-W53", today: "2026-12-02" }));
  const weekField = tag(week, "data-datepicker-start");
  check(
    /type="week"/.test(weekField) && weekField.includes('value="2026-W53"') &&
      weekField.includes('placeholder="YYYY-Www"') &&
      weekField.includes('pattern="\\d{4}-W(0[1-9]|[1-4]\\d|5[0-3])"') && week.includes(">Week 53, 2026</span>") &&
      week.includes("datepicker--week") && week.includes("data-datepicker-week"),
    `DatePicker week: the no-script field or the trigger is wrong (${weekField})`,
  );
  const weekPattern = patternOf(weekField);
  check(
    weekPattern.test("2026-W53") && weekPattern.test("2025-W01") &&
      !["2026-W54", "2026-W00", "2026-W5", "2026-53", "2026-w10"].some((v) => weekPattern.test(v)),
    `DatePicker week: the pattern must take YYYY-Www and nothing else (${weekPattern})`,
  );
  check(
    count(live(week), "data-week=") === 5 && count(week, 'aria-pressed="true"') === 7 &&
      week.includes(">December 2026<") && /data-week="2026-W53"/.test(week) &&
      /data-day="2027-01-03"[^>]*aria-label="3 January 2027, Week 53, 2026"[^>]*aria-pressed="true"/.test(week) &&
      week.includes('<span class="datepicker__weekday" aria-hidden="true">Wk</span>'),
    "DatePicker week: rows, week numbers or the picked week are wrong",
  );
  check(
    out(DatePicker({ id: "w", name: "w", week: true, value: "2025-W01", today: "2026-12-02" }))
      .includes(">January 2025<") &&
      out(DatePicker({ id: "w", name: "w", week: true, value: "2024-12-30", today: "2026-12-02" }))
        .includes('value="2025-W01"'),
    "DatePicker week: a week is shown in its Thursday's month, and a date stands for its week",
  );
  const bounded = out(DatePicker({
    id: "w",
    name: "w",
    week: true,
    range: true,
    min: "2026-W49",
    max: "2026-W50",
    today: "2026-12-02",
  }));
  check(
    count(bounded, "datepicker__week--disabled") === 3 && !bounded.includes("data-datepicker-range") &&
      !bounded.includes("data-datepicker-end") && tag(bounded, "data-datepicker-start").includes('min="2026-W49"') &&
      /data-day="2026-12-14"[^>]*disabled/.test(bounded) && !/data-day="2026-12-13"[^>]*disabled/.test(bounded),
    "DatePicker week: min/max are weeks, and `range` is ignored",
  );
  const served = out(
    DatePicker({ id: "w", name: "w", week: true, today: "2026-12-02", buildDayHref: (d) => `?d=${d}` }),
  );
  check(
    !served.includes("datepicker--week") && !served.includes("data-week"),
    "DatePicker: week mode is client mode's",
  );
  const translated = out(DatePicker({
    id: "w",
    name: "w",
    week: true,
    today: "2026-12-02",
    labels: { week: "Semaine {week}, {year}", weekPlaceholder: "Choisir", weekColumn: "Sem.", weekField: "Semaine" },
  }));
  check(
    translated.includes('data-label-week="Semaine {week}, {year}"') && translated.includes(">Choisir</span>") &&
      translated.includes(">Sem.</span>") && translated.includes('aria-label="Semaine"') &&
      translated.includes("2 December 2026, Semaine 49, 2026"),
    "DatePicker week: labels are not all rendered",
  );

  // Input delegates: type "month" → MonthPicker, type "week" → week mode.
  const field = {
    name: "starts",
    required: true,
    invalid: true,
    requiredMessage: "Pick one.",
    attrs: { "aria-describedby": "f-help" },
  };
  const monthInput = out(
    Input({ ...field, type: "month", id: "mi", value: "2026-09", min: "2026-01", max: "2027-12" }),
  );
  const monthNative = tag(monthInput, "data-monthpicker-value");
  check(
    /type="month"/.test(monthNative) && / required/.test(monthNative) && monthNative.includes('name="starts"') &&
      monthNative.includes('value="2026-09"') && monthNative.includes('min="2026-01"') &&
      monthNative.includes('max="2027-12"') && monthNative.includes('data-validate-proxy="#mi-trigger"') &&
      monthNative.includes('data-msg-required="Pick one."'),
    `Input type=month: the field's state does not reach the native field (${monthNative})`,
  );
  check(
    /<button[^>]*id="mi-trigger"[^>]*aria-invalid="true"[^>]*aria-describedby="f-help"/.test(monthInput) &&
      monthInput.includes('data-monthpicker-min="2026-01"'),
    "Input type=month: `invalid`, aria-describedby or the bounds are not on the picker",
  );
  check(
    out(Input({ type: "month", name: "m", attrs: { min: "2026-02" } })).includes('min="2026-02"') &&
      out(Input({ type: "month", name: "m" })).includes('id="m-month"'),
    "Input type=month: attrs.min is ignored, or the id is not derived from the name",
  );
  const weekInput = out(
    Input({ ...field, type: "week", id: "wi", value: "2026-W49", min: "2026-W40", max: "2026-W52" }),
  );
  const weekNative = tag(weekInput, "data-datepicker-start");
  check(
    /type="week"/.test(weekNative) && / required/.test(weekNative) && weekNative.includes('value="2026-W49"') &&
      weekNative.includes('min="2026-W40"') && weekNative.includes('max="2026-W52"') &&
      weekNative.includes('data-validate-proxy="#wi-trigger"') && weekNative.includes('data-msg-required="Pick one."'),
    `Input type=week: the field's state does not reach the native field (${weekNative})`,
  );
  check(
    /<button[^>]*id="wi-trigger"[^>]*aria-invalid="true"/.test(weekInput) &&
      /<button[^>]*aria-describedby="f-help"/.test(weekInput) && weekInput.includes(">Week 49, 2026</span>") &&
      out(Input({ type: "week", name: "w" })).includes('id="w-week"'),
    "Input type=week: `invalid`, aria-describedby or the value are not on the picker",
  );

  // The usage examples and catalogue cases name the current month, year
  // and day themselves: rendered at another moment they are the same
  // bytes, so the generated reference does not drift from day to day.
  const pages = () =>
    [
      ...monthpickerUsage["components/monthpicker"].map((example) => out(example.render())),
      ...monthpickerEntry(staticRoutes, {}).cases.map((c) => out(c.html)),
      out(DatePicker({ id: "w", name: "w", week: true, value: "2026-W49", today: "2026-12-02" })),
    ].join("\n");
  const now = pages();
  const RealDate = Date;
  const later = new RealDate(2031, 4, 20, 12).getTime();
  // deno-lint-ignore no-explicit-any
  const shifted: any = function (...args: unknown[]) {
    // deno-lint-ignore no-explicit-any
    return args.length ? new (RealDate as any)(...args) : new RealDate(later);
  };
  Object.assign(shifted, { UTC: RealDate.UTC, parse: RealDate.parse, now: () => later });
  globalThis.Date = shifted;
  try {
    check(pages() === now, "MonthPicker / YearPicker examples or catalogue cases read the clock");
    check(
      out(MonthPicker({ id: "c", name: "c" })).includes('data-value="2031-05"') &&
        /data-value="2031-05"[^>]*aria-current="date"/.test(out(MonthPicker({ id: "c", name: "c" }))) &&
        /data-value="2031"[^>]*aria-current="date"/.test(out(YearPicker({ id: "c", name: "c" }))),
      "MonthPicker / YearPicker without `today` must mark the clock's month and year",
    );
  } finally {
    globalThis.Date = RealDate;
  }
}

/* ------------------------------------------------- split layout header */
{
  // A frame with no header row fills the viewport from the top; one with
  // only a subheader still has a header row (the strip), so it is not
  // "no header" — the panes would sit under it.
  const bare = out(SplitLayout({ pane: html`p`, content: html`c` }));
  const sub = out(SplitLayout({ pane: html`p`, content: html`c`, subheader: html`<nav>tabs</nav>` }));
  check(/class="[^"]*layout--no-header/.test(bare), "SplitLayout without a header is not marked layout--no-header");
  check(
    !/layout--no-header/.test(sub) && /layout__header/.test(sub),
    "SplitLayout with only a subheader is marked layout--no-header",
  );
}

/* ---------------------------------- #140: Form({ layout: false }) */
{
  const tag = (markup: string) => markup.match(/<form\b[^>]*>/)?.[0] ?? "";
  const full = { action: "/x", csrfToken: "t", validate: true, guard: true, autosubmit: true };
  const kept = tag(out(Form({ ...full, content: html`<button>Go</button>` })));
  const bare = out(Form({ ...full, layout: false, content: html`<button>Go</button>` }));
  const bareTag = tag(bare);
  const own = tag(out(Form({ layout: false, attrs: { class: "toolbar" }, content: html`<button>Go</button>` })));
  const none = tag(out(Form({ layout: false, content: html`<button>Go</button>` })));
  check(/class="form"/.test(kept), `Form lost its .form layout by default (${kept})`);
  check(!/\bclass=/.test(none), `Form({ layout: false }) still writes a class (${none})`);
  check(/ class="toolbar"/.test(own), `Form({ layout: false }) does not leave the class to attrs (${own})`);
  check(
    ["data-validate", "data-guard", "data-autosubmit", "data-label-mismatch", 'method="post"', 'action="/x"']
      .every((a) => bareTag.includes(a)) && /<input type="hidden" name="_csrf" value="t">/.test(bare),
    `Form({ layout: false }) dropped more than the layout class (${bare})`,
  );
}

/* ------------------------------- 0.38: rail tab bar, form save bar */
{
  const { RailLayout } = await import("../../layouts/rail/rail.ts");
  const items = (n: number, active = -1) =>
    Array.from({ length: n }, (_, i) => ({
      href: `/p${i}`,
      label: `Page ${i}`,
      icon: html`<i></i>`,
      active: i === active,
    }));
  const plain = out(RailLayout({ items: items(6), content: html`x` }));
  check(
    !plain.includes("layout__rail-more") && !plain.includes("layout__rail-label") && !plain.includes("<dialog"),
    "RailLayout without tabBar renders a More tab, labels or a sheet",
  );
  const bar = out(RailLayout({ items: items(7, 5), tabBar: { showLabels: true }, content: html`x` }));
  check(
    (bar.match(/layout__rail-link--overflow/g) ?? []).length === 3 &&
      /class="layout__rail-link layout__rail-more is-current" data-sheet-open="#rail-more"/.test(bar) &&
      /<dialog class="sheet [^"]*layout__rail-sheet|<dialog class="[^"]*layout__rail-sheet/.test(bar) &&
      (bar.match(/layout__rail-more-link/g) ?? []).length === 3 &&
      /href="\/p5"\s+aria-current="page">/.test(bar) && bar.includes("layout--rail-labels layout--rail-more") &&
      (bar.match(/<span class="layout__rail-label">/g) ?? []).length === 8,
    `RailLayout tabBar: 4 tabs + More (current), 3 in the sheet, labels on every tab (${bar})`,
  );
  const fits = out(RailLayout({ items: items(5), tabBar: { showLabels: true }, content: html`x` }));
  check(!fits.includes("layout__rail-more"), "RailLayout tabBar adds More when every item fits");
  const all = out(RailLayout({ items: items(7), tabBar: { more: false, max: 3 }, content: html`x` }));
  check(!all.includes("layout__rail-more") && !all.includes("--overflow"), "tabBar.more: false still moved items");

  // SidebarLayout({ tabBar }): nothing without it; an item without an href is a button; a name is escaped.
  const { SidebarLayout } = await import("../../layouts/sidebar/sidebar.ts");
  const frame = (tabBar?: Parameters<typeof SidebarLayout>[0]["tabBar"]) =>
    out(SidebarLayout({ sidebar: html`<aside id="sb"></aside>`, sidebarId: "sb", content: html`x`, tabBar }));
  check(!/tabbar|<dialog|count/.test(frame()), `SidebarLayout without tabBar mentions one (${frame()})`);
  const phone = frame({
    items: [
      { label: "<b>", icon: "search", attrs: { "data-command-open": "#p", class: "mine" }, badge: 120 },
      ...items(5, 4),
    ],
  });
  check(
    /<button type="button"\s+class="layout__tabbar-link mine"\s+data-command-open="#p"\s+aria-label="&lt;b&gt;, 120"/
      .test(phone) &&
      phone.includes(">99+</span>") && !phone.includes("<b>") &&
      /layout__tabbar-more is-current"[^>]*aria-current="true"/.test(phone),
    `SidebarLayout tabBar: a button item, its count, More current (${phone})`,
  );
  check(!frame({ items: items(5) }).includes("<dialog"), "SidebarLayout tabBar adds More when every item fits");

  const { ConsentBanner } = await import("../../components/consent/consent.ts");
  const ask = out(ConsentBanner({ title: "T", body: "B", mode: "ask" }));
  check(
    ask === out(ConsentBanner({ title: "T", body: "B" })) && !/purposes|mode|switch|choose/.test(ask),
    `ConsentBanner without purposes renders something of theirs (${ask})`,
  );
  const several = out(ConsentBanner({
    title: "T",
    body: "B",
    loaders: [{ src: "/mine.js" }],
    purposes: [{ key: "a", title: "<i>", text: "x", loaders: [{ src: '/a.js?"' }] }],
  }));
  check(
    several.includes("&lt;i&gt;") && !several.includes("<i>") && !several.includes("/mine.js") &&
      several.includes("/a.js?\\&quot;"),
    `ConsentBanner purposes: escaped, and in place of the banner's own loaders (${several})`,
  );

  const saved = out(Form({ id: "w", saveBar: true, content: html`<input name="a">` }));
  const tag = saved.match(/<form\b[^>]*>/)?.[0] ?? "";
  check(
    tag.includes("data-guard") && tag.includes("form--savebar") &&
      /<div class="form-savebar" role="region" aria-label="Unsaved changes"\s+data-form-savebar>/.test(saved) &&
      /type="reset"[^>]*>[\s\S]*?Discard/.test(saved) && /data-form-savebar-save[^>]*>[\s\S]*?Save/.test(saved) &&
      /<\/div>\s*<\/form>$/.test(saved.trimEnd()),
    `Form({ saveBar }): guard on, the bar is the form's last child with Discard and Save (${saved})`,
  );
  const auto = out(Form({ saveBar: true, autosubmit: true, content: html`` }));
  check(!auto.includes("form-savebar") && !auto.includes("data-guard"), "Form({ saveBar, autosubmit }) rendered a bar");
}

/* ------------------------------------------------- round 4: Kanban */
{
  const { Kanban, KanbanCard, KanbanColumn, kanbanMove } = await import("../../components/kanban/kanban.ts");
  const columns = [
    { id: "todo", title: "To do", cards: [{ id: "a", title: "Alpha" }, { id: "b", title: "Beta", locked: true }] },
    { id: "done", title: "Done", limit: 1, cards: [{ id: "c", title: "Gamma" }, { id: "d", title: "Delta" }] },
    { id: "later", title: "Later", cards: [] },
  ];
  const props = { id: "kb", columns, action: "/move", csrfToken: "t0k", fields: { board: "b1" } };
  const flat = (markup: Html) => out(markup).replace(/\s+/g, " ").replace(/ >/g, ">").replace(/> </g, "><").trim();
  const board = flat(Kanban(props));
  const forms = [...board.matchAll(/<\/?form\b/g)].map((m) => m[0]);
  const nested = forms.some((tag, i) => tag === "<form" && forms[i + 1] === "<form");
  check(
    !nested && forms.filter((tag) => tag === "<form").length === 4,
    `Kanban: a form opened inside a form, or not one move form per movable card plus the board's (${forms.length})`,
  );
  const move =
    /<form class="kanban__form" id="kb-move" method="post" action="\/move" data-action="\/move" data-target="#kb" data-swap="outer" data-kanban-form="" hidden="">([\s\S]*?)<\/form>/
      .exec(board);
  check(
    move !== null && move[1].includes('name="_csrf" value="t0k"') && move[1].includes('name="board" value="b1"') &&
      ["card", "from", "column", "index"].every((f) => move[1].includes(`name="${f}" data-kanban-field="${f}">`)),
    `Kanban: the board's move form lacks its target, CSRF, extra fields or card/from/column/index (${move?.[0]})`,
  );
  check(
    board.includes('id="kb-card-a" data-kanban-card="a" data-kanban-title="Alpha"') &&
      board.includes("data-kanban-locked") && !/kb-card-b[\s\S]*?kanban__move[\s\S]*?id="kb-card-c"/.test(board) &&
      /name="column" value="done" data-kanban-to="done"><span class="menu__link-label">Move to Done</.test(board),
    "Kanban: card ids, the locked card or the move buttons are wrong",
  );
  check(
    /id="kb-col-done" data-kanban-column="done" data-kanban-column-title="Done" aria-labelledby="kb-col-done-title" data-over=""/
      .test(board) &&
      board.includes('data-kanban-count="2" data-kanban-limit="1"') && board.includes(">2 / 1<") &&
      board.includes(">Cards: 2 of 1<") && board.includes('class="kanban__over"'),
    "Kanban: an over-limit column is not marked with its count, limit and words",
  );
  check(
    /data-kanban-empty="" hidden="">Nothing to show\.</.test(board) &&
      /data-kanban-empty="">Nothing to show\.</.test(board),
    "Kanban: the empty note is not hidden in a filled column and shown in an empty one",
  );
  // §3: one column and one card render alone, byte-identical to their place in the board.
  const lone = flat(KanbanColumn(props, "done"));
  check(
    board.includes(lone) && lone === flat(KanbanColumn(props, columns[1])) && lone.startsWith("<section"),
    "KanbanColumn: the fragment differs from the board's column, or by id vs object",
  );
  check(
    board.includes(flat(KanbanCard(props, columns[0], columns[0].cards[0]))),
    "KanbanCard: the fragment differs from the board's card",
  );
  let threw = false;
  try {
    KanbanColumn(props, "nope");
  } catch {
    threw = true;
  }
  check(threw, "KanbanColumn: an unknown column id did not throw");
  // Client-only: no forms at all; a label names the board.
  const client = flat(Kanban({ id: "c", label: "Board", columns }));
  check(
    !client.includes("<form") && client.includes('aria-labelledby="c-label"') &&
      client.includes('<h2 class="kanban__label" id="c-label">Board</h2>'),
    "Kanban: a client-only board rendered forms, or its label does not name it",
  );
  const body = new URLSearchParams("card=a&from=todo&column=done&index=1");
  check(
    JSON.stringify(kanbanMove(body)) === '{"card":"a","column":"done","from":"todo","index":1}' &&
      JSON.stringify(kanbanMove({ card: "a", column: "done", index: "x" })) === '{"card":"a","column":"done"}' &&
      kanbanMove({ card: "a" }) === undefined,
    "kanbanMove: a posted move is read wrongly",
  );
}

/* ------------------------------------------- round 4: the notification Inbox */
{
  const { Inbox, InboxItem } = await import("../../components/inbox/inbox.ts");
  const { Popover } = await import("../../components/popover/popover.ts");
  // Popover gained panelAttrs: without it the markup is byte-identical to 0.38.
  check(
    out(
      Popover({
        id: "p",
        trigger: html`<b>t</b>`,
        content: html`c`,
        ariaLabel: "L",
        open: true,
        loadFrom: "/x",
        align: "end",
      }),
    ) ===
      '\n    <div class="popover popover--end" data-popover="">\n      <b>t</b><div class="popover__panel" id="p" role="dialog"  aria-label="L" data-action="/x" data-load="">\n        <span class="popover__arrow"></span>c\n      </div>\n    </div>\n  ',
    "Popover: the default markup changed",
  );
  const panel = out(Popover({ id: "q", content: html``, panelAttrs: { class: "mine", id: "no", "data-x": "1" } }));
  check(
    panel.includes('class="popover__panel mine" id="q"') && panel.includes(' data-x="1"') && !panel.includes('id="no"'),
    `Popover({ panelAttrs }): class merges, its own id stays (${panel})`,
  );

  const items = [
    { id: "a/1", href: "/n/1", text: html`<b>Mina</b> mentioned you`, time: "2 min", unread: true },
    { id: "b", href: "/n/2", text: "<i>read</i>", time: "Mon" },
  ];
  const box = out(
    Inbox({
      id: "ib",
      items,
      action: "/n/{id}/read",
      markAllAction: "/n/read-all",
      csrfToken: "tok",
      href: "/notifications",
    }),
  );
  const forms = box.match(/<form\b[^>]*>/g) ?? [];
  check(
    forms.length === 2 && !/<form\b(?:(?!<\/form>)[\s\S])*<form\b/.test(box),
    `Inbox: one form per unread row plus mark all, none inside another (${box})`,
  );
  check(
    /<form class="inbox__read" method="post" action="\/n\/a%2F1\/read" data-action="\/n\/a%2F1\/read" data-target="#ib-item-a\\\/1" data-swap="outer" data-inbox-read=""><input type="hidden" name="_csrf" value="tok"><input type="hidden" name="id" value="a\/1">/
      .test(box),
    `Inbox: the row's form posts its id to the action with {id} filled, swapping the row (${box})`,
  );
  check(
    /<a class="inbox__link" id="ib-item-a\/1-link" href="\/n\/1"><span class="inbox__dot" aria-hidden="true"><\/span><span class="sr-only" data-inbox-unread>Unread<\/span>/
      .test(box) && /<\/a><form class="inbox__read"/.test(box),
    `Inbox: an unread row is a link that says Unread first, with its form beside the link (${box})`,
  );
  check(box.includes("&lt;i&gt;read&lt;/i&gt;"), "Inbox: a string text was not escaped");
  check(
    box.includes('data-action="/n/read-all" data-target="#ib-feed-list"') && box.includes('id="ib-feed-list"'),
    `Inbox: mark all does not target the list (${box})`,
  );
  check(
    box.includes('href="?inbox=unread"') && box.includes('href="?inbox=all"') &&
      /data-inbox-tab="unread"[^>]*aria-current="page"|aria-current="page"[^>]*data-inbox-tab="unread"/.test(box),
    `Inbox: the tabs are links, Unread current (${box})`,
  );
  check(
    box.includes('class="bell btn btn--ghost btn--icon inbox__fallback" data-bell="" data-count="1"') ||
      (box.includes("inbox__fallback") && box.includes('href="/notifications"')),
    `Inbox({ href }): no link bell for a page without the script (${box})`,
  );
  check(!box.includes("data-noscript-open"), "Inbox({ href }): the panel still shows in the flow without the script");
  check(
    box.includes('data-unread="1"') && box.includes(">Notifications, 1 unread<") &&
      box.includes('aria-controls="ib-panel"'),
    `Inbox: the counts and the bell's name on the server (${box})`,
  );
  const bare = out(Inbox({ id: "x", items: [] }));
  check(
    bare.includes("data-noscript-open"),
    "Inbox without href: the panel does not show in the flow without the script",
  );
  check(
    (bare.match(/data-inbox-script/g) ?? []).length === 1 && bare.includes("data-inbox-all") &&
      /<button type="button" class="btn btn--ghost btn--sm inbox__all-button" disabled="" data-inbox-all="">/.test(
        bare,
      ),
    `Inbox without routes: mark all is a script-only button, off with nothing unread (${bare})`,
  );
  check(
    /data-inbox-none="unread" tabindex="-1">/.test(bare) && /data-inbox-none="all" tabindex="-1" hidden="">/.test(bare),
    `Inbox: with nothing unread the Unread tab's empty state shows (${bare})`,
  );
  const inline = out(Inbox({ id: "y", panel: "inline", tabs: false, view: "unread", items }));
  check(
    /^<section class="inbox inbox--inline" id="y" data-inbox="" data-view="all"/.test(inline.trim()) &&
      inline.includes('aria-label="Notifications"') && inline.includes('<p class="inbox__title">Notifications</p>') &&
      !inline.includes("data-inbox-tab") && !inline.includes('data-inbox-none="unread"'),
    `Inbox({ panel: "inline", tabs: false }): a named section, a title, every row (${inline})`,
  );
  const live = out(Inbox({ id: "z", items, channel: "inbox", itemAction: "/n/{id}" }));
  check(
    live.includes('id="z-feed"') && live.includes('data-live-channel="inbox"') &&
      live.includes('data-live-feed-action="/n/{id}"') && live.includes('id="z-feed-list" role="log"'),
    `Inbox({ channel }): the rows sit in a LiveFeed (${live})`,
  );
  const item = out(InboxItem({ id: "7", href: "/7", text: "x", time: "now", icon: html`<svg></svg>`, inbox: "q" }));
  check(
    item.startsWith('<div class="inbox__item" id="q-item-7" data-inbox-item="7">') && !item.includes("<form") &&
      !item.includes("inbox__dot") && item.includes('class="inbox__lead inbox__lead--icon" aria-hidden="true"'),
    `InboxItem: a read row has no marks or form (${item})`,
  );
}

/* --------------------- round 4: before/after, activity heatmap, shortcuts */
{
  const { BeforeAfter } = await import("../../components/before-after/before-after.ts");
  const { ActivityHeatmap } = await import("../../components/activity-heatmap/activity-heatmap.ts");
  const { parseShortcut, shortcutAttrs, ShortcutKeys, ShortcutsDialog } = await import(
    "../../components/shortcuts/shortcuts.ts"
  );
  const ba = out(
    BeforeAfter({ id: "b", before: html`<i>1</i>`, after: html`<i>2</i>`, value: 33, attrs: { class: "own" } }),
  );
  check(
    /<div class="before-after before-after--horizontal before-after--at-35 own" id="b" data-before-after="">/.test(
      ba,
    ) &&
      /<input class="before-after__range" type="range" id="b-range" min="0" max="100" step="1" value="33" aria-label="Comparison" aria-valuetext="67% after" data-label-value="\{after\}% after">/
        .test(ba) &&
      !ba.includes("style=") && ba.includes('class="before-after__handle" aria-hidden="true"'),
    `BeforeAfter: root, step class, range with its words (${ba})`,
  );
  const v = out(BeforeAfter({ before: html``, after: html``, orientation: "vertical", ratio: "4x3", value: 140 }));
  check(
    v.includes("before-after--vertical before-after--4x3 before-after--at-100") && v.includes('value="100"') &&
      v.includes('aria-orientation="vertical"') && !v.includes(' id="'),
    `BeforeAfter vertical: clamped, ratio, orientation, no invented id (${v})`,
  );

  const days = [{ date: "2026-03-04", count: 12 }, { date: "2026-03-05", count: 1 }, { date: "2026-03-05", count: 2 }];
  const hm = out(
    ActivityHeatmap({
      id: "h",
      title: "Activity",
      days,
      end: "2026-03-07",
      weeks: 2,
      weekStart: "sunday",
      levels: [1, 3, 10],
    }),
  );
  const cells = hm.match(/<li class="heatmap__day [^"]*"[^>]*>/g) ?? [];
  check(
    cells.length === 14 && (hm.match(/tabindex="0"/g) ?? []).length === 1 &&
      /tabindex="0" data-date="2026-03-07"><span class="sr-only">No contributions on 7 March 2026</.test(hm) &&
      /heatmap__day--l4" tabindex="-1" data-date="2026-03-04"><span class="sr-only">12 contributions on 4 March 2026</
        .test(hm) &&
      /heatmap__day--l3" tabindex="-1" data-date="2026-03-05"><span class="sr-only">3 contributions on 5 March 2026</
        .test(hm) &&
      hm.includes('<span class="heatmap__summary">15 contributions</span>') &&
      hm.includes('aria-labelledby="h-title"') && hm.includes('id="h-detail" aria-hidden="true" data-heatmap-detail') &&
      (hm.match(/heatmap__swatch/g) ?? []).length === 4 && !hm.includes("style="),
    `ActivityHeatmap: 14 days from a Sunday, one Tab stop on the end, names, levels, summary, legend (${hm})`,
  );
  const mon = out(ActivityHeatmap({ id: "m", title: "x", days: [], end: "2026-03-07", weeks: 1 }));
  check(
    (mon.match(/<li /g) ?? []).length === 6 && !mon.includes("heatmap--sunday") &&
      mon.includes("<span>Mon</span><span>Tue</span>") && mon.includes("0 contributions"),
    `ActivityHeatmap: the week starts on Monday by default (${mon})`,
  );
  check(
    out(ActivityHeatmap({ id: "a", title: "x", days, end: "2026-03-07", weeks: 2 })) ===
      out(ActivityHeatmap({ id: "a", title: "x", days: [...days].reverse(), end: "2026-03-07", weeks: 2 })),
    "ActivityHeatmap: the order of days changes the markup",
  );

  check(
    JSON.stringify(parseShortcut("g b")) === '[[["g"],["b"]]]' &&
      JSON.stringify(parseShortcut("j / k")) === '[[["j"]],[["k"]]]' &&
      JSON.stringify(parseShortcut("/")) === '[[["/"]]]' &&
      JSON.stringify(parseShortcut("⌘+K")) === '[[["⌘","K"]]]' &&
      JSON.stringify(parseShortcut("Ctrl++")) === '[[["Ctrl","+"]]]',
    "parseShortcut: sequences, alternatives, chords, a lone / and a + key",
  );
  const sa = shortcutAttrs({ keys: "⌘+K / c", label: "Open", group: "Nav", activate: true });
  check(
    sa["data-shortcut"] === "⌘+K / c" && sa["data-shortcut-activate"] === "" &&
      sa["aria-keyshortcuts"] === "Meta+K c" &&
      shortcutAttrs({ keys: "g b", label: "x", activate: true })["aria-keyshortcuts"] === undefined &&
      shortcutAttrs({ keys: "c", label: "x" })["data-shortcut-activate"] === undefined,
    `shortcutAttrs: data attributes, aria-keyshortcuts only for single-step activating keys (${JSON.stringify(sa)})`,
  );
  const sk = out(ShortcutKeys({ keys: "g b / ⌘+K" }));
  check(
    sk ===
      '<span class="kbd shortcut-keys"><kbd class="kbd__key">g</kbd><span class="kbd__plus shortcut-keys__word">then</span><kbd class="kbd__key">b</kbd><span class="kbd__plus shortcut-keys__word">or</span><kbd class="kbd__key">⌘</kbd><span class="kbd__plus" aria-hidden="true">+</span><kbd class="kbd__key">K</kbd></span>',
    `ShortcutKeys: the Kbd markup with the joining words (${sk})`,
  );
  const sd = out(ShortcutsDialog());
  check(
    /<dialog class="modal shortcuts" data-shortcuts-dialog="" data-label-other="Other" id="shortcuts"/.test(sd) &&
      sd.includes("data-shortcuts-filter") && sd.includes('data-shortcut="?"') &&
      ["group", "row", "key", "plus", "then", "or"].every((t) =>
        new RegExp(`<template\\s+data-shortcuts-${t}>`).test(sd)
      ),
    `ShortcutsDialog: a kit Modal with the filter, its own ? entry and the row templates (${sd})`,
  );
  check(
    !out(ShortcutsDialog({ filter: false })).includes("data-shortcuts-filter"),
    "ShortcutsDialog({ filter: false }) kept the box",
  );
  const js = await readTextFile("components/shortcuts/shortcuts.js");
  check(
    js.includes("template[data-shortcuts-${name}]") &&
      js.includes("cloneNode(true)"),
    "shortcuts.js does not clone the dialog's templates",
  );
}

/* ------------------------------------- Otp result states, Select width */
{
  const { Otp } = await import("../../components/otp/otp.ts");
  const plain = out(Otp({ id: "o", name: "code" }));
  check(
    !plain.includes("data-otp-state") && plain.includes('data-label-bad="That code did not work. Try again."') &&
      /<span class="otp__done" aria-hidden="true"><svg/.test(plain) &&
      /<span class="sr-only" aria-live="polite" data-otp-live><\/span>/.test(plain),
    `Otp: the tick, the live region and the state words are in the markup, no state by default (${plain})`,
  );
  const bad = out(Otp({ id: "b", name: "code", state: "bad", error: "Expired" }));
  check(
    bad.includes('data-otp-state="bad"') &&
      /data-otp-live>That code did not work\. Try again\.<\/span>/.test(bad),
    `Otp({ state: "bad" }): the state and its words render (${bad})`,
  );
  const { Select } = await import("../../components/select/select.ts");
  const selOpts = [{ value: "a", label: "A" }];
  const fitted = render(Select({ id: "f", fit: true, options: selOpts }));
  const plainSel = render(Select({ id: "p", options: selOpts }));
  check(
    /class="select select--fit"/.test(fitted) && !plainSel.includes("select--fit"),
    `Select({ fit }) does not mark the root .select--fit (${fitted.slice(0, 200)})`,
  );
  const css = await readTextFile("components/select/select.css");
  check(
    /min-width: var\(--select-min-width, min\(12rem, 50vw\)\)/.test(css) && !/--select-min-width:\s*12rem/.test(css) &&
      /\.select--fit \{\s*min-width: 0;/.test(css),
    "Select: the 12rem floor must stay a knob ancestors can set, and .select--fit must drop it",
  );
}

/* --------------------- 0.38: pricing spotlight, resend, uptime, toast markup */
{
  const { PricingTable } = await import("../../components/pricing/pricing.ts");
  const { Resend } = await import("../../components/resend/resend.ts");
  const { Otp } = await import("../../components/otp/otp.ts");
  const { UptimeBar } = await import("../../components/uptime-bar/uptime-bar.ts");
  const { ToastTemplate } = await import("../../components/toast/toast.ts");
  const plan = (name: string, recommended = false) => ({
    name,
    price: "$9",
    features: [],
    action: html``,
    recommended,
  });
  const table = out(PricingTable({ plans: [plan("A"), plan("B", true)], toggle: { monthly: "M", yearly: "Y" } }));
  check(
    (table.match(/data-spotlight-item/g) ?? []).length === 2 && !/pricing__toggle[^>]*data-spotlight-item/.test(table),
    `PricingTable: every plan, and only the plans, is a spotlight item (${table})`,
  );

  const link = out(Resend({ label: "Send a new link", seconds: 20, href: "/again" }));
  check(
    /<a [^>]*href="\/again"/.test(link) && link.includes('data-resend-wait="20"') &&
      link.includes('data-label-wait="Send again in {s}s"') && /class="[^"]*\bresend\b/.test(link) &&
      link.includes("data-resend-label>Send a new link</span>"),
    `Resend({ href }): a link that waits 20 s (${link})`,
  );
  const post = out(Resend({ label: "Again", action: "/re", target: "#note", attrs: { class: "mine" } }));
  check(
    /type="submit"/.test(post) && post.includes('formaction="/re"') && post.includes('data-action="/re"') &&
      post.includes('data-method="post"') && post.includes('data-target="#note"') && post.includes("formnovalidate") &&
      /class="[^"]*\bresend\b[^"]*\bmine\b|class="[^"]*\bmine\b[^"]*\bresend\b/.test(post) && !post.includes("<form"),
    `Resend({ action }): a submit button for the surrounding form, never a form (${post})`,
  );
  const ready = out(Resend({ label: "x", waiting: false }));
  check(ready.includes('data-resend-start="false"'), "Resend({ waiting: false }) does not say so");
  const otp = out(Otp({ id: "o", name: "code", resend: { label: "New code", action: "/re" } }));
  check(/class="otp__resend"><[^>]*data-resend-wait="30"/.test(otp), `Otp({ resend }) renders no Resend row (${otp})`);

  const days = Array.from(
    { length: 9 },
    (_, i) => ({ label: `day ${i}`, tone: i === 4 ? "danger" as const : undefined }),
  );
  const up = out(UptimeBar({ id: "u", days, start: "9d", phoneStart: "4d", end: "now", idle: "Pick a day" }));
  check(
    (up.match(/class="uptime__day /g) ?? []).length === 9 && (up.match(/uptime__day--older/g) ?? []).length === 4 &&
      (up.match(/tabindex="0"/g) ?? []).length === 1 && /tabindex="0"[^>]*><span class="sr-only">day 8</.test(up) &&
      up.includes("uptime__day--danger uptime__day--incident") &&
      up.includes('aria-labelledby="u-name"') && up.includes("Uptime over the last 9 days") &&
      up.includes("Uptime over the last 5 days") &&
      up.includes('id="u-detail" aria-hidden="true" data-uptime-detail>Pick a day</p>') &&
      up.includes("uptime__start--phone"),
    `UptimeBar: 9 bars, the older 4 phone-hidden, one Tab stop on the newest, an incident, the detail slot (${up})`,
  );
  const tipped = out(UptimeBar({ id: "t", days, detail: "tip" }));
  check(
    !tipped.includes("data-uptime-detail") && (tipped.match(/data-tip="day/g) ?? []).length === 9,
    'UptimeBar({ detail: "tip" }) does not put the text in tooltips',
  );

  const tpl = out(
    ToastTemplate({ id: "t1", tone: "success", on: "copy:done app:saved", from: "#x", body: "Copied" }),
  );
  check(
    /<template id="t1" data-toast-on="copy:done app:saved" data-toast-from="#x">/.test(tpl) &&
      tpl.includes("data-toast-text>Copied</span>") && tpl.includes("data-toast-meta></span>") &&
      tpl.includes('data-toast-autodismiss="5000"'),
    `ToastTemplate: an event-driven template with text and meta slots (${tpl})`,
  );
}

/* ------------------------------ round 4: pull to refresh, card stack */
{
  const { PullRefresh, PullRefreshButton } = await import("../../components/pull-refresh/pull-refresh.ts");
  const { CardStack } = await import("../../components/card-stack/card-stack.ts");

  const pr = out(PullRefresh({
    id: "p",
    title: "Inbox",
    action: "/inbox/list",
    content: html`
      <ul>
        <li>a</li>
      </ul>
    `,
  }));
  check(
    /class="pull-refresh pull-refresh--md"/.test(pr) && pr.includes('data-pull-refresh-action="/inbox/list"') &&
      pr.includes('data-pull-refresh-state="idle"') && pr.includes('id="p-content"') &&
      /<a [^>]*data-pull-refresh-button[^>]*href="\/inbox\/list"/.test(pr) && !pr.includes("js-only") &&
      /class="pull-refresh__viewport" tabindex="0" role="region" aria-label="Inbox"/.test(pr) &&
      /class="pull-refresh__cue" aria-hidden="true"/.test(pr) &&
      !pr.includes('role="status"') &&
      !pr.includes("style=") && !pr.includes("data-action"),
    `PullRefresh({ action }): a scroll region, a Refresh link to the route, a hidden cue, no status region of its own (${pr})`,
  );
  const ev = out(PullRefresh({ content: html`x` }));
  check(
    /<button [^>]*class="[^"]*js-only[^"]*"[^>]*data-pull-refresh-button/.test(ev) && !ev.includes(' id="') &&
      ev.includes('aria-label="Refreshable content"'),
    `PullRefresh without an action: a JS-only Refresh button, no invented ids (${ev})`,
  );
  const page = out(
    PullRefresh({ id: "f", scroll: "page", button: false, target: "#feed", threshold: 10, content: html`x` }),
  );
  check(
    page.includes("pull-refresh--page") && page.includes('data-pull-refresh-scroll="page"') &&
      !page.includes("tabindex") && !page.includes("pull-refresh__head") && page.includes('data-target="#feed"') &&
      page.includes('data-pull-refresh-threshold="24"'),
    `PullRefresh({ scroll: "page", button: false }): no scroll box, no head, the floor on the threshold (${page})`,
  );
  const ext = out(PullRefreshButton({ for: "f", attrs: { class: "mine" } }));
  check(
    ext.includes('data-pull-refresh-for="#f"') && !ext.includes("data-pull-refresh-button") &&
      doubledAttributes(ext, "class").length === 0 && /class="[^"]*\bmine\b/.test(ext),
    `PullRefreshButton: names its region, merges its class (${ext})`,
  );

  const cards = [{ id: "a", label: "Alpha", content: html`<h4>Alpha</h4>` }, { id: "b", content: html`<h4>Beta</h4>` }];
  const cs = out(CardStack({ id: "s", label: "Review", cards, action: "/review", csrfToken: "t" }));
  const forms = cs.match(/<form\b[^>]*>/g) ?? [];
  check(
    forms.length === 2 &&
      forms.every((f) =>
        f.includes('method="post"') && f.includes('action="/review"') && f.includes('data-action="/review"') &&
        f.includes('data-target="#s-result"')
      ) &&
      (cs.match(/<input type="hidden" name="_csrf" value="t">/g) ?? []).length === 2 &&
      cs.includes('<input type="hidden" name="card" value="a">') &&
      (cs.match(/type="submit"[^>]*name="choice" value="keep"/g) ?? []).length === 2 &&
      (cs.match(/data-card-stack-choice="skip"/g) ?? []).length === 2 && cs.includes('id="s-card-a"') &&
      cs.includes('data-card-stack-label="Alpha"') && cs.includes('id="s-result" aria-live="polite"') &&
      cs.includes('id="s-position">Card 1 of 2</p>') && cs.includes('class="card-stack__done" hidden=""') &&
      !cs.includes("style="),
    `CardStack({ action }): one POST form per card (card, choice, CSRF), a result line, the place (${cs})`,
  );
  // Never a form inside a form: each card's form closes before the next card opens.
  check(
    !/<form\b(?:(?!<\/form>)[\s\S])*<form\b/.test(cs),
    `CardStack: a form opens inside another (${cs})`,
  );
  const plain = out(CardStack({ id: "e", label: "Triage", cards }));
  check(
    !plain.includes("<form") && /class="card-stack__choices js-only"/.test(plain) &&
      !plain.includes('type="submit"') && !plain.includes("e-result"),
    `CardStack without an action: plain JS-only buttons, no form, no result line (${plain})`,
  );
  const done = out(CardStack({ id: "d", label: "x", cards: [], reset: html`<a href="/again">Again</a>` }));
  check(
    done.includes("card-stack--done") && !/card-stack__done"[^>]*hidden/.test(done) &&
      done.includes('<a href="/again">Again</a>') && done.includes('id="d-position">All done</p>'),
    `CardStack with no cards: the end state, shown, with its reset slot (${done})`,
  );
  const target = out(CardStack({ id: "t", label: "x", cards, action: "/r", target: "#tally", swap: "outer" }));
  check(
    target.includes('data-target="#tally"') && target.includes('data-swap="outer"') && !target.includes("t-result"),
    `CardStack({ target, swap }): the forms aim at the caller's region (${target})`,
  );
}

/* ------------- round 4 effects: clip tabs / segmented, shimmer, beam, dock, clip reveal */
{
  const { Segmented } = await import("../../components/segmented/segmented.ts");
  const { Reveal, RevealGroup } = await import("../../components/reveal/reveal.ts");
  const { effectAttrs } = await import("../../components/effects/effects.ts");
  const fnv = (text: string) => {
    let h = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
    return h.toString(16);
  };
  const items = [
    { id: "a", label: "A", content: html`<p>a</p>` },
    { id: "b", label: "B", content: html`<p>b</p>`, disabled: true },
  ];
  const tabs = (extra: Record<string, unknown> = {}) =>
    out(
      html`${Tabs({ id: "t", items, ariaLabel: "x", ...extra })}${
        Tabs({ items, variant: "pills", orientation: "vertical", active: "a", ...extra })
      }${
        TabLinks({
          items: [{ label: "A", href: "/a", active: true, count: 3 }],
          variant: "pills",
          orientation: "vertical",
          ...extra,
        })
      }`,
    );
  const seg = (extra: Record<string, unknown> = {}) =>
    out(Segmented({
      id: "s",
      name: "s",
      value: "a",
      size: "sm",
      block: true,
      ariaLabel: "S",
      options: [{ value: "a", label: "A", count: 2, alert: true }, { value: "b", label: "B", disabled: true }],
      ...extra,
    }));
  const reveals = out(
    html`${
      (["fade", "rise", "scale", "blur"] as const).map((effect) =>
        Reveal({ content: html`x`, effect, delay: "2", hide: true, once: false, from: "left" })
      )
    }${RevealGroup({ items: [html`a`], effect: "fade", tag: "ul" })}`,
  );
  const fx = JSON.stringify(
    effectAttrs({
      ripple: true,
      magnetic: 0.2,
      tilt: true,
      spotlight: true,
      burst: "click",
      focusGlide: true,
      morph: "m",
    }),
  );
  // Without the new options every one renders what it always did, to the
  // byte (FNV-1a of the render, taken against 0.38.0's templates; change
  // the constants only with a deliberate change to that markup).
  const fresh = { tabs: fnv(tabs()), seg: fnv(seg()), reveals: fnv(reveals), fx: fnv(fx) };
  check(
    fresh.tabs === "db2a9413" && fresh.seg === "feca8830" && fresh.reveals === "d2a34cb5" && fresh.fx === "fa249c06",
    `Tabs / Segmented / Reveal / effectAttrs without the round-4 options changed their markup (${
      JSON.stringify(fresh)
    })`,
  );
  check(tabs({ indicator: "glide" }) === tabs(), 'Tabs({ indicator: "glide" }) is not the default');
  check(seg({ indicator: "glide" }) === seg(), 'Segmented({ indicator: "glide" }) is not the default');
  const clipTabs = tabs({ indicator: "clip" });
  check(
    (clipTabs.match(/class="tabs[^"]*\btabs--clip\b/g) ?? []).length === 3 && !clipTabs.includes("tabs__clip"),
    `Tabs / TabLinks({ indicator: "clip" }): a class on the root and no copy in the markup (the script clones it) (${clipTabs})`,
  );
  const clipSeg = seg({ indicator: "clip" });
  check(
    /class="segmented [^"]*segmented--clip"/.test(clipSeg) && !clipSeg.includes("segmented__clip") &&
      clipSeg.replace(" segmented--clip", "") === seg(),
    `Segmented({ indicator: "clip" }) adds more than its class (${clipSeg})`,
  );

  const clip = (from?: "bottom" | "top" | "left" | "right" | "center") =>
    out(Reveal({ content: html`<img src="a.jpg" alt="">`, effect: "clip", from }));
  check(
    clip().includes('data-reveal="clip"') && !clip().includes("data-reveal-from") &&
      !clip("bottom").includes("data-reveal-from") && clip("center").includes('data-reveal-from="center"'),
    `Reveal({ effect: "clip" }): bottom is the unmarked default, other edges are named (${clip("center")})`,
  );
  const group = out(RevealGroup({ items: [html`a`, html`b`], effect: "clip", from: "right" }));
  check(
    (group.match(/data-reveal="clip" data-reveal-from="right"/g) ?? []).length === 2,
    `RevealGroup({ effect: "clip", from }) does not pass the edge to each item (${group})`,
  );

  const attrs = effectAttrs({ shimmer: true, beam: true, dock: true });
  check(
    attrs["data-shimmer"] === "" && attrs["data-beam"] === "" && attrs["data-dock"] === "",
    `effectAttrs({ shimmer, beam, dock }) (${JSON.stringify(attrs)})`,
  );
  const tuned = effectAttrs({ shimmer: "busy", beam: { speed: "fast" }, dock: 1.5 });
  const calm = effectAttrs({ beam: { speed: "calm" } });
  check(
    tuned["data-shimmer"] === "busy" && tuned["data-beam"] === "fast" && tuned["data-dock"] === "1.5" &&
      calm["data-beam"] === "",
    `effectAttrs: shimmer "busy", beam speed, dock scale (${JSON.stringify({ tuned, calm })})`,
  );
  const off = effectAttrs({ shimmer: false, beam: false, dock: false });
  check(
    off["data-shimmer"] === undefined && off["data-beam"] === undefined && off["data-dock"] === undefined,
    "effectAttrs: a false shimmer / beam / dock still adds an attribute",
  );

  // The clip copy is cloned from the real items by one shared helper.
  const clipJs = await readTextFile("shared/js/clip.js");
  const tabsJs = await readTextFile("components/tabs/tabs.js");
  const segJs = await readTextFile("components/segmented/segmented.js");
  check(
    /globalThis\.uiClip = \{ sync, place, instant \}/.test(clipJs) && tabsJs.includes("uiClip.sync") &&
      segJs.includes("uiClip.sync") && !/createElement\("span"\)/.test(tabsJs + segJs),
    "Tabs and Segmented must build the clip copy through shared/js/clip.js",
  );
}

/* ----------------------- LogoCloud: rel, referrerPolicy, grayscale tone */
{
  const { LogoCloud } = await import("../../components/logo-cloud/logo-cloud.ts");
  const logo = (alt: string, extra: Record<string, string> = {}) => ({
    alt,
    src: `/${alt}.svg`,
    width: 100,
    height: 40,
    href: `/${alt}`,
    ...extra,
  });
  const cloud = out(LogoCloud({
    ariaLabel: "Press",
    rel: "nofollow",
    referrerPolicy: "no-referrer",
    tone: "grayscale",
    logos: [logo("a"), logo("b", { rel: "sponsored", referrerPolicy: "origin" })],
  }));
  check(
    /<a class="logo-cloud__link" href="\/a"\s+rel="nofollow">/.test(cloud) &&
      /<a class="logo-cloud__link" href="\/b"\s+rel="sponsored">/.test(cloud) &&
      /src="\/a\.svg"[^>]*referrerpolicy="no-referrer"/.test(cloud) &&
      /src="\/b\.svg"[^>]*referrerpolicy="origin"/.test(cloud) && cloud.includes("logo-cloud--grayscale"),
    `LogoCloud: rel / referrerPolicy (cloud default, logo wins) or the grayscale tone did not render (${cloud})`,
  );
  const plainCloud = out(LogoCloud({ ariaLabel: "Press", logos: [logo("a")] }));
  check(
    !/\srel=|referrerpolicy=|logo-cloud--grayscale/.test(plainCloud),
    `LogoCloud: rel, referrerpolicy or the grayscale class rendered when not asked for (${plainCloud})`,
  );
}

/* ----------------------------------------------------- one class per tag */
{
  const sw = out(Switch({ label: "x", attrs: { class: "own" } }));
  check(doubledAttributes(sw, "class").length === 0, `Switch writes two class attributes (${sw})`);
  check(sw.includes('class="switch__input own"'), `Switch does not merge attrs.class (${sw})`);
}

/* ------------------------------------------------------- stray text / ids */
{
  const footer = out(SiteFooter({ columns: [], social: [] }));
  check(!/>\s*0\s*</.test(footer), `SiteFooter prints the length of an empty social list (${footer.slice(-160)})`);

  const box = out(Lightbox({
    id: "lb",
    items: [{ src: "a.jpg", alt: "", caption: html`<strong>Figure 1.</strong> Dawn` }, {
      src: "b.jpg",
      alt: "",
      caption: "Plain",
    }],
  }));
  check(!box.includes("[object Object]"), "Lightbox: an Html caption is serialised as [object Object]");
  check(
    box.includes("captionHtml") && box.includes("&lt;strong&gt;"),
    "Lightbox: an Html caption does not travel as markup",
  );

  const bare = out(FormField({ label: "Name", help: "Help", control: html`<input>` }));
  check(
    !bare.includes('for=""') && !bare.includes('id="-'),
    `FormField without an id writes empty references (${bare})`,
  );
  const failed = out(FormField({ label: "Name", error: "Required", control: html`<input>` }));
  check(!failed.includes('id="-error"'), `FormField without an id writes id="-error" (${failed})`);

  const two = out(html`${Input({ type: "search" })}${Input({ type: "search" })}`);
  check(!two.includes('id="search"'), "Input type=search invents a shared id when it has none");
  const named = out(Input({ type: "search", name: "q" }));
  check(
    named.includes('id="q"') && named.includes('aria-controls="q"'),
    `Input type=search: a name still gives the id (${named})`,
  );

  const item = (label: string) => ({ label, items: [{ label: `${label} child`, href: "#" }] });
  const sidebar = out(
    Sidebar({ sections: [{ label: "One", items: [item("A")] }, { label: "Two", items: [item("B")] }] }),
  );
  const ids = [...sidebar.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  const repeated = ids.filter((id, i) => ids.indexOf(id) !== i);
  check(repeated.length === 0, `Sidebar without an id repeats ids across sections (${repeated.join(", ")})`);
}

/* ------------- motion round 3: odometer, fanout, swipe actions, marks, depth */
{
  const { RollingNumber } = await import("../../components/rolling-number/rolling-number.ts");
  const { Avatar, AvatarGroup } = await import("../../components/avatar/avatar.ts");
  const { effectAttrs, SwipeRow } = await import("../../components/effects/effects.ts");
  const { StatusMark } = await import("../../components/status-mark/status-mark.ts");
  const { Carousel } = await import("../../components/carousel/carousel.ts");
  const { sortableAttrs, SortableList } = await import("../../components/sortable/sortable.ts");

  const odo = out(RollingNumber({ value: 5, effect: "odometer" }));
  check(
    odo.includes('class="rolling-number rolling-number--odometer"') && odo.includes('data-rolling-effect="odometer"'),
    `RollingNumber({ effect: "odometer" }) (${odo})`,
  );
  check(
    !out(RollingNumber({ value: 5 })).includes("data-rolling-effect"),
    "RollingNumber: an effect attribute by default",
  );

  const plain = out(AvatarGroup({ avatars: [Avatar({ initials: "A" })] }));
  check(/^<div\s+class="avatar-group">/.test(plain), `AvatarGroup: plain markup changed (${plain})`);
  const fan = out(
    AvatarGroup({ fanout: true, names: ["Ada", ""], avatars: [Avatar({ initials: "A" }), Avatar({ initials: "+1" })] }),
  );
  check(
    fan.includes("avatar-group--fanout avatar-group--named") && fan.includes('role="group"') &&
      fan.includes('aria-label="Ada"') && fan.includes('tabindex="0"') && fan.includes("data-avatar-fanout") &&
      (fan.match(/avatar-group__item/g) ?? []).length === 2 && (fan.match(/avatar-group__name/g) ?? []).length === 1,
    `AvatarGroup({ fanout, names }) (${fan})`,
  );

  const fx = effectAttrs({ decode: "hover", fold: "#row" });
  check(
    fx["data-decode"] === "hover" && fx["data-fold"] === "#row",
    `effectAttrs({ decode, fold }) (${JSON.stringify(fx)})`,
  );
  const fx2 = effectAttrs({ decode: true, fold: true });
  check(fx2["data-decode"] === "" && fx2["data-fold"] === "", `effectAttrs({ decode: true, fold: true })`);

  const row = out(SwipeRow({
    id: "r1",
    content: html`x`,
    fullSwipe: true,
    csrfToken: "tok",
    actions: {
      start: [{ label: "Pin", tone: "accent" }],
      end: [{ label: "Open", href: "/o" }, { label: "Delete", tone: "danger", post: "/d", fields: { id: "7" } }],
    },
  }));
  check(
    row.includes("swipe-row swipe-row--actions") && row.includes("data-swipe-actions") &&
      row.includes("data-swipe-full") && row.includes("data-swipe-open") &&
      !row.includes("data-swipe-dismiss") && !row.includes("swipe-row__under") &&
      /data-swipe-actions-side="start"[\s\S]*data-swipe-act[\s\S]*Pin/.test(row) &&
      /<a\s+class="swipe-row__action swipe-row__action--neutral" href="\/o">/.test(row) &&
      /<form method="post" class="swipe-row__form"[^>]*action="\/d"[^>]*data-action="\/d"[^>]*data-target="#r1"[^>]*data-swap="outer"/
        .test(row) &&
      row.includes('name="id" value="7"') && row.includes('value="tok"'),
    `SwipeRow({ actions }) (${row})`,
  );
  check(
    (row.match(/<form/g) ?? []).length === 1,
    `SwipeRow({ actions }): one form per posting action, none around the row (${row})`,
  );

  for (const tone of ["success", "danger", "warning"] as const) {
    const mark = out(StatusMark({ tone }));
    check(
      mark.includes(`status-mark--${tone}`) && mark.includes("data-status-mark") && mark.includes('role="img"') &&
        (mark.match(/pathLength="1"/g) ?? []).length === (tone === "success" ? 2 : 3),
      `StatusMark({ tone: "${tone}" }) (${mark})`,
    );
  }
  const strokes = (mark: string) => mark.match(/ d="[^"]*"/g)?.join();
  const alertMark = out(StatusMark({ tone: "danger", glyph: "alert" }));
  check(
    alertMark.includes("status-mark--danger") && strokes(alertMark) === strokes(out(StatusMark({ tone: "warning" }))) &&
      out(StatusMark({ tone: "danger", glyph: "cross" })) === out(StatusMark({ tone: "danger" })) &&
      out(StatusMark({ tone: "success", glyph: "alert" })) === out(StatusMark({ tone: "success" })),
    `StatusMark({ glyph }): the danger mark alone takes it (${alertMark})`,
  );
  const still = out(StatusMark({ tone: "success", draw: false, caption: "Sent" }));
  check(
    !still.includes("data-status-mark") && still.includes('<span class="status-mark__caption">Sent</span>'),
    `StatusMark({ draw: false, caption }) (${still})`,
  );

  const depth = out(Carousel({ ariaLabel: "x", items: [html`a`], effect: "depth" }));
  check(depth.includes("carousel--depth"), `Carousel({ effect: "depth" }) (${depth.slice(0, 120)})`);
  check(!out(Carousel({ ariaLabel: "x", items: [html`a`] })).includes("carousel--depth"), "Carousel: depth by default");
  const flow = out(Carousel({ ariaLabel: "x", items: [html`a`], effect: "coverflow" }));
  check(
    flow.includes("carousel--depth") && flow.includes("carousel--coverflow carousel--coverflow-tilt") &&
      !depth.includes("carousel--coverflow") &&
      out(Carousel({ ariaLabel: "x", items: [html`a`], effect: "coverflow", coverflow: "side" })).includes(
        "carousel--coverflow-side",
      ),
    `Carousel({ effect: "coverflow" }) rides on the depth layout (${flow.slice(0, 160)})`,
  );

  check(sortableAttrs({ lift: true })["data-sortable-lift"] === "", "sortableAttrs({ lift })");
  check(
    out(SortableList({ id: "s", items: [{ id: "a", label: "A" }], lift: true })).includes("data-sortable-lift"),
    "SortableList({ lift })",
  );
}

/* ------------------------------------------------- no form inside a form */
{
  type Row = { id: string; name: string };
  const table = out(DataTable<Row>({
    id: "t",
    columns: [{ key: "name", label: "Name", render: (r) => r.name }],
    rows: [{ id: "1", name: "One" }, { id: "2", name: "Two" }],
    rowKey: (r) => r.id,
    selectable: true,
    bulkAction: "/bulk",
    csrfToken: "tok",
    bulkActions: Button({ label: "Delete", type: "submit", attrs: { name: "op", value: "delete" } }),
    rowActions: (r) =>
      RowActions({
        id: `row-${r.id}`,
        ariaLabel: `Actions for ${r.name}`,
        csrfToken: "tok",
        items: [{ label: "Lock", post: `/rows/${r.id}/lock`, fields: { op: "lock" } }],
      }),
  }));
  check(nestedForms(table) === 0, `DataTable nests ${nestedForms(table)} row-action form(s) inside its bulk form`);
  check(
    count(table, 'form="t-bulk"') === 2,
    "DataTable: each row checkbox must join the bulk form by its form attribute",
  );
  check(
    /<form[^>]*id="t-bulk"[^>]*>\s*<input type="hidden" name="_csrf" value="tok">/.test(table),
    "DataTable: the bulk form has no CSRF field",
  );
  check(
    count(table, /<form class="data-table__row-action-form"/g) === 2,
    "DataTable: a posting row action lost its form",
  );

  const upload = out(Form({
    id: "f",
    action: "/upload",
    content: html`${Dropzone({ id: "dz", name: "files", files: [{ name: "a.pdf", removeHref: "/files/a/remove" }] })}`,
  }));
  check(nestedForms(upload) === 0, "Dropzone nests a remove form inside the upload form");
  check(
    /<button type="submit" class="dropzone__remove"[^>]*formaction="\/files\/a\/remove"[^>]*formnovalidate/.test(
      upload,
    ) &&
      upload.includes('data-method="post"') && upload.includes('formenctype="application/x-www-form-urlencoded"'),
    `Dropzone: Remove is not a POST submit button of the surrounding form (${upload.slice(-420)})`,
  );
}

/* ------------------------------------ creatable Combobox and tag fields */
{
  const cities = [{ value: "accra", label: "Accra" }, { value: "athens", label: "Athens", disabled: true }];
  // The formatter reflows templates: read the markup with its whitespace
  // collapsed (one space inside a tag, none between tags).
  const out = (markup: Html) => render(markup).replace(/\s+/g, " ").replace(/ >/g, ">").replace(/> </g, "><").trim();
  const tag = (markup: string, pattern: RegExp) => markup.match(pattern)?.[0] ?? "";
  const entry = (markup: string) => tag(markup, /<input class="combobox__input"[^>]*>/);

  // Untouched unless asked: the text box of a plain Combobox is never
  // submitted, its value input is live, and nothing of the new parts shows.
  const plain = out(Combobox({ id: "c", name: "city", options: cities, value: "accra" }));
  check(
    !/\sname=/.test(entry(plain)) &&
      plain.includes('<input type="hidden" name="city" value="accra" data-combobox-value>') &&
      !plain.includes("data-combobox-creatable") && !plain.includes("<template") && !plain.includes("city-new"),
    `Combobox: a plain single field changed (${plain.slice(0, 400)})`,
  );
  check(!plain.includes("data-combobox-status"), "Combobox: a single field carries the token status region");

  // Creatable, as markup: the text box posts for itself (<name>-new) and
  // the value inputs wait, disabled, for the script — so a page without it
  // sends the text and nothing stale.
  const single = out(Combobox({ id: "c", name: "city", options: cities, creatable: true, required: true }));
  check(
    entry(single).includes('name="city-new"') && /\srequired(=""|[\s>])/.test(entry(single)),
    `Combobox creatable: the text box must post as <name>-new and carry required (${entry(single)})`,
  );
  check(
    /<input type="hidden" name="city" value="" data-combobox-value disabled="">/.test(single) &&
      /<input type="hidden" name="city-new" value="" data-combobox-new disabled>/.test(single),
    "Combobox creatable: the value inputs must start disabled",
  );
  check(
    single.includes("data-combobox-creatable") &&
      /<template data-combobox-create-template><div[^>]*role="option"[^>]*data-combobox-create/.test(single),
    "Combobox creatable: no create-row template for the script to clone",
  );
  // A value no option holds was created: shown as typed, posted as new.
  const made = out(Combobox({ id: "c", name: "city", options: cities, creatable: true, value: "Zanzibar" }));
  check(
    entry(made).includes('value="Zanzibar"') && made.includes('name="city" value="Zanzibar" data-combobox-value') &&
      made.includes('name="city-new" value="Zanzibar" data-combobox-new'),
    `Combobox creatable: a created value is not rendered as one (${made.slice(0, 500)})`,
  );
  const tokens = out(
    Combobox({
      id: "c",
      name: "stops",
      options: cities,
      multi: true,
      creatable: true,
      value: ["accra", "Zanzibar"],
    }),
  );
  check(
    count(live(tokens), 'name="stops-new"') === 2 &&
      tokens.includes('<input type="hidden" name="stops-new" value="Zanzibar" data-combobox-new>') &&
      !tokens.includes('name="stops-new" value="accra"') && !/\srequired/.test(entry(tokens)),
    `Combobox creatable multi: only a created token has a <name>-new twin (${tokens.slice(0, 700)})`,
  );
  check(
    tokens.includes('id="c-selected" data-combobox-selected>2 selected: Accra, Zanzibar.</span>') &&
      entry(tokens).includes('aria-describedby="c-selected"'),
    "Combobox multi: the input is not described by its tokens",
  );

  // The row a server-rendered search offers: for text that is no option's
  // label and no pick, compared trimmed and without case; never when disabled.
  // (What comes before the <template> is the list as rendered; the template holds the row to clone.)
  const listOf = (props: Partial<Parameters<typeof Combobox>[0]>) =>
    out(Combobox({ id: "c", name: "city", options: cities, creatable: true, open: true, ...props })).split(
      "<template",
    )[0];
  const offered = (props: Partial<Parameters<typeof Combobox>[0]>) => listOf(props).includes("data-combobox-create");
  check(
    offered({ query: "Lagos" }) && listOf({ query: " Lagos " }).includes('data-combobox-create data-value="Lagos"'),
    "Combobox creatable: a new text is not offered (trimmed)",
  );
  check(!offered({ query: "  ACCRA " }), "Combobox creatable: an option's own label is offered as new");
  check(!offered({ query: "athens" }), "Combobox creatable: a disabled option's label is offered as new");
  check(
    !offered({ query: "zanzibar", multi: true, value: ["Zanzibar"] }),
    "Combobox creatable: text that is a token already is offered again",
  );
  check(!offered({ query: "Lagos", disabled: true }), "Combobox creatable: a disabled field offers to create");
  check(!offered({ query: "   " }), "Combobox creatable: blank text is offered");
  check(
    !out(Combobox({ id: "c", name: "city", options: cities, open: true, query: "Lagos" })).includes(
      "data-combobox-create",
    ),
    "Combobox: a field that is not creatable offers to create",
  );

  // The fragment a route returns: the row is an option, after the options,
  // instead of "No matches."; the text is data and stays escaped.
  const list = out(
    ComboboxList({ id: "c", query: "Zan", options: [], create: " Zan ", labels: { create: 'New city "{value}"' } }),
  );
  check(
    /<div class="combobox__option combobox__option--create" role="option" id="c-opt-create" aria-selected="false" data-combobox-create data-value="Zan" data-label-create="New city &quot;{value}&quot;">/
      .test(list) && list.includes("New city &quot;Zan&quot;</span>") && !list.includes("combobox__empty"),
    `ComboboxList({ create }): the row is not a labelled option (${list})`,
  );
  const afterOptions = out(ComboboxList({ id: "c", options: cities, create: "Lagos" }));
  check(
    afterOptions.indexOf("data-combobox-create") > afterOptions.lastIndexOf('data-value="athens"') &&
      afterOptions.includes("Create &quot;Lagos&quot;") && afterOptions.includes("2 matches"),
    "ComboboxList({ create }): the row must come after the options and stay out of the count",
  );
  check(
    !out(ComboboxList({ id: "c", options: [], create: "  " })).includes("data-combobox-create") &&
      out(ComboboxList({ id: "c", options: [] })).includes("combobox__empty"),
    "ComboboxList: blank `create` renders a row, or the empty note is gone without one",
  );
  const hostile = out(ComboboxList({ id: "c", options: [], create: '"><img src=x onerror=alert(1)>' }));
  check(!hostile.includes("<img"), `ComboboxList({ create }): the text is not escaped (${hostile})`);

  // The root: a caller's attributes survive, one class attribute, own values win.
  const own = out(Combobox({
    id: "c",
    name: "stops",
    options: cities,
    multi: true,
    attrs: { class: "wide", "data-screen": "trip", "data-combobox-name": "theirs" },
  }));
  const root = tag(own, /<div class="combobox[^>]*>/);
  check(
    root.startsWith('<div class="combobox combobox--multi wide"') && root.includes('data-screen="trip"') &&
      root.includes('data-combobox-name="stops"') && !root.includes("theirs") && root.endsWith(" data-combobox>") &&
      doubledAttributes(own, "class").length === 0,
    `Combobox: attrs are not merged into the root (${root})`,
  );

  // Disabled: nothing typed, removed or posted. An error: the slot form.js
  // reports into, named by the input, with the help text standing aside.
  const off = out(
    Combobox({
      id: "c",
      name: "stops",
      options: cities,
      multi: true,
      creatable: true,
      disabled: true,
      value: ["accra", "Zanzibar"],
    }),
  );
  check(
    /\sdisabled=""/.test(entry(off)) && count(live(off), /<input type="hidden"[^>]*disabled=""/g) === 3 &&
      count(live(off), /<button type="button" class="chip__remove combobox__token-remove"[^>]*disabled=""/g) === 2 &&
      tag(off, /<div class="combobox[^>]*>/).includes("combobox--disabled"),
    `Combobox disabled: something can still be posted or removed (${off.slice(0, 600)})`,
  );
  const failed = out(Combobox({ id: "c", name: "city", options: cities, error: "Pick another.", hint: "Any city." }));
  check(
    failed.includes('<p class="form-field__error" id="c-error" role="alert">Pick another.</p>') &&
      entry(failed).includes('aria-invalid="true"') && entry(failed).includes('aria-describedby="c-error"') &&
      /<span class="form-field__help" id="c-hint" hidden="">Any city\.<\/span>/.test(failed) &&
      tag(failed, /<div class="combobox[^>]*>/).includes("combobox--invalid"),
    `Combobox error: not rendered as the field's error (${failed.slice(-300)})`,
  );

  // A tag field (Combobox tags), as markup: one text box, named for the field, holding the
  // list — trimmed, de-duplicated — and nothing a no-script page cannot use.
  const tags = out(
    Combobox({
      multi: true,
      creatable: true,
      tags: true,
      options: [],
      id: "t",
      name: "tags",
      label: "Tags",
      value: [" design ", "ops", "Design", ""],
      required: true,
    }),
  );
  check(
    count(live(tags), "<input") === 1 && entry(tags).includes('name="tags"') &&
      entry(tags).includes('value="design, ops"') &&
      /\srequired=""/.test(entry(tags)) && entry(tags).includes('data-combobox-required="Add at least one tag."') &&
      !live(tags).includes("combobox__token") && !entry(tags).includes("role=") && !tags.includes("combobox__list") &&
      !tags.includes("data-combobox-create-template"),
    `Combobox tags: the markup is not one named text box holding the list (${tags})`,
  );
  check(
    tags.includes("data-tag-input") && tags.includes('data-tag-separators="[&quot;,&quot;]"') &&
      !/data-tag-(max|max-length|pattern)=/.test(tags) && !/data-msg-/.test(tags) &&
      !/data-label-(remove|added)=/.test(tags) &&
      tags.includes('data-label-selected="{count} added: {list}."'),
    `Combobox tags: rules or labels nobody set are rendered (${tag(tags, /<div class="combobox[^>]*>/)})`,
  );
  const ruled = out(Combobox({
    multi: true,
    creatable: true,
    tags: { separators: [" ", ""], max: 3, maxLength: 8, pattern: "[a-z]+", addOnBlur: false },
    options: [],

    id: "t",
    name: "tags",
    ariaLabel: "Tags",
    value: ["a", "b"],
    labels: { remove: "Drop {label}", max: "Three is plenty." },
  }));
  check(
    entry(ruled).includes('value="a b"') && ruled.includes('data-tag-separators="[&quot; &quot;]"') &&
      ruled.includes('data-tag-max="3"') && ruled.includes('data-tag-max-length="8"') &&
      ruled.includes('data-tag-pattern="[a-z]+"') && ruled.includes('data-tag-blur="false"') &&
      entry(ruled).includes('data-msg-max="Three is plenty."') && entry(ruled).includes("data-msg-max-length=") &&
      entry(ruled).includes("data-msg-pattern=") && ruled.includes('data-label-remove="Drop {label}"') &&
      entry(ruled).includes('aria-label="Tags"') && !/maxlength=|\spattern=/.test(entry(ruled)),
    `Combobox tags: separators, rules or labels do not reach the markup (${ruled})`,
  );
  check(
    out(Combobox({ multi: true, creatable: true, tags: { separators: [] }, options: [], id: "t", name: "tags" }))
      .includes('data-tag-separators="[&quot;,&quot;]"'),
    "Combobox tags: no separator at all must fall back to the comma",
  );
  // With suggestions it is a combobox: a listbox, the picked ones ticked,
  // and the row to clone.
  const suggest = out(
    Combobox({
      multi: true,
      creatable: true,
      tags: true,
      id: "t",
      name: "tags",
      label: "Tags",
      value: ["deno"],
      options: ["deno", "node"].map((tag) => ({ value: tag, label: tag })),
    }),
  );
  check(
    entry(suggest).includes('role="combobox"') && entry(suggest).includes('aria-controls="t-list"') &&
      entry(suggest).includes('data-combobox-open-on="type"') &&
      /<div class="combobox__list" id="t-list" role="listbox" aria-multiselectable="true" aria-labelledby="t-label" hidden>/
        .test(suggest) &&
      /aria-selected="true"[^>]*data-value="deno"/.test(suggest) && suggest.includes("data-combobox-hide-selected") &&
      suggest.includes("<template data-combobox-create-template>") &&
      suggest.includes('data-label-create="Add &quot;{value}&quot;"'),
    `Combobox tags, with options: not a creatable multi combobox (${suggest.slice(0, 900)})`,
  );
  check(
    nestedForms(out(Form({ id: "f", content: html`${suggest}` }))) === 0 && !suggest.includes("<form"),
    "Combobox tags renders a form",
  );

  // What the server reads. Tags: one field per token, or one field with the list.
  const same = (got: unknown, want: unknown, what: string) =>
    check(
      JSON.stringify(got) === JSON.stringify(want),
      `${what}: ${JSON.stringify(got)} (expected ${JSON.stringify(want)})`,
    );
  same(tagsFrom({ tags: ["design", " ops ", "Design", ""] }), ["design", "ops"], "tagsFrom, one field per token");
  same(
    tagsFrom({ tags: "design, ops,,  Q4 launch ,OPS" }),
    ["design", "ops", "Q4 launch"],
    "tagsFrom, the separated list",
  );
  same(tagsFrom({ tags: "solo" }), ["solo"], "tagsFrom, a single token");
  same(tagsFrom({}), [], "tagsFrom, nothing posted");
  same(tagsFrom({ tags: 3 }), [], "tagsFrom, not text");
  same(
    tagsFrom({ to: "a@b.c; d@e.f g@h.i" }, "to", [";", " "]),
    ["a@b.c", "d@e.f", "g@h.i"],
    "tagsFrom, other separators",
  );
  same(
    tagsFrom({ to: ["a,b", "c"] }, "to", [";"]),
    ["a,b", "c"],
    "tagsFrom must not split on a separator the field does not use",
  );
  same(tagsFrom({ tags: "one\r\ntwo\nthree" }), ["one", "two", "three"], "tagsFrom, line breaks");
  // A creatable Combobox: every pick under <name>, the created ones again under <name>-new.
  same(
    picksFrom({ stops: ["accra", "Zanzibar", "Lagos"], "stops-new": ["Zanzibar", "Lagos"] }, "stops"),
    { picked: ["accra"], created: ["Zanzibar", "Lagos"] },
    "picksFrom, multi",
  );
  same(
    picksFrom({ city: "Zanzibar", "city-new": "Zanzibar" }, "city"),
    { picked: [], created: ["Zanzibar"] },
    "picksFrom, single created",
  );
  same(
    picksFrom({ city: "accra", "city-new": "" }, "city"),
    { picked: ["accra"], created: [] },
    "picksFrom, single picked",
  );
  same(picksFrom({ "city-new": "Accra" }, "city"), { picked: [], created: ["Accra"] }, "picksFrom, no script");
  same(
    picksFrom({ ids: ["12", "12"], "ids-new": "12" }, "ids"),
    { picked: ["12"], created: ["12"] },
    "picksFrom, a created text that is also an option's value",
  );
  same(picksFrom({}, "city"), { picked: [], created: [] }, "picksFrom, nothing posted");
}

/* ------------------- round 4: ActionStrip({ collapse }), threaded through */
{
  const { ActionStrip } = await import("../../components/action-strip/action-strip.ts");
  const { Card } = await import("../../components/card/card.ts");
  const { Explorer } = await import("../../components/explorer/explorer.ts");
  const fnv = (text: string) => {
    let h = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
    return h.toString(16);
  };
  const items = [
    { label: "Open", icon: "externalLink" as const, href: "#" },
    { label: "Del", icon: "trash" as const, danger: true, post: "/d", confirm: "x" },
  ];
  // Without `collapse` every caller renders what it did before, to the byte
  // (FNV-1a of the renders; change it only with a deliberate change).
  const legacy = [
    ActionStrip({ id: "a", items, ariaLabel: "A" }),
    ActionStrip({ id: "b", items, always: true }),
    RowActions({ id: "r", display: "icons", items }),
    RowActions({ id: "r", items }),
    RowActions({ id: "r", display: "menu", items }),
    Card({ id: "c", title: "T", menu: { items, display: "icons" } }),
    Card({ id: "c", title: "T", menu: { items } }),
    Explorer({
      id: "e",
      ariaLabel: "Files",
      items: [{ kind: "item", id: "1", label: "x" }],
      actionsDisplay: "strip",
      actions: () => ({ quick: [{ label: "Q", icon: "copy", copy: "z" }], menu: items }),
    }),
    Explorer({
      id: "e",
      ariaLabel: "Files",
      items: [{ kind: "item", id: "1", label: "x" }],
      actions: () => ({ menu: items }),
    }),
  ].map((h) => out(h)).join("\n----\n");
  // 0.39 (UI review): CopyButton sr-only label, the data review, a Card title is an <h3>.
  // Review 3: th scope="col", data-tip for title in the Explorer, the update error's words; the CopyButton in an
  // Explorer row carries its failure text.
  // Decision 20g: the name cell is a row header; put back as the <td> it was, nothing else is new.
  const plainName = legacy
    .replace(/<th scope="row" class="data-table__row-header ([^"]*)"([\s\S]*?)<\/th>/g, '<td class="$1"$2</td>');
  check(fnv(plainName) === "31724d6e", `collapse: the markup without it changed (hash ${fnv(legacy)})`);

  // Folded by default: no js-only, a toggle naming the strip and its items, no dialog popup in the markup.
  const folded = out(ActionStrip({ id: "f", items, ariaLabel: "Actions for INV-2048", collapse: true }));
  check(
    /^\s*<div\s+class="action-strip action-strip--collapse" id="f" role="group" aria-label="Actions for INV-2048" data-action-strip="#action-sheet" data-action-strip-collapse="click"><div class="action-strip__items" id="f-items">/
      .test(folded) &&
      /<button type="button"\s+class="btn btn--ghost btn--sm btn--icon action-strip__more" aria-expanded="false" aria-controls="f-items" data-action-strip-more>/
        .test(folded) &&
      /<span class="sr-only">Actions for INV-2048<\/span><\/button><\/div>/.test(folded) &&
      !/js-only|aria-haspopup|is-open/.test(folded),
    `ActionStrip({ collapse: true }): folded markup (${folded})`,
  );
  // Start expanded: the state is in the markup, not left to the script.
  const shown = out(ActionStrip({ id: "g", items, collapse: { start: "expanded", open: "hover" } }));
  check(
    /class="action-strip action-strip--collapse action-strip--start-expanded is-open"/.test(shown) &&
      /data-action-strip-collapse="hover"/.test(shown) && /aria-expanded="true" aria-controls="g-items"/.test(shown),
    `ActionStrip({ collapse: { start: "expanded" } }): open in the markup (${shown})`,
  );
  check(
    !/action-strip--always/.test(out(ActionStrip({ id: "h", items, always: true, collapse: true }))),
    "ActionStrip: always has no effect with collapse",
  );
  // Threaded through every caller.
  check(
    /id="r-icons"[^>]*data-action-strip-collapse="click"/.test(
      out(RowActions({ id: "r", display: "icons", items, collapse: true })),
    ),
    "RowActions({ display: icons, collapse }) does not collapse",
  );
  check(
    /id="c-icons"[^>]*data-action-strip-collapse="hover"/.test(
      out(Card({ id: "c", title: "T", menu: { items, display: "icons", collapse: { open: "hover" } } })),
    ),
    "Card({ menu: { collapse } }) does not collapse",
  );
  const ex = out(Explorer({
    id: "e",
    ariaLabel: "Files",
    items: [{ kind: "item", id: "1", label: "x" }],
    actionsDisplay: "icons",
    actionsCollapse: { start: "expanded" },
    actions: () => ({ quick: [{ label: "Q", icon: "copy", copy: "z" }], menu: items }),
  }));
  check(
    /class="explorer explorer--flat explorer--icons"/.test(ex) &&
      /<span class="explorer__strip">\s*<div\s+class="action-strip action-strip--collapse action-strip--start-expanded is-open" id="e-act-1-icons"/
        .test(ex) &&
      /class="explorer__menu"><div class="dropdown/.test(ex) &&
      // The quick action stays beside the strip, not inside it.
      (ex.match(/data-action-strip-item/g) ?? []).length === 2,
    `Explorer({ actionsDisplay: "icons", actionsCollapse }): strip of the menu items beside the menu (${ex})`,
  );
}

/* ------------------------- Card: menu, select, status, edit; CardGrid */
{
  const { Card, CardEdit, CardHeader } = await import("../../components/card/card.ts");
  const { CardGrid } = await import("../../components/card-grid/card-grid.ts");
  const fnv = (text: string) => {
    let h = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
    return h.toString(16);
  };
  // Cards that use none of the new props render what they always did, to
  // the byte (downstream apps style and read this markup). FNV-1a of the
  // render; change the constant only with a deliberate change to it.
  const legacy = out(html`${[
    Card({ title: "T", subtitle: "S", body: "B", footer: "F", footerSplit: true, avatar: "A", actions: "X" }),
    Card({ href: "/x", body: "B", variant: "elevated", interactive: true, selected: true }),
    Card({ href: "/x", title: "T", media: { src: "/i.png", alt: "", ratio: "1x1", overlay: "O" } }),
    Card({ tag: "a", href: "/x", title: "T", orientation: "horizontal", attrs: { class: "mine", "data-x": "1" } }),
    Card({ tag: "button", interactive: true, body: "B", id: "c1", flush: true }),
    Card({ interactive: true, body: "B", variant: "danger", labels: { view: "Voir" } }),
    CardHeader({ title: "Only" }),
  ]}`);
  // de666a70 (UI review: structure): the title is an <h3>, media ratio classes are the Ratio names.
  check(fnv(legacy) === "de666a70", `Card: the markup of a card without the new props changed (hash ${fnv(legacy)})`);
  for (const added of ["data-card-", "card--status", "card__select", "data-morph", "card__edit"]) {
    check(!legacy.includes(added), `Card: "${added}" appears in a card that asked for none of it`);
  }

  // The new props: the menu is RowActions in the header's end slot, the card says it opens on a right-click.
  const full = out(Card({
    id: "c",
    title: "Spring & co",
    menu: { items: [{ label: "Open", href: "#" }, { label: "Delete", post: "/d", danger: true, confirm: "Sure?" }] },
    select: { value: "c", form: "g-bulk", checked: true },
    status: { tone: "danger", label: "Failing" },
    edit: { href: "/c/edit" },
  }));
  check(
    full.includes('data-card-menu=""') && full.includes('id="c-menu"') &&
      full.includes('aria-label="Actions for Spring &amp; co"') &&
      /<form[^>]*method="post"[^>]*action="\/d"/.test(full),
    "Card menu: the RowActions Dropdown with the card's name, its destructive item a POST form",
  );
  check(
    /<input type="checkbox"[^>]*form="g-bulk"[^>]*checked[^>]*aria-label="Select Spring &amp; co"/.test(full) &&
      full.includes("card--selected") && full.includes("card--select-whole"),
    "Card select: a named checkbox joining the given form; the card ticked and its own label",
  );
  check(
    full.includes("card--status-danger") && />Failing<\/span>/.test(full) &&
      out(Card({ title: "T", status: { tone: "neutral", label: "Paused", badge: false } })).includes(
        '<span class="sr-only card__status-text">Paused</span>',
      ),
    "Card status: the tone class and the state in words (a badge, or screen-reader text)",
  );
  check(
    full.includes('data-morph="c"') &&
      /href="\/c\/edit" data-action="\/c\/edit" data-target="#c" data-swap="outer"/.test(full),
    "Card edit: the Edit link swaps the card (outer) and the card is named for the morph",
  );
  let threw = false;
  try {
    Card({ title: "T", menu: { items: [] } });
  } catch {
    threw = true;
  }
  check(threw, "Card menu: a card without an id (or menu.id) is refused — the menu's ids derive from it");

  const form = out(CardEdit({
    id: "c",
    action: "/c",
    cancelHref: "/c/card",
    fields: html`<input name="name">`,
    csrfToken: "tok",
  }));
  check(
    /^<form class="card card--editing"\s+method="post" action="\/c" data-action="\/c" data-target="#c" data-swap="outer" data-morph="c" data-card-editing="" id="c">/
      .test(form.trim()) &&
      form.includes('name="_csrf" value="tok"') && count(form, "<form") === 1 &&
      form.includes("data-card-edit-cancel>Cancel</a>"),
    `CardEdit: one form, the card's id, posting and swapping into it, with the CSRF field and Cancel (${
      form.trim().slice(0, 200)
    })`,
  );

  const grid = out(CardGrid({
    id: "g",
    selectable: true,
    selected: ["b"],
    bulkAction: "/bulk",
    bulkActions: html`<button type="submit" name="op" value="x">X</button>`,
    sortable: true,
    items: [
      { key: "a", label: "A", title: "A", menu: { items: [{ label: "Del", post: "/d" }] } },
      { key: "b", label: "B", title: "B" },
      { key: "c", label: "C", title: "C", selectable: false },
    ],
  }));
  // The bulk form holds the bar only: a card's own posting menu item keeps a form of its own.
  const bulkForm = grid.match(/<form class="card-grid__form"[\s\S]*?<\/form>/)?.[0] ?? "";
  check(
    bulkForm.includes('id="g-bulk"') && !bulkForm.includes("card__") && count(grid, 'form="g-bulk"') === 2 &&
      !grid.includes('value="c" form="g-bulk"'),
    "CardGrid: the bulk form holds the bar; the selectable cards' boxes join it by `form`",
  );
  check(
    grid.includes("card-grid__bar is-active") && grid.includes(">1 selected<") &&
      grid.includes(">Select 2 on this page<") &&
      count(grid, "data-sortable-item=") === 3 && grid.includes('id="g-handle-a"') && grid.includes('id="g-a"'),
    "CardGrid: a rendered selection shows the bar active with its count; every card is a sortable item with a handle",
  );
  check(
    !out(CardGrid({ id: "h", items: [{ key: "a", label: "A", title: "A" }] })).includes("card-grid__bar"),
    "CardGrid: no bar and no form without selection",
  );
}

/* --------------- DataTable: detail rows, the Columns menu, column filters */
{
  type Row = { id: string; name: string; status: string; total: string };
  const rows: Row[] = [
    { id: "1", name: "One $& two", status: "Active", total: "$10" },
    { id: "2", name: "Two", status: "Paused", total: "$20" },
    { id: "3 b", name: "Three", status: "Active", total: "$30" },
  ];
  const rowKey = (r: Row) => r.id;

  // A table that uses none of the opt-in props renders what it always
  // did, to the byte: downstream code reads this markup. (FNV-1a of the
  // render; change the constant only with a deliberate change to it.)
  const fnv = (text: string) => {
    let h = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
    return h.toString(16);
  };
  const marked = out(DataTable<Row>({
    id: "t",
    title: "Legacy",
    responsive: "cards",
    pinEnd: true,
    selectable: true,
    selected: ["2"],
    bulkAction: "/bulk",
    bulkActions: html`<button type="submit" name="op" value="x">X</button>`,
    buildSortHref: (key, dir) => `/t?sort=${key}&dir=${dir}`,
    columns: [
      { key: "name", label: "Name", pinned: true, sortable: true, headAttrs: { "data-col": "theirs" } },
      { key: "status", label: "Status", mono: true, cellAttrs: { class: "own" } },
      { key: "total", label: "Total", numeric: true },
    ],
    rows,
    rowKey,
    rowGroup: (r) => r.status,
    rowAttrs: (r) => ({ class: "mine", "data-status": r.status }),
    rowActions: (r) => html`<a href="/t/${r.id}">Open</a>`,
    footer: html`<span>3 rows</span>`,
  }));
  // A group heading says so to the page's filter, whoever filters: nothing else about it changed.
  const legacy = marked.replaceAll(
    '<tr class="data-table__group" data-filter-heading>',
    '<tr class="data-table__group">',
  );
  check(legacy !== marked, "DataTable: a rowGroup heading is not marked for filter.js");
  // Decision 2: with cards and a sortable column there is a "Sort by" before the table, and nothing else is new but
  // the span around a sortable column's name (it stays readable where the sort link is hidden).
  const unsorted = legacy.replace(/<div class="data-table__sort-by"[\s\S]*?(?=<table class="data-table__table")/, "")
    .replace(/<span class="data-table__sort-name">([^<]*)<\/span>/g, "$1");
  check(
    unsorted !== legacy && fnv(unsorted) === "9c6dabd4",
    `DataTable: the markup of a table without the opt-in props changed (hash ${fnv(unsorted)})`,
  );
  for (
    const added of ["data-table__expand", "data-table__filters", "data-table__columns", "data-filter-", " hidden="]
  ) {
    // ` hidden=` is the attribute: `aria-hidden=` on a decorative icon is not.
    check(!legacy.includes(added), `DataTable: "${added.trim()}" appears in a table that asked for none of it`);
  }
  check(count(legacy, "data-col=") === 1, "DataTable: cells are keyed (data-col) without columnToggle or a filter");

  // The per-column options: each names its own cells and leaves the others alone.
  const picked = out(DataTable<Row>({
    id: "t",
    columns: [{ key: "name", label: "Name", wrap: true, fill: true }, { key: "client", label: "C", filterable: true }],
    rows,
    rowKey,
    rowGrow: true,
  }));
  check(
    count(picked, "data-table__cell--wrap") === rows.length && !picked.includes(' title="') &&
      count(picked, 'data-col="client"') === rows.length + 1 && !picked.includes('data-col="name"') &&
      count(picked, "data-row-grow") === 1 && !/data-row-grow|cell--wrap/.test(legacy),
    `DataTable: wrap, filterable and rowGrow mark more or less than they should (${picked})`,
  );
  const only = [{ label: "Delete", icon: "trash" as const, danger: true, post: "#" }];
  for (const display of ["strip", "menu", "icons"] as const) {
    const seps = (items: Parameters<typeof RowActions>[0]["items"]) =>
      count(out(RowActions({ id: "r", display, items })), 'sep"');
    check(
      seps([{ label: "Edit", icon: "edit", href: "#" }, ...only]) - seps(only) === 1,
      `RowActions ${display}: a danger action with nothing before it draws a separator`,
    );
  }

  // Everything at once, server-driven: five kinds of form, none inside another.
  // Whitespace collapsed: the checks below read attributes, and the formatter owns the line breaks between them.
  const all = out(DataTable<Row>({
    id: "t",
    title: "All on",
    responsive: "cards",
    pinEnd: true,
    selectable: true,
    selected: ["2"],
    bulkAction: "/bulk",
    csrfToken: "tok",
    bulkActions: Button({ label: "Delete", type: "submit", attrs: { name: "op", value: "delete" } }),
    sort: { key: "name", dir: "asc" },
    buildSortHref: (key, dir) => `/t?sort=${key}&dir=${dir}`,
    columnToggle: { action: "/t", name: "c", visible: ["", "status"], fields: { sort: "name" } },
    filterAction: "/t",
    filterFields: { sort: "name", c: ["", "status"] },
    rowGroup: (r) => r.status,
    rowLabel: (r) => r.name,
    rowDetail: (r) => (r.id === "2" ? html`<p>Detail of ${r.name}</p>` : undefined),
    rowDetailAction: (r) => (r.id === "2" ? undefined : `/t/detail?id=${r.id}`),
    expanded: (r) => r.id === "1",
    labels: { expand: "Show {row}", filterAny: "Any", detailLink: "Read on" },
    columns: [
      { key: "name", label: "Name", pinned: true, sortable: true, filter: { type: "text", name: "q", value: "o" } },
      {
        key: "status",
        label: "Status",
        filter: { type: "select", options: [{ value: "Active" }, { value: "Paused", label: "On hold" }] },
      },
      { key: "total", label: "Total", numeric: true },
    ],
    rows,
    rowKey,
    rowActions: (r) =>
      RowActions({
        id: `row-${r.id.replace(" ", "-")}`,
        ariaLabel: `Actions for ${r.name}`,
        csrfToken: "tok",
        items: [{ label: "Lock", post: `/rows/lock`, fields: { id: r.id } }],
      }),
  })).replace(/\s+/g, " ");
  check(nestedForms(all) === 0, `DataTable with every feature on nests ${nestedForms(all)} form(s)`);
  check(doubledAttributes(all, "class").length === 0, "DataTable with every feature on doubles a class attribute");
  check(!/ style="/.test(all), "DataTable with every feature on writes an inline style");
  const forms = [...all.matchAll(/<form\b[^>]*>/g)].map((m) => m[0]);
  const formIds = forms.map((tag) => tag.match(/\sid="([^"]+)"/)?.[1] ?? tag.match(/class="([^"]+)"/)?.[1]);
  check(
    formIds.join() ===
      "t-columns-form,t-filters,t-bulk,data-table__row-action-form,data-table__row-action-form,data-table__row-action-form",
    `DataTable: the forms of a table with every feature on (${formIds})`,
  );
  // The Columns form is in the toolbar; the filter and bulk forms open the
  // scroll box, before the table, and close before it starts.
  const at = (needle: string) => all.indexOf(needle);
  check(
    at('id="t-columns-form"') < at('class="data-table__scroll"') && at('id="t-filters"') < at('id="t-bulk"') &&
      all.indexOf("</form>", at('id="t-bulk"')) < at("<table"),
    "DataTable: the Columns, filter and bulk forms are not where they belong",
  );
  check(
    /<form class="data-table__filter-form" id="t-filters" method="get" action="\/t" data-action="\/t" data-method="get" data-target="#t" data-swap="outer" data-push>/
      .test(all),
    "DataTable: the filter form is not a GET swap of the table that pushes",
  );
  check(
    all.includes(
      '<input type="hidden" name="sort" value="name"><input type="hidden" name="c" value=""><input type="hidden" name="c" value="status"><button type="submit"',
    ),
    "DataTable: filterFields (a list is one field per entry) are not in the filter form",
  );
  // Controls join their form by attribute: two filters, three checkboxes.
  check(count(all, 'form="t-filters"') === 2, "DataTable: a filter control does not join the filter form");
  check(count(all, 'form="t-bulk"') === 3, "DataTable: a row checkbox does not join the bulk form");
  check(
    /<input type="search" class="input input--sm"[^>]*form="t-filters"[^>]*name="q"[^>]*value="o"/.test(all) &&
      /<select class="select__native"[^>]*aria-label="Filter Status"[^>]*form="t-filters"[^>]*name="status"/.test(all),
    "DataTable: the filter controls lost their name, value or label",
  );
  check(
    all.includes('<option value="" >Any</option>') || /<option value=""[^>]*>Any<\/option>/.test(all),
    "DataTable: a select filter has no empty first choice (labels.filterAny)",
  );
  check(
    !all.includes("data-table-search") && !all.includes("data-table-filter") && !all.includes("data-filter-scope") &&
      all.includes('<tr class="data-table__filters">'),
    "DataTable: server-driven filters must not also be wired to filter.js",
  );
  // The Columns form: the empty entry that marks a choice, the kept
  // fields, a box per hideable column (not the first), ticked per `visible`.
  check(
    /<form class="data-table__columns-form" id="t-columns-form" method="get" action="\/t" data-table-columns="#t" data-columns-chosen="">\s*<input type="hidden" name="c" value="">\s*<input type="hidden" name="sort" value="name">/
      .test(all),
    "DataTable: the Columns form",
  );
  const boxes = [...all.matchAll(/<input type="checkbox" class="choice__input"[^>]*>/g)].map((m) => m[0]);
  check(
    boxes.length === 2 && /data-col-toggle="status"[^>]*checked/.test(boxes[0]) &&
      /data-col-toggle="total"/.test(boxes[1]) && !/checked/.test(boxes[1]),
    `DataTable: the Columns menu's boxes (${boxes})`,
  );
  // Every cell of a column is keyed; a hidden column is hidden in the
  // header, the filter row and every row; what spans the table spans what shows.
  check(
    count(all, 'data-col="total" hidden=""') === 2 + rows.length &&
      count(all, 'data-col="status"') === 2 + rows.length &&
      !/data-col="(name|status)" hidden/.test(all),
    "DataTable: data-col / hidden on the cells of a column",
  );
  const spans = [...all.matchAll(/colspan="(\d+)"/g)].map((m) => m[1]);
  check(
    spans.length === 3 + rows.length && spans.every((s) => s === "5"),
    `DataTable: group headings and details must span the visible columns (${spans})`,
  );
  // A detail row is not a row of data.
  const detailRows = [...all.matchAll(/<tr class="data-table__detail[ "][^>]*>/g)].map((m) => m[0]);
  check(
    detailRows.length === 3 &&
      detailRows.every((tag) => !tag.includes("data-row-key") && tag.includes("data-filter-follow")) &&
      detailRows.filter((tag) => /class="[^"]*\bis-open"/.test(tag)).length === 1 &&
      detailRows[2].includes('id="t-detail-3_b"') && count(all, /<tr class="data-table__row[ "]/g) === 3,
    `DataTable: the detail rows (${detailRows})`,
  );
  check(
    all.includes('aria-expanded="true" aria-controls="t-detail-1" aria-label="Show One $&amp; two"') &&
      all.includes('aria-expanded="false" aria-controls="t-detail-3_b" aria-label="Show Three"') &&
      count(all, "data-table__expand-toggle js-only") === 3 && all.includes("data-table__row--expanded"),
    "DataTable: the detail toggles (state, target, a name per row)",
  );
  // A lazy detail: data-load only on the row rendered open; a skeleton and a link inside.
  const slots = [...all.matchAll(/<div class="data-table__detail-load"[^>]*>/g)].map((m) => m[0]);
  check(
    slots.length === 2 && slots[0].includes('data-action="/t/detail?id=1" data-swap="outer" data-load=""') &&
      slots[1].includes('data-action="/t/detail?id=3 b" data-swap="outer"') && !slots[1].includes("data-load") &&
      count(all, "data-table__detail-skeleton") === 2 &&
      /<a class="data-table__detail-link"\s+href="\/t\/detail\?id=3 b">Read on<\/a>/.test(all),
    `DataTable: the lazy detail placeholders (${slots})`,
  );
  check(all.includes("<p>Detail of Two</p>") && !all.includes("[object Object]"), "DataTable: a rendered detail");

  // Client mode: the same filters are filter.js controls scoped to their
  // column, the table is its own scope, and no filter form is rendered.
  const client = out(DataTable<Row>({
    id: "t",
    columnToggle: true,
    columns: [
      { key: "name", label: "Name", filter: { type: "text" } },
      { key: "status", label: "Status", filter: { type: "select", options: [{ value: "Active" }] }, hidden: true },
    ],
    rows,
    rowKey,
  })).replace(/\s+/g, " ");
  check(
    /^<div\s+class="data-table data-table--filters" id="t" data-filter-scope="">/.test(client) &&
      /<input type="search"[^>]*data-table-search=""[^>]*data-filter-col="name"/.test(client) &&
      /<select[^>]*data-table-filter=""[^>]*data-filter-col="status"/.test(client) &&
      !client.includes("data-table__filter-form") && !client.includes('form="t-filters"') &&
      client.includes("data-filter-empty hidden>No matches.") &&
      client.includes('<tr class="data-table__filters data-table__filters--client">'),
    "DataTable: client-side column filters are not wired to filter.js",
  );
  check(
    count(client, 'data-col="status" hidden=""') === 2 + rows.length && !client.includes("data-columns-chosen") &&
      /data-col-toggle="status"[^>]*>/.test(client) && !/data-col-toggle="status"[^>]*checked/.test(client),
    "DataTable: a column's own `hidden` is the Columns menu's starting state",
  );
  // No row has a detail: no toggle column at all.
  const none = out(
    DataTable<Row>({ id: "t", columns: [{ key: "name", label: "Name" }], rows, rowKey, rowDetail: () => undefined }),
  );
  check(
    !none.includes("data-table__expand") && !none.includes("data-table--expandable"),
    "DataTable: a toggle column with no detail to open",
  );
}

/* ---------------------- Editor suggestions and DiffView word marks (2026-12-17) */
{
  const { Editor } = await import("../../components/editor/editor.ts");
  const { diffLines, DiffView, diffWords } = await import("../../components/diff/diff.ts");
  const fnv = (text: string) => {
    let h = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
    return h.toString(16);
  };
  // An Editor or a DiffView that asks for none of the new props renders
  // what it always did, to the byte (FNV-1a of the render; change the
  // constants only with a deliberate change to that markup).
  const editors = out(
    html`${Editor({ id: "a", name: "a", previewAction: "/p", maxLength: 9 })}${
      Editor({ id: "b", name: "b", mode: "html", sourceView: true, ariaLabel: "X", value: "<p>x</p>" })
    }`,
  );
  const lines = diffLines("a\nb\nc d", "a\nB\nc e\nf");
  const diffs = out(html`${DiffView({ lines, title: "t" })}${DiffView({ lines, view: "split", maxHeight: "sm" })}`);
  const fresh = { editors: fnv(editors), diffs: fnv(diffs) };
  check(
    fresh.editors === "d58c5991" && fresh.diffs === "27b4cefa",
    `Editor / DiffView without the new props no longer render their original markup (${JSON.stringify(fresh)})`,
  );
  for (const added of ["data-suggest", "editor__suggest", "mention"]) {
    check(!editors.includes(added), `Editor: "${added}" appears in an editor that asked for none of it`);
  }
  check(!diffs.includes("diff__word"), "DiffView: word marks in a line diff");

  // The suggestion lists render only what was asked, with stable ids.
  const md = out(Editor({ id: "s", name: "s", slash: ["h2", "hr"], emoji: [{ name: "ok", char: "+" }] }));
  check(
    md.includes('data-suggest-list="/"') && md.includes('data-suggest-list=":"') &&
      !md.includes('data-suggest-list="@"') && md.includes('id="s-slash-list"') &&
      md.includes('id="s-slash-opt-1"') && !md.includes('id="s-slash-opt-2"') && md.includes('data-suggest-min="2"') &&
      /<textarea[^>]*data-suggest-field/.test(md) && md.includes(`data-suggest=""`),
    "Editor: slash / emoji lists are not rendered as asked",
  );
  // Tools of the page's own: in every preset, escaped, a divider per group; a `/` row's snippet beside the list.
  const own = { id: "tip", label: 'Tip "1"', insert: '<b title="x">{selection}</b>\n' };
  const tools = out(Editor({
    id: "o",
    name: "o",
    toolbar: "minimal",
    tools: [{ ...own, group: "a", attrs: { class: "mine", "data-sheet-open": "#s" } }, {
      id: "m",
      label: "M",
      glyph: "m",
      group: "b",
    }],
    slash: ["h2", own],
  }));
  const plain = out(Editor({ id: "o", name: "o", toolbar: "minimal" }));
  const seps = (markup: string) => markup.split("editor__sep").length - 1;
  check(
    seps(tools) === seps(plain) + 2 && /class="editor__tool editor__tool--text mine"/.test(tools) &&
      tools.includes('data-sheet-open="#s"') && !tools.includes('<b title="x">') && !tools.includes('Tip "1"') &&
      tools.split("data-editor-insert=").length === 3 && /<template [^>]*data-editor-tool="tip"/.test(tools),
    "Editor: tools of the page's own are not rendered as asked",
  );
  check(!plain.includes("data-editor-tool"), "Editor: an own tool in an editor that asked for none");

  const rich = out(Editor({ id: "r", name: "r", mode: "html", mentions: [], mentionAction: "/m" }));
  check(
    rich.includes('data-suggest-list="@"') && rich.includes('data-suggest-action="/m"') &&
      rich.includes("data-suggest-spaces") && /data-editor-surface[^>]*data-suggest-field/.test(rich) &&
      !/<textarea[^>]*data-suggest-field/.test(rich),
    "Editor: an html editor's @ list (the surface types, the textarea in the HTML view does not)",
  );

  // diffWords: joins back to both texts, one removal and one addition per stretch.
  const runs = diffWords("a link and a QR code for the poster.", "a tracked link, a QR code and a short guide.");
  const join = (keep: string) => runs.filter((r) => r.type !== keep).map((r) => r.text).join("");
  check(
    join("add") === "a link and a QR code for the poster." &&
      join("remove") === "a tracked link, a QR code and a short guide." &&
      JSON.stringify(runs) === JSON.stringify([
          { type: "same", text: "a " },
          { type: "remove", text: "link and" },
          { type: "add", text: "tracked link," },
          { type: "same", text: " a QR code " },
          { type: "remove", text: "for the poster." },
          { type: "add", text: "and a short guide." },
        ]),
    `diffWords: ${JSON.stringify(runs)}`,
  );
  const worded = diffLines("one two\nsame", "one three\nsame\nnew", { granularity: "word" });
  check(
    worded.filter((l) => l.words).length === 2 && !worded.find((l) => l.text === "new")?.words &&
      out(DiffView({ lines: worded, view: "inline" })).includes(
        '<del class="diff__word diff__word--remove">two</del><ins class="diff__word diff__word--add">three</ins>',
      ),
    `diffLines granularity word / DiffView inline: ${JSON.stringify(worded)}`,
  );
}

/* ------------- DataTable: sections, tiny charts, editable cells, pushes */
{
  type Row = { id: string; name: string; team: string; clicks: number; week: number[] };
  const rows: Row[] = [
    { id: "a", name: "Alpha", team: "One", clicks: 50, week: [1, 2, 4] },
    { id: "b", name: "Beta", team: "One", clicks: 100, week: [4, 2, 0] },
    { id: "c", name: "Gamma", team: "Two & co", clicks: 25, week: [2, 2, 2] },
  ];
  const props = {
    id: "g",
    selectable: true,
    bulkAction: "/bulk",
    bulkActions: html`<button type="submit">X</button>`,
    csrfToken: "tok",
    columns: [
      { key: "name", label: "Name", edit: { action: (r: Row) => `/cell?id=${r.id}`, required: true } },
      { key: "week", label: "Week", chart: { type: "bars" as const } },
      { key: "clicks", label: "Clicks", numeric: true, chart: { type: "bar" as const } },
    ],
    rows,
    rowKey: (r: Row) => r.id,
    rowGroup: (r: Row) => r.team,
    rowActions: () => html`<a href="/x">Open</a>`,
    groups: {
      collapsible: true,
      collapsed: (group: string) => group === "Two & co",
      sticky: true,
      count: true,
      subtotal: (list: readonly Row[]) => ({ clicks: list.reduce((n, r) => n + r.clicks, 0) }),
    },
    live: { channel: "links", action: "/row?key={key}", insert: "append" as const, max: 20 },
  };
  const grid = out(DataTable<Row>(props)).replace(/\s+/g, " ");
  check(nestedForms(grid) === 0, `DataTable with sections and editable cells nests ${nestedForms(grid)} form(s)`);
  check(!/ style="/.test(grid), "DataTable with charts writes an inline style");
  check(doubledAttributes(grid, "class").length === 0, "DataTable with sections doubles a class attribute");
  check(count(grid, '<tbody class="data-table__section"') === 2, "DataTable: one <tbody> per group");
  check(
    /<tbody class="data-table__section" id="g-group-1" data-group="Two &amp; co" data-collapsed="" data-filter-group="">/
      .test(grid) &&
      /aria-expanded="false" aria-controls="g-group-1" data-group-toggle/.test(grid) &&
      /aria-expanded="true" aria-controls="g-group-0" data-group-toggle/.test(grid),
    "DataTable: a folded group's section and its toggle do not agree",
  );
  check(
    grid.includes("2 rows") && grid.includes("1 row<"),
    "DataTable: groups.count does not word one row and many",
  );
  check(
    count(grid, 'class="data-table__subtotal" data-filter-skip') === 2 && grid.includes(">150<") &&
      grid.includes(">25<") && count(grid, 'class="data-table__group" data-filter-skip') === 2,
    "DataTable: a subtotal per group, both rows skipped by the filter",
  );
  // The bar's length is the value over the column's largest; the series is
  // spoken as text, the picture is hidden.
  check(
    /<rect class="data-table__chart-fill" width="50" height="10">/.test(grid) &&
      /<rect class="data-table__chart-fill" width="100" height="10">/.test(grid) &&
      /<rect class="data-table__chart-fill" width="25" height="10">/.test(grid),
    "DataTable: chart bar widths are not the value over the column's largest",
  );
  check(
    count(grid, 'aria-hidden="true" focusable="false"') >= 6 && grid.includes("Week: 1, 2, 4"),
    "DataTable: a chart's picture is not hidden, or its series not written out",
  );
  // An editable cell is its own form, in no other: the row's checkbox joins
  // the bulk form by `form=`.
  check(
    count(grid, "data-inline-edit") >= 3 && /form="g-bulk"/.test(grid) &&
      /data-action="\/cell\?id=a" data-target="#g-edit-name-a" data-swap="outer"/.test(grid),
    "DataTable: an editable cell is not an InlineEdit swapping itself",
  );
  check(
    /data-live-channel="links" data-live-action="\/row\?key=\{key\}" data-live-key="key" data-live-insert="append" data-live-max="20"/
      .test(grid),
    "DataTable: live options are not on the root",
  );
  // What the routes answer with: rows alone (no section, no heading), and a cell.
  const only = out(DataTableRows<Row>(props, [rows[2]]));
  check(
    only.trim().startsWith("<tr") && count(only, "data-row-key=") === 1 && !only.includes("data-table__group") &&
      !only.includes("<tbody"),
    "DataTableRows: not the rows alone",
  );
  const cell = out(DataTableCellEditor<Row>(props, "name", rows[0], { error: "Needed", value: "" }));
  check(
    cell.includes('id="g-edit-name-a"') && cell.includes("data-editing") && cell.includes("Needed"),
    "DataTableCellEditor: not the cell's editor with the error",
  );
}

/* ------------------------------------- Navbar: the markup that must not move */
{
  // A downstream website and console style .navbar* themselves: a Navbar that
  // uses none of the panel props renders, byte for byte, what it always has.
  const plain = out(Navbar({
    id: "n",
    brand: "Acme",
    links: [{ href: "/", label: "Home", active: true }, { href: "/docs", label: "Docs" }],
    actions: "Sign in",
  }));
  // Round 4 changed it on purpose, once: the phone-menu toggle is class-only
  // (`data-toggle-class`, so the links never get `hidden`) and draws the
  // `menu` icon that turns into `x`; the current link says aria-current.
  const { Icon } = await import("../../shared/icons.ts");
  const glyph = `<span class="navbar__toggle-icon" aria-hidden="true">${out(Icon("menu", { size: 20 }))}${
    out(Icon("x", { size: 20 }))
  }</span>`;
  const expected = '\n    <nav  class="navbar" id="n" aria-label="Site"><div class="navbar__brand">Acme</div>\n' +
    '        <button type="button" class="navbar__toggle js-only" data-toggle="#n-nav" data-toggle-class\n' +
    '          aria-expanded="false" aria-controls="n-nav" aria-label="Open menu"  data-label-open="Open menu" ' +
    'data-label-close="Close menu">' + glyph +
    "</button><div\n" +
    '          class="navbar__nav" id="n-nav"><a class="navbar__link navbar__link--active" href="/" aria-current="page">' +
    'Home</a><a class="navbar__link" href="/docs">Docs</a></div>\n' +
    '      <div class="navbar__spacer"></div><div class="navbar__actions">Sign in</div></nav>\n  ';
  check(plain === expected, `Navbar without panels no longer renders its original markup (${JSON.stringify(plain)})`);
  check(
    !plain.includes("data-navbar") && out(Navbar({ id: "n", hover: true, links: [{ href: "/", label: "Home" }] }))
          .includes("data-navbar") === false,
    "Navbar: data-navbar / data-navbar-hover appear on a bar with no panels",
  );
}

/* --------------------------------------------- Navbar: disclosure navigation */
{
  const bar = out(Navbar({
    id: "site",
    hover: true,
    attrs: { class: "own", "data-x": "1" },
    labels: { submenu: "More in {label}" },
    links: [
      {
        label: "Products",
        attrs: { "data-kind": "parent" },
        children: [
          { href: "/a", label: "Analytics", description: "Clicks & <referrers>", icon: html`<svg></svg>` },
          { href: "/b", label: "Link pages", active: true, attrs: { "data-action": "/b", class: "mine" } },
        ],
      },
      { href: "/docs", label: "Docs $& all", children: [{ href: "/docs/start", label: "Start" }] },
      {
        label: "Platform",
        mega: [{ title: "Build", items: [{ href: "/links", label: "Short links" }] }, {
          items: [{ href: "/qr", label: "QR" }],
        }],
        featured: html`<p>Featured</p>`,
      },
      { href: "/about", label: "About", mega: html`<p>Own markup</p>` },
      { href: "/pricing", label: "Pricing", children: [] },
    ],
  }));
  const tags = bar.match(/<[a-zA-Z][^<>]*>/g) ?? [];
  const tag = (pattern: RegExp) => tags.find((t) => pattern.test(t)) ?? "";

  check(
    /^\s*<nav\s+class="navbar own"/.test(bar) && doubledAttributes(bar, "class").length === 0,
    `Navbar: attrs.class does not merge into the root, or a tag has two class attributes (${bar.slice(0, 120)})`,
  );
  check(
    tag(/^<nav/).includes('data-navbar=""') && tag(/^<nav/).includes('data-navbar-hover=""') &&
      tag(/^<nav/).includes('data-x="1"'),
    `Navbar: the root lacks data-navbar / data-navbar-hover / the caller's attrs (${tag(/^<nav/)})`,
  );
  // Disclosure navigation, not a menu.
  check(!/role="(menu|menuitem|menubar)"/.test(bar), "Navbar: a panel must not carry menu roles");

  // A parent with no href is the button itself.
  const products = tag(/aria-controls="site-nav-panel-0"/);
  check(
    products.startsWith("<button") && products.includes('type="button"') &&
      products.includes('aria-expanded="false"') && products.includes("data-navbar-trigger") &&
      products.includes('data-kind="parent"') && /class="navbar__link navbar__link--parent navbar__link--active"/
      .test(products),
    `Navbar: a parent without href is not an expandable button marked current by its active child (${products})`,
  );
  // A parent with an href stays a link, followed by a disclosure button.
  const docs = bar.match(
    /<a class="navbar__link" href="\/docs">[^<]*<\/a><button type="button" class="navbar__disclosure js-only"[^>]*>/,
  )?.[0] ?? "";
  check(
    docs.includes('aria-controls="site-nav-panel-1"') && docs.includes('aria-expanded="false"') &&
      docs.includes('aria-label="More in Docs $&amp; all"'),
    `Navbar: a parent with href is not a link plus a labelled disclosure button (${docs || bar.slice(0, 900)})`,
  );
  // Every panel: deterministic id, hidden, reachable with scripting off.
  for (const index of [0, 1, 2, 3]) {
    const panel = tag(new RegExp(`^<div[^>]*id="site-nav-panel-${index}"`));
    check(
      panel.includes("data-navbar-panel") && panel.includes("data-noscript-open") && /\shidden>$/.test(panel),
      `Navbar: panel ${index} is not a hidden [data-navbar-panel][data-noscript-open] (${panel})`,
    );
  }
  check(
    tag(/id="site-nav-panel-2"/).includes("navbar__panel--mega") && tag(/id="site-nav-panel-3"/).includes("--mega") &&
      !tag(/id="site-nav-panel-0"/).includes("--mega"),
    "Navbar: `mega` does not make the panel a mega panel (or `items` does)",
  );
  // The formatter owns the whitespace between a tag's attributes: compare without it.
  const flat = bar.replace(/\s+/g, " ");
  check(
    flat.includes('<p class="navbar__mega-title" id="site-nav-panel-2-col-0">Build</p>') &&
      flat.includes('<ul class="navbar__sublist" aria-labelledby="site-nav-panel-2-col-0">') &&
      !flat.includes("site-nav-panel-2-col-1") &&
      flat.includes('<div class="navbar__mega-featured"><p>Featured</p></div>'),
    "Navbar: mega columns, their titles or the featured slot are not rendered as documented",
  );
  check(flat.includes('<div class="navbar__mega-body"><p>Own markup</p></div>'), "Navbar: `mega` as Html is lost");
  // An empty `items` opens nothing: the link stays the plain link it was.
  check(
    bar.includes('<a class="navbar__link" href="/pricing">Pricing</a>') && !bar.includes("site-nav-panel-4"),
    "Navbar: a link with an empty `items` grew a panel",
  );
  // A link inside a panel.
  const active = tag(/href="\/b"/);
  check(
    active.includes('aria-current="page"') && /class="navbar__sublink navbar__sublink--active mine"/.test(active) &&
      active.includes('data-action="/b"'),
    `Navbar: an active link in a panel lacks aria-current, its class or the caller's attrs (${active})`,
  );
  check(
    bar.includes("Clicks &amp; &lt;referrers&gt;") && bar.includes('<span class="navbar__sublink-icon"><svg></svg>'),
    "Navbar: a description is not escaped, or an Html icon is",
  );
  // Ids are unique and every reference resolves.
  const ids = [...bar.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  check(new Set(ids).size === ids.length, `Navbar repeats ids (${ids.join(", ")})`);
  for (const ref of bar.matchAll(/\saria-(?:controls|labelledby)="([^"]+)"/g)) {
    check(ids.includes(ref[1]), `Navbar: aria reference to "${ref[1]}" names no element`);
  }
  const defaults = out(Navbar({ links: [{ href: "/docs", label: "Docs", children: [{ href: "/x", label: "X" }] }] }));
  check(
    defaults.includes('aria-label="Docs submenu"') && defaults.includes('id="navbar-nav-panel-0"'),
    `Navbar: default labels / ids (${defaults.slice(0, 500)})`,
  );
}

/* ------------------------------------- Navbar and Sidebar: round 4 options */
{
  const links = [{ href: "/", label: "Home", active: true }, { href: "/docs", label: "Docs" }];
  const plain = out(Navbar({ id: "n", links }));
  check(
    !/data-navbar-(scroll|indicator|overflow|index|more)|navbar--(scroll|indicator)|navbar__more/.test(plain),
    `Navbar: a bar without scroll / indicator / overflow carries their hooks (${plain})`,
  );
  check(
    plain.includes("data-toggle-class") && !plain.includes("&#9776;"),
    "Navbar: the phone menu toggle is not class-only, or still draws the text glyph",
  );
  for (const mode of ["shadow", "hide"] as const) {
    const bar = out(Navbar({ id: "n", links, scroll: mode }));
    check(
      bar.includes(`data-navbar-scroll="${mode}"`) && bar.includes(`navbar--scroll-${mode}`),
      `Navbar({ scroll: "${mode}" }) lacks its class or hook`,
    );
  }
  const ind = out(Navbar({ id: "n", links, indicator: true }));
  check(
    ind.includes('data-navbar-indicator=""') && /class="navbar navbar--indicator"/.test(ind),
    "Navbar({ indicator }) lacks its class or hook",
  );
  // A current section: a parent button says it in its name, a parent link with aria-current="true".
  const sections = out(Navbar({
    id: "s",
    links: [
      { label: "Products", children: [{ href: "/a", label: "A", active: true }] },
      { href: "/docs", label: "Docs", children: [{ href: "/b", label: "B", active: true }] },
      { href: "/own", label: "Own", active: true, children: [{ href: "/c", label: "C" }] },
    ],
  }));
  check(
    /<span class="navbar__link-label">Products<span class="sr-only">, current section<\/span><\/span>/.test(sections) &&
      /<a class="navbar__link navbar__link--active" href="\/docs" aria-current="true">/.test(sections) &&
      /<a class="navbar__link navbar__link--active" href="\/own" aria-current="page">/.test(sections),
    `Navbar: a current section is not announced (${sections.slice(0, 900)})`,
  );
  const folding = out(Navbar({
    id: "m",
    overflow: "more",
    links: [
      { href: "/a", label: "A" },
      { label: "P", children: [{ href: "/x", label: "X" }] },
      { href: "/q", label: "Q", mega: [{ title: "T", items: [{ href: "/y", label: "Y" }] }] },
    ],
  }));
  const copies = [...folding.matchAll(/data-navbar-more-for="(\d)"/g)].map((m) => m[1]).join();
  check(
    folding.includes('data-navbar-overflow="more"') &&
      folding.includes('<a class="navbar__link" href="/a" data-navbar-index="0">') &&
      folding.includes('data-navbar-item data-navbar-index="1"') &&
      /<div class="navbar__item navbar__more" data-navbar-item data-navbar-more hidden>/.test(folding) &&
      folding.includes('aria-controls="m-nav-panel-more"') && folding.includes(">More</span>") && copies === "0,1,2" &&
      /id="m-nav-panel-more-group-2">Q<\/p>\s*<ul class="navbar__sublist"\s+aria-labelledby="m-nav-panel-more-group-2">.*href="\/q".*href="\/y"/s
        .test(folding),
    `Navbar({ overflow: "more" }) does not render numbered links and their hidden copies (${folding.slice(0, 1400)})`,
  );

  // Sidebar: a toggle that knows both names, and the opt-ins only when asked for.
  const sb = out(Sidebar({ id: "sb", items: [{ label: "A", href: "#a" }], collapsible: true }));
  check(
    sb.includes('aria-expanded="true"') && sb.includes('aria-label="Collapse sidebar"') &&
      sb.includes('data-label-collapse="Collapse sidebar"') && sb.includes('data-label-expand="Expand sidebar"') &&
      !/data-sidebar-collapsed|sidebar__resize|sidebar--resizable|aria-keyshortcuts|sidebar--collapsed/.test(sb),
    `Sidebar: the collapse toggle's labels, or an opt-in rendered unasked (${sb})`,
  );
  const shut = out(Sidebar({ id: "sb", items: [], collapsible: { shortcut: "[" }, collapsed: true }));
  check(
    /class="sidebar sidebar--collapsed/.test(shut) && shut.includes('data-sidebar-collapsed="true"') &&
      shut.includes('aria-expanded="false"') && shut.includes('aria-label="Expand sidebar"') &&
      shut.includes('data-shortcut="["') && shut.includes("data-shortcut-activate") &&
      shut.includes('aria-keyshortcuts="["'),
    `Sidebar({ collapsed, collapsible: { shortcut } }) (${shut})`,
  );
  check(
    out(Sidebar({ id: "sb", items: [], collapsible: true, collapsed: false })).includes(
      'data-sidebar-collapsed="false"',
    ) &&
      !out(Sidebar({ id: "sb", items: [], collapsed: true })).includes("sidebar--collapsed"),
    "Sidebar: collapsed: false is not stored as the server's choice, or collapsed applies without collapsible",
  );
  const wide = out(Sidebar({ id: "sb", items: [], resizable: true }));
  check(
    wide.includes("sidebar--resizable") &&
      /<div class="sidebar__resize js-only"\s+role="separator" tabindex="0" aria-orientation="vertical" aria-label="Resize sidebar" aria-controls="sb"/
        .test(wide) &&
      !out(Sidebar({ items: [], resizable: true })).includes("sidebar__resize"),
    `Sidebar({ resizable }) (${wide})`,
  );
}

/* ----------------------------------------------- Tabs: variants and disabled */
{
  const items = (disabled: string[] = []) =>
    ["a", "b", "c"].map((id) => ({
      id,
      label: id.toUpperCase(),
      content: html`<p>${id}</p>`,
      disabled: disabled.includes(id),
    }));
  const plain = out(Tabs({ id: "t", items: [{ id: "a", label: "A", content: html`<p>a</p>` }] }));
  const expected = '<div class="tabs" id="t"><div class="tabs__list" role="tablist">\n' +
    '      <button type="button" class="tabs__tab" role="tab" id="tab-a" aria-selected="true"\n' +
    '        tabindex="0" aria-controls="panel-a">A</button>\n    </div>\n' +
    '      <div class="tabs__panel" role="tabpanel" id="panel-a" aria-labelledby="tab-a" tabindex="0"\n' +
    "        ><p>a</p></div>\n    </div>";
  check(
    plain === expected,
    `Tabs without the new props no longer renders its original markup (${JSON.stringify(plain)})`,
  );
  check(
    out(Tabs({ id: "t", orientation: "horizontal", variant: "underline", items: items() })) ===
      out(Tabs({ id: "t", items: items() })),
    "Tabs: the default orientation and variant, spelled out, change the markup",
  );

  const vertical = out(
    Tabs({ id: "t", orientation: "vertical", variant: "pills", ariaLabel: "Sections", items: items() }),
  );
  check(
    vertical.startsWith('<div class="tabs tabs--vertical tabs--pills" id="t">') &&
      vertical.includes('<div class="tabs__list" role="tablist" aria-orientation="vertical" aria-label="Sections">'),
    `Tabs: vertical pills (${vertical.slice(0, 200)})`,
  );
  check(
    !out(Tabs({ id: "t", variant: "pills", items: items() })).includes("aria-orientation"),
    "Tabs: aria-orientation on a horizontal list",
  );

  // A disabled tab: aria-disabled, out of the tab order, never the selected one.
  const selected = (text: string) => [...text.matchAll(/id="tab-(\w+)" aria-selected="true"/g)].map((m) => m[1]).join();
  const shown = (text: string) =>
    [...text.matchAll(/<div class="tabs__panel"[^>]*id="panel-(\w+)"[^>]*>/g)].filter((m) => !/\shidden\s/.test(m[0]))
      .map((m) => m[1]).join();
  const first = out(Tabs({ id: "t", items: items(["a"]) }));
  const disabledTab = (first.match(/<button[^>]*id="tab-a"[^>]*>/)?.[0] ?? "").replace(/\s+/g, " ");
  check(
    disabledTab.includes('aria-disabled="true"') && disabledTab.includes('tabindex="-1"') &&
      disabledTab.includes('aria-selected="false"'),
    `Tabs: a disabled tab (${disabledTab})`,
  );
  check(
    selected(first) === "b" && shown(first) === "b",
    `Tabs: with the first tab disabled the next one is not selected (${selected(first)} / ${shown(first)})`,
  );
  const named = out(Tabs({ id: "t", active: "c", items: items(["c"]) }));
  check(
    selected(named) === "a" && shown(named) === "a",
    `Tabs: \`active\` naming a disabled tab selects it (${selected(named)} / ${shown(named)})`,
  );
  const kept = out(Tabs({ id: "t", active: "c", items: items(["a"]) }));
  check(
    selected(kept) === "c" && shown(kept) === "c",
    `Tabs: \`active\` is ignored beside a disabled tab (${selected(kept)})`,
  );
  check(!out(Tabs({ id: "t", items: items() })).includes("aria-disabled"), "Tabs: aria-disabled on a tab that is not");

  const links = out(TabLinks({
    variant: "pills",
    orientation: "vertical",
    attrs: { class: "own" },
    items: [{ label: "One", href: "/one", active: true }],
  }));
  check(
    links.includes('<nav class="tabs tabs--links tabs--vertical tabs--pills own"') &&
      doubledAttributes(links, "class").length === 0 && !links.includes("aria-orientation"),
    `TabLinks: variant / orientation classes (${links.slice(0, 160)})`,
  );
  check(
    out(TabLinks({ items: [{ label: "One", href: "/one" }] })).includes(
      '<nav class="tabs tabs--links" aria-label="Sections">',
    ),
    "TabLinks without the new props changed its root",
  );
}

/* -------------------------------------------------- the generated demo pages */
if (await pathExists("demo/pages.json")) {
  const pages = JSON.parse(await readTextFile("demo/pages.json")) as Record<string, string[]>;
  for (const path of Object.values(pages).flat()) {
    const file = `demo/${path}`;
    if (!(await pathExists(file))) continue;
    const text = await readTextFile(file);
    const nested = nestedForms(text);
    check(nested === 0, `${path}: ${nested} form(s) rendered inside another form`);
    // An object interpolated into markup (an Attrs where Html belongs) prints itself.
    check(!text.includes("[object"), `${path}: "[object …]" in the markup — an object was interpolated as text`);
  }
} else {
  console.log("demo/ is not built: the page scan was skipped (run `deno task build:demos`).");
}

/* ------------------------------------------------------------ the bundle */
if (await pathExists("dist/ui.js") && await pathExists("dist/ui.css")) {
  const js = await readTextFile("dist/ui.js");
  // A regex lookbehind does not parse before Safari 16.4, and a script
  // that does not parse takes every component with it.
  check(!/\(\?<[=!]/.test(js), "dist/ui.js contains a regex lookbehind");

  // color-mix() and the small-viewport units only inside @supports: a
  // declaration holding var() is never dropped at parse time, so a
  // "fallback line" before it does nothing.
  const css = await readTextFile("dist/ui.css");
  const stack: boolean[] = [];
  let outside = 0;
  for (const token of css.matchAll(/@supports[^{;]*\{|\{|\}|color-mix\(|\d(?:svh|dvh|lvh)\b/g)) {
    const text = token[0];
    if (text.endsWith("{")) stack.push(text.startsWith("@supports"));
    else if (text === "}") stack.pop();
    else if (!stack.includes(true)) outside++;
  }
  check(outside === 0, `dist/ui.css: ${outside} color-mix()/svh use(s) outside an @supports block`);

  // A breakpoint maximum sits just under the next minimum (767.98px, never
  // 767px): an integer maximum leaves a fractional-width gap where neither
  // the phone nor the tablet rule applies.
  const integerMax = [...css.matchAll(/@media[^{]*max-width:\s*(\d+)px\)/g)].map((m) => m[1]);
  check(integerMax.length === 0, `dist/ui.css: @media max-width written as an integer (${integerMax.join(", ")}px)`);

  // Reduced motion keeps the fade of what appears and disappears: reset.css
  // names the surfaces that get a short animation back. A rule playing a
  // shared enter or exit keyframe on a surface missing from that list would
  // pop in and out under reduced motion instead.
  const reset = await readTextFile("styles/reset.css");
  const kept = [...(reset.match(/:is\(\s*\.back-to-top[\s\S]*?\)\s*,/)?.[0] ?? "").matchAll(/\.[a-z][\w-]*/g)]
    .map((m) => m[0]);
  check(kept.length > 20, "styles/reset.css: the reduced-motion fade list was not found");
  const shared = /animation(?:-name)?:\s*ui-(?:fade|float|drop|scale|rise|sink|slide|arrive|fold)-?[a-z-]*/;
  const missing = new Set<string>();
  for (const rule of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!shared.test(rule[2])) continue;
    for (const selector of rule[1].split(",")) {
      const subject = selector.trim().split(/[\s>+~]+/).pop() ?? "";
      const ok = /::backdrop$/.test(subject)
        ? /\.(?:modal|sheet|lightbox)\b/.test(selector)
        : subject === "*"
        ? kept.some((k) => selector.includes(k))
        : kept.some((k) => new RegExp(`\\${k}(?![\\w]|-(?!-))`).test(subject));
      if (!ok) missing.add(selector.trim());
    }
  }
  check(
    missing.size === 0,
    `reset.css: add these animated surfaces to the reduced-motion fade list: ${[...missing].join(" | ")}`,
  );
} else {
  console.log("dist/ is not built: the bundle checks were skipped (run `deno task build`).");
}

/* ------------------------------------- built-in text: components a to l
 * Every word a component prints of its own is a key of its exported
 * `XLabels` (Chart: `ChartText`) with the English in `X_LABELS`. For each
 * component: with every key overridden, (a) every override shows up, so
 * no key is declared and forgotten; (b) no default is left, and — where
 * the markup is all the component's own — no word at all is left, so no
 * string is printed and undeclared; (c) every `data-label-*` attribute the
 * template emits is read by the component's script. Self-contained: its
 * imports are dynamic so the block can move as one piece. */
{
  const { withLabels } = await import("../../shared/labels.ts");
  const { ALERT_LABELS, Alert } = await import("../../components/alert/alert.ts");
  const { AVATAR_LABELS, Avatar } = await import("../../components/avatar/avatar.ts");
  const { BACK_TO_TOP_LABELS, BackToTop } = await import("../../components/back-to-top/back-to-top.ts");
  const { THEME_CHOICE_LABELS, THEME_TOGGLE_LABELS, ThemeChoice, ThemeToggle } = await import(
    "../../components/theme-toggle/theme-toggle.ts"
  );
  const { CHOICE_GROUP_LABELS, ChoiceGroup } = await import("../../components/choice/choice.ts");
  const { CHIP_LABELS, Chip } = await import("../../components/badge/badge.ts");
  const { BANNER_LABELS, Banner } = await import("../../components/banner/banner.ts");
  const { BREADCRUMB_LABELS, Breadcrumb } = await import("../../components/breadcrumb/breadcrumb.ts");
  const { BUTTON_LABELS, Button: HoldButton, COPY_BUTTON_LABELS, CopyButton } = await import(
    "../../components/button/button.ts"
  );
  const { LIKE_BUTTON_LABELS, LikeButton } = await import("../../components/like-button/like-button.ts");
  const { ACTION_SHEET_LABELS, ACTION_STRIP_LABELS, ActionSheet, ActionStrip } = await import(
    "../../components/action-strip/action-strip.ts"
  );
  const { INFO_TIP_LABELS, InfoTip } = await import("../../components/tooltip/tooltip.ts");
  const { CALENDAR_LABELS, Calendar } = await import("../../components/calendar/calendar.ts");
  const { CARD_EDIT_LABELS, CARD_LABELS, Card, CardEdit } = await import("../../components/card/card.ts");
  const { CARD_GRID_LABELS, CardGrid } = await import("../../components/card-grid/card-grid.ts");
  const { CARD_FIELDS_LABELS, CardFields } = await import("../../components/card-fields/card-fields.ts");
  const { CAROUSEL_LABELS, Carousel } = await import("../../components/carousel/carousel.ts");
  const { CHART_TEXT, Chart } = await import("../../components/chart/chart.ts");
  const { CODE_BLOCK_LABELS, CodeBlock } = await import("../../components/code/code.ts");
  const { COLOR_PICKER_LABELS, ColorPicker } = await import("../../components/color-picker/color-picker.ts");
  const { COMMAND_LABELS, Command, CommandList } = await import("../../components/command/command.ts");
  const { CONSENT_BANNER_LABELS, ConsentBanner } = await import("../../components/consent/consent.ts");
  const { DATE_TIME_PICKER_LABELS, DATE_TIME_PRESET_LABELS, DateTimePicker, dateTimePresets } = await import(
    "../../components/datetimepicker/datetimepicker.ts"
  );
  const { DROPDOWN_LABELS, Dropdown } = await import("../../components/dropdown/dropdown.ts");
  const { DROPZONE_LABELS, Dropzone: Zone } = await import("../../components/dropzone/dropzone.ts");
  const { EDITOR_LABELS, Editor } = await import("../../components/editor/editor.ts");
  const { FORM_LABELS, Form: PlainForm } = await import("../../components/form/form.ts");
  const { LIGHTBOX_LABELS, Lightbox: Viewer } = await import("../../components/lightbox/lightbox.ts");

  type Dict = Record<string, unknown>;
  const names = (defaults: Dict) => Object.keys(defaults);
  /** `«#3»{n}`: a marker no default contains, keeping the default's placeholders so they still get filled. */
  const mark = (text: string, tag: string) => `«#${tag}»${(text.match(/\{\w+\}/g) ?? []).join(" ")}`;
  /** Every key of a component's defaults overridden by its marker (one per entry of a list). */
  const marked = <L extends Dict>(defaults: L): L =>
    Object.fromEntries(
      Object.entries(defaults).map(([key, value], i) => [
        key,
        Array.isArray(value) ? value.map((v, j) => mark(String(v), `${i}.${j}`)) : mark(String(value), String(i)),
      ]),
    ) as L;
  /** What a person reads or hears in markup: its text, and the attributes that hold words. */
  const spoken = (markup: string) => {
    const held = [
      ...markup.matchAll(
        /\s(?:aria-label|title|placeholder|alt|aria-roledescription|aria-valuetext|data-copy-announce|data-label-[a-z-]+)="([^"]*)"/g,
      ),
    ].map((m) => m[1]);
    return [markup.replace(/<[^>]*>/g, "\n"), ...held].join("\n").replace(/&[a-z]+;|&#\d+;/g, " ");
  };
  /** The parts of a default that are words (what is between its placeholders). */
  const fixed = (value: unknown): string[] =>
    (Array.isArray(value) ? value.map(String) : [String(value)])
      .flatMap((text) => text.split(/\{\w+\}/))
      .map((part) => part.trim())
      .filter((part) => /[A-Za-z]{2}/.test(part));
  /** `text` as a whole phrase: not the middle of a longer word. */
  const phrase = (text: string) => {
    const literal = text.replace(/[.*+?^$(){}|[\]\\]/g, "\\$&");
    return new RegExp(`(^|[^A-Za-z])${literal}([^A-Za-z]|$)`);
  };

  /**
   * One component: `markup` is its render(s) with every label marked.
   * `own: false` is for a component that holds another's (a date picker):
   * only its declared defaults are checked there, not every word.
   */
  const translated = async (
    name: string,
    defaults: Dict,
    markup: string,
    options: { script?: string | string[]; own?: boolean; allow?: string[] } = {},
  ) => {
    // The `{placeholders}` a script fills in later are not words.
    const said = spoken(markup).replace(/\{\w+\}/g, " ");
    names(defaults).forEach((key, i) => {
      const value = defaults[key];
      const tags = Array.isArray(value) ? value.map((_, j) => `«#${i}.${j}»`) : [`«#${i}»`];
      const missing = tags.filter((tag) => !markup.includes(tag));
      check(missing.length === 0, `${name}: labels.${key} is declared and never rendered (${missing.join(" ")})`);
      const left = fixed(value).filter((part) => phrase(part).test(said));
      check(left.length === 0, `${name}: the default of labels.${key} is still printed (${left.join(" | ")})`);
    });
    if (options.own !== false) {
      const rest = said.replace(/«#[\d.]+»/g, " ").match(/[A-Za-z]{2,}/g) ?? [];
      const stray = [...new Set(rest)].filter((w) => !(options.allow ?? []).includes(w));
      check(stray.length === 0, `${name}: words no label covers (${stray.join(", ")})`);
    }
    const emitted = [...new Set([...markup.matchAll(/\s(data-label-[a-z-]+)=/g)].map((m) => m[1]))];
    if (!emitted.length) return;
    check(options.script, `${name}: emits ${emitted.join(", ")} and names no script that reads them`);
    if (!options.script) return;
    // A component that holds another one emits that one's attributes too: any of the named scripts may read one.
    const scripts = [options.script].flat();
    const sources = await Promise.all(scripts.map((path) => readTextFile(path)));
    for (const attr of emitted) {
      check(
        sources.some((source) => source.includes(`"${attr}"`)),
        `${name}: ${attr} is emitted and ${scripts.join(" / ")} never reads it`,
      );
    }
  };

  {
    const l = marked(ALERT_LABELS);
    await translated("Alert", ALERT_LABELS, out(Alert({ body: "1", dismissible: true, labels: l })));
  }
  {
    const l = marked(AVATAR_LABELS);
    const all = (["online", "away", "busy", "offline"] as const).map((status) =>
      Avatar({ initials: "1", status, labels: l })
    );
    await translated("Avatar", AVATAR_LABELS, out(html`${all}`));
  }
  await translated(
    "BackToTop",
    BACK_TO_TOP_LABELS,
    out(BackToTop({ labels: marked(BACK_TO_TOP_LABELS) })),
  );
  {
    const l = marked(THEME_TOGGLE_LABELS);
    await translated(
      "ThemeToggle",
      THEME_TOGGLE_LABELS,
      out(html`${ThemeToggle({ labels: l })}${ThemeToggle({ text: true, labels: l })}`),
    );
  }
  await translated(
    "ThemeChoice",
    THEME_CHOICE_LABELS,
    out(ThemeChoice({ id: "1", labels: marked(THEME_CHOICE_LABELS) })),
  );
  {
    const l = marked(CHOICE_GROUP_LABELS);
    await translated(
      "ChoiceGroup",
      CHOICE_GROUP_LABELS,
      out(html`${[1, 2].map((min) => ChoiceGroup({ min, max: 3, items: [], labels: l }))}`),
      { script: "components/choice/choice.js" },
    );
  }
  await translated("Chip", CHIP_LABELS, out(Chip({ label: "1", removable: true, labels: marked(CHIP_LABELS) })));
  await translated(
    "Banner",
    BANNER_LABELS,
    out(Banner({ body: "1", dismissible: true, labels: marked(BANNER_LABELS) })),
  );
  await translated(
    "Breadcrumb",
    BREADCRUMB_LABELS,
    out(Breadcrumb({
      items: [{ label: "1", href: "#" }, { label: "2", href: "#" }, { label: "3" }],
      collapse: true,
      labels: marked(BREADCRUMB_LABELS),
    })),
  );
  await translated(
    "Button",
    BUTTON_LABELS,
    out(
      html`${HoldButton({ label: "1", hold: true, labels: marked(BUTTON_LABELS) })}${
        HoldButton({ label: "2", progress: true, labels: marked(BUTTON_LABELS) })
      }${HoldButton({ label: "3", loading: true, labels: marked(BUTTON_LABELS) })}`,
    ),
    { own: false, script: "components/button/button.js" },
  );
  await translated(
    "LikeButton",
    LIKE_BUTTON_LABELS,
    out(LikeButton({ id: "l", count: 1, labels: marked(LIKE_BUTTON_LABELS) })),
  );
  await translated(
    "ActionStrip",
    ACTION_STRIP_LABELS,
    out(ActionStrip({ id: "s", items: [{ label: "1", icon: "edit" }], labels: marked(ACTION_STRIP_LABELS) })),
  );
  await translated("ActionSheet", ACTION_SHEET_LABELS, out(ActionSheet({ labels: marked(ACTION_SHEET_LABELS) })), {
    script: "components/action-strip/action-strip.js",
    own: false,
  });
  await translated(
    "InfoTip",
    INFO_TIP_LABELS,
    out(InfoTip({ id: "i", content: "1", labels: marked(INFO_TIP_LABELS) })),
  );
  {
    const l = marked(COPY_BUTTON_LABELS);
    await translated(
      "CopyButton",
      COPY_BUTTON_LABELS,
      out(html`${CopyButton({ value: "1", labels: l })}${CopyButton({ value: "1", iconOnly: true, labels: l })}`),
      { script: "shared/js/copy.js" },
    );
  }
  {
    const l = marked(CALENDAR_LABELS);
    const busy = ["a", "b", "c", "d", "e"].map((id) => ({ id, date: "2026-03-10", title: "1" }));
    const year = Array.from({ length: 12 }, (_, month) =>
      Calendar({
        id: `m${month}`,
        year: 2026,
        month,
        events: busy,
        today: "2026-03-10",
        buildHref: (y: number, m: number) => `?y=${y}&m=${m}`,
        labels: l,
      }));
    await translated("Calendar", CALENDAR_LABELS, out(html`${year}`), { script: "components/calendar/calendar.js" });
  }
  {
    const l = marked(CARD_LABELS);
    const all = html`${Card({ href: "#", body: "1", labels: l })}${
      Card({
        id: "c",
        title: "1",
        body: "1",
        labels: l,
        menu: { items: [{ label: "1", href: "#" }] },
        select: { value: "1" },
        edit: { href: "#" },
        status: { tone: "success", label: "1" },
      })
    }`;
    await translated("Card", CARD_LABELS, out(all));
    await translated(
      "CardEdit",
      CARD_EDIT_LABELS,
      out(
        CardEdit({
          id: "e",
          title: "1",
          action: "#",
          cancelHref: "#",
          fields: html``,
          labels: marked(CARD_EDIT_LABELS),
        }),
      ),
    );
    await translated(
      "CardGrid",
      CARD_GRID_LABELS,
      out(CardGrid({
        id: "g",
        selectable: true,
        bulkAction: "#",
        bulkActions: html``,
        items: [{ key: "1", label: "1", title: "1", labels: { select: "«#9.9»{title}" } }],
        labels: marked(CARD_GRID_LABELS),
      })),
      { script: ["components/card-grid/card-grid.js", "shared/js/selection.js"] },
    );
  }
  await translated(
    "CardFields",
    CARD_FIELDS_LABELS,
    out(CardFields({ luhn: true, labels: marked(CARD_FIELDS_LABELS) })),
    { script: "components/card-fields/card-fields.js" },
  );
  await translated(
    "Carousel",
    CAROUSEL_LABELS,
    out(Carousel({ ariaLabel: "1", autoplay: 5000, items: [html`2`, html`3`], labels: marked(CAROUSEL_LABELS) })),
    { script: "components/carousel/carousel.js" },
  );
  await translated(
    "Chart",
    CHART_TEXT,
    out(Chart({ type: "line", series: [{ name: "1", data: [1, 2] }], text: marked(CHART_TEXT) })),
    { script: "components/chart/chart.js" },
  );
  await translated(
    "CodeBlock",
    CODE_BLOCK_LABELS,
    out(CodeBlock({ code: "1", labels: marked(CODE_BLOCK_LABELS) })),
    { script: "shared/js/copy.js" },
  );
  await translated(
    "ColorPicker",
    COLOR_PICKER_LABELS,
    out(ColorPicker({
      id: "c",
      value: "",
      alpha: true,
      clearable: true,
      required: true,
      presets: ["#000000"],
      contrastWith: "#1",
      minContrast: 3,
      labels: marked(COLOR_PICKER_LABELS),
    })),
    {
      script: "components/color-picker/color-picker.js",
      allow: ["rgb", "rgba", "rrggbb", "rrggbbaa", "hsl"], // the formats the message names
    },
  );
  {
    const l = marked(COMMAND_LABELS);
    await translated(
      "Command",
      COMMAND_LABELS,
      out(html`${Command({ id: "c", items: [], labels: l })}${CommandList({ id: "c", items: [], labels: l })}`),
      { script: "components/command/command.js" },
    );
  }
  await translated(
    "ConsentBanner",
    CONSENT_BANNER_LABELS,
    ([undefined, "ask", "until-refused"] as const).map((mode) =>
      out(ConsentBanner({
        title: "1",
        body: "2",
        mode,
        purposes: mode ? [{ key: "a", title: "3", text: "4" }] : undefined,
        labels: marked(CONSENT_BANNER_LABELS),
      }))
    ).join(""),
  );
  await translated(
    "DateTimePicker",
    DATE_TIME_PICKER_LABELS,
    out(DateTimePicker({
      id: "d",
      name: "d",
      clearable: true,
      value: "2026-10-01T09:00:00Z",
      today: "2026-09-14",
      presets: [{ label: "1", value: "2026-10-02T09:00:00Z" }],
      labels: marked(DATE_TIME_PICKER_LABELS),
    })),
    // It holds a DatePicker and a TimePicker, whose words are their own.
    {
      script: [
        "components/datetimepicker/datetimepicker.js",
        "components/datepicker/datepicker.js",
        "components/timepicker/timepicker.js",
      ],
      own: false,
    },
  );
  await translated(
    "dateTimePresets",
    DATE_TIME_PRESET_LABELS,
    dateTimePresets(new Date("2026-10-01T00:00:00Z"), { labels: marked(DATE_TIME_PRESET_LABELS) })
      .map((p: { label: string }) => p.label).join("\n"),
  );
  await translated(
    "Dropdown",
    DROPDOWN_LABELS,
    out(Dropdown({ id: "d", trigger: "1", content: html`2`, labels: marked(DROPDOWN_LABELS) })),
  );
  await translated(
    "Dropzone",
    DROPZONE_LABELS,
    out(Zone({
      id: "z",
      name: "f",
      accept: "image/*",
      maxSize: 1000,
      maxFiles: 2,
      multiple: true,
      files: [{ name: "1", progress: 40 }, { name: "2", removeHref: "/r" }],
      labels: marked(DROPZONE_LABELS),
    })),
    { script: ["components/dropzone/dropzone.js", "shared/js/files.js"] },
  );
  {
    const l = marked(EDITOR_LABELS);
    // Its two dropdowns are Selects: their list's words travel as `selectLabels`.
    const { SELECT_LABELS } = await import("../../components/select/select.ts");
    const sl = marked(SELECT_LABELS);
    await translated(
      "Editor",
      EDITOR_LABELS,
      out(
        html`${Editor({ id: "m", name: "m", labels: l, selectLabels: sl })}${
          Editor({ id: "h", name: "h", mode: "html", sourceView: true, labels: l, selectLabels: sl })
        }${
          // The suggestion lists: the slash commands' names are the toolbar's
          // labels; a person's name and an emoji's are the caller's data.
          Editor({
            id: "s",
            name: "s",
            labels: l,
            selectLabels: sl,
            slash: true,
            mentions: [{ id: "1", name: "7" }],
            emoji: [{ name: "8", char: "+" }],
          })}${
          Editor({
            id: "x",
            name: "x",
            preview: "split",
            previewAction: "/p",
            bubble: true,
            uploadAction: "/u",
            autosave: { action: "/a" },
            maxLength: 9,
            cursors: "c",
            labels: l,
            selectLabels: sl,
          })
        }`,
      ),
      // The code-block form's language options are identifiers, not words.
      {
        script: ["components/editor/editor.js", "components/combobox/combobox.js", "shared/js/suggest.js"],
        allow: ["js", "ts", "html", "css", "json", "bash", "sql", "python"],
      },
    );
  }
  await translated(
    "Form",
    FORM_LABELS,
    out(PlainForm({ validate: true, saveBar: true, content: html``, labels: marked(FORM_LABELS) })) +
      out(PlainForm({ saveBar: { cancelHref: "/" }, content: html``, labels: marked(FORM_LABELS) })),
    { script: "components/form/form.js" },
  );
  {
    const { FORM_FIELD_LABELS, FormField: Field, FormFieldset: Fieldset } = await import(
      "../../components/form-field/form-field.ts"
    );
    const l = marked(FORM_FIELD_LABELS);
    await translated(
      "FormField / FormFieldset",
      FORM_FIELD_LABELS,
      out(
        html`${Field({ id: "f", label: "1", optional: true, control: html``, labels: l })}${
          Fieldset({ legend: "2", optional: true, content: html``, labels: l })
        }`,
      ),
    );
  }
  await translated(
    "Lightbox",
    LIGHTBOX_LABELS,
    out(Viewer({ id: "l", items: [{ src: "1.jpg", alt: "" }], labels: marked(LIGHTBOX_LABELS) })),
    { script: "components/lightbox/lightbox.js" },
  );

  // The Dropzone's pending row is drawn once, by the template: the script
  // clones it (and builds a bare one only for markup without it).
  {
    const zone = out(Zone({ id: "z", name: "f" }));
    const row = /<template data-dropzone-row>([\s\S]*?)<\/template>/.exec(zone)?.[1] ?? "";
    check(
      /^\s*<div\s+class="dropzone__file dropzone__file--pending">/.test(row) &&
        row.includes("dropzone__file-icon") && row.includes("dropzone__file-name") &&
        row.includes("dropzone__file-size") && /<progress class="dropzone__bar" max="100"><\/progress>/.test(row) &&
        row.includes("data-dropzone-remove"),
      `Dropzone: no pending row in a <template data-dropzone-row> (${row || zone})`,
    );
    const script = await readTextFile("components/dropzone/dropzone.js");
    check(
      script.includes("template[data-dropzone-row]") && script.includes("cloneNode(true)"),
      "dropzone.js does not clone the template's row",
    );
  }

  // DatePicker, MonthPicker and YearPicker, Combobox (tag fields too), Input
  // (its own words, a password's, and what it passes to a picker or a
  // select), Textarea's counter — and the markup that is drawn once: a
  // token and a day cell are rendered into a <template> the script clones.
  {
    const dates = await import("../../components/datepicker/datepicker.ts");
    const months = await import("../../components/monthpicker/monthpicker.ts");
    const combo = await import("../../components/combobox/combobox.ts");
    const input = await import("../../components/input/input.ts");
    const { Textarea } = await import("../../components/textarea/textarea.ts");
    const { TIME_PICKER_LABELS } = await import("../../components/timepicker/timepicker.ts");
    const { SELECT_LABELS: LIST_LABELS } = await import("../../components/select/select.ts");
    const { DATE_PICKER_LABELS, DatePicker, DatePickerPanel } = dates;
    const { COMBOBOX_LABELS, Combobox, ComboboxList } = combo;
    const { Input, INPUT_LABELS, PASSWORD_LABELS } = input;

    const datepickerJs = "components/datepicker/datepicker.js";
    const comboboxJs = "components/combobox/combobox.js";
    const today = "2026-12-02";
    /** The text of the one tag that carries `needle`. */
    const tagWith = (markup: string, needle: string) => markup.match(new RegExp(`<[^<>]*${needle}[^<>]*>`))?.[0] ?? "";
    /** The content of the `<template>` marked `name`. */
    const templateOf = (markup: string, name: string) =>
      markup.match(new RegExp(`<template ${name}>([\\s\\S]*?)</template>`))?.[1] ?? "";

    /* ----------------------------------------------------- DatePicker */
    {
      // (`format` is a pattern, not a word: decidedDateField holds it.)
      const { format: _format, ...worded } = DATE_PICKER_LABELS;
      const l = marked(worded);
      const all = out(
        html`${DatePicker({ id: "a", name: "a", today, clearable: true, labels: l })}${
          DatePicker({ id: "b", name: "b", today, value: "2026-09-14", labels: l })
        }${
          DatePicker({
            id: "c",
            name: "c",
            today,
            range: true,
            required: true,
            disabledWeekdays: [0],
            presets: [{ label: "1", href: "?p=1" }],
            labels: l,
          })
        }${DatePicker({ id: "d", name: "d", today, week: true, labels: l })}${
          DatePicker({ id: "e", name: "e", today, week: true, required: true, value: "2026-W49", labels: l })
        }${DatePicker({ id: "f", name: "f", today, buildDayHref: (d) => `?d=${d}`, labels: l })}`,
      );
      await translated("DatePicker", worded, all, { script: datepickerJs });

      // The names travel once, on a client-mode root; set, they are marked as the caller's.
      const plain = out(DatePicker({ id: "p", name: "p", today, value: "2026-09-14" }));
      const root = tagWith(plain, 'id="p"');
      check(
        root.includes(`data-label-months="${DATE_PICKER_LABELS.months.join("|")}"`) &&
          root.includes(`data-label-months-short="${DATE_PICKER_LABELS.monthsShort.join("|")}"`) &&
          !root.includes("data-datepicker-fixed-names") &&
          !/data-label-(placeholder|date|day|heading|start-missing|end-missing|required)=/.test(root) &&
          plain.includes('aria-valuetext="9, September"'),
        `DatePicker: the root does not carry the names its script writes with (${root})`,
      );
      const french = out(DatePicker({
        id: "p",
        name: "p",
        today,
        value: "2026-12-02",
        labels: {
          months: DATE_PICKER_LABELS.months.map((m) => `${m}-fr`),
          date: "{month} {day}, {year}",
          day: "{year}/{month}/{day}",
          heading: "{year} {month}",
        },
      }));
      const frenchRoot = tagWith(french, 'id="p"');
      check(
        frenchRoot.includes("data-datepicker-fixed-names") &&
          frenchRoot.includes('data-label-date="{month} {day}, {year}"') &&
          frenchRoot.includes('data-label-day="{year}/{month}/{day}"') &&
          frenchRoot.includes('data-label-heading="{year} {month}"') &&
          french.includes('aria-valuetext="12, December-fr"') &&
          french.includes(">2026 December-fr</span>") && french.includes('aria-label="2026/December-fr/2"'),
        `DatePicker: set names and word order are not rendered and passed to the script (${frenchRoot})`,
      );
      const served = out(DatePicker({ id: "s", name: "s", today, buildDayHref: (d) => `?d=${d}` }));
      check(
        !/data-label-|<template/.test(served),
        "DatePicker: a server-mode picker's links re-render it — it needs no script wording and no cell template",
      );
      check(
        dates.formatDate("2026-09-14") === "14 Sep 2026" &&
          dates.formatDate("2026-09-14", {
              date: "{month} {day}",
              monthsShort: ["", "", "", "", "", "", "", "", "sept."],
            }) ===
            "sept. 14" &&
          dates.formatDate("nope") === "",
        "formatDate: the default wording changed, or labels do not word it",
      );

      // One day cell, drawn once: the panel ends with an empty one in a
      // <template>, and datepicker.js clones it for every month it draws.
      const cell = templateOf(plain, "data-datepicker-day");
      const first = live(plain).match(/<button type="button" class="datepicker__day[^>]*>/)?.[0] ?? "";
      check(
        /^\s*<div class="datepicker__cell" role="gridcell"\s*>\s*<button type="button" class="datepicker__day" data-day=""\s*><\/button>\s*<\/div>\s*$/
          .test(cell) &&
          first.startsWith('<button type="button" class="datepicker__day') && count(plain, "<template") === 1 &&
          count(live(plain), "data-day=") % 7 === 0,
        `DatePicker: no empty day cell in a <template data-datepicker-day> (${cell})`,
      );
      const weekly = out(DatePicker({ id: "w", name: "w", today, week: true }));
      const row = templateOf(weekly, "data-datepicker-week");
      check(
        /^\s*<div class="datepicker__week"\s+role="row"\s+data-week=""><span class="datepicker__weeknumber" aria-hidden="true"><\/span><\/div>\s*$/
          .test(row) &&
          templateOf(weekly, "data-datepicker-day").includes('data-day=""') &&
          count(live(weekly), "data-week=") === 5,
        `DatePicker week: no empty week row in a <template data-datepicker-week> (${row})`,
      );
      check(
        out(DatePickerPanel({ id: "s", name: "s", today, buildMonthHref: (y, m) => `?m=${y}-${m}` })).includes(
          "<template",
        ) ===
          false,
        "DatePickerPanel: a server-mode panel (a swap fragment) carries no template",
      );
      const script = await readTextFile(datepickerJs);
      check(
        script.includes("template[data-datepicker-day]") && script.includes("template[data-datepicker-week]") &&
          count(script, "cloneNode(true)") >= 4 && !/"January"|"Jan"|"Sep"/.test(script),
        "datepicker.js does not clone the template's cells, or still holds a list of month names",
      );

      const DatePickerFr = withLabels(DatePicker, { dayPlaceholder: "JJ", panel: "Calendrier" });
      const fr = out(DatePickerFr({ id: "x", name: "x", today }));
      const site = out(DatePickerFr({ id: "x", name: "x", today, labels: { dayPlaceholder: "J" } }));
      check(
        fr.includes('placeholder="JJ"') && fr.includes('aria-label="Calendrier"') && !fr.includes('"DD"') &&
          fr.includes('aria-label="Next month"') && site.includes('placeholder="J"') && !site.includes("JJ") &&
          site.includes('aria-label="Calendrier"'),
        "withLabels(DatePicker): the new defaults, and a call-site label on top of them",
      );
    }

    /* ------------------------------------------- MonthPicker, YearPicker */
    {
      const l = marked(months.MONTH_PICKER_LABELS);
      const all = out(
        html`${months.MonthPicker({ id: "a", name: "a", today: "2026-09", labels: l })}${
          months.MonthPicker({ id: "b", name: "b", today: "2026-09", value: "2026-03", labels: l })
        }${months.MonthPicker({ id: "c", name: "c", today: "2026-09", range: true, required: true, labels: l })}${
          months.MonthPicker({ id: "d", name: "d", today: "2026-09", clearable: true, labels: l })
        }`,
      );
      await translated("MonthPicker", months.MONTH_PICKER_LABELS, all, {
        script: "components/monthpicker/monthpicker.js",
      });
      const y = marked(months.YEAR_PICKER_LABELS);
      await translated(
        "YearPicker",
        months.YEAR_PICKER_LABELS,
        out(
          html`${months.YearPicker({ id: "y", name: "y", today: 2026, required: true, labels: y })}${
            months.YearPicker({ id: "y2", name: "y2", today: 2026, clearable: true, labels: y })
          }`,
        ),
        { script: "components/monthpicker/monthpicker.js" },
      );
      // One list of month names for the whole library (shared/labels.ts), and none in a script.
      const { MONTH_NAMES, MONTH_NAMES_SHORT } = await import("../../shared/labels.ts");
      check(
        DATE_PICKER_LABELS.months === MONTH_NAMES && DATE_PICKER_LABELS.monthsShort === MONTH_NAMES_SHORT &&
          months.MONTH_PICKER_LABELS.months === MONTH_NAMES &&
          months.MONTH_PICKER_LABELS.monthsShort === MONTH_NAMES_SHORT &&
          CALENDAR_LABELS.months === MONTH_NAMES &&
          !/"January"|"Jan"/.test(await readTextFile("components/monthpicker/monthpicker.js")),
        "DatePicker, MonthPicker and Calendar must share the one list of month names",
      );
      const ordered = out(months.MonthPicker({
        id: "o",
        name: "o",
        today: "2026-09",
        value: "2026-03",
        labels: { month: "{year}-{month}" },
      }));
      check(
        tagWith(ordered, 'id="o"').includes('data-label-month="{year}-{month}"') &&
          tagWith(ordered, 'id="o"').includes("data-monthpicker-fixed-names") &&
          ordered.includes(">2026-March</span>") &&
          ordered.includes('aria-label="2026-March"') &&
          !tagWith(out(months.MonthPicker({ id: "o", name: "o", today: "2026-09" })), 'id="o"').includes(
            "data-label-month=",
          ),
        "MonthPicker: labels.month does not word a month with its year, here and for the script",
      );
      check(
        months.formatMonth("2026-09") === "September 2026" &&
          months.formatMonth("2026-09", ["a"], "{year}/{month}") === "2026/?",
        "formatMonth: the default wording changed, or the pattern is not used",
      );
    }

    /* ------------------------------------------------------ Combobox */
    const cities = [{ value: "1", label: "1" }, { value: "2", label: "2" }];
    {
      const l = marked(COMBOBOX_LABELS);
      const all = out(html`${
        Combobox({
          id: "a",
          name: "a",
          options: cities,
          multi: true,
          creatable: true,
          required: true,
          value: ["1"],
          query: "3",
          total: 40,
          createForm: html`<input name="n" data-combobox-create-text>`,
          createAction: "/create",
          createButton: true,
          labels: l,
        })
      }${Combobox({ id: "b", name: "b", options: [cities[0]], required: true, clearable: true, labels: l })}${
        Combobox({ id: "c", name: "c", options: [], labels: l })
      }${
        // A tag field: its own rules' wording.
        Combobox({
          id: "t",
          name: "t",
          multi: true,
          creatable: true,
          tags: { pattern: "[a-z]+", max: 3, maxLength: 9 },
          options: cities,
          action: "/tags",
          required: true,
          labels: l,
        })}${
        // Limits of one have their own singular wording.
        Combobox({
          id: "u",
          name: "u",
          multi: true,
          creatable: true,
          tags: { max: 1, maxLength: 1 },
          options: cities,
          labels: l,
        })}`);
      await translated("Combobox", COMBOBOX_LABELS, all, { script: comboboxJs });

      // The list alone — a route's swap fragment — takes the same labels.
      const part = out(
        ComboboxList({ id: "l", options: [], labels: { empty: "«e»", navigate: "«n»", matchOther: "«{n}»" } }),
      );
      check(
        part.includes(">«e»</div>") && part.includes("«n»</span>") && part.includes(">«0»</span>") &&
          part.includes('data-label-match-other="«{n}»"') && !/data-label-match-one|No matches|navigate/.test(part),
        `ComboboxList: labels are not rendered, or not passed on to the script (${part})`,
      );
      const plainList = out(ComboboxList({ id: "l", options: cities }));
      check(
        !plainList.includes("data-label-") && plainList.includes("navigate</span>") &&
          plainList.includes(">2 matches</span>") &&
          out(ComboboxList({ id: "l", options: [cities[0]] })).includes(">1 match</span>"),
        "ComboboxList: the default wording must not travel (combobox.js holds it), and must read as before",
      );

      // One token, drawn once: a multi field carries an empty one in a
      // <template>, and combobox.js clones it for every token it adds.
      const multi = out(
        Combobox({ id: "m", name: "m", options: cities, multi: true, creatable: true, value: ["1"] }),
      );
      const blank = templateOf(multi, "data-combobox-token");
      const drawn =
        live(multi).match(/<span\s+class="chip chip--removable combobox__token"\s*>[\s\S]*?<\/span>/)?.[0] ?? "";
      const shape = (token: string) =>
        token.replace(/\s+/g, " ").replace(/>1</, "><").replace(/="[^"]*"/g, '=""').replace(/<svg[\s\S]*?<\/svg>/, "")
          .trim();
      check(
        blank.includes('aria-label="Remove {label}"') && blank.includes('data-combobox-remove=""') &&
          blank.includes('<input type="hidden" name="m" value="">') &&
          blank.includes('<input type="hidden" name="m-new" value="" data-combobox-new>') &&
          shape(blank).replace(/<input type="" name="" value="" data-combobox-new>/, "") === shape(drawn),
        `Combobox: the <template data-combobox-token> does not hold a token like the ones rendered (${blank} / ${drawn})`,
      );
      const tagged = out(Combobox({ multi: true, creatable: true, tags: true, options: [], id: "t", name: "t" }));
      check(
        templateOf(tagged, "data-combobox-token").includes('<input type="hidden" name="t" value="">') &&
          !templateOf(tagged, "data-combobox-token").includes("data-combobox-new") &&
          !live(tagged).includes("combobox__token") &&
          !out(Combobox({ id: "s", name: "s", options: cities })).includes("data-combobox-token"),
        "Combobox tags: no empty token for the script to clone (or a single Combobox carries one it never needs)",
      );
      const script = await readTextFile(comboboxJs);
      check(
        script.includes("template[data-combobox-token]") && script.includes("cloneNode(true)"),
        "combobox.js does not clone the template's token",
      );

      const needed = out(
        html`${Combobox({ id: "r", name: "r", options: cities, required: true })}${
          Combobox({ id: "q", name: "q", options: cities, required: true, multi: true, requiredMessage: "old" })
        }`,
      );
      check(
        needed.includes('data-combobox-required="Please select an item in the list."') &&
          needed.includes('data-combobox-required="old"'),
        "Combobox: the required wording changed, or requiredMessage no longer words one field",
      );
    }
    /* ------------------------------------------------ Input, Textarea */
    {
      const l = marked(INPUT_LABELS);
      const all = out(
        html`${Input({ type: "search", name: "q", labels: l })}${
          Input({ type: "search", name: "q2", expand: true, labels: l })
        }${Input({ name: "n", maxLength: 9, counter: true, labels: l })}${
          Input({
            type: "email",
            name: "e",
            domains: ["1.example", "2.example"],
            labels: l,
            selectLabels: marked(LIST_LABELS),
          })
        }${
          Input({ type: "tel", name: "p", countries: [{ code: "+1" }], labels: l, selectLabels: marked(LIST_LABELS) })
        }${Input({ name: "t", mask: "time", labels: l })}`,
      );
      await translated("Input", INPUT_LABELS, all, {
        // The two selects are Selects: their list is combobox.js's.
        script: ["components/input/input.js", comboboxJs],
        // The domains are the caller's.
        allow: ["example"],
      });
      const p = marked(PASSWORD_LABELS);
      await translated(
        "Input (password)",
        PASSWORD_LABELS,
        out(Input({ type: "password", name: "p", strength: true, strengthMin: 3, passwordLabels: p })),
        { script: "components/input/input.js" },
      );
      const plain = out(
        html`${Input({ name: "n", maxLength: 9, counter: true, value: "abc" })}${
          Textarea({ name: "m", maxLength: 9, counter: true })
        }`,
      );
      check(
        // The counter is read on demand (aria-describedby), not announced per keystroke.
        plain.includes('aria-live="off">3 / 9</span>') && plain.includes('aria-live="off">0 / 9</span>') &&
          !plain.includes("data-label-counter"),
        `Input / Textarea: the counter's default wording changed, or travels when it need not (${plain})`,
      );
      const counted = out(
        Textarea({ name: "m", maxLength: 9, counter: true, value: "ab", labels: { counter: "{n} de {max}" } }),
      );
      check(
        counted.includes('data-label-counter="{n} de {max}">2 de 9</span>'),
        "Textarea: labels.counter does not word the counter, here and for the script",
      );

      // A picker's own labels go through `pickerLabels`, whichever picker the type renders.
      // (`format` is a setting: a marker there throws.)
      const dateMarks = { ...marked(DATE_PICKER_LABELS), format: DATE_PICKER_LABELS.format };
      const picked = {
        date: out(Input({ type: "date", name: "d", pickerLabels: dateMarks })),
        week: out(Input({ type: "week", name: "w", pickerLabels: dateMarks })),
        month: out(Input({ type: "month", name: "m", pickerLabels: marked(months.MONTH_PICKER_LABELS) })),
        time: out(Input({ type: "time", name: "t", pickerLabels: marked(TIME_PICKER_LABELS) })),
      };
      const reaches = (markup: string, defaults: Dict, key: string) =>
        markup.includes(`«#${names(defaults).indexOf(key)}»`);
      check(
        reaches(picked.date, DATE_PICKER_LABELS, "dayPart") && reaches(picked.date, DATE_PICKER_LABELS, "panel") &&
          !picked.date.includes("Enter a") && reaches(picked.week, DATE_PICKER_LABELS, "weekPlaceholder") &&
          reaches(picked.week, DATE_PICKER_LABELS, "weekColumn") &&
          reaches(picked.month, months.MONTH_PICKER_LABELS, "placeholder") &&
          reaches(picked.month, months.MONTH_PICKER_LABELS, "previous") &&
          reaches(picked.time, TIME_PICKER_LABELS, "hours") && reaches(picked.time, TIME_PICKER_LABELS, "toggle"),
        "Input: pickerLabels does not reach the DatePicker (date, week), MonthPicker (month) or TimePicker (time)",
      );
    }

    // Select passes its labels on to the list it renders; DateTimePicker its dateLabels to the date part.
    {
      const { Select } = await import("../../components/select/select.ts");
      const { DateTimePicker: Both } = await import("../../components/datetimepicker/datetimepicker.ts");
      const list = out(Select({
        id: "s",
        name: "s",
        options: cities,
        labels: { navigate: "«n»", select: "«s»", matchOther: "«{n}»", empty: "«e»" },
      }));
      check(
        list.includes("«n»</span>") && list.includes("«s»</span>") && list.includes(">«2»</span>") &&
          list.includes('data-label-match-other="«{n}»"') && list.includes('data-label-empty="«e»"') &&
          !/navigate|matches/.test(list),
        `Select: labels do not reach the hint bar and the notes of its list (${list.slice(-600)})`,
      );
      const both = out(Both({
        id: "d",
        name: "d",
        today,
        dateLabels: { yearPart: "«year»", panel: "«cal»" },
        timeLabels: { hours: "«h»" },
      }));
      check(
        both.includes('aria-label="«year»"') && both.includes('aria-label="«cal»"') &&
          both.includes('aria-label="«h»"') && !both.includes('aria-label="Year"'),
        "DateTimePicker: dateLabels must reach its DatePicker, beside timeLabels",
      );
    }
  }
  // DataTable and RowActions, Slider, Progress and Spinner, and the document
  // shell (createCoreTemplate). Choice prints no text of its own.
  {
    const table = await import("../../components/data-table/data-table.ts");
    const { DATA_TABLE_LABELS, ROW_ACTIONS_LABELS } = table;
    const { DROPDOWN_LABELS: MENU_LABELS } = await import("../../components/dropdown/dropdown.ts");
    const { SLIDER_LABELS, Slider } = await import("../../components/slider/slider.ts");
    const { PROGRESS_LABELS, Progress, ProgressRing, Spinner, SPINNER_LABELS } = await import(
      "../../components/progress/progress.ts"
    );
    const { CORE_LABELS, createCoreTemplate } = await import("../../templates/core.ts");
    const { CONFIRM_MODAL_LABELS: ASK_LABELS } = await import("../../components/modal/modal.ts");
    const { INLINE_EDIT_LABELS } = await import("../../components/inline-edit/inline-edit.ts");

    type Row = { id: string; a: string };
    const rows: Row[] = [{ id: "1", a: "2" }, { id: "3", a: "4" }];
    const rowKey = (row: Row) => row.id;
    const column = { key: "a", label: "5" };
    const many = Array.from({ length: 10 }, (_, i) => String(i));
    const bulk = html`<button type="submit">6</button>`;

    {
      const l = marked(DATA_TABLE_LABELS);
      // A select filter is a Select and a text filter an Input: the hint bar
      // under the list and the search box's clear button are worded through
      // `selectLabels` and `inputLabels`.
      const hints = { navigate: "«n»", select: "«s»", matchOne: "«m» {n}", matchOther: "«m» {n}" };
      // Every opt-in at once: selection with the "select all" offer, row
      // actions, detail rows (one of them lazy), a Columns menu long enough
      // to get its search box, and server-driven column filters.
      const full = table.DataTable<Row>({
        id: "t",
        responsive: "cards",
        sort: { key: "a", dir: "asc" },
        buildSortHref: (key, dir) => `/t?sort=${key}&dir=${dir}`,
        columns: [
          { ...column, sortable: true },
          { key: "b", label: "7", sortable: true, filter: { type: "text" } },
          { key: "c", label: "8", filter: { type: "select", options: many.map((value) => ({ value })) } },
          ...many.map((key) => ({ key: `k${key}`, label: key })),
        ],
        rows,
        rowKey,
        selectable: true,
        selected: ["1"],
        bulkAction: "/bulk",
        bulkActions: bulk,
        selectAll: { total: 40 },
        rowActions: () => html`9`,
        pinEnd: true,
        rowDetail: (row) => (row.id === "1" ? html`0` : undefined),
        rowDetailAction: (row) => (row.id === "3" ? "/detail" : undefined),
        columnToggle: true,
        filterAction: "/filter",
        labels: l,
        selectLabels: hints,
      });
      // The other branches: filters that run on the page, and no rows at all.
      const client = table.DataTable<Row>({
        id: "c",
        columns: [{ ...column, filter: { type: "text" } }],
        rows,
        rowKey,
        labels: l,
        inputLabels: { clear: "«c»" },
      });
      const unsorted = table.DataTable<Row>({
        id: "u",
        responsive: "cards",
        buildSortHref: (key, dir) => `/t?sort=${key}:${dir}`,
        columns: [{ ...column, sortable: true }],
        rows,
        rowKey,
        labels: l,
        selectLabels: hints,
      });
      const none = table.DataTable<Row>({ id: "e", columns: [column], rows: [], rowKey, labels: l });
      // The data-grid opt-ins: a one-row and a two-row section (both counts)
      // with a subtotal, a column of tiny bars, an editable column, pushes.
      type GridRow = Row & { g: string; n: number[] };
      const grid = table.DataTable<GridRow>({
        id: "g",
        columns: [
          { key: "a", label: "5", edit: { action: (row) => `/cell?id=${row.id}` } },
          { key: "n", label: "7", chart: { type: "bars" } },
        ],
        rows: [{ id: "1", a: "2", g: "x", n: [1, 2] }, { id: "3", a: "4", g: "y", n: [3, 4] }, {
          id: "5",
          a: "6",
          g: "y",
          n: [5, 6],
        }],
        rowKey,
        rowGroup: (row) => row.g,
        groups: { collapsible: true, count: true, subtotal: () => ({}) },
        live: { channel: "c", action: "/row?key={key}" },
        totals: { n: "12" },
        labels: l,
        editLabels: marked(INLINE_EDIT_LABELS),
      });
      await translated("DataTable", DATA_TABLE_LABELS, out(html`${full}${client}${unsorted}${none}${grid}`), {
        // Whatever `data-label-*` its filter controls and menu carry is read by their own scripts.
        script: [
          "components/data-table/data-table.js",
          "components/inline-edit/inline-edit.js",
          "components/combobox/combobox.js",
          "components/select/select.js",
          "components/dropdown/dropdown.js",
          "components/input/input.js",
          "shared/js/filter.js",
          "shared/js/selection.js",
        ],
      });
    }
    {
      const l = marked(ROW_ACTIONS_LABELS);
      const items = [{ label: "1", href: "#" }, { label: "2", post: "/x", danger: true }];
      await translated(
        "RowActions",
        ROW_ACTIONS_LABELS,
        out(
          html`${table.RowActions({ id: "r", items, labels: l })}${
            table.RowActions({ id: "m", display: "menu", items, labels: l, dropdownLabels: marked(MENU_LABELS) })
          }`,
        ),
      );
    }
    await translated(
      "Slider",
      SLIDER_LABELS,
      out(Slider({ id: "s", name: "s", label: "1", range: true, labels: marked(SLIDER_LABELS) })),
      { script: "components/slider/slider.js" },
    );
    {
      const l = marked(PROGRESS_LABELS);
      await translated(
        "Progress",
        PROGRESS_LABELS,
        out(
          html`${Progress({ value: 40, showValue: true, labels: l })}${
            ProgressRing({ value: 40, showValue: true, labels: l })
          }`,
        ),
      );
      const bare = out(
        html`${Progress({ value: 40, labels: l })}${ProgressRing({ value: 40, showValue: true, labels: l })}`,
      );
      check(
        count(bare, "«#0»40") === 2 && !bare.includes("40%"),
        `Progress / ProgressRing: labels.percent must word the value everywhere it is printed (${bare})`,
      );
    }
    await translated("Spinner", SPINNER_LABELS, out(Spinner({ labels: marked(SPINNER_LABELS) })));

    // Round 4 display: BeforeAfter, ActivityHeatmap, the shortcut dialog and its keys.
    {
      const { BEFORE_AFTER_LABELS, BeforeAfter } = await import("../../components/before-after/before-after.ts");
      const { ACTIVITY_HEATMAP_LABELS, ActivityHeatmap } = await import(
        "../../components/activity-heatmap/activity-heatmap.ts"
      );
      const keys = await import("../../components/shortcuts/shortcuts.ts");
      await translated(
        "BeforeAfter",
        BEFORE_AFTER_LABELS,
        out(BeforeAfter({ before: html`1`, after: html`2`, labels: marked(BEFORE_AFTER_LABELS) })),
        { script: "components/before-after/before-after.js" },
      );
      // A year and a bit, so every month and weekday name shows; counts 0, 1 and more for every day wording.
      const year = Array.from({ length: 400 }, (_, i) => ({
        date: new Date(Date.UTC(2025, 10, 1) + i * 86_400_000).toISOString().slice(0, 10),
        count: i % 3,
      }));
      const hl = marked(ACTIVITY_HEATMAP_LABELS);
      await translated(
        "ActivityHeatmap",
        ACTIVITY_HEATMAP_LABELS,
        out(
          html`${ActivityHeatmap({ id: "h", title: "1", days: year, weeks: 60, labels: hl })}${
            ActivityHeatmap({ id: "h1", title: "1", days: [{ date: "2026-01-01", count: 1 }], weeks: 1, labels: hl })
          }${
            ActivityHeatmap({
              id: "h2",
              title: "1",
              hours: [{ weekday: 1, hour: 0, count: 1 }, { weekday: 2, hour: 0, count: 2 }],
              labels: hl,
            })
          }`,
        ),
      );
      const sl = marked(keys.SHORTCUTS_LABELS);
      await translated(
        "ShortcutsDialog",
        keys.SHORTCUTS_LABELS,
        out(html`${keys.ShortcutsDialog({ labels: sl })}${keys.ShortcutKeys({ keys: "g b / k", labels: sl })}`),
        { script: "components/shortcuts/shortcuts.js" },
      );
      const shellView = { requestId: "1", runtimePath: "/x.js", path: "/", asset: (p: string) => p, query: {} };
      const page = (options: Parameters<typeof createCoreTemplate>[0]) =>
        out(createCoreTemplate(options).render({ body: html`1`, title: "2" }, shellView) as Html);
      check(
        page({}).includes("data-shortcuts-dialog") === false &&
          page({ shortcutsDialog: { id: "keys" } }).includes('id="keys"') &&
          page({ shortcutsDialog: true }).includes("data-shortcuts-dialog"),
        "createCoreTemplate({ shortcutsDialog }): off by default, on with true or props",
      );
    }

    const view = { requestId: "1", runtimePath: "/__rapid/ui.js", path: "/", asset: (p: string) => p, query: {} };
    const page = (options: Parameters<typeof createCoreTemplate>[0]) =>
      out(createCoreTemplate(options).render({ body: html`1`, title: "2" }, view) as Html);
    // The shell's own text; the parts it renders are checked just below.
    await translated(
      "createCoreTemplate",
      CORE_LABELS,
      page({ labels: marked(CORE_LABELS), confirmDialog: false, toastRegion: false }),
    );
    {
      // The page's ConfirmModal and LoadingBar take their props through the shell.
      const asked = page({ confirmDialog: { labels: marked(ASK_LABELS) }, loadingBar: { ariaLabel: "«bar»" } });
      const left = Object.values(ASK_LABELS).filter((text) => asked.includes(String(text)));
      check(
        Object.keys(ASK_LABELS).every((_, i) => asked.includes(`«#${i}»`)) && left.length === 0,
        `createCoreTemplate({ confirmDialog: { labels } }) does not reach the ConfirmModal (${left.join(" | ")})`,
      );
      check(
        asked.includes('aria-label="«bar»"') && asked.includes("data-loading-bar"),
        "createCoreTemplate({ loadingBar: { ariaLabel } }) does not reach the LoadingBar",
      );
      // #162: head and bodyEnd, fixed or per request, then the route's own.
      const slots = out(
        createCoreTemplate({
          head: (_d, v) => html`<meta name="core-head" content="${v.path}">`,
          bodyEnd: html`<template data-core-end></template>`,
          toastRegion: false,
          confirmDialog: false,
        }).render(
          {
            body: html`<main>1</main>`,
            head: html`<link rel="preload" href="/r.png" as="image">`,
            bodyEnd: html`<template data-route-end></template>`,
          },
          view,
        ) as Html,
      );
      const at = (needle: string) => slots.indexOf(needle);
      check(
        at('<meta name="core-head" content="/">') > 0 && at('<link rel="preload"') > at('name="core-head"') &&
          at('<link rel="preload"') < at("</head>") && at("data-core-end") > at("ui.js") &&
          at("data-route-end") > at("data-core-end") && at("data-route-end") < at("</body>"),
        `createCoreTemplate: head/bodyEnd slots and the route's own are missing or out of order (${slots})`,
      );
      const none = out(createCoreTemplate({ bodyEnd: () => undefined }).render({ body: html`1` }, view) as Html);
      check(
        none === out(createCoreTemplate({}).render({ body: html`1` }, view) as Html),
        "createCoreTemplate: a slot function returning undefined changed the document",
      );
      const plain = page({ confirmDialog: true, loadingBar: true });
      check(
        plain === page({ loadingBar: true }) && plain.includes(">Are you sure?<") &&
          plain.includes("data-loading-bar") &&
          plain.includes(">Skip to content</a>") && !page({ confirmDialog: false }).includes("data-confirm-dialog"),
        "createCoreTemplate: `true` / `false` for confirmDialog and loadingBar stopped meaning what they did",
      );
    }

    // A language is translated once; a label at the call site still wins.
    {
      const TableDe = withLabels(table.DataTable, { empty: "Nichts", selectAllRows: "Alle Zeilen" });
      const props = { id: "w", columns: [column], rowKey, selectable: true };
      const de = out(html`${TableDe({ ...props, rows })}${TableDe({ ...props, rows: [] })}`);
      check(
        de.includes('aria-label="Alle Zeilen"') && de.includes(">Nichts</div>") && !de.includes("Nothing to show.") &&
          de.includes('aria-label="Select row 1"'),
        `withLabels(DataTable) does not replace the defaults it was given, and only those (${de})`,
      );
      const site = out(TableDe({ ...props, rows: [], labels: { empty: "Leer" } }));
      check(
        site.includes(">Leer</div>") && !site.includes("Nichts") &&
          // A table with no rows offers no select-all, so its words are checked with rows.
          !site.includes("Alle Zeilen") &&
          out(TableDe({ ...props, rows, labels: { empty: "Leer" } })).includes('aria-label="Alle Zeilen"'),
        "withLabels(DataTable): a label passed at the call site must win, and the others stay",
      );
    }

    // The older props still work and are the last word; `ariaLabel` wins over the spelling it replaces.
    {
      const shows = (name: string, markup: Html, ...needles: string[]) => {
        const text = out(markup);
        for (const needle of needles) check(text.includes(needle), `${name} is ignored (${needle} not in the markup)`);
        return text;
      };
      const base = { id: "a", columns: [column], rows, rowKey };
      const picked = { ...base, selectable: true, selected: ["1"], bulkActions: bulk };

      shows(
        "DataTable labels.countOne / countOther",
        table.DataTable<Row>({
          ...picked,
          selected: ["1", "3"],
          labels: { countOne: "new one", countOther: "new {n}" },
        }),
        ">new 2</span>",
        'data-label-count-one="new one"',
        'data-label-count-other="new {n}"',
      );
      check(
        !/data-(one|other)=/.test(out(table.DataTable<Row>(picked))),
        "DataTable: the default count wording must not travel (data-table.js holds it)",
      );

      shows(
        "DataTable labels.selectAll / allSelected / clearSelection",
        table.DataTable<Row>({
          ...picked,
          selectAll: { total: 1234 },
          labels: { selectAll: "every {n}", allSelected: "all {n} in", clearSelection: "undo" },
        }),
        'data-label-select-all="every 1,234"',
        ">every 1,234</button>",
        'data-label-all-selected="all 1,234 in"',
        'data-label-clear-selection="undo"',
      );

      shows(
        "DataTable labels.empty",
        table.DataTable<Row>({ ...base, rows: [], labels: { empty: "new" } }),
        ">new</div>",
      );

      const pinned = { ...base, pinEnd: true };
      shows(
        "DataTable ariaLabel",
        table.DataTable<Row>({ ...pinned, title: "5", ariaLabel: "new" }),
        'aria-label="new"',
      );
      // The title names a titled table: the label is only what an untitled one falls back to.
      shows(
        "DataTable title as the scroll box's name",
        table.DataTable<Row>({ ...pinned, title: "5", labels: { scroll: "label" } }),
        'role="group" aria-label="5"',
      );
      shows(
        "DataTable labels.scroll",
        table.DataTable<Row>({ ...pinned, labels: { scroll: "label" } }),
        'role="group" aria-label="label"',
      );

      const item = [{ label: "1", href: "#" }];
      for (const display of ["strip", "menu"] as const) {
        shows(
          `RowActions ariaLabel (${display})`,
          table.RowActions({ id: "r", display, ariaLabel: "new", items: item }),
          '<span class="sr-only">new</span>',
          'role="group" aria-label="new"',
        );
      }

      shows(
        "Spinner ariaLabel",
        Spinner({ ariaLabel: "new", labels: { loading: "least" } }),
        'aria-label="new"',
      );
    }
  }
  // The components added last (ChoiceCard, Section and LogoCloud print no word of their own).
  {
    const { FILE_INPUT_LABELS, FileInput } = await import("../../components/file-input/file-input.ts");
    const { Repeater, REPEATER_LABELS } = await import("../../components/repeater/repeater.ts");
    const { SORTABLE_LABELS, SortableList } = await import("../../components/sortable/sortable.ts");
    const { INLINE_EDIT_LABELS, InlineEdit } = await import("../../components/inline-edit/inline-edit.ts");
    const { COMPARE_TABLE_LABELS, CompareTable } = await import("../../components/compare-table/compare-table.ts");
    const { CHAT_LABELS, ChatComposer, ChatList, ChatTyping } = await import("../../components/chat/chat.ts");
    const { LIVE_STATUS_LABELS, LiveStatus } = await import("../../components/live-status/live-status.ts");
    const { LIVE_FEED_LABELS, LiveFeed } = await import("../../components/live-feed/live-feed.ts");
    const { Presence, PRESENCE_LABELS } = await import("../../components/presence/presence.ts");
    const { LOADING_BAR_LABELS, LoadingBar } = await import("../../components/loading-bar/loading-bar.ts");
    const { LOAD_MORE_LABELS, LoadMore } = await import("../../components/load-more/load-more.ts");

    await translated(
      "FileInput",
      FILE_INPUT_LABELS,
      // A stored file brings the no-script "Remove {name}" flag, a size limit the words a size is said in.
      out(FileInput({ id: "f", name: "f", maxSize: 1, value: { name: "1" }, labels: marked(FILE_INPUT_LABELS) })),
      { script: ["components/file-input/file-input.js", "shared/js/files.js"] },
    );
    await translated(
      "Repeater",
      REPEATER_LABELS,
      out(Repeater({
        id: "r",
        name: "r",
        row: () => html``,
        rows: [{}],
        min: 1,
        max: 2,
        reorder: true,
        labels: marked(REPEATER_LABELS),
      })),
      { script: "components/repeater/repeater.js" },
    );
    await translated(
      "SortableList",
      SORTABLE_LABELS,
      out(SortableList({
        id: "s",
        items: [{ id: "a", label: "1" }, { id: "b", label: "2" }],
        fallback: true,
        labels: marked(SORTABLE_LABELS),
      })) +
        out(SortableList({
          id: "g",
          orientation: "grid",
          items: [{ id: "a", label: "1" }],
          labels: marked(SORTABLE_LABELS),
        })),
      { script: "components/sortable/sortable.js" },
    );
    await translated(
      "InlineEdit",
      INLINE_EDIT_LABELS,
      out(InlineEdit({ id: "e", name: "e", ariaLabel: "1", labels: marked(INLINE_EDIT_LABELS) })),
      { script: "components/inline-edit/inline-edit.js" },
    );
    await translated(
      "CompareTable",
      COMPARE_TABLE_LABELS,
      out(CompareTable({
        id: "c",
        caption: "1",
        plans: [{ name: "2", recommended: true }, { name: "3" }, { name: "4" }],
        groups: [
          { title: "8", features: [{ label: "5", hint: "6", values: [true, false, "7"] }] },
          { title: "9", features: [{ label: "10", values: [] }, { label: "11", values: [] }] },
        ],
        collapsible: true,
        labels: marked(COMPARE_TABLE_LABELS),
      })),
    );
    {
      const l = marked(CHAT_LABELS);
      const statuses = ["sending", "sent", "delivered", "read", "failed"] as const;
      await translated(
        "Chat",
        CHAT_LABELS,
        out(html`${
          ChatList({
            id: "l",
            ariaLabel: "1",
            entries: statuses.map((status) => ({ direction: "out" as const, content: "2", status })),
            labels: l,
          })
        }${ChatTyping({ labels: l })}${ChatComposer({ id: "c", labels: l })}`),
        { script: "components/chat/chat.js" },
      );
    }
    await translated(
      "LiveStatus",
      LIVE_STATUS_LABELS,
      out(LiveStatus({ labels: marked(LIVE_STATUS_LABELS) })),
      { script: "components/live-status/live-status.js" },
    );
    await translated(
      "LiveFeed",
      LIVE_FEED_LABELS,
      out(LiveFeed({ id: "f", channel: "c", labels: marked(LIVE_FEED_LABELS) })),
      { script: "components/live-feed/live-feed.js" },
    );
    await translated(
      "Presence",
      PRESENCE_LABELS,
      out(Presence({
        id: "p",
        channel: "c",
        users: [{ id: "a", name: "1" }, { id: "b", name: "2" }, { id: "c", name: "3" }],
        max: 1,
        labels: marked(PRESENCE_LABELS),
      })),
      { script: "components/presence/presence.js" },
    );
    await translated("LoadingBar", LOADING_BAR_LABELS, out(LoadingBar({ labels: marked(LOADING_BAR_LABELS) })));
    await translated(
      "LoadMore",
      LOAD_MORE_LABELS,
      out(LoadMore({ id: "m", href: "#", labels: marked(LOAD_MORE_LABELS) })),
      { script: "components/load-more/load-more.js" },
    );

    {
      const { EXPLORER_LABELS, Explorer } = await import("../../components/explorer/explorer.ts");
      const row = { kind: "folder" as const, id: "a", label: "A", href: "#" };
      await translated(
        "Explorer",
        EXPLORER_LABELS,
        out(Explorer({
          id: "x",
          ariaLabel: "X",
          items: [row],
          tree: { nodes: [{ label: "A" }], search: true },
          search: true,
          actions: () => ({ menu: [{ label: "B", href: "#" }] }),
          labels: marked(EXPLORER_LABELS),
          treeLabels: { searchPlaceholder: "1", searchClear: "1", empty: "1" },
        })),
        { own: false, script: "shared/js/filter.js" },
      );
    }

    // Each script keeps the English only as a fallback for hand-written markup: beside the attribute it reads.
    for (
      const [file, attr, english] of [
        ["file-input", "data-label-empty", "No file chosen"],
        ["repeater", "data-label-removed", "Row {n} removed."],
        ["sortable", "data-label-lifted", "{item} lifted. Position {position} of {total}."],
        ["inline-edit", "data-label-failed", "Could not save. Try again."],
        ["live-status", "data-label-offline", "You are offline."],
        ["live-feed", "data-label-show", "Show {n} new"],
        ["presence", "data-label-joined", "{name} joined"],
        ["load-more", "data-label-end", "No more to load"],
      ]
    ) {
      const script = await readTextFile(`components/${file}/${file}.js`);
      check(
        script.includes(`"${attr}"`) && script.includes(`"${english}"`),
        `${file}.js: ${attr} needs its English fallback for hand-written markup`,
      );
    }

    // The name a caller gives (`ariaLabel`) wins over the default name in `labels`; the default is translatable.
    {
      const feed = (props: Record<string, unknown>) => out(LiveFeed({ id: "f", channel: "c", ...props }));
      check(
        feed({}).includes('aria-label="Live updates"') &&
          feed({ labels: { name: "«name»" } }).includes('aria-label="«name»"') &&
          feed({ ariaLabel: "«own»", labels: { name: "«name»" } }).includes('aria-label="«own»"') &&
          !feed({ labelledBy: "h", labels: { name: "«name»" } }).includes("«name»"),
        "LiveFeed: ariaLabel must win over labels.name, and labelledBy over both",
      );
      check(
        out(LoadingBar()).includes('aria-label="Loading"') &&
          out(LoadingBar({ labels: { name: "«name»" } })).includes('aria-label="«name»"') &&
          out(LoadingBar({ ariaLabel: "«own»", labels: { name: "«name»" } })).includes('aria-label="«own»"'),
        "LoadingBar: ariaLabel must win over labels.name",
      );
      // The size words travel only with a size limit: a field without one renders as it did.
      check(
        !out(FileInput({ id: "f", name: "f" })).includes("data-label-size") &&
          out(FileInput({ id: "f", name: "f", maxSize: 1 })).includes('data-label-size-kb="{n} KB"'),
        "FileInput: the size labels belong to a field with maxSize, and only to it",
      );
    }

    // Explorer: server-driven parts are links and a GET form that rAPId swaps in place; the client parts say so.
    {
      const { Explorer } = await import("../../components/explorer/explorer.ts");
      type Row = import("../../components/explorer/explorer.ts").ExplorerItem & { clicks: number };
      const items: Row[] = [
        { kind: "folder", id: "f", label: "Folder", href: "/f", clicks: 3 },
        { kind: "item", id: "i", label: "Item", sheet: "sheet-i", clicks: 7 },
      ];
      const server = out(Explorer<Row>({
        id: "ex",
        ariaLabel: "Things",
        items,
        columns: [{ key: "clicks", label: "Clicks", numeric: true, tile: true }],
        view: "grid",
        viewHref: (view) => `/things?show=${view}`,
        search: { action: "/things", value: "pri", fields: { show: "grid" } },
        actions: (row) => ({ quick: [{ label: "Copy", icon: "copy", copy: `/s/${row.id}` }], menu: [] }),
      }));
      const client = out(Explorer<Row>({ id: "ex", ariaLabel: "Things", items, search: true }));
      const bare = out(Explorer<Row>({ id: "ex", ariaLabel: "Things", items, switcher: false }));
      check(
        server.includes('data-view="grid"') && server.includes('href="/things?show=list"') &&
          server.includes('data-target="#ex"') && server.includes('data-swap="outer"') &&
          server.includes('aria-current="true"') && !server.includes("explorer__views js-only"),
        "Explorer: viewHref renders the switch as swapping links with the current view marked",
      );
      check(
        /<form[^>]*method="get"[^>]*action="\/things"[^>]*data-method="get"/.test(server) &&
          server.includes('name="show" value="grid"') && server.includes('value="pri"') &&
          !server.includes("data-filter-scope"),
        "Explorer: a server search is a GET form that keeps the other fields and is not filtered on the page",
      );
      check(
        server.includes('data-copy="/s/i"') && (server.match(/data-copy="\/s\/i"/g) ?? []).length === 2,
        "Explorer: a quick action is on the row and in its ⋮ menu",
      );
      check(
        server.includes('href="/f"') && server.includes('data-sheet-open="#sheet-i"') &&
          server.includes("explorer__cell--tile") && server.includes("data-explorer-context"),
        "Explorer: a folder links, an item opens its sheet, a tile column is marked, right-click is on with actions",
      );
      check(
        client.includes("data-filter-scope") && client.includes("data-table-search") &&
          client.includes("explorer__views js-only") && client.includes('data-explorer-view="grid"') &&
          client.includes("data-filter-empty") && client.includes("explorer--flat") &&
          !client.includes("data-explorer-context"),
        "Explorer: search: true filters on the page, the client switch is buttons hidden without script",
      );
      check(
        !bare.includes("explorer__views") && !bare.includes("data-table__toolbar"),
        "Explorer: switcher: false with nothing else draws no top row",
      );
      const deep = (phone?: "picker" | "hidden") =>
        out(Explorer<Row>({
          id: "ex",
          ariaLabel: "Things",
          items,
          tree: {
            phone,
            nodes: [{
              label: "A",
              children: [{
                label: "B",
                href: "/b",
                badge: 4,
                children: [{
                  label: "C",
                  href: "/c",
                  children: [{
                    label: "D",
                    href: "/d",
                    children: [{
                      label: "E",
                      href: "/e",
                      children: [{ label: "F", href: "/f", children: [{ label: "B", href: "/g", active: true }] }],
                    }],
                  }],
                }],
              }],
            }],
          },
        }));
      const picker = deep();
      check(
        picker.includes('<details class="explorer__picker">') &&
          picker.includes('<span class="explorer__pick-link explorer__pick-link--group">') &&
          picker.includes('href="/b"') && picker.includes('class="explorer__pick-badge">4<') &&
          /explorer__pick--l5"><a class="explorer__pick-link" href="\/g" aria-current="page"/.test(picker) &&
          !picker.includes("explorer__pick--l6") && /explorer__picker-current">B</.test(picker),
        "Explorer: the phone picker lists every folder as a link, indented to five levels, the current one marked",
      );
      check(!deep("hidden").includes("explorer__picker"), "Explorer: tree.phone: hidden renders no picker");
      // A downstream Links list (0.35.0 gaps): every server swap targets the explorer, post items carry CSRF, folders opt out.
      const wired = out(Explorer<Row>({
        id: "ex",
        ariaLabel: "Things",
        items,
        columns: [{ key: "clicks", label: "Clicks", numeric: true, sortable: true }],
        sort: { key: "clicks", dir: "desc" },
        buildSortHref: (key, dir) => `/things?sort=${key}:${dir}`,
        csrfToken: "tok",
        selectable: true,
        bulkAction: "/things/bulk",
        bulkActions: html`<button type="submit" name="op" value="x">X</button>`,
        rowSelectable: (row) => row.kind === "item",
        selectAll: { total: 40 },
        actions: (row) => ({ menu: [{ label: "Trash", post: `/things/${row.id}/trash` }] }),
      }));
      check(
        !wired.includes('data-target="#ex-table"') && /class="data-table__sort"[^>]*data-target="#ex"/.test(wired) &&
          /<form class="data-table__form"[^>]*data-target="#ex"/.test(wired),
        "Explorer: the table's sort links and bulk form swap the explorer, not the table inside it",
      );
      check(
        (wired.match(/name="_csrf" value="tok"/g) ?? []).length === 3,
        "Explorer: csrfToken reaches the bulk form and each row menu's post item",
      );
      check(
        /data-row-key="i"[\s\S]*?data-select-row/.test(wired) &&
          !/data-row-key="f"[^]*?<\/tr>/.exec(wired)![0].includes("data-select-row"),
        "Explorer: rowSelectable leaves a folder row without a checkbox",
      );
      const stripped = out(Explorer<Row>({
        id: "ex",
        ariaLabel: "Things",
        items,
        actionsDisplay: "strip",
        actions: (row) => ({ menu: [{ label: "Open", href: `/${row.id}` }] }),
      }));
      check(
        stripped.includes('class="explorer explorer--flat explorer--strip"') &&
          stripped.includes('id="ex-act-i-strip"') && stripped.includes('id="ex-act-i-menu"') &&
          (stripped.match(/class="explorer__strip"/g) ?? []).length === 2 &&
          !wired.includes("explorer__strip") && !wired.includes("explorer--strip"),
        'Explorer: actionsDisplay: "strip" renders the strip beside the menu; the default renders the menu alone',
      );
      const named = out(Explorer<Row>({
        id: "ex",
        ariaLabel: "Things",
        wrap: "word",
        items: [{
          kind: "item",
          id: "q",
          label: "go.example.com/q3",
          labelHtml: html`go.example.com/<wbr>q3`,
          clicks: 1,
        }],
        actions: () => ({ menu: [{ label: "Open", href: "/q" }] }),
      }));
      check(
        named.includes('<span class="explorer__label">go.example.com/<wbr>q3</span>') &&
          named.includes('aria-label="Actions for go.example.com/q3"') &&
          !/aria-label="[^"]*<wbr>/.test(named) &&
          named.includes("explorer--wrap-word") && !wired.includes("explorer--wrap-"),
        'Explorer: labelHtml draws the name with its markup, the ⋮ menu keeps the plain label, wrap: "word" sets its class',
      );
      const { DataTable } = await import("../../components/data-table/data-table.ts");
      check(
        out(DataTable<Row>({
          id: "plain",
          columns: [{ key: "clicks", label: "Clicks", sortable: true }],
          rows: items,
          rowKey: (row) => row.id,
          buildSortHref: (key, dir) => `?sort=${key}:${dir}`,
        })).includes('data-target="#plain"'),
        "DataTable: without swapTarget the table swaps itself",
      );
    }

    // withLabels: a language's defaults once; a call-site label still wins, the rest stay.
    {
      const PresenceDe = withLabels(Presence, { none: "Niemand sonst ist hier", joined: "{name} ist da" });
      const de = out(PresenceDe({ id: "p", channel: "c" }));
      check(
        de.includes(">Niemand sonst ist hier</span>") && de.includes('data-label-joined="{name} ist da"') &&
          !de.includes("Nobody else is here") && de.includes('data-label-left="{name} left"'),
        `withLabels(Presence) does not replace the defaults it was given, and only those (${de})`,
      );
      const site = out(PresenceDe({ id: "p", channel: "c", labels: { none: "Keiner da" } }));
      check(
        site.includes(">Keiner da</span>") && !site.includes("Niemand sonst") &&
          site.includes('data-label-joined="{name} ist da"'),
        "withLabels(Presence): a label passed at the call site must win, the rest staying translated",
      );
    }
  }

  // A language is translated once, not at every call site; a call site still wins.
  {
    const ViewerFr = withLabels(Viewer, { close: "Fermer", prev: "Image précédente" });
    const items = [{ src: "1.jpg", alt: "" }];
    const fr = out(ViewerFr({ id: "l", items }));
    check(
      fr.includes('aria-label="Fermer"') && fr.includes('aria-label="Image précédente"') &&
        !fr.includes('aria-label="Close"') && fr.includes('aria-label="Next image"'),
      `withLabels does not change a component's defaults (${fr})`,
    );
    const site = out(ViewerFr({ id: "l", items, labels: { close: "Schließen" } }));
    check(
      site.includes('aria-label="Schließen"') && !site.includes("Fermer") &&
        site.includes('aria-label="Image précédente"'),
      "withLabels: a label passed at the call site must win, and the others stay",
    );
  }

  // The older one-off props still work, and `ariaLabel` wins over the spelling it replaces.
  {
    const has = (name: string, markup: Html, ...needles: string[]) => {
      const text = out(markup);
      for (const needle of needles) check(text.includes(needle), `${name} is ignored (${needle} not in the markup)`);
      return text;
    };
    has("Carousel ariaLabel", Carousel({ ariaLabel: "new", items: [] }), 'aria-label="new"');
    has("Lightbox ariaLabel", Viewer({ id: "l", items: [], ariaLabel: "new" }), 'aria-label="new"');
    has("Editor ariaLabel", Editor({ id: "e", name: "e", mode: "html", ariaLabel: "new" }), 'aria-label="new"');
    has(
      "ConsentBanner accept / reject",
      ConsentBanner({ title: "1", body: "2", labels: { accept: "yes", reject: "no" } }),
      ">yes<",
      ">no<",
    );
  }
}

/* ---------------- built-in text: components m–z, the layouts, the templates */
// Every string a component prints of its own is a key of its `XLabels`:
// rendered with each key replaced by a marker, every marker shows and no
// English is left; a `data-label-*` attribute has a script (or stylesheet)
// that reads it; older props for the same text and name still work.
{
  const { withLabels } = await import("../../shared/labels.ts");
  const { Menubar, MENUBAR_LABELS } = await import("../../components/menubar/menubar.ts");
  const { ConfirmModal, CONFIRM_MODAL_LABELS, Modal, MODAL_LABELS } = await import("../../components/modal/modal.ts");
  const { NUMBER_INPUT_LABELS, NumberInput } = await import("../../components/number-input/number-input.ts");
  const { Otp, OTP_LABELS } = await import("../../components/otp/otp.ts");
  const { Pagination, PAGINATION_LABELS } = await import("../../components/pagination/pagination.ts");
  const { PRICING_LABELS, PricingTable } = await import("../../components/pricing/pricing.ts");
  const { Rating, RATING_LABELS } = await import("../../components/rating/rating.ts");
  const { SCROLL_STEPS_LABELS, ScrollSteps } = await import("../../components/reveal/reveal.ts");
  const { SCROLL_SPY_LABELS, ScrollSpy } = await import("../../components/scrollspy/scrollspy.ts");
  const { Select, SELECT_LABELS } = await import("../../components/select/select.ts");
  const { Sheet, SHEET_LABELS } = await import("../../components/sheet/sheet.ts");
  const { Resend, RESEND_LABELS } = await import("../../components/resend/resend.ts");
  const { UptimeBar, UPTIME_BAR_LABELS } = await import("../../components/uptime-bar/uptime-bar.ts");
  const { Inbox, InboxItem, INBOX_LABELS, INBOX_ITEM_LABELS } = await import("../../components/inbox/inbox.ts");
  const { PULL_REFRESH_LABELS, PullRefresh } = await import("../../components/pull-refresh/pull-refresh.ts");
  const { CARD_STACK_LABELS, CardStack } = await import("../../components/card-stack/card-stack.ts");
  const side = await import("../../components/sidebar/sidebar.ts");
  const { SPLIT_PANE_LABELS, SplitPane } = await import("../../components/split-pane/split-pane.ts");
  const { Stat, STAT_LABELS } = await import("../../components/stat/stat.ts");
  const toggles = await import("../../components/switch/switch.ts");
  const { Testimonial, TESTIMONIAL_LABELS, TestimonialGrid } = await import(
    "../../components/testimonial/testimonial.ts"
  );
  const time = await import("../../components/timepicker/timepicker.ts");
  const { Toast, TOAST_LABELS, TOAST_REGION_LABELS, ToastRegion, UNDO_TOAST_LABELS, UndoToast } = await import(
    "../../components/toast/toast.ts"
  );
  const { SWIPE_LABELS, SwipeRow } = await import("../../components/effects/effects.ts");
  const { NOTIFICATION_BELL_LABELS, NotificationBell } = await import(
    "../../components/notification-bell/notification-bell.ts"
  );
  const { STATUS_ISLAND_LABELS, StatusIsland } = await import("../../components/status-island/status-island.ts");
  const { STATUS_MARK_LABELS, StatusMark } = await import("../../components/status-mark/status-mark.ts");
  const { Tour, TOUR_LABELS } = await import("../../components/tour/tour.ts");
  const { Transfer, TRANSFER_LABELS } = await import("../../components/transfer/transfer.ts");
  const { Wizard, WIZARD_LABELS } = await import("../../components/wizard/wizard.ts");
  const { DOCS_LAYOUT_LABELS, DocsLayout } = await import("../../layouts/docs/docs.ts");
  const { Tree: LabelledTree, TREE_LABELS } = await import("../../components/tree/tree.ts");
  const { RAIL_LAYOUT_LABELS, RailLayout } = await import("../../layouts/rail/rail.ts");
  const { SIDEBAR_LAYOUT_LABELS, SidebarLayout } = await import("../../layouts/sidebar/sidebar.ts");
  const { createErrorTemplate, createErrorTemplates, ERROR_LABELS, ErrorTemplate } = await import(
    "../../templates/errors.ts"
  );
  const { createLayoutTemplate } = await import("../../templates/layout.ts");
  const { SITE_FOOTER_LABELS, SiteFooter: Footer } = await import("../../components/site-footer/site-footer.ts");
  const { LOGO_CLOUD_LABELS, LogoCloud } = await import("../../components/logo-cloud/logo-cloud.ts");

  type Labels = Record<string, string>;
  type LabelCase = {
    name: string;
    defaults: Record<string, unknown>;
    render: (labels?: Labels) => Html;
    /** The files that read the `data-label-*` attributes this template emits. */
    readers: string[];
    /** Markup a component outside this set prints inside this one, cut before looking for English. */
    foreign?: RegExp;
    /** Only this component's own defaults are looked for, not every English word. */
    loose?: boolean;
  };
  const cases: LabelCase[] = [];
  const labelled = <L extends Record<string, unknown>>(
    name: string,
    defaults: L,
    render: (labels?: Partial<L>) => Html,
    more: Partial<Pick<LabelCase, "readers" | "foreign" | "loose">> = {},
  ) => cases.push({ name, defaults, render: render as LabelCase["render"], readers: [], ...more });

  /** `«key»` for every key, keeping the default's `{placeholders}` so what they fill still shows. */
  const marked = (defaults: Record<string, unknown>): Labels =>
    Object.fromEntries(
      Object.entries(defaults).map(([key, value]) => [
        key,
        [`«${key}»`, ...(typeof value === "string" ? value.match(/\{\w+\}/g) ?? [] : [])].join(" "),
      ]),
    );
  /** What a person reads or hears in markup: its text nodes and its naming attributes. */
  const NAMING =
    /\s(?:aria-label|aria-description|aria-valuetext|title|placeholder|alt|data-msg-[a-z-]+|data-[a-z-]*(?:label|text|template|tip|empty|placeholder)[a-z-]*)="([^"]*)"/g;
  const readable = (markup: string): string =>
    [...Array.from(markup.matchAll(NAMING), (m) => m[1]), markup.replace(/<[^>]*>/g, "\n")].join("\n")
      .replace(/&#39;/g, "'").replace(/&[#\w]+;/g, " ");
  /** The fixed words of a default: `"Digit {n} of {total}"` → `["Digit"]` (short joiners say too little). */
  const fixedWords = (value: string): string[] =>
    value.split(/\{\w+\}/).map((part) => part.trim()).filter((part) => /[A-Za-z]{3}/.test(part));
  const view = { requestId: "1", runtimePath: "/__rapid/ui.js", path: "/", asset: (p: string) => p, query: {} };
  const links = [{ label: "1", href: "#1" }];
  const one = html`<p>1</p>`;

  labelled(
    "Menubar",
    MENUBAR_LABELS,
    (labels) => Menubar({ id: "mb", items: [{ label: "1", children: links }], labels }),
  );
  labelled("Modal", MODAL_LABELS, (labels) => Modal({ id: "md", title: "1", body: "2", guard: true, labels }), {
    readers: ["shared/js/dialog.js"],
  });
  labelled("ConfirmModal", CONFIRM_MODAL_LABELS, (labels) => ConfirmModal({ labels }), {
    readers: ["components/modal/modal.js"],
  });
  labelled(
    "NumberInput",
    NUMBER_INPUT_LABELS,
    (labels) => NumberInput({ id: "n", name: "n", labels }),
  );
  labelled(
    "Otp",
    OTP_LABELS,
    (labels) =>
      html`${Otp({ id: "o", name: "o", length: 2, labels })}${
        Otp({ id: "p", name: "p", length: 2, mode: "alphanumeric", labels })
      }`,
    {
      readers: ["components/otp/otp.js"],
    },
  );
  labelled(
    "Pagination",
    PAGINATION_LABELS,
    (labels) =>
      html`${
        Pagination({
          page: 2,
          totalPages: 3,
          buildHref: (p) => `?p=${p}`,
          total: 50,
          pageSize: { value: 20, options: [20, 50] },
          labels,
          selectLabels: marked(SELECT_LABELS),
        })
      }${Pagination({ page: 1, totalPages: 1, buildHref: (p) => `?p=${p}`, total: 0, perPage: 20, labels })}`,
    { readers: ["components/combobox/combobox.js"] },
  );
  labelled("PricingTable", PRICING_LABELS, (labels) =>
    PricingTable({
      toggle: { monthly: "1", yearly: "2", save: true, billedYearly: true },
      plans: [
        {
          name: "1",
          price: "2",
          priceYearly: "3",
          recommended: true,
          features: [{ label: "8", included: false, hint: "9" }],
          action: html`<a href="#">4</a>`,
        },
        {
          name: "5",
          amount: 6,
          amountYearly: 5,
          seats: { id: "s", max: 9 },
          features: [],
          action: html`<a href="#">7</a>`,
        },
      ],
      labels,
    }), {
    readers: ["components/pricing/pricing.css", "components/pricing/pricing.js"],
    // The hint is an InfoTip (its side attribute is not a word).
    foreign: /data-tooltip-side="[a-z]+"/g,
  });
  labelled(
    "Rating",
    RATING_LABELS,
    (labels) =>
      html`${Rating({ id: "r1", max: 2, clearable: true, labels })}${
        Rating({ id: "r2", max: 2, value: 1.5, readonly: true, labels })
      }`,
  );
  labelled("ScrollSteps", SCROLL_STEPS_LABELS, (labels) =>
    ScrollSteps({
      id: "ss",
      steps: [{
        content: one,
      }],
      labels,
    }));
  labelled("ScrollSpy", SCROLL_SPY_LABELS, (labels) => ScrollSpy({ id: "sp", items: links, labels }));
  // Two lists, for both counts of the hint bar ("0 matches", "1 match"); the list is combobox.js's.
  labelled(
    "Select",
    SELECT_LABELS,
    (labels) =>
      html`${Select({ id: "se", name: "se", options: [], labels })}${
        Select({ id: "s1", name: "s1", options: [{ value: "1", label: "1" }], value: "1", clearable: true, labels })
      }`,
    { readers: ["components/combobox/combobox.js"] },
  );
  labelled("Sheet", SHEET_LABELS, (labels) => Sheet({ id: "sh", title: "1", body: "2", guard: true, labels }), {
    readers: ["shared/js/dialog.js"],
  });
  labelled("Resend", RESEND_LABELS, (labels) => Resend({ label: "1", labels }), {
    readers: ["components/resend/resend.js"],
  });
  labelled("PullRefresh", PULL_REFRESH_LABELS, (labels) => PullRefresh({ content: one, labels }), {
    readers: ["components/pull-refresh/pull-refresh.js"],
  });
  labelled(
    "CardStack",
    CARD_STACK_LABELS,
    (labels) => CardStack({ id: "cs", label: "1", cards: [{ id: "a", content: one }], labels }),
    { readers: ["components/card-stack/card-stack.js"] },
  );
  labelled(
    "UptimeBar",
    UPTIME_BAR_LABELS,
    (labels) => UptimeBar({ id: "up", days: [{ label: "1" }, { label: "2" }], labels }),
  );
  {
    const { Kanban, KANBAN_LABELS } = await import("../../components/kanban/kanban.ts");
    labelled("Kanban", KANBAN_LABELS, (labels) =>
      Kanban({
        id: "kb",
        action: "/m",
        columns: [
          { id: "a", title: "1", limit: 0, cards: [{ id: "x", title: "3" }] },
          { id: "b", title: "2", cards: [] },
        ],
        labels,
      }), { readers: ["components/kanban/kanban.js"] });
  }
  labelled("Inbox", INBOX_LABELS, (labels) =>
    Inbox({
      id: "ib",
      items: [{ id: "1", href: "#1", text: "1", time: "1", unread: true }],
      action: "/r/{id}",
      labels,
      bellLabels: { unread: "‹{n}›" },
    }), { readers: ["components/notification-bell/notification-bell.js"] });
  labelled(
    "InboxItem",
    INBOX_ITEM_LABELS,
    (labels) => InboxItem({ id: "1", href: "#1", text: "1", time: "1", unread: true, labels }),
  );
  labelled(
    "Sidebar",
    side.SIDEBAR_LABELS,
    (labels) => side.Sidebar({ id: "sb", items: links, collapsible: true, resizable: true, labels }),
    { readers: ["shared/js/collapse-sidebar.js", "shared/js/toggle.js"] },
  );
  labelled(
    "Navbar",
    NAVBAR_LABELS,
    (labels) =>
      Navbar({
        id: "nb",
        overflow: "more",
        labels,
        links: [{ label: "1", children: [{ href: "#2", label: "2", active: true }] }, {
          href: "#3",
          label: "3",
          children: [{ href: "#4", label: "4" }],
        }],
      }),
    { readers: ["shared/js/toggle.js"] },
  );
  labelled(
    "SidebarToggle",
    side.SIDEBAR_TOGGLE_LABELS,
    (labels) => side.SidebarToggle({ targetId: "sb", labels }),
    { readers: ["shared/js/toggle.js"] },
  );
  labelled("SplitPane", SPLIT_PANE_LABELS, (labels) =>
    SplitPane({
      id: "pl",
      start: one,
      end: one,
      labels,
    }));
  labelled(
    "Stat",
    STAT_LABELS,
    (labels) =>
      html`${Stat({ label: "1", value: "2", sparkline: [1, 2], trend: { label: "3", direction: "up" }, labels })}${
        Stat({ label: "4", value: "5", trend: { label: "6", direction: "down" }, labels })
      }${Stat({ label: "7", value: "8", trend: { label: "9" }, labels })}`,
  );
  labelled(
    "Testimonial",
    TESTIMONIAL_LABELS,
    (labels) => html`${Testimonial({ quote: "1", name: "2", rating: 4.6, href: "#", labels })}`,
    { readers: ["components/testimonial/testimonial.css"] },
  );
  labelled(
    "SiteFooter",
    SITE_FOOTER_LABELS,
    (labels) => Footer({ columns: [{ title: "1", links }], labels }),
  );
  labelled(
    "LogoCloud",
    LOGO_CLOUD_LABELS,
    (labels) => LogoCloud({ marquee: true, logos: [{ src: "1.svg", alt: "2", width: 1, height: 1 }], labels }),
  );
  labelled(
    "TimePicker",
    time.TIME_PICKER_LABELS,
    (labels) =>
      html`${time.TimePicker({ id: "t1", name: "t1", labels })}${
        time.TimePicker({ id: "t2", name: "t2", ariaLabel: "№", labels })
      }${time.TimePicker({ id: "t3", name: "t3", hour12: true, clearable: true, labels })}`,
    { readers: ["components/timepicker/timepicker.js"] },
  );
  labelled(
    "Switch",
    toggles.SWITCH_LABELS,
    (labels) => toggles.Switch({ label: "1", showState: true, labels }),
  );
  labelled("Toast", TOAST_LABELS, (labels) => Toast({ body: "1", labels }));
  labelled("UndoToast", UNDO_TOAST_LABELS, (labels) => UndoToast({ id: "u", labels }));
  labelled("ToastRegion", TOAST_REGION_LABELS, (labels) => ToastRegion({ hotkey: "F6", labels }), {
    readers: ["components/toast/toast.js"],
  });
  labelled(
    "SwipeRow",
    SWIPE_LABELS,
    (labels) =>
      html`${SwipeRow({ content: one, item: "2", labels })}${SwipeRow({ content: one, labels })}${
        SwipeRow({ content: one, item: "2", labels, actions: { end: [{ label: "3" }] } })
      }${SwipeRow({ content: one, labels, actions: { end: [{ label: "3" }] } })}`,
    { readers: ["shared/js/swipe.js"] },
  );
  labelled(
    "NotificationBell",
    NOTIFICATION_BELL_LABELS,
    (labels) => html`${NotificationBell({ count: 2, labels })}${NotificationBell({ labels })}`,
    { readers: ["components/notification-bell/notification-bell.js"] },
  );
  labelled(
    "StatusIsland",
    STATUS_ISLAND_LABELS,
    (labels) => StatusIsland({ state: "busy", text: "1", detail: html`2`, labels }),
    { readers: ["components/status-island/status-island.js"] },
  );
  labelled(
    "StatusMark",
    STATUS_MARK_LABELS,
    (labels) =>
      html`${StatusMark({ tone: "success", labels })}${StatusMark({ tone: "danger", labels })}${
        StatusMark({ tone: "warning", labels })
      }`,
  );
  labelled("Tour", TOUR_LABELS, (labels) => Tour({ id: "tr", steps: [{ title: "1", body: "2" }], labels }), {
    readers: ["components/tour/tour.js"],
  });
  labelled(
    "Transfer",
    TRANSFER_LABELS,
    (labels) => Transfer({ id: "tf", name: "tf", options: [{ value: "1", label: "1" }], labels }),
    { readers: ["components/transfer/transfer.js"] },
  );
  labelled(
    "Wizard",
    WIZARD_LABELS,
    (labels) => Wizard({ steps: [{ label: "1", status: "done" }, { label: "2", status: "error" }], labels }),
  );
  labelled("DocsLayout", DOCS_LAYOUT_LABELS, (labels) =>
    DocsLayout({
      nav: side.Sidebar({ id: "nav", items: links, labels: marked(side.SIDEBAR_LABELS) }),
      navId: "nav",
      content: one,
      toc: html`<a href="#1">1</a>`,
      labels,
    }), { readers: ["shared/js/toggle.js"] });
  labelled(
    "Tree",
    TREE_LABELS,
    (labels) =>
      LabelledTree({ id: "t", ariaLabel: "«1»", items: [{ label: "«2»", action: "/a" }], search: true, labels }),
    {
      readers: ["components/tree/tree.js", "shared/js/filter.js"],
    },
  );
  labelled("RailLayout", RAIL_LAYOUT_LABELS, (labels) =>
    RailLayout({
      items: Array.from(
        { length: 6 },
        (_, i) => ({ href: `#${i}`, label: `«${i}»`, icon: html`<i></i>`, alert: i === 5 }),
      ),
      tabBar: { showLabels: true },
      content: one,
      labels,
    }));
  labelled("SidebarLayout", SIDEBAR_LAYOUT_LABELS, (labels) =>
    SidebarLayout({
      sidebar: html`<aside id="sb"></aside>`,
      sidebarId: "sb",
      content: one,
      tabBar: { items: [{ href: "#1", label: "«1»", icon: html`<i></i>`, alert: true }], moreEnd: one },
      labels,
    }), { readers: ["shared/js/toggle.js"] });
  labelled("ErrorTemplate", ERROR_LABELS, (labels) => {
    const page = createErrorTemplate({ labels });
    return html`${[404, 500, 400].map((status) => page.render({ status, requestId: "7" }, view) as Html)}`;
  });
  // The frame's sidebar is not resizable, so it never prints `resize`.
  const { resize: _resize, ...frameSidebarLabels } = side.SIDEBAR_LABELS;
  // Nor has it a phone tab bar.
  const { tabBar: _bar, more: _more, moreTitle: _title, moreClose: _close, alert: _alert, ...frameLabels } =
    SIDEBAR_LAYOUT_LABELS;
  labelled(
    "createLayoutTemplate",
    { ...frameSidebarLabels, ...frameLabels },
    (labels) =>
      createLayoutTemplate({ sidebarItems: links, labels }).render({
        body: one,
      }, view) as Html,
    // Its Navbar is outside this set and prints wording of its own.
    { loose: true, readers: ["shared/js/collapse-sidebar.js", "shared/js/toggle.js"] },
  );

  for (const c of cases) {
    const markers = marked(c.defaults);
    const plain = out(c.render());
    const text = out(c.render(markers));
    const said = readable(plain);
    for (const [key, value] of Object.entries(c.defaults)) {
      check(text.includes(`«${key}»`), `${c.name}: labels.${key} is declared but never printed`);
      if (typeof value !== "string") continue;
      check(
        fixedWords(value).every((part) => said.includes(part)),
        `${c.name}: the default of labels.${key} ("${value}") is not what the component prints`,
      );
    }
    // Without the markers themselves (`«requestId»` holds "request") and the placeholders left to a script.
    const read = readable(c.foreign ? text.replace(c.foreign, "") : text).replace(/«\w+»|\{\w+\}/g, " ");
    for (const [key, value] of Object.entries(c.defaults)) {
      const kept = typeof value === "string" ? fixedWords(value).filter((part) => read.includes(part)) : [];
      check(
        kept.length === 0,
        `${c.name}: "${kept.join('", "')}" (labels.${key}) is printed with every label replaced`,
      );
    }
    if (!c.loose) {
      const english = read.match(/[A-Za-z][A-Za-z']+/g) ?? [];
      check(
        english.length === 0,
        `${c.name}: English left with every label replaced: ${[...new Set(english)].join(", ")}`,
      );
    }
    const emitted = new Set(Array.from(`${plain}${text}`.matchAll(/\s(data-label-[a-z-]+)=/g), (m) => m[1]));
    if (emitted.size === 0) continue;
    const sources: string[] = [];
    for (const file of c.readers) sources.push(await readTextFile(file));
    for (const attr of emitted) {
      check(
        sources.some((source) => source.includes(attr)),
        `${c.name}: ${attr} is emitted, and ${c.readers.join(", ") || "no script"} never reads it`,
      );
    }
  }

  // The script-side fallbacks are the same English as the templates' defaults.
  {
    const script = await readTextFile("components/timepicker/timepicker.js");
    for (const key of ["required", "incomplete", "min", "max"] as const) {
      check(
        script.includes(`"${time.TIME_PICKER_LABELS[key]}"`),
        `timepicker.js: the fallback for ${key} is not labels.${key}'s default`,
      );
    }
    check(
      (await readTextFile("components/modal/modal.js")).includes(`"${CONFIRM_MODAL_LABELS.confirm}"`),
      "modal.js: the OK button's fallback is not ConfirmModal's labels.confirm default",
    );
    check(
      (await readTextFile("components/pricing/pricing.css")).includes(`content: "${PRICING_LABELS.yearlySuffix}"`),
      "pricing.css: the yearly suffix's fallback is not PricingTable's labels.yearlySuffix default",
    );
    const tour = await readTextFile("components/tour/tour.js");
    for (const attr of ["data-label-next", "data-label-done", "data-label-progress"]) {
      check(tour.includes(attr), `tour.js no longer reads ${attr}, where Tour's labels travel`);
    }
  }

  // withLabels: a new default, and a call-site label still wins.
  {
    const base = { page: 1, totalPages: 3, buildHref: (p: number) => `?p=${p}` };
    const Paging = withLabels(Pagination, { next: "Weiter", previous: "Zurück" });
    const translated = out(Paging(base));
    check(
      translated.includes(">Weiter<") && translated.includes(">Zurück<") &&
        !translated.includes("Next page") && translated.includes('aria-label="Pagination"'),
      `withLabels(Pagination) does not replace the defaults it was given, and only those (${translated})`,
    );
    const local = out(Paging({ ...base, labels: { next: "Suivant" } }));
    check(
      local.includes(">Suivant<") && !local.includes("Weiter") && local.includes(">Zurück<"),
      "withLabels(Pagination): a label passed at the call site must win, the rest staying translated",
    );
    const Errors = createErrorTemplates({ labels: { notFound: "Nicht gefunden" } });
    check(
      out(Errors["4xx"].render({ status: 404 }, view) as Html).includes("<h1>Nicht gefunden</h1>") &&
        out(ErrorTemplate.render({ status: 404 }, view) as Html).includes("<h1>Not found</h1>"),
      "createErrorTemplates({ labels }) does not translate the page, or changed the English one",
    );
  }

  // `ariaLabel` is the accessible name everywhere; the older spelling still names, and loses to it.
  {
    type Named = { ariaLabel?: string; old?: string };
    const named: [string, (p: Named) => Html][] = [
      [
        "RailItem.label",
        (p) =>
          RailLayout({
            content: one,
            items: [{ href: "#", icon: html`<i></i>`, ariaLabel: p.ariaLabel, label: p.old }],
          }),
      ],
    ];
    for (const [name, render] of named) {
      check(
        out(render({ old: "«old»" })).includes('aria-label="«old»'),
        `${name}: the deprecated prop no longer names the control`,
      );
      const both = out(render({ ariaLabel: "«new»", old: "«old»" }));
      check(
        both.includes('aria-label="«new»') && !both.includes("«old»"),
        `${name}: ariaLabel must win over the deprecated prop (${both.slice(0, 200)})`,
      );
    }
    const fresh: [string, Html][] = [
      ["Otp", Otp({ id: "o", name: "o", label: html`<b>1</b>`, ariaLabel: "«new»" })],
      ["Pagination", Pagination({ page: 1, totalPages: 1, buildHref: () => "#", ariaLabel: "«new»" })],
      ["SidebarToggle", side.SidebarToggle({ targetId: "s", ariaLabel: "«new»" })],
    ];
    for (const [name, markup] of fresh) {
      check(out(markup).includes('aria-label="«new»"'), `${name}: ariaLabel does not name the control`);
    }
    const select = out(Select({ id: "s", name: "s", options: [], ariaLabel: "«new»" }));
    check(
      /<select[^>]*aria-label="«new»"/.test(select) &&
        /<button[^>]*role="combobox"[^>]*aria-label="«new»"/.test(select),
      "Select: ariaLabel must name both the visible button and the native select",
    );
  }

  // One-off text props from before `labels`: still honoured, and an explicit prop beats `labels`.
  {
    const option = [{ value: "1", label: "1" }];
    const older: [string, Html][] = [
      [
        "Transfer.sourceTitle",
        Transfer({ id: "t", name: "t", options: option, sourceTitle: "«prop»", labels: { sourceTitle: "«label»" } }),
      ],
      [
        "Transfer.targetTitle",
        Transfer({ id: "t", name: "t", options: option, targetTitle: "«prop»", labels: { targetTitle: "«label»" } }),
      ],
      ["ConfirmModal.title", ConfirmModal({ title: "«prop»", labels: { title: "«label»" } })],
    ];
    for (const [name, markup] of older) {
      const text = out(markup);
      check(text.includes("«prop»") && !text.includes("«label»"), `${name}: the prop is dropped, or loses to labels`);
    }
    check(
      out(Select({ id: "s", options: [], labels: { empty: "«label»" } })).includes('data-label-empty="«label»"'),
      "Select: labels.empty does not reach combobox.js (data-label-empty)",
    );
    check(
      !out(Select({ id: "s", options: [] })).includes("data-label-empty"),
      "Select: data-label-empty is written without an override",
    );
  }

  // `labels` shapes that predate the contract.
  {
    const named = out(Rating({ id: "r", max: 2, labels: { stars: ["«one»"] } }));
    check(
      named.includes('title="«one»"') && named.includes('title="2 of 2 stars"') &&
        named.includes('aria-label="Rating"'),
      "Rating: labels.stars names a star and the rest keep the pattern",
    );
    const steps = out(NumberInput({ id: "n", name: "n", labels: { increment: "«up»" } }));
    check(
      steps.includes('aria-label="«up»"') && steps.includes('aria-label="Decrease"'),
      "NumberInput: a partial labels object must keep the other default",
    );
    // Money fields (asked downstream, after 0.39): a stored "19.00" keeps its zeros
    // through Input's delegation, and decimals pads a number.
    const money = out(Input({ id: "m", name: "m", type: "number", value: "19.00", step: 0.01 }));
    check(money.includes('value="19.00"'), `Input type number must keep "19.00" as given (${money})`);
    const fixed = out(NumberInput({ id: "f", name: "f", value: 19, decimals: 2 }));
    check(
      fixed.includes('value="19.00"') && fixed.includes('data-number-decimals="2"'),
      "NumberInput decimals: 2 renders 19.00 and tells the script",
    );
    const plainNum = out(NumberInput({ id: "p", name: "p", value: 19 }));
    check(!plainNum.includes("data-number-decimals"), "NumberInput without decimals carries no data-number-decimals");
    const tour = out(Tour({ id: "t", steps: [], labels: { done: "«done»" } }));
    check(
      tour.includes('data-label-done="«done»"') && tour.includes('data-label-next="Next"'),
      "Tour: a partial labels object must keep the other defaults",
    );
    const Stated = withLabels(toggles.Switch, { on: "«on»", off: "«off»" });
    const sw = out(Stated({ label: "1", showState: true }));
    check(
      sw.includes("«on»") && sw.includes("«off»"),
      "Switch: labels { on, off } stopped rendering through withLabels",
    );
    const grid = out(TestimonialGrid({ items: [{ quote: "1", name: "2", rating: 3 }], labels: { rating: "«stars»" } }));
    check(grid.includes('aria-label="«stars»"'), "TestimonialGrid: labels do not reach its items");
    const timed = out(
      time.TimePicker({ id: "t", name: "t", requiredMessage: "«msg»", labels: { required: "«label»" } }),
    );
    check(
      timed.includes('data-msg-required="«msg»"') && timed.includes('data-label-required="«label»"') &&
        !/data-msg-(incomplete|min|max)=/.test(timed),
      "TimePicker: messages must still travel as data-msg-*, beside the labels' data-label-*",
    );
  }
}

/* ------------------------------------------ issues #121–#125 (2026-12-02) */
{
  const { Select } = await import("../../components/select/select.ts");
  const { Modal } = await import("../../components/modal/modal.ts");
  const { Editor } = await import("../../components/editor/editor.ts");
  const { APEXCHARTS } = await import("../../components/chart/chart.ts");
  const options = (n: number) => Array.from({ length: n }, (_, i) => ({ value: `v${i}`, label: `Option ${i}` }));
  const searches = (markup: Html) => out(markup).includes("data-combobox-search");

  // #125 — Select searchable: a number is a threshold on the option count.
  check(
    !searches(Select({ id: "s", options: options(3), searchable: 5 })),
    "Select searchable: 5 shows a search box for 3 options",
  );
  check(
    searches(Select({ id: "s", options: options(5), searchable: 5 })),
    "Select searchable: 5 shows no search box for 5 options",
  );
  check(searches(Select({ id: "s", options: options(2) })), "Select: searchable must still default to on");
  check(
    !searches(Select({ id: "s", options: options(40), searchable: false })),
    "Select searchable: false still renders a search box",
  );
  check(
    searches(Select({ id: "s", options: options(1), searchable: true })),
    "Select searchable: true must not depend on the count",
  );

  // #123 — Modal resetOnClose is an opt-in attribute.
  check(
    out(Modal({ id: "m", body: "x", resetOnClose: true })).includes("data-dialog-reset-on-close"),
    "Modal resetOnClose renders no hook",
  );
  check(
    !out(Modal({ id: "m", body: "x" })).includes("data-dialog-reset-on-close"),
    "Modal resets on close without being asked",
  );

  // #122 — a row action can name the confirm dialog's heading.
  const action = out(RowActions({
    id: "r",
    ariaLabel: "Actions",
    items: [{ label: "Delete", post: "/x", confirm: "Sure?", confirmTitle: "Delete the invoice?" }],
  }));
  check(
    action.includes('data-confirm-title="Delete the invoice?"'),
    `RowAction.confirmTitle is not rendered (${action.slice(0, 200)})`,
  );

  // #124 — the html editor's source view is opt-in, implied by a sanitise route, and never in markdown mode.
  const views = (markup: Html) => count(out(markup), /data-editor-view="(visual|source)"/g);
  check(views(Editor({ id: "e", name: "e", mode: "html" })) === 0, "Editor html mode shows the source switch unasked");
  check(
    views(Editor({ id: "e", name: "e", mode: "html", sourceView: true })) === 2,
    "Editor sourceView renders no Visual / HTML switch",
  );
  const routed = out(Editor({ id: "e", name: "e", mode: "html", sanitizeAction: "/clean" }));
  check(
    routed.includes('data-editor-sanitize="/clean"') && routed.includes('data-editor-view="source"') &&
      routed.includes("data-label-sanitize-failed"),
    "Editor sanitizeAction must imply the source view and carry the route and its messages",
  );
  check(
    views(Editor({ id: "e", name: "e", sourceView: true, sanitizeAction: "/clean" })) === 0,
    "Editor markdown mode renders the html source switch",
  );
  check(
    !out(Editor({ id: "e", name: "e", mode: "html", sourceView: true, sanitizeAction: "" })).includes(
      "data-editor-sanitize",
    ),
    "Editor: an empty sanitizeAction is still rendered as a route",
  );

  // The editor ideas (split preview, bubble, uploads in place, autosave, cursors) are opt-in: an editor
  // without them renders what it always did, to the byte (FNV-1a of the render; change the constants
  // only with a deliberate change to that markup).
  {
    const fnv1a = (text: string) => {
      let h = 0x811c9dc5;
      for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
      return h.toString(16);
    };
    const md = render(Editor({
      id: "m",
      name: "m",
      value: "# Hi\n\ntext",
      previewAction: "/p",
      maxLength: 200,
      placeholder: "Write",
    }));
    const rich = render(Editor({
      id: "h",
      name: "h",
      mode: "html",
      value: "<p>x</p>",
      sourceView: true,
      sanitizeAction: "/s",
      toolbar: "basic",
      statusBar: false,
    }));
    check(
      fnv1a(md) === "322396f4" && fnv1a(rich) === "71d42e17",
      `Editor: the markup of an editor without the new props changed (hashes ${fnv1a(md)} ${fnv1a(rich)})`,
    );
    const split = out(Editor({ id: "s", name: "s", preview: "split", previewAction: "/p" }));
    check(
      count(split, /data-editor-view="(write|split|preview)"/g) === 3 && split.includes("data-editor-split") &&
        split.indexOf('data-editor-view="split"') < split.indexOf('data-editor-view="preview"'),
      'Editor preview: "split" renders no Write / Split / Preview switch or no split box',
    );
    check(
      !out(Editor({ id: "n", name: "n", preview: false })).includes("data-editor-view"),
      "Editor preview: false still renders the Write / Preview switch",
    );
    check(
      count(out(Editor({ id: "n", name: "n", mode: "html", preview: "split" })), /data-editor-view=/g) === 0,
      "Editor html mode renders a Markdown preview switch",
    );
    const saving = out(Editor({
      id: "a",
      name: "a",
      statusBar: false,
      autosave: { action: "/save", delay: 900 },
      cursors: "doc-1",
    }));
    check(
      saving.includes('data-editor-autosave="/save"') && saving.includes('data-editor-autosave-delay="900"') &&
        saving.includes('data-editor-cursors="doc-1"') && saving.includes("editor__status--save") &&
        saving.includes("data-editor-save-retry") && saving.includes("data-editor-cursor-template"),
      "Editor autosave / cursors: the route, the delay, the channel or the save state are missing",
    );
    check(
      !out(Editor({ id: "a", name: "a", autosave: { action: "" } })).includes("data-editor-save"),
      "Editor: an empty autosave action still renders a save state",
    );
  }

  // #121 — the style hashes are in source-list form (the browser suite checks them against what the engine injects).
  check(
    APEXCHARTS.styleHashes.length > 0 && APEXCHARTS.styleHashes.every((h) => /^'sha256-[A-Za-z0-9+/]{43}='$/.test(h)),
    `APEXCHARTS.styleHashes are not quoted sha256 sources (${APEXCHARTS.styleHashes.join(" ")})`,
  );
}

/* ------------------------------------------------ the build (2026-12-02) */
{
  const { readDir } = await import("@tundralibs/compat/file");
  const { joinScripts } = await import("../../scripts/join-scripts.ts");

  // Every component and layout is registered: a module with a template is a
  // package export, a stylesheet is imported into the bundle. The catalogue,
  // the usage examples and the site navigation fail loudly when a new
  // component is missing from them; these two would ship silently.
  const deno = JSON.parse(await readTextFile("deno.json")) as { exports: Record<string, string> };
  const exported = new Set(Object.values(deno.exports));
  const imports = await readTextFile("styles/index.css");
  for (const dir of ["components", "layouts"]) {
    for await (const entry of readDir(dir, { includeFiles: false })) {
      const name = entry.name;
      if (await pathExists(`${dir}/${name}/${name}.ts`)) {
        check(exported.has(`./${dir}/${name}/${name}.ts`), `deno.json exports nothing for ${dir}/${name}/${name}.ts`);
      }
      if (await pathExists(`${dir}/${name}/${name}.css`)) {
        check(
          imports.includes(`../${dir}/${name}/${name}.css`),
          `styles/index.css does not import ${dir}/${name}/${name}.css`,
        );
      }
    }
  }
  for (const [key, path] of Object.entries(deno.exports)) {
    check(await pathExists(path.replace(/^\.\//, "")), `deno.json export ${key} points at a missing file (${path})`);
  }

  // The Node and Bun lockfiles are complete: every package has an integrity
  // hash. The address says nothing: JSR's registry lists and serves both
  // `/~/11/@jsr/x/1.0.0.tgz` and `/@jsr/x/-/x-1.0.0.tgz`.
  if (await pathExists("package-lock.json")) {
    const lock = JSON.parse(await readTextFile("package-lock.json")) as {
      packages: Record<string, { link?: boolean; integrity?: string }>;
    };
    const bare = Object.entries(lock.packages).filter(([key, entry]) => key && !entry.link && !entry.integrity);
    check(
      bare.length === 0,
      `package-lock.json: ${bare.length} package(s) without integrity (${bare.slice(0, 3).map(([k]) => k)})`,
    );
  }
  if (await pathExists("bun.lock")) {
    const lock = await readTextFile("bun.lock");
    const unhashed = lock.match(/\}, ""\]/g) ?? [];
    check(unhashed.length === 0, `bun.lock: ${unhashed.length} package(s) without integrity`);
  }

  // Playwright's browser builds belong to one playwright-core version: the
  // Deno import, the npm devDependency and the Deno install task must name
  // the same one, or `engines:install` fetches builds the suite cannot drive.
  {
    const denoJson = JSON.parse(await readTextFile("deno.json")) as {
      imports: Record<string, string>;
      tasks: Record<string, string>;
    };
    const pkg = JSON.parse(await readTextFile("package.json")) as { devDependencies: Record<string, string> };
    const pins = [
      denoJson.imports["playwright-core"]?.replace(/^npm:playwright-core@/, ""),
      pkg.devDependencies["playwright-core"],
      denoJson.tasks["engines:install"]?.match(/npm:playwright-core@([^\s]+)/)?.[1],
    ];
    check(
      pins.every((pin) => pin && /^\d+\.\d+\.\d+$/.test(pin) && pin === pins[0]),
      `playwright-core is pinned to one exact version everywhere (import, devDependency, engines:install: ${
        pins.join(", ")
      })`,
    );
  }

  // One script that throws while it starts must not stop the scripts after it.
  const errors: unknown[][] = [];
  const ran: string[] = [];
  const joined = joinScripts([
    { path: "first.js", source: "(() => { ran.push('first'); })();" },
    { path: "broken.js", source: "(() => { throw new Error('boom'); })();" },
    { path: "last.js", source: "(() => { ran.push('last'); })();" },
  ]);
  try {
    new Function("ran", "console", joined)(ran, { error: (...args: unknown[]) => errors.push(args) });
  } catch (error) {
    errors.push(["escaped the guard", error]);
  }
  check(
    ran.join() === "first,last" && errors.length === 1 && String(errors[0][0]).includes("broken.js"),
    `joinScripts: a failing script stops the others or is not named (${
      JSON.stringify({ ran, errors: errors.length })
    })`,
  );
  if (await pathExists("dist/ui.js")) {
    let scripts = 0;
    for await (const entry of readDir("shared/js", { includeDirs: false, exts: [".js"] })) if (entry.name) scripts++;
    for await (const entry of readDir("components", { includeFiles: false })) {
      if (await pathExists(`components/${entry.name}/${entry.name}.js`)) scripts++;
    }
    const guards = ((await readTextFile("dist/ui.js")).match(/failed to start/g) ?? []).length;
    check(guards === scripts, `dist/ui.js guards ${guards} of ${scripts} scripts`);
  }
}

// Separator beam: an aria-hidden lit copy of the label; plain markup unchanged; never on a vertical rule.
{
  const plain = render(Separator({ label: "Today" }));
  check(
    plain ===
      '<div class="separator separator--labelled" role="separator" aria-label="Today"><span class="separator__label">Today</span></div>',
    `Separator without beam changed its markup: ${plain}`,
  );
  const lit = render(Separator({ label: "Today", beam: true }));
  check(
    lit.includes("separator--beam") &&
      lit.includes(
        '<span class="separator__beam" aria-hidden="true"><span class="separator__label separator__beam-label">Today</span></span>',
      ),
    `Separator beam should add an aria-hidden lit copy of the label: ${lit}`,
  );
  check(
    !render(Separator({ orientation: "vertical", beam: true })).includes("beam"),
    "a vertical Separator takes no beam",
  );
}

// UI review: actions
{
  const { Button: B, ButtonGroup, CopyButton } = await import("../../components/button/button.ts");
  const { LikeButton } = await import("../../components/like-button/like-button.ts");
  const { ActionStrip } = await import("../../components/action-strip/action-strip.ts");
  const { Fab } = await import("../../components/fab/fab.ts");
  const { InfoTip, tipAttrs } = await import("../../components/tooltip/tooltip.ts");
  const tooltipModule = await import("../../components/tooltip/tooltip.ts");
  const popoverModule = await import("../../components/popover/popover.ts");
  const { SwipeRow } = await import("../../components/effects/effects.ts");
  const { Icon } = await import("../../shared/icons.ts");
  const i = Icon("x");

  // Button: iconOnly hides the label; ariaLabel names; loading is aria-disabled + aria-busy and announced.
  const icon = out(B({ iconOnly: true, iconStart: i, label: "Close" }));
  check(icon.includes('<span class="sr-only">Close</span>'), `Button iconOnly: the label should be sr-only (${icon})`);
  const named = out(B({ iconOnly: true, iconStart: i, label: "Close", ariaLabel: "Close dialog" }));
  check(named.includes('aria-label="Close dialog"'), `Button ariaLabel (${named})`);
  const loading = out(B({ label: "Save", loading: true }));
  check(
    loading.includes('aria-disabled="true"') && loading.includes('aria-busy="true"') &&
      loading.includes('<span class="sr-only btn__busy">, Loading…</span>') && !/\sdisabled[\s>=]/.test(loading),
    `Button loading: aria-disabled + aria-busy + an sr-only "Loading…", never the disabled attribute (${loading})`,
  );
  const loadingLink = out(B({ label: "Export", href: "#", loading: true }));
  check(loadingLink.includes('aria-disabled="true"'), `Button loading link (${loadingLink})`);
  const hold = out(B({ id: "h", label: "Delete", hold: true }));
  check(
    /aria-describedby="h-hold-hint"/.test(hold) &&
      /<span class="btn__hold-hint"\s+id="h-hold-hint"\s+data-hold-hint\s+hidden>/.test(hold),
    `Button hold: the hint describes the button and is not part of its name (${hold})`,
  );
  // ButtonGroup: a named group, size and vertical.
  const group = out(
    ButtonGroup({ buttons: [B({ label: "a" })], ariaLabel: "Range", size: "sm", orientation: "vertical" }),
  );
  check(
    group.includes('role="group"') && group.includes('aria-label="Range"') &&
      !group.includes("aria-orientation") && group.includes("btn-group--sm") &&
      group.includes("btn-group--vertical"),
    `ButtonGroup role/ariaLabel/size/orientation (${group})`,
  );
  check(out(ButtonGroup({ buttons: [] })).includes('role="group"'), "ButtonGroup: always role=group");
  // CopyButton: iconOnly replaces label: false; the label names it.
  const copy = out(CopyButton({ value: "k", iconOnly: true, label: "Copy key" }));
  check(copy.includes('<span class="sr-only">Copy key</span>'), `CopyButton iconOnly (${copy})`);
  // LikeButton disabled + size; ActionStrip disabled items.
  const like = out(LikeButton({ id: "l", disabled: true, size: "lg" }));
  check(/\sdisabled[\s>=]/.test(like) && like.includes("like--lg"), `LikeButton disabled + size (${like})`);
  const strip = out(ActionStrip({
    id: "s",
    items: [
      { label: "Open", icon: "edit", href: "/o", disabled: true },
      { label: "Delete", icon: "trash", post: "/d", disabled: true },
    ],
  }));
  check(
    !strip.includes('href="/o"') && !strip.includes("<form"),
    `ActionStrip: a disabled link/POST is a disabled button (${strip})`,
  );
  check((strip.match(/\sdisabled=""/g) ?? []).length >= 2, `ActionStrip: disabled items carry disabled (${strip})`);
  // Fab: speed dial markup; sizes.
  const dial = out(Fab({
    id: "f",
    icon: i,
    label: "Create",
    actions: [{ label: "A", icon: i }, { label: "B", icon: i, href: "/b" }, { label: "C", icon: i, disabled: true }],
  }));
  check(
    dial.includes('aria-haspopup="menu"') && dial.includes('aria-expanded="false"') &&
      dial.includes('aria-controls="f-menu"') && dial.includes('role="menu"') &&
      (dial.match(/role="menuitem"/g) ?? []).length === 3 && dial.includes('aria-disabled="true"') &&
      dial.includes("data-noscript-open"),
    `Fab actions: an APG menu button (${dial})`,
  );
  check(out(Fab({ icon: i, label: "x", size: "sm" })).includes("fab--sm"), "Fab size sm");
  // One tooltip mechanism: Tooltip is gone; InfoTip takes an icon and button attributes; tipAttrs stays.
  check(!("Tooltip" in tooltipModule), "tooltip: the generic Tooltip export should be gone (InfoTip + tipAttrs)");
  const info = out(InfoTip({ id: "t", content: "c", icon: "help", ariaLabel: "Why", buttonAttrs: { class: "mine" } }));
  check(
    info.includes('class="info-tip__button mine"') && info.includes('aria-label="Why"') &&
      info.includes('aria-describedby="t"') && info.includes('role="tooltip" id="t"'),
    `InfoTip icon + buttonAttrs (${info})`,
  );
  check(tipAttrs("Hi")["data-tip"] === "Hi", "tipAttrs");
  // Popover: the deprecated aliases are gone; PopoverTrigger renders a Button.
  const trig = out(popoverModule.PopoverTrigger({ controls: "p", label: "Open", variant: "subtle", size: "md" }));
  check(trig.includes("btn btn--subtle") && !trig.includes("btn--sm"), `PopoverTrigger variant + size (${trig})`);
  // SwipeRow: a visible ⋮ opens the actions without a swipe.
  const swipe = out(SwipeRow({ content: html`x`, item: "Row 1", actions: { end: [{ label: "Archive" }] } }));
  check(
    swipe.includes("data-swipe-toggle") && swipe.includes('aria-expanded="false"') && swipe.includes('tabindex="-1"') &&
      swipe.includes('aria-label="Actions for Row 1"'),
    `SwipeRow actions: a ⋮ toggle (${swipe})`,
  );
  // Danger hover token in every sample theme that sets --color-danger, in each palette.
  for (const theme of ["console", "portal"]) {
    const css = await readTextFile(`examples/themes/${theme}.css`);
    const strong = (css.match(/--color-danger-strong:/g) ?? []).length;
    const danger = (css.match(/--color-danger:/g) ?? []).length;
    check(strong >= danger, `themes: ${theme}.css sets --color-danger ${danger}× but --color-danger-strong ${strong}×`);
  }
  // Disabled buttons do not answer the pointer: every hover in the files this group owns is guarded.
  for (
    const file of [
      "components/button/button.css",
      "components/like-button/like-button.css",
      "components/action-strip/action-strip.css",
      "components/fab/fab.css",
    ]
  ) {
    const css = await readTextFile(file);
    const bare = css.split("\n").filter((line) =>
      !/^\s*(\/\*|\*)/.test(line) &&
      /:hover(?!:where\(:not)/.test(line) && !/@media|hover: hover|:hover\)/.test(line)
    );
    check(bare.length === 0, `${file}: an unguarded :hover (${bare.join(" | ")})`);
  }
}

// UI review: feedback
{
  const { Modal, ConfirmModal } = await import("../../components/modal/modal.ts");
  const { Sheet } = await import("../../components/sheet/sheet.ts");
  const { ToastRegion, UndoToast } = await import("../../components/toast/toast.ts");
  const { Alert, alertDismissed } = await import("../../components/alert/alert.ts");
  const { Banner, bannerDismissed } = await import("../../components/banner/banner.ts");
  const { NotificationBell } = await import("../../components/notification-bell/notification-bell.ts");
  const { StatusIsland } = await import("../../components/status-island/status-island.ts");
  const { LiveStatus } = await import("../../components/live-status/live-status.ts");
  const { Tour } = await import("../../components/tour/tour.ts");
  const { Inbox } = await import("../../components/inbox/inbox.ts");
  const { createCoreTemplate } = await import("../../templates/core.ts");

  // ConfirmModal: an alertdialog described by its question; no duplicate OK-label source.
  const confirm = render(ConfirmModal({ id: "cf", labels: { confirm: "Go", cancel: "Back" } }));
  check(
    confirm.includes('role="alertdialog"') && confirm.includes('aria-describedby="cf-text"') &&
      confirm.includes('id="cf-text"') && !confirm.includes("data-confirm-default") &&
      confirm.includes('data-label-confirm="Go"') && confirm.includes(">Back<"),
    `ConfirmModal must be role=alertdialog, described by its text, worded by labels only: ${confirm}`,
  );
  // Modal: sizes, phone treatment, dismissible, guard, heading level, description, a clipping body.
  const plainModal = render(Modal({ id: "m", title: "T", body: "B" }));
  check(
    !/modal--(sm|lg|full|phone)/.test(plainModal) && !plainModal.includes("data-dialog-") &&
      plainModal.includes('<h2 class="modal__title"') && plainModal.includes("data-dropdown-clip"),
    `Modal defaults changed: ${plainModal}`,
  );
  const fancy = render(
    Modal({
      id: "m",
      title: "T",
      body: "B",
      size: "lg",
      phone: "full",
      dismissible: false,
      guard: true,
      headingLevel: 3,
      describedBy: "m-help",
    }),
  );
  check(
    fancy.includes("modal--lg") && fancy.includes("modal--phone-full") &&
      fancy.includes('data-dialog-dismiss="button"') && fancy.includes("data-dialog-guard") &&
      fancy.includes('data-label-guard-title="Discard changes?"') && fancy.includes('<h3 class="modal__title"') &&
      fancy.includes('aria-describedby="m-help"'),
    `Modal size/phone/dismissible/guard/headingLevel/describedBy: ${fancy}`,
  );
  // Sheet: closable:false blocks the backdrop and Escape, and it takes the Modal's guard/reset props.
  const sheet = render(Sheet({ id: "s", ariaLabel: "S", body: "B", closable: false, guard: true, resetOnClose: true }));
  check(
    sheet.includes('data-dialog-dismiss="button"') && sheet.includes("data-dialog-guard") &&
      sheet.includes("data-dialog-reset-on-close") && sheet.includes("data-dropdown-clip"),
    `Sheet closable:false/guard/resetOnClose: ${sheet}`,
  );
  // ToastRegion: not atomic, named by its hotkey, listed as a shortcut; hotkey:false drops all of it.
  const region = render(ToastRegion());
  check(
    region.includes('aria-atomic="false"') && region.includes('aria-label="Notifications (Alt+T)"') &&
      region.includes('data-toast-hotkey="Alt+T"') && region.includes('aria-keyshortcuts="Alt+T"') &&
      region.includes("data-shortcut") && region.includes('data-label-reach="Press {key} to reach it."'),
    `ToastRegion hotkey/atomic: ${region}`,
  );
  const quiet = render(ToastRegion({ hotkey: false }));
  check(
    !quiet.includes("data-toast-hotkey") && !quiet.includes("data-shortcut") &&
      quiet.includes('aria-label="Notifications"'),
    `ToastRegion({ hotkey: false }) still carries a hotkey: ${quiet}`,
  );
  check(
    render(UndoToast({ id: "u" })).includes('data-toast-autodismiss="10000"'),
    "UndoToast must offer Undo for 10 s",
  );
  // Core template: toastRegion takes the region's props.
  const core = render(
    createCoreTemplate({ assets: "/ui", toastRegion: { position: "top-end", hotkey: "Alt+N" } }).render(
      { body: html`<p>x</p>` },
      { runtimePath: "/__rapid/ui.js", asset: (p: string) => p, path: "/", query: {} } as never,
    ) as Html,
  );
  check(
    core.includes("toast-region--top-end") && core.includes('data-toast-hotkey="Alt+N"'),
    "createCoreTemplate({ toastRegion: { position, hotkey } }) does not reach the region",
  );
  // Alert: storageKey only with dismissible; a server can read the cookie.
  const stored = render(Alert({ body: "x", dismissible: true, storageKey: "k" }));
  check(
    stored.includes('data-alert-key="k"') && !render(Alert({ body: "x", storageKey: "k" })).includes("data-alert-key"),
    `Alert storageKey: ${stored}`,
  );
  check(
    alertDismissed("a=1; ui-alert-k=1", "k") && !alertDismissed("ui-alert-k=0", "k") && !alertDismissed(null, "k"),
    "alertDismissed() reads the ui-alert-<key> cookie",
  );
  // Banner: rendered visible (no-JS, no jump), role by tone, a 16px ×.
  const banner = render(Banner({ body: "x", tone: "danger", dismissible: true, storageKey: "b" }));
  check(
    !/\shidden(\s|>|=)/.test(banner) && banner.includes('role="alert"') &&
      render(Banner({ body: "x" })).includes('role="status"') && banner.includes('width="16"'),
    `Banner must render visible with a role by tone: ${banner}`,
  );
  check(bannerDismissed("ui-banner-b=1", "b") && !bannerDismissed("", "b"), "bannerDismissed() reads the cookie");
  // Bell: the badge is hidden from the name (said once); announce:false opts out.
  const bell = render(NotificationBell({ id: "b", count: 3 }));
  check(
    /class="bell__badge" aria-hidden="true"/.test(bell) && !bell.includes("data-bell-announce") &&
      render(NotificationBell({ id: "b", count: 3, announce: false })).includes('data-bell-announce="false"'),
    `NotificationBell badge/announce: ${bell}`,
  );
  // Inbox: the bell's words come through bellLabels.
  check(
    render(
      Inbox({
        id: "ib",
        items: [{ id: "1", href: "#", text: "t", time: "now", unread: true }],
        bellLabels: { unread: "Neu: {n}" },
      }),
    )
      .includes("Neu: 1"),
    "Inbox({ bellLabels }) does not word the bell",
  );
  // Island and LiveStatus speak through uiLive: neither is a live region itself.
  const island = render(StatusIsland({ id: "i", state: "busy", text: "x" }));
  const live = render(LiveStatus());
  check(
    !island.includes("aria-live") && !island.includes('role="status"') && !live.includes("aria-live") &&
      !live.includes('role="status"'),
    `StatusIsland/LiveStatus must not be live regions (uiLive speaks for them): ${island} ${live}`,
  );
  // Tour: each step's body has an id the card is described by.
  check(
    render(Tour({ id: "t", ariaLabel: "T", steps: [{ title: "a", body: "b" }] })).includes('id="t-step-1-body"'),
    "Tour step bodies need an id for aria-describedby",
  );
  // Scripts: the shared pieces exist.
  const dialogJs = await readTextFile("shared/js/dialog.js");
  const liveJs = await readTextFile("shared/js/live.js");
  const toastJs = await readTextFile("components/toast/toast.js");
  const busyJs = await readTextFile("shared/js/busy.js");
  check(
    dialogJs.includes("data-dialog-dismiss") && dialogJs.includes("data-dialog-guard") &&
      dialogJs.includes("`${name}:${what}`") && liveJs.includes("data-ui-dialog-announcer") &&
      liveJs.includes("prepare") && toastJs.includes("ACTION_MIN = 10000") && toastJs.includes('"aria-live", "off"') &&
      busyJs.includes("busyScroll"),
    "feedback scripts lost a hook (dialog dismiss/guard/events, dialog announcers, toast floor/speech, busy scroll)",
  );
  const skeletonCss = await readTextFile("components/skeleton/skeleton.css");
  const toastCss = await readTextFile("components/toast/toast.css");
  const sheetCss = await readTextFile("components/sheet/sheet.css");
  check(
    skeletonCss.includes("[data-busy]:not([data-busy-scroll])") && toastCss.includes("--layout-tabbar-height") &&
      toastCss.includes("--consent-block-size") && toastCss.includes("safe-area-inset-bottom") &&
      /forced-colors: active[\s\S]*\.sheet__panel/.test(sheetCss) && sheetCss.includes("85svh"),
    "feedback CSS lost a rule (busy scroll, toast clearance, sheet forced colours / svh)",
  );
}

// UI review: fields — the one field contract (invalid, describedBy, required,
// messages taken the same way by every field control), FormFieldset, the
// horizontal and optional FormField, the error summary, Input's delegation of
// number / file / color / range, NumberInput stepping from the value, Otp and
// Dropzone required, the html Editor's proxy and label hook, card grouping.
{
  const { FormField: Field, FormFieldset: Fieldset } = await import("../../components/form-field/form-field.ts");
  const { FormErrorAlert } = await import("../../components/alert/alert.ts");
  const { Form: F } = await import("../../components/form/form.ts");
  const { Input: In, FloatingInput: Floating } = await import("../../components/input/input.ts");
  const { Textarea: Ta } = await import("../../components/textarea/textarea.ts");
  const { NumberInput: Num } = await import("../../components/number-input/number-input.ts");
  const { Otp: Code } = await import("../../components/otp/otp.ts");
  const { Dropzone: Drop } = await import("../../components/dropzone/dropzone.ts");
  const { Editor: Ed } = await import("../../components/editor/editor.ts");
  const { CardFields: Card } = await import("../../components/card-fields/card-fields.ts");
  const has = (what: string, markup: string, ...parts: string[]) => {
    const missing = parts.filter((part) => !markup.includes(part));
    check(missing.length === 0, `UI review fields — ${what}: missing ${missing.join(" | ")} in ${markup}`);
    return markup;
  };
  const lacks = (what: string, markup: string, ...parts: string[]) => {
    const found = parts.filter((part) => markup.includes(part));
    check(found.length === 0, `UI review fields — ${what}: should not contain ${found.join(" | ")} in ${markup}`);
  };

  // FieldA11y carries required; the plain FormField is unchanged by the new props.
  let seen: { required?: boolean } = {};
  render(Field({ id: "r", label: "R", required: true, control: (a) => (seen = a, html``) }));
  check(seen.required === true, "FormField: the control function should receive required");
  has(
    "FormField optional",
    out(Field({ id: "o", label: "O", optional: true, control: html`` })),
    "form-field__optional",
    "(optional)",
  );
  lacks(
    "FormField optional",
    out(Field({ id: "o", label: "O", optional: true, control: html`` })),
    "form-field__required",
  );
  has(
    "FormField horizontal",
    out(Field({ id: "h", label: "H", layout: "horizontal", control: html`` })),
    "form-field--horizontal",
  );
  lacks(
    "FormField stacked",
    out(Field({ id: "s", label: "S", control: html`` })),
    "form-field--horizontal",
    "data-for",
  );
  has(
    "FormFieldset",
    out(Fieldset({ id: "fs", legend: "Address", description: "As printed", error: "Fill it in", content: html`x` })),
    "<fieldset",
    '<legend class="form-fieldset__legend"',
    'id="fs-description"',
    'id="fs-error"',
    'aria-describedby="fs-description fs-error"',
    'aria-invalid="true"',
    "data-validate-field",
  );

  // Error summary: labels and links; the key column goes when no label is known.
  const summary = out(FormErrorAlert({ message: "Fix", fields: { email: "Bad", other: "Worse" } }, {
    fieldLabels: { email: "Email address" },
    ids: { email: "signup-email" },
  }));
  has(
    "FormErrorAlert",
    summary,
    "data-form-errors",
    'tabindex="-1"',
    'href="#signup-email"',
    ">Email address</span>",
    'href="#other"',
    'class="alert__field-name form-errors__name"></span>',
  );
  has(
    "Form fieldLabels / fieldIds",
    out(
      F({
        error: { message: "Fix", fields: { a: "x" } },
        fieldLabels: { a: "Alpha" },
        fieldIds: { a: "f-a" },
        content: html``,
      }),
    ),
    'href="#f-a"',
    ">Alpha</span>",
  );

  // Input: describedBy, delegation, counter, clear icon, FloatingInput.
  has(
    "Input describedBy",
    out(In({ id: "d", describedBy: "d-help", attrs: { "aria-describedby": "x" } })),
    'aria-describedby="d-help x"',
  );
  has(
    "Input type number",
    out(In({ id: "n", type: "number", min: 1, step: 5, messages: { min: "Too few" } })),
    'class="number-input',
    'data-msg-min="Too few"',
    'min="1"',
  );
  lacks("Input type number, stepper: false", out(In({ id: "n", type: "number", stepper: false })), "number-input");
  lacks("Input type number, no id or name", out(In({ type: "number" })), "number-input", 'id="');
  has("Input type file", out(In({ id: "f", type: "file" })), 'class="file-input"');
  has("Input type color", out(In({ id: "c", type: "color", value: "#ff0000" })), 'class="color-picker"');
  const colour = out(In({ id: "c", type: "color", clearable: true, compact: true, pickerLabels: { clear: "Leeg" } }));
  has("Input type color: compact", colour, "color-picker--compact");
  has("Input type color: clearable", colour, "data-color-picker-clearable");
  has("Input type color: pickerLabels", colour, 'aria-label="Leeg"');
  has("Input type range", out(In({ id: "s", type: "range", min: 0, max: 5 })), 'class="slider"');
  has(
    "Input counter",
    out(In({ id: "k", maxLength: 9, counter: true })),
    'id="k-counter"',
    'aria-describedby="k-counter"',
    'aria-live="off"',
  );
  has("Input search clear", out(In({ id: "q", type: "search" })), "<svg");
  lacks("Input search clear", out(In({ id: "q", type: "search" })), "&times;", "×");
  has(
    "Input valid message",
    out(In({ id: "v", validateAction: "/check", messages: { valid: "Available." } })),
    'data-msg-valid="Available."',
  );
  lacks("Input password toggle", out(In({ id: "p", type: "password" })), "aria-pressed");
  has("FloatingInput prefix", out(Floating({ id: "fp", prefix: "$", label: "Price" })), "input-float--static");
  lacks("FloatingInput password", out(Floating({ id: "fw", type: "password", label: "Pw" })), "input-float--static");
  lacks("FloatingInput without an id", out(Floating({ label: "No id" })), 'for=""', "for=");

  // Textarea: size, describedBy, maxRows, counter link.
  has(
    "Textarea",
    out(Ta({ id: "t", size: "sm", autosize: true, maxRows: 4, counter: true, maxLength: 9, describedBy: "t-help" })),
    "input--sm",
    'data-autosize-max="4"',
    'aria-describedby="t-help t-counter"',
  );

  // NumberInput: the field contract, readonly, snap.
  const num = out(Num({
    id: "n",
    name: "n",
    step: 1000,
    min: 1,
    readonly: true,
    describedBy: "n-help",
    messages: { min: "At least 1" },
    autocomplete: "off",
    inputAttrs: { class: "extra", "data-x": "1" },
  }));
  has(
    "NumberInput",
    num,
    'step="1000"',
    "readonly",
    'aria-describedby="n-help"',
    'data-msg-min="At least 1"',
    'autocomplete="off"',
    "extra",
    'data-x="1"',
    "number-input--readonly",
  );
  lacks("NumberInput without snap", num, "data-number-snap");
  has("NumberInput snap", out(Num({ id: "s", name: "s", step: 1000, snap: true })), "data-number-snap");

  // Otp: help, required through a proxy, invalid, describedBy.
  const code = out(
    Code({
      id: "o",
      name: "o",
      length: 4,
      hint: "From the SMS",
      required: true,
      requiredMessage: "Enter it",
      invalid: true,
      describedBy: "o-note",
    }),
  );
  has(
    "Otp",
    code,
    'id="o-hint"',
    "required",
    'data-msg-required="Enter it"',
    'data-validate-proxy="#o-1"',
    "otp--invalid",
    "o-hint o-note",
    "data-validate-skip",
  );

  // Dropzone: attrs, required, accept / size / count checks, disabled, invalid.
  const drop = out(Drop({
    id: "z",
    name: "z",
    accept: "image/*",
    maxSize: 1000,
    maxFiles: 2,
    multiple: true,
    required: true,
    requiredMessage: "Add one",
    describedBy: "z-help",
    hint: "PNG",
    invalid: true,
    disabled: true,
    attrs: { class: "mine", "data-x": "1" },
  }));
  has(
    "Dropzone",
    drop,
    "dropzone--invalid",
    "dropzone--disabled",
    " mine",
    'data-x="1"',
    "required",
    "disabled",
    'data-max-size="1000"',
    'data-max-files="2"',
    'data-msg-required="Add one"',
    "data-msg-accept=",
    'aria-describedby="z-hint z-help"',
  );

  // Editor (html): the proxy, the label hook, describedBy; no `label` alias.
  const ed = out(Ed({ id: "e", name: "e", mode: "html", required: true, describedBy: "e-help" }));
  has(
    "Editor html required",
    ed,
    'id="e-surface"',
    'data-field-control="e"',
    'data-validate-proxy="#e-surface"',
    "data-validate-group",
    'aria-required="true"',
    'aria-describedby="e-help e-keys"',
  );
  lacks(
    "Editor html, not required",
    out(Ed({ id: "e", name: "e", mode: "html" })),
    'data-validate-proxy="#e-surface"',
    "aria-required",
  );
  has(
    "Editor markdown describedBy",
    out(Ed({ id: "m", name: "m", describedBy: "m-help" })),
    'aria-describedby="m-help m-keys"',
  );

  // CardFields: the checksum and expired words are labels only now.
  const card = out(Card({ name: "c", luhn: true, labels: { luhn: "Sum", expired: "Late" } }));
  has("CardFields labels", card, 'data-label-luhn="Sum"', 'data-label-expired="Late"');
  lacks("CardFields", card, "data-msg-luhn", "data-msg-expired");

  // One card-number rule: input.js and card-fields.js both go through uiCard.
  const inputJs = await readTextFile("components/input/input.js");
  const cardJs = await readTextFile("components/card-fields/card-fields.js");
  check(
    inputJs.includes("uiCard.group") && cardJs.includes("uiCard"),
    "Card grouping should live once, in shared/js/card-number.js",
  );
  check(
    !/\^3\[47\]/.test(inputJs + cardJs),
    "Card brand prefixes should not be repeated outside shared/js/card-number.js",
  );
  const card2 = await readTextFile("shared/js/card-number.js");
  check(card2.includes("globalThis.uiCard"), "shared/js/card-number.js should define uiCard");
}

// UI review: navigation
{
  const { Menu: NavMenu, MENU_SEPARATOR: SEP } = await import("../../components/menu/menu.ts");
  const { Dropdown: NavDropdown } = await import("../../components/dropdown/dropdown.ts");
  const { ContextMenu: NavContext } = await import("../../components/context-menu/context-menu.ts");
  const { Command: NavCommand } = await import("../../components/command/command.ts");
  const { Tree: NavTree, TreeBranch: NavBranch } = await import("../../components/tree/tree.ts");
  const { Breadcrumb: NavCrumbs } = await import("../../components/breadcrumb/breadcrumb.ts");
  const { Navbar: NavBar } = await import("../../components/navbar/navbar.ts");
  const { ListGroup: NavList } = await import("../../components/list-group/list-group.ts");
  const { BackToTop: NavTop } = await import("../../components/back-to-top/back-to-top.ts");
  const { Sidebar: NavSide } = await import("../../components/sidebar/sidebar.ts");
  const { ShortcutKeys: Keys } = await import("../../components/shortcuts/shortcuts.ts");
  const cssOf = (path: string) => readTextFile(path);
  const { Icon } = await import("../../shared/icons.ts");

  // The shared item model, in a navigation list.
  const nav = out(NavMenu({
    id: "m",
    csrfToken: "tok",
    items: [
      { label: "Run", attrs: { "data-run": "1" } },
      { label: "Save", post: "/save", fields: { id: "7" }, target: "#x", danger: true },
      { label: "Off", href: "/off", disabled: true },
      SEP,
      { label: "Wrap", type: "checkbox", checked: true, name: "wrap" },
      { label: "Keys", shortcut: "g k", shortcutGroup: "Go", href: "/k" },
      { label: "Docs", href: "/docs", children: [{ label: "API", href: "/docs/api", active: true }] },
    ],
  }));
  check(
    /<button[^>]*type="button"[^>]*data-run="1"|<button[^>]*data-run="1"[^>]*type="button"/.test(nav) &&
      !nav.includes('href="#"'),
    `Menu: an item without href must be a button, never href="#" (${nav})`,
  );
  check(
    /<form class="menu__form" method="post" action="\/save"[^>]*data-target="#x"/.test(nav) &&
      nav.includes('name="_csrf" value="tok"') && nav.includes('name="id" value="7"') &&
      nav.includes("menu__link--danger"),
    `Menu: a post item renders its own POST form with the CSRF field and fields (${nav})`,
  );
  check(
    /<a[^>]*aria-disabled="true"[^>]*>|<a[^>]*role="link"[^>]*aria-disabled/.test(nav) && !nav.includes('href="/off"'),
    `Menu: a disabled link drops its href and says aria-disabled (${nav})`,
  );
  check(
    /class="menu__separator"[^>]*aria-hidden="true"/.test(nav),
    `Menu: a separator in a nav list is hidden (${nav})`,
  );
  check(
    /data-menu-check="checkbox"[^>]*aria-pressed="true"|aria-pressed="true"[^>]*data-menu-check="checkbox"/.test(nav),
    `Menu: a checkbox item outside a menu is aria-pressed (${nav})`,
  );
  check(
    nav.includes('data-shortcut="g k"') && nav.includes('data-shortcut-group="Go"') &&
      nav.includes('data-shortcut-activate="hidden"') && nav.includes('class="menu__shortcut"') &&
      nav.includes('class="kbd__key"'),
    `Menu: a shortcut is drawn by ShortcutKeys and bound through shortcutAttrs (${nav})`,
  );
  check(
    nav.includes("menu__item--split") && /<a[^>]*href="\/docs"[^>]*aria-current="true"/.test(nav) &&
      /<button[^>]*class="menu__disclosure"[^>]*aria-label="Docs submenu"/.test(nav),
    `Menu: href + children is a link plus a disclosure button, marked as the current section (${nav})`,
  );
  check(
    /class="menu__caret" aria-hidden="true"/.test(
      out(NavMenu({ items: [{ label: "P", children: [{ label: "c" }] }] })),
    ),
    "Menu: the caret must be hidden from assistive technology",
  );

  // Menu mode: roles for a dropdown / context menu / menubar.
  const menuMode = out(NavMenu({
    id: "mm",
    menu: true,
    items: [{ label: "A" }, SEP, { label: "B", type: "radio", name: "v", value: "b", checked: true }],
  }));
  check(
    menuMode.includes('role="menuitem"') && menuMode.includes('role="separator"') &&
      /role="menuitemradio"[^>]*aria-checked="true"|aria-checked="true"[^>]*role="menuitemradio"/.test(menuMode) &&
      menuMode.includes('role="none"'),
    `Menu({ menu: true }): menuitem / menuitemradio / separator / none roles (${menuMode})`,
  );
  check(
    /class="menu__list menu__list--sm/.test(out(NavMenu({ size: "sm", items: [{ label: "a" }] }))) ||
      out(NavMenu({ size: "sm", items: [{ label: "a" }] })).includes("menu__list--sm"),
    "Menu: size sm adds menu__list--sm",
  );

  const dd = out(NavDropdown({ id: "d", trigger: "File", size: "sm", items: [{ label: "Open", href: "/o" }] }));
  check(
    /class="dropdown__body"\s+role="menu"\s+aria-label="File"/.test(dd) && dd.includes('role="menuitem"') &&
      dd.includes("btn--sm"),
    `Dropdown({ items, size }): a role=menu body named by the trigger, menuitems, a sized trigger (${dd})`,
  );
  const ctx = out(NavContext({ id: "c", ariaLabel: "Row", items: [{ label: "Copy" }] }));
  check(ctx.includes('role="menuitem"') && ctx.includes('aria-label="Row"'), `ContextMenu({ items }) (${ctx})`);

  // Command.
  const cmd = out(NavCommand({
    id: "p",
    items: [
      { label: "Theme", attrs: { "data-theme-toggle": "", class: "x" }, keywords: ["night", "dark"], value: "theme" },
      { label: "New", shortcut: "c n", group: "Actions" },
      { label: "Own", icon: Icon("star") },
    ],
  }));
  check(
    /class="command__item x"[^>]*data-theme-toggle=""|data-theme-toggle=""[^>]*class="command__item x"/.test(cmd) &&
      cmd.includes('data-command-keywords="night dark"') && cmd.includes('data-command-value="theme"'),
    `Command: item attrs merge (class too), keywords and value travel (${cmd})`,
  );
  check(
    cmd.includes('data-shortcut="c n"') && cmd.includes('class="command__shortcut"') && !cmd.includes("command__kbd"),
    `Command: shortcuts use ShortcutKeys + shortcutAttrs, the old .command__kbd is gone (${cmd})`,
  );
  check(
    /class="command__count" role="status" aria-live="polite" aria-atomic="true"/.test(cmd) &&
      /class="command__esc"[^>]*aria-label="Close"/.test(cmd) && cmd.includes('data-shortcut="mod+K"'),
    `Command: a live count, a named close button, the ⌘K entry for the ? dialog (${cmd})`,
  );
  check(
    !(await cssOf("components/command/command.css")).includes(".command__kbd"),
    "command.css still styles .command__kbd",
  );

  // Tree.
  const tree = out(NavTree({
    id: "t",
    ariaLabel: "Files",
    size: "md",
    items: [{ label: "A", children: [{ label: "a" }] }, { label: "Lazy", action: "/lazy" }],
  }));
  check(
    tree.includes('aria-label="Files"') && tree.includes("tree--md") && !tree.includes("Toggle") &&
      /class="tree__toggle"[^>]*aria-hidden="true"/.test(tree),
    `Tree: ariaLabel names it, size md, the toggle is hidden and says nothing in English (${tree})`,
  );
  check(
    tree.includes('data-tree-action="/lazy"') && tree.includes('id="t-1-group"') && tree.includes("Loading…") &&
      tree.includes('data-label-failed="Could not load this folder. Close it and open it again to retry."'),
    `Tree: a lazy branch renders a loading group and the failure text (${tree})`,
  );
  const branch = out(NavBranch({ parentId: "t-1", level: 1, items: [{ label: "b" }] }));
  check(
    branch.includes('id="t-1-0"') && branch.includes('aria-level="2"'),
    `TreeBranch continues ids and levels (${branch})`,
  );
  check(
    !out(NavTree({ id: "t2", ariaLabel: "x", items: [{ label: "a" }] })).includes("data-label-failed"),
    "Tree: no lazy branch, no failure text",
  );

  // Breadcrumb: crumb attrs, decorative separators, a dismissible fold.
  const bc = out(NavCrumbs({
    collapse: true,
    attrs: { class: "own" },
    items: [{ label: "A", href: "/a", attrs: { "data-push": "" } }, { label: "B", href: "/b" }, {
      label: "C",
      href: "/c",
    }, {
      label: "D",
    }],
  }));
  check(
    /<a\s+class="breadcrumb__link"[^>]*data-push=""/.test(bc) &&
      /<nav\s+class="breadcrumb-nav breadcrumb-nav--collapse own"/.test(bc) && bc.includes("data-dismissible"),
    `Breadcrumb: crumb attrs, root attrs on the nav, a dismissible fold (${bc})`,
  );
  check(
    (await cssOf("components/breadcrumb/breadcrumb.css")).includes('content: "/" / "";'),
    "Breadcrumb separators must have empty alt text",
  );

  // Navbar: icon, badge; an Html mega folds as a link or not at all.
  const bar = out(NavBar({
    id: "n",
    overflow: "more",
    links: [
      { href: "/i", label: "Inbox", icon: Icon("mail"), badge: 3 },
      { label: "Own", href: "/own", mega: html`<p>x</p>` },
      { label: "Bare", mega: html`<p>y</p>` },
    ],
  }));
  check(
    bar.includes("navbar__link-icon") && bar.includes("navbar__link-badge") && bar.includes(">3<"),
    `Navbar: top-level icon and badge (${bar})`,
  );
  const more = bar.slice(bar.indexOf("navbar__more"));
  check(
    /data-navbar-more-for="1"[^>]*>|href="\/own"[^>]*data-navbar-more-for="1"/.test(bar) &&
      !bar.includes('data-navbar-more-for="2"') && !more.includes("<p>x</p>"),
    `Navbar overflow "more": an Html mega folds as one link to its href, one without href never folds (${bar})`,
  );

  // ListGroup lg, BackToTop offset and tip, Sidebar shortcut through shortcutAttrs.
  check(out(NavList({ size: "lg", items: [{ label: "a" }] })).includes("list-group--lg"), "ListGroup size lg");
  const top = out(NavTop({}));
  check(top.includes('data-tip="Back to top"') && !top.includes("title="), `BackToTop uses the kit tip (${top})`);
  check(
    /\.back-to-top\{[^}]*var\(--layout-tabbar-height, ?0px\)/.test(await cssOf("dist/ui.css")),
    "BackToTop must sit above a phone tab bar",
  );
  const side = out(NavSide({ id: "s", items: [], collapsible: { shortcut: "[" } }));
  check(side.includes('data-shortcut="["') && !side.includes("data-collapse-key"), `Sidebar shortcut (${side})`);
  check(
    Keys({ keys: "a", size: "sm" }) && out(Keys({ keys: "a", size: "sm" })).includes("kbd--sm"),
    "ShortcutKeys size sm",
  );

  // Kbd is gone: ShortcutKeys is the one key renderer.
  const exportsMap = JSON.parse(await readTextFile("deno.json")).exports as Record<string, string>;
  check(!("./kbd" in exportsMap), "deno.json still exports ./kbd");
  check(!(await readTextFile("styles/index.css")).includes("kbd/kbd.css"), "styles/index.css still imports kbd.css");
}

// UI review: data
{
  const { Badge, Chip, Count } = await import("../../components/badge/badge.ts");
  const { Pagination } = await import("../../components/pagination/pagination.ts");
  const { Stat } = await import("../../components/stat/stat.ts");
  const { Timeline } = await import("../../components/timeline/timeline.ts");
  const { SkeletonCard, SkeletonTable } = await import("../../components/skeleton/skeleton.ts");
  const { Calendar } = await import("../../components/calendar/calendar.ts");
  const { Chart } = await import("../../components/chart/chart.ts");
  const { UptimeBar } = await import("../../components/uptime-bar/uptime-bar.ts");
  const { Empty } = await import("../../components/empty/empty.ts");
  const { DataTable } = await import("../../components/data-table/data-table.ts");
  const { Kanban } = await import("../../components/kanban/kanban.ts");

  // Badge: tone, size, mono; Count is the one count pill (inline, no whitespace around it).
  const badge = out(Badge({ label: "x", tone: "accent", size: "sm", mono: true }));
  check(
    badge.includes('class="badge badge--accent badge--sm badge--mono"'),
    `UI review data: Badge tone/size/mono (${badge})`,
  );
  const count = out(Count({ value: 1204, title: "1,204 items", tone: "danger", alert: true }));
  check(
    count === '<span class="count count--danger count--alert" title="1,204 items">1,204</span>',
    `UI review data: Count (${count})`,
  );
  // A chip whose label is markup is named by ariaLabel, and its × is the kit's icon.
  const chip = out(Chip({ label: html`<b>B</b>`, ariaLabel: "Billing", removable: true }));
  check(
    chip.includes('aria-label="Remove Billing"') && chip.includes("<svg") && !chip.includes("&times;"),
    `UI review data: Chip remove button (${chip})`,
  );
  // Kanban draws its column count with Count.
  const board = out(Kanban(
    {
      id: "k",
      label: "Board",
      columns: [{ id: "a", title: "A", cards: [] }],
    } as Parameters<typeof Kanban>[0],
  ));
  check(board.includes('class="count kanban__count"'), "UI review data: the Kanban column count is a Count");

  // Pagination: ids from the target, no aria-hidden status, chevrons, cursor mode, range, page size.
  const pager = out(Pagination({ page: 2, totalPages: 5, buildHref: (p) => `?p=${p}`, target: "#orders" }));
  check(
    pager.includes('id="orders-pagination-prev"') && pager.includes('id="orders-pagination-page-3"') &&
      pager.includes('id="orders-pagination-next"') && !pager.includes('pagination__status" aria-hidden') &&
      !pager.includes("&#8249;") && pager.includes("<svg"),
    `UI review data: Pagination ids and arrows (${pager})`,
  );
  const first = out(Pagination({ page: 1, totalPages: 5, buildHref: (p) => `?p=${p}` }));
  check(
    /<span class="pagination__link pagination__link--disabled" role="link" aria-disabled="true">/.test(first) &&
      !/pagination__link--disabled"[^>]*aria-label/.test(first),
    "UI review data: a disabled arrow is a role=link with its words inside, not a named span",
  );
  const cursor = out(Pagination({ cursor: { next: "?after=x" } }));
  check(
    !cursor.includes("pagination__item--page") && cursor.includes('href="?after=x"') &&
      cursor.includes("pagination-nav--cursor"),
    `UI review data: cursor pagination (${cursor})`,
  );
  let threw = false;
  try {
    Pagination({ page: 1 });
  } catch {
    threw = true;
  }
  check(threw, "UI review data: Pagination without pages or a cursor must throw");
  const bar = out(Pagination({
    id: "p",
    page: 3,
    totalPages: 9,
    buildHref: (p) => `?p=${p}`,
    total: 45,
    pageSize: { value: 5, options: [5, 10], fields: { sort: "name" } },
    target: "#list",
  }));
  check(
    bar.includes('<p class="pagination__range">11–15 of 45</p>') && bar.includes('name="sort" value="name"') &&
      bar.includes('class="pagination-bar" id="p"') && bar.includes("data-autosubmit") &&
      bar.includes('data-method="get"') && bar.includes("<select"),
    `UI review data: Pagination range and page size (${bar})`,
  );

  // Stat: accent tone; a trend's arrow and its tone are separate.
  const stat = out(
    Stat({ label: "Churn", value: "4%", tone: "accent", trend: { label: "+1", direction: "up", tone: "negative" } }),
  );
  check(
    stat.includes("stat--accent") && stat.includes("badge--danger") && stat.includes('<span class="sr-only">Up</span>'),
    `UI review data: Stat accent and trend (${stat})`,
  );
  check(
    out(Stat({ label: "x", value: "1", trend: { label: "0" } })).includes("badge--neutral"),
    "UI review data: a trend with no direction is flat and neutral",
  );

  // Timeline: status words for screen readers, the current step marked; a plain feed has none.
  const steps = out(Timeline({ items: [{ title: "A", status: "done" }, { title: "B", status: "current" }] }));
  check(
    steps.includes('<span class="sr-only">Done: </span>A') && steps.includes('aria-current="step"'),
    `UI review data: Timeline status (${steps})`,
  );
  check(!out(Timeline({ items: [{ title: "A" }] })).includes("sr-only"), "UI review data: a feed item says no status");

  // Skeleton blocks are a status that says it is loading.
  for (const sk of [out(SkeletonTable()), out(SkeletonCard())]) {
    check(sk.includes('role="status"') && sk.includes(">Loading…</span>"), `UI review data: Skeleton status (${sk})`);
  }

  // Calendar: heading level, weekday in the day's name, folded chips as a class.
  const cal = out(Calendar({
    id: "c",
    year: 2026,
    month: 0,
    headingLevel: 3,
    maxEvents: 1,
    events: [{ id: "a", date: "2026-01-01", title: "A" }, { id: "b", date: "2026-01-01", title: "B" }],
  }));
  check(
    cal.includes('<h3 class="calendar__title"') &&
      cal.includes('<span class="sr-only">Thursday 1 January 2026</span>') &&
      cal.includes("calendar__event--folded") && !/calendar__event[^"]*"[^>]*hidden/.test(cal),
    `UI review data: Calendar (${cal.slice(0, 400)})`,
  );

  // Chart: the series as a table and a summary, both describing the chart.
  const chart = out(Chart({
    id: "ch",
    type: "bar",
    summary: "Up.",
    series: [{ name: "A", data: [1, 2] }],
    categories: ["x", "y"],
  })).replace(/\s+/g, " ").replace(/> </g, "><");
  check(
    chart.includes('aria-describedby="ch-summary ch-data"') &&
      chart.includes('<div class="chart__data" id="ch-data"><table>') &&
      chart.includes('<th scope="row">y</th><td>2</td>'),
    `UI review data: Chart table and summary (${chart})`,
  );
  check(
    !out(Chart({ type: "bar", table: false, series: [{ data: [1] }] })).includes("chart__data"),
    "UI review data: Chart table: false",
  );

  // Tones renamed outright.
  check(
    out(UptimeBar({ days: [{ label: "a" }, { label: "b", tone: "neutral" }] } as Parameters<typeof UptimeBar>[0]))
      .includes("uptime__day--neutral"),
    "UI review data: UptimeBar neutral tone",
  );
  check(out(Empty({ title: "x", tone: "danger" })).includes("empty--danger"), "UI review data: Empty danger tone");

  // DataTable: the table is named, sort links have ids, the error notice is a template.
  type R = { id: string; n: string };
  const dt = out(DataTable<R>({
    id: "t",
    title: "Things",
    columns: [{ key: "n", label: "Name", sortable: true }],
    rows: [{ id: "1", n: "a" }],
    rowKey: (r) => r.id,
    buildSortHref: (k, d) => `?s=${k}&d=${d}`,
    rowHref: (r) => `/t/${r.id}`,
    totals: { n: "1" },
  }));
  check(
    dt.includes('aria-labelledby="t-title"') && dt.includes('id="t-sort-n"') &&
      dt.includes("data-table__sort-hint") &&
      dt.includes('<a class="data-table__row-link" href="/t/1" data-row-link>') &&
      dt.includes("<tfoot>") && dt.includes("<template data-table-error-template>"),
    `UI review data: DataTable (${dt})`,
  );
}

// UI review: structure
{
  const { Card } = await import("../../components/card/card.ts");
  const { Collapsible, Accordion } = await import("../../components/collapsible/collapsible.ts");
  const { Wizard, WIZARD_LABELS } = await import("../../components/wizard/wizard.ts");
  const { Grid, GridCol } = await import("../../components/grid/grid.ts");
  const { CardGrid } = await import("../../components/card-grid/card-grid.ts");
  const { DiffView, diffLines, DIFF_VIEW_LABELS } = await import("../../components/diff/diff.ts");
  const { CodeBlock } = await import("../../components/code/code.ts");
  const { Prose, PROSE_LABELS } = await import("../../components/prose/prose.ts");
  const { ScrollArea } = await import("../../components/scroll-area/scroll-area.ts");
  const { PageHeader } = await import("../../components/page-header/page-header.ts");
  const { Toolbar } = await import("../../components/toolbar/toolbar.ts");
  const { Ratio } = await import("../../components/ratio/ratio.ts");
  const { TAB_LINKS_LABELS } = await import("../../components/tabs/tabs.ts");
  const { StackedLayout } = await import("../../layouts/stacked/stacked.ts");
  const { SidebarLayout } = await import("../../layouts/sidebar/sidebar.ts");
  const { DocsLayout } = await import("../../layouts/docs/docs.ts");
  const { ArticleLayout } = await import("../../layouts/article/article.ts");
  const { FocusLayout } = await import("../../layouts/focus/focus.ts");
  const { RailLayout } = await import("../../layouts/rail/rail.ts");
  const { AuthLayout } = await import("../../layouts/auth/auth.ts");
  const read = (path: string) => readTextFile(path);
  const links = [{ label: "1", href: "#1" }];

  // Card titles are headings (h3 by default, headingLevel picks), never in a button-like card.
  check(/<h3 class="card__title">T<\/h3>/.test(out(Card({ title: "T", body: "B" }))), "Card: the title is not an <h3>");
  check(
    /<h2 class="card__title">T<\/h2>/.test(out(Card({ title: "T", headingLevel: 2, body: "B" }))),
    "Card({ headingLevel: 2 }): the title is not an <h2>",
  );
  for (
    const [name, card] of [
      ["tag button", Card({ tag: "button", title: "T" })],
      ["interactive div", Card({ interactive: true, title: "T" })],
    ] as const
  ) {
    check(!/<h\d class="card__title"/.test(out(card)), `Card (${name}): a button-like card must keep a plain title`);
  }
  check(
    out(Card({ title: html`<h2 class="mine">T</h2>` })).includes('<div class="card__title"><h2 class="mine">'),
    "Card: a title that is already a heading must not be wrapped in another",
  );
  check(
    out(Card({ media: { src: "/i.png", alt: "", ratio: "4x3" } })).includes("card__media--4x3") &&
      !out(Card({ media: { src: "/i.png", alt: "" } })).includes("card__media--"),
    "CardMedia: ratio classes follow the Ratio vocabulary (16x9 the default, no class)",
  );
  check(out(Ratio({ ratio: "4x3", content: html`<i></i>` })).includes("4x3"), "Ratio: 4x3 renders");

  // Collapsible / Accordion: headingLevel, meta, multiple.
  const col = out(Collapsible({ id: "c", title: "T", meta: "3", headingLevel: 4, content: html`<p></p>` }));
  check(
    /<h4 class="collapsible__heading">T<\/h4><span class="collapsible__meta">3<\/span>/.test(col),
    `Collapsible: headingLevel 4 + meta (${col})`,
  );
  const single = out(Accordion({ id: "a", items: [{ title: "1", content: html`` }, { title: "2", content: html`` }] }));
  const multi = out(
    Accordion({
      id: "a",
      multiple: true,
      headingLevel: 2,
      items: [{ title: "1", content: html`` }, { title: "2", content: html`` }],
    }),
  );
  check(single.includes('name="a"') && single.includes("data-accordion-group"), "Accordion: rows share a name");
  check(
    !multi.includes('name="a"') && !multi.includes("data-accordion-group") && multi.includes("accordion--multiple") &&
      (multi.match(/<h2 class="collapsible__heading">/g) ?? []).length === 2,
    `Accordion({ multiple, headingLevel: 2 }): no shared name, no group, h2 rows (${multi})`,
  );

  // Wizard: progress line, error step in words, links on settled steps only, the check icon, vertical.
  const wz = out(Wizard({
    ariaLabel: "Steps",
    orientation: "vertical",
    steps: [
      { label: "A", status: "done", href: "/a" },
      { label: "B", status: "error", href: "/b" },
      { label: "C", status: "active", href: "/c" },
      { label: "D", href: "/d", description: "Last" },
    ],
  }));
  check(wz.includes('<p class="wizard__progress">Step 3 of 4</p>'), `Wizard: "Step n of N" line (${wz})`);
  check(wz.includes("wizard--vertical") && wz.includes("wizard__step--error"), "Wizard: vertical + error classes");
  check(
    wz.includes('href="/a"') && wz.includes('href="/b"') && !wz.includes('href="/c"') && !wz.includes('href="/d"'),
    "Wizard: only a done or error step links back",
  );
  check(wz.includes("<svg") && !wz.includes("&#10003;"), "Wizard: a done step draws the check icon, not a glyph");
  check(
    wz.includes(`${WIZARD_LABELS.error}: `) && wz.includes("wizard__step-description"),
    "Wizard: error words + description",
  );

  // Grid: minItem fit mode; xxl spans; CardGrid gap.
  const fit = out(Grid({ minItem: "md", items: [GridCol({ content: html`1` })] }));
  check(fit.includes("grid--fit grid--fit-md"), `Grid({ minItem }): fit classes (${fit})`);
  check(
    out(GridCol({ span: { xs: 12, xl: 4, xxl: 3 }, content: html`` })).includes("col-xs-12 col-xl-4 col-xxl-3"),
    "GridCol: an xxl span renders",
  );
  check(
    out(CardGrid({ id: "g", ariaLabel: "G", gap: "lg", items: [{ key: "a", label: "A", title: "A" }] })).includes(
      "card-grid--gap-lg",
    ),
    "CardGrid({ gap }): gap class",
  );

  // Scroll boxes: data-scroll-focus, named, tab stop only where the props can make them scroll.
  const diffAuto = out(DiffView({ lines: diffLines("a", "b"), view: "auto", title: "f.txt" }));
  check(
    diffAuto.includes("diff--split diff--auto"),
    "DiffView({ view: auto }) renders the split rows with the auto class",
  );
  check(
    /class="diff__scroll" tabindex="0" role="group" aria-label="f.txt" data-scroll-focus/.test(diffAuto),
    `DiffView: an unwrapped view is a named tab stop (${diffAuto.slice(0, 400)})`,
  );
  const diffWrapped = out(DiffView({ lines: diffLines("a", "b"), wrap: true, labels: { region: "«region»" } }));
  check(
    !/diff__scroll" tabindex/.test(diffWrapped) && diffWrapped.includes('aria-label="«region»"') &&
      DIFF_VIEW_LABELS.region === "Changes",
    "DiffView: a wrapped, uncapped view is no tab stop, and labels.region names it",
  );
  const code = out(CodeBlock({ code: "x", wrap: true, labels: { region: "«region»" } }));
  check(
    code.includes("data-scroll-focus") && code.includes('aria-label="«region»"') && !/code__pre" tabindex/.test(code),
    `CodeBlock: data-scroll-focus, labels.region, no tab stop when it cannot scroll (${code})`,
  );
  check(
    out(Prose({ content: html`<pre>x</pre>`, labels: { region: "«region»" } })).includes(
      'data-label-region="«region»"',
    ) &&
      PROSE_LABELS.region === "Code",
    "Prose: labels.region travels as data-label-region (shared/js/scroll.js names its <pre>s)",
  );
  const sa = out(ScrollArea({ content: html`<p></p>`, maxHeight: "md" }));
  check(
    sa.includes('tabindex="0"') && sa.includes("data-scroll-focus") && sa.includes("data-label-region") &&
      sa.includes("data-scroll-named"),
    `ScrollArea: capped → tab stop, named by labels.region, marked for the script (${sa})`,
  );
  const sjs = await read("shared/js/scroll.js");
  check(
    sjs.includes("[data-scroll-focus]") && sjs.includes("data-label-region") &&
      sjs.includes('removeAttribute("tabindex")'),
    "shared/js/scroll.js: one rule for every scroll box (adds and drops the tab stop, names from data-label-region)",
  );
  for (
    const [path, from, to] of [
      ["components/scroll-area/scroll-area.css", "--max-height-sm", "--max-height-lg"],
      ["components/code/code.css", "--max-height-sm", "--max-height-lg"],
      ["components/diff/diff.css", "--max-height-sm", "--max-height-lg"],
    ]
  ) {
    const css = await read(path);
    check(css.includes(from) && css.includes(to), `${path}: maxHeight reads the shared --max-height-* scale`);
  }
  const tokens = await read("tokens/default.css");
  check(
    /--max-height-sm:\s*15rem/.test(tokens) && /--max-height-md:\s*24rem/.test(tokens) &&
      /--max-height-lg:\s*36rem/.test(tokens),
    "tokens: --max-height-sm/md/lg are 15 / 24 / 36rem",
  );
  check(
    (tokens.match(/--scroll-shadow-color:/g) ?? []).length === 3,
    "tokens: --scroll-shadow-color in the light palette and both dark blocks (ScrollArea edge cues show in dark)",
  );

  // TabLinks: ariaLabel names it; labels.nav is the default.
  check(
    out(TabLinks({ ariaLabel: "Sections of the report", items: links })).includes(
      'aria-label="Sections of the report"',
    ) &&
      out(TabLinks({ items: links, labels: { nav: "«nav»" } })).includes('aria-label="«nav»"') &&
      TAB_LINKS_LABELS.nav === "Sections",
    "TabLinks: ariaLabel names the nav, labels.nav is the default",
  );
  const tabsX = out(Tabs({
    size: "sm",
    listAttrs: { class: "strip" },
    items: [{ id: "x1", label: "One", count: 3, countTitle: "3 items", icon: html`<i></i>`, content: html`` }],
  }));
  check(
    tabsX.includes("tabs--sm") && /class="tabs__list strip" role="tablist"/.test(tabsX) &&
      tabsX.includes('<span class="tabs__icon">') && tabsX.includes('title="3 items"'),
    `Tabs: size, listAttrs, icon and count (${tabsX})`,
  );

  // No outer margins: PageHeader, Toolbar, Separator space by their parent's gap.
  for (const name of ["page-header", "toolbar", "separator"]) {
    const css = (await read(`components/${name}/${name}.css`)).replace(/\/\*[\s\S]*?\*\//g, "");
    const roots = [...css.matchAll(new RegExp(`(?:^|\\n)\\.${name}(?:--[a-z-]+)?\\s*\\{([^}]*)\\}`, "g"))]
      .map((m) => m[1]);
    check(
      roots.length > 0 && roots.every((body) => !/(?:^|[\s;])margin(?:-block|-bottom|-top)?\s*:/.test(body)),
      `components/${name}/${name}.css: no outer margin on the component's root`,
    );
  }
  check(
    /<h2 class="page-header__title/.test(out(PageHeader({ title: "T", headingLevel: 2 }))),
    "PageHeader({ headingLevel: 2 }) renders an <h2>",
  );
  check(out(Toolbar({ start: html`x` })).includes("toolbar"), "Toolbar renders");
  check(
    out(Separator({ label: html`<b>or</b>`, ariaLabel: "or continue with" })).includes('aria-label="or continue with"'),
    "Separator: ariaLabel names a rule whose label is markup",
  );

  // Breakpoints agree: grid, utilities and layouts on sm 576 · md 768 · lg 992 · xl 1200 · xxl 1400.
  const grid = await read("components/grid/grid.css");
  const utils = await read("styles/utilities.css");
  check(/min-width: 1200px\)\s*\{\s*\.grid > \.col-xl-1/.test(grid), "grid.css: col-xl-* starts at 1200px");
  check(/min-width: 1400px\)\s*\{\s*\.grid > \.col-xxl-1/.test(grid), "grid.css: col-xxl-* starts at 1400px");
  // The utilities layer is closed: ten helpers, each doing more than one thing. Anything else (a margin, a gap,
  // an alignment, a surface) belongs in the page's or the theme's own stylesheet, written with the tokens.
  {
    const kept = [
      "cluster",
      "hide-lg",
      "hide-lg-up",
      "hide-md",
      "hide-md-up",
      "hide-sm",
      "stack",
      "stack--lg",
      "stack--sm",
      "text-truncate",
    ];
    const selectors = utils.replace(/\/\*[\s\S]*?\*\//g, "").match(/[^{}]+(?=\{)/g) ?? [];
    const declared = [
      ...new Set(
        selectors.filter((sel) => !sel.trim().startsWith("@"))
          .flatMap((sel) => [...sel.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].map((m) => m[1]!)),
      ),
    ].sort();
    check(
      JSON.stringify(declared) === JSON.stringify(kept),
      `utilities.css declares exactly the ten kept helpers and no other class — the layer is deliberately closed; write any other spacing or alignment in the page's own stylesheet with the tokens (declared: ${
        declared.join(", ")
      })`,
    );
  }
  for (
    const path of [
      "components/grid/grid.css",
      "styles/utilities.css",
      "layouts/layout.css",
      "layouts/rail/rail.css",
      "layouts/split/split.css",
      "layouts/docs/docs.css",
      "layouts/sidebar/sidebar.css",
      "components/wizard/wizard.css",
      "components/toolbar/toolbar.css",
    ]
  ) {
    const css = await read(path);
    check(
      !/max-width:\s*(575|767|991|1199|1399)px/.test(css),
      `${path}: a max-width query ends .98px below the next band`,
    );
  }

  // Layouts: boxed header, footers, drawer hook, the auth narrative's inverse re-map, article RTL.
  const one = html`<p>x</p>`;
  for (
    const [name, layout] of Object.entries({
      Stacked: (o: object) => StackedLayout({ content: one, header: one, ...o }),
      Sidebar: (o: object) => SidebarLayout({ sidebarId: "sb", sidebar: one, content: one, header: one, ...o }),
      Rail: (o: object) => RailLayout({ items: [], content: one, header: one, ...o }),
      Split: (o: object) => SplitLayout({ pane: one, content: one, header: one, ...o }),
      Article: (o: object) => ArticleLayout({ content: one, header: one, ...o }),
      Docs: (o: object) => DocsLayout({ navId: "dn", nav: one, content: one, header: one, ...o }),
      Focus: (o: object) => FocusLayout({ content: one, header: one, ...o }),
    })
  ) {
    const plain = out(layout({}));
    const inverse = out(layout({ headerGround: "inverse" }));
    check(
      plain.includes('<header class="layout__header">') &&
        inverse === plain.replace('class="layout__header"', 'class="layout__header" data-ground="inverse"'),
      `${name}Layout({ headerGround }): the header's one attribute, and none by default`,
    );
  }
  check(
    !out(FocusLayout({ content: one })).includes("layout--focus-center") &&
      out(FocusLayout({ content: one, align: "center" })).includes(" layout--focus-center"),
    "FocusLayout({ align })",
  );
  check(
    out(StackedLayout({ content: one, header: one, headerWidth: "boxed" })).includes("layout--header-boxed") &&
      out(SidebarLayout({ sidebarId: "sb", sidebar: one, content: one, headerWidth: "boxed" })).includes(
        "layout--header-boxed",
      ),
    "Stacked / SidebarLayout({ headerWidth: boxed })",
  );
  check(
    out(SidebarLayout({ sidebarId: "sb", sidebar: one, content: one })).includes('data-layout-drawer="#sb"') &&
      out(DocsLayout({ navId: "dn", nav: one, content: one })).includes('data-layout-drawer="#dn"'),
    "Sidebar / DocsLayout: the drawer hook on the root",
  );
  const rail = out(RailLayout({ items: [{ href: "/", label: "Home", icon: one }], content: one, footer: html`F` }));
  check(
    rail.includes("layout--has-footer") &&
      /<div class="layout__column"><main[^>]*>.*<\/main><footer class="layout__footer">F<\/footer><\/div>/s
        .test(rail),
    `RailLayout({ footer }): the footer under the content in one column (${rail.slice(-300)})`,
  );
  check(
    !out(RailLayout({ items: [], content: one })).includes("layout__column"),
    "RailLayout without a footer keeps its markup",
  );
  check(
    out(SplitLayout({ pane: one, content: one, footer: html`F` })).includes(
      '<footer class="layout__footer">F</footer>',
    ),
    "SplitLayout({ footer })",
  );
  const auth = await read("layouts/auth/auth.css");
  check(
    auth.includes("@mixin inverse-band"),
    "auth.css: the split narrative captures the inverse ground (inverse-band)",
  );
  check(
    /class="layout__auth-narrative" data-ground="inverse"/.test(
      render(AuthLayout({ content: one, narrative: one, split: true })),
    ),
    'AuthLayout split: the narrative is a data-ground="inverse" region (the shared re-map)',
  );
  const mixins = await read("styles/mixins.css");
  check(
    mixins.includes("@define-mixin inverse-band") && mixins.includes("@define-mixin inverse-remap") &&
      !mixins.includes("inverse-capture"),
    "mixins.css: the inverse ground mixins",
  );
  const bundle = await read("dist/ui.css");
  check(
    bundle.includes("--inverse-ground") && !bundle.includes("@mixin inverse"),
    "dist/ui.css: the inverse mixins expanded",
  );
  const article = await read("layouts/article/article.css");
  check(!article.includes("direction: rtl"), "article.css: aside-start uses grid order, not the direction trick");
  const bar = await read("layouts/tab-bar.css");
  check(bar.includes(":root:has(.layout--rail, .layout--tabbar)"), "tab-bar.css: --layout-tabbar-height is on :root");
}

// A rolling price keeps the page's locale in the browser (an en-IN
// browser turned "$19" into "US$19"), and currencyDisplay reaches the format.
{
  const { RollingNumber } = await import("../../components/rolling-number/rolling-number.ts");
  const { PricingTable } = await import("../../components/pricing/pricing.ts");
  const rn = out(RollingNumber({ value: 19, locale: "en-US", format: { style: "currency", currency: "USD" } }));
  check(rn.includes('data-locale="en-US"'), `RollingNumber: data-locale carries the locale (${rn})`);
  check(
    out(RollingNumber({ value: 1 })).includes('data-locale="en"'),
    "RollingNumber: the server's own locale does not travel with it",
  );
  const pt = out(
    PricingTable({
      currency: "USD",
      locale: "en-US",
      currencyDisplay: "narrowSymbol",
      toggle: { monthly: "M", yearly: "Y" },
      plans: [{ name: "Pro", amount: 19, amountYearly: 190, features: [], action: html`` }],
    }),
  );
  check(
    pt.includes('data-locale="en-US"') && pt.includes("narrowSymbol") && pt.includes("$19"),
    `PricingTable: locale and currencyDisplay reach the rolling price (${pt.slice(0, 400)})`,
  );
}

// UI review: marketing
{
  const { Hero } = await import("../../components/hero/hero.ts");
  const { Section } = await import("../../components/section/section.ts");
  const { FeatureGrid } = await import("../../components/feature-grid/feature-grid.ts");
  const { PricingTable } = await import("../../components/pricing/pricing.ts");
  const { CompareTable } = await import("../../components/compare-table/compare-table.ts");
  const { LogoCloud } = await import("../../components/logo-cloud/logo-cloud.ts");
  const { Testimonial, TestimonialGrid } = await import("../../components/testimonial/testimonial.ts");
  const { SiteFooter } = await import("../../components/site-footer/site-footer.ts");
  const { Carousel } = await import("../../components/carousel/carousel.ts");
  const { Lightbox } = await import("../../components/lightbox/lightbox.ts");
  const { CountUp } = await import("../../components/reveal/reveal.ts");
  const ui = await readTextFile("dist/ui.css");
  const m = (_name: string, markup: Html) => render(markup).replace(/\s+/g, " ");

  // Hero: one ground vocabulary with Section; inverse re-maps every token through the shared rule.
  const inverse = m("hero", Hero({ title: "T", ground: "inverse", actions: html`<a class="btn">A</a>` }));
  check(/class="hero[^"]*\bhero--inverse\b/.test(inverse), `Hero ground inverse: no hero--inverse class (${inverse})`);
  check(/<h1 class="hero__title"/.test(inverse), "Hero: the default title is not an h1");
  const noted = m("hero", Hero({ title: "T", actions: html`<a>A</a>`, note: "<b>14</b> days" }));
  check(
    noted.includes('</div><p class="hero__note">&lt;b&gt;14&lt;/b&gt; days</p></div>') &&
      !inverse.includes("hero__note"),
    `Hero({ note }): under the actions, escaped, absent by default (${noted})`,
  );
  check(/<h2 class="hero__title"/.test(m("hero", Hero({ title: "T", headingLevel: 2 }))), "Hero headingLevel ignored");
  check(
    m("hero", Hero({ title: "T", media: html`<img alt="">`, mediaFrame: false })).includes("hero__media--plain"),
    "Hero mediaFrame: false does not drop the frame",
  );
  check(
    /\[data-ground=inverse\][^{]*\{[^}]*--color-text:/.test(ui) &&
      /class="[^"]*\bhero__inner" data-ground="inverse"/.test(inverse) &&
      /class="section__inner" data-ground="inverse"/.test(
        m("section", Section({ ground: "inverse", content: html`C` })),
      ),
    "Hero / Section inverse: the token re-map ([data-ground=inverse], styles/base.css) or its attribute is missing",
  );
  check(!/\.hero--inverse \.btn--outline/.test(ui), "Hero inverse still patches buttons one by one");
  const parallax = m("hero", Hero({ title: "T", layout: "split", media: html`<img alt="">`, parallax: true }));
  check(
    parallax.includes('data-parallax-min="992"') && /\.hero__body\{[^}]*z-index:1/.test(ui),
    `Hero parallax: the media must rest below the split layout and sit under the text (${parallax})`,
  );
  check(
    m("hero", Hero({ title: "T", media: html`<img alt="">`, parallax: true })).includes('data-parallax-dir="down"'),
    "Hero parallax: stacked media may drift up over the actions",
  );
  check(/\.hero\{[^}]*overflow:clip/.test(ui), "Hero: overflow hidden clips the media's shadow");

  // Section / FeatureGrid / CompareTable / SiteFooter / Pricing: headingLevel everywhere.
  check(/<h3 class="section__title"/.test(m("s", Section({ title: "T", headingLevel: 3 }))), "Section headingLevel");
  const grid = m("fg", FeatureGrid({ items: [{ title: "A", text: "B", href: "#" }], headingLevel: 4 }));
  check(/<h4 class="feature-grid__title"/.test(grid), `FeatureGrid headingLevel (${grid})`);
  check(
    !/<section/.test(grid) && !grid.includes("feature-grid__head"),
    "FeatureGrid still carries a heading of its own",
  );
  check(grid.includes("feature-grid__arrow"), "FeatureGrid: a linked item has no arrow affordance");
  const compare = m(
    "ct",
    CompareTable({
      id: "c",
      caption: "C",
      plans: [{ name: "A", recommended: true }],
      groups: [{ title: "G", features: [{ label: "F", values: [true] }] }],
      headingLevel: 3,
    }),
  );
  check(/<h3 class="compare-table__group-heading">G<\/h3>/.test(compare), `CompareTable headingLevel (${compare})`);

  // Pricing: one name for the recommended plan, excluded features said, hints, Segmented toggle.
  const table = m(
    "pricing",
    PricingTable({
      id: "p",
      recommendedFirst: true,
      headingLevel: 3,
      toggle: { monthly: "M", yearly: "Y" },
      plans: [
        {
          name: "A",
          price: "1",
          recommended: true,
          features: [{ label: "X", included: false }, { label: "H", hint: "Why" }],
          action: html``,
        },
      ],
    }),
  );
  check(table.includes("pricing__plan--recommended") && !table.includes("--featured"), "Pricing: not one name");
  check(/>Recommended</.test(table), "Pricing: a recommended plan without a badge does not say so");
  check(table.includes('<span class="sr-only">, Not included</span>'), `Pricing: excluded is not said (${table})`);
  check(/\.pricing__feature--off[^{]*\{[^}]*line-through/.test(ui), "Pricing: an excluded feature is not struck");
  check(
    table.includes("info-tip") && table.includes('aria-label="About H"'),
    "Pricing: a feature hint is not an InfoTip",
  );
  check(/<h3 class="pricing__name"/.test(table), "Pricing headingLevel");
  check(table.includes("pricing--recommended-first"), "Pricing recommendedFirst");
  check(
    /class="segmented[^"]*pricing__toggle/.test(table) && !table.includes("pricing__toggle-option"),
    `Pricing: the period toggle is not the kit's Segmented (${table})`,
  );

  // LogoCloud: a pause control (WCAG 2.2.2), its own duration.
  const cloud = m(
    "lc",
    LogoCloud({ id: "l", marquee: true, logos: [{ src: "a.svg", alt: "A", width: 1, height: 1 }] }),
  );
  check(
    /<button[^>]*logo-cloud__pause"[^>]*data-pause aria-pressed="false" aria-label="Pause the moving logos">/.test(
      cloud,
    ) && cloud.indexOf("logo-cloud__pause") < cloud.indexOf("logo-cloud__viewport"),
    `LogoCloud: no pause control before the moving row (${cloud})`,
  );
  check(/--logo-cloud-duration: ?32s/.test(ui), "LogoCloud: the marquee speed is not its own token");

  // Carousel: a stop control with autoplay, a polite status, dots at the control colour.
  const auto = m("car", Carousel({ ariaLabel: "C", autoplay: 3000, items: [html`1`, html`2`] }));
  check(
    auto.includes("data-pause") && auto.includes('aria-label="Pause the slides"'),
    `Carousel: no stop control (${auto})`,
  );
  check(
    !m("car", Carousel({ ariaLabel: "C", items: [] })).includes("data-pause"),
    "Carousel: a stop without autoplay",
  );
  check(/\.carousel__dot:before\{[^}]*--color-border-control/.test(ui), "Carousel: inactive dots under 3:1");

  // Testimonial: the kit's read-only Rating (4.6 is 4.6), localisable marks, a source.
  const voice = m(
    "t",
    Testimonial({ id: "t", quote: "Q", name: "N", rating: 4.6, source: "G2", href: "/g2", date: "May" }),
  );
  check(
    voice.includes('aria-label="4.6 out of 5 stars"') && voice.includes("rating--readonly") &&
      !voice.includes("testimonial__star"),
    `Testimonial: the rating is not a read-only Rating saying 4.6 (${voice})`,
  );
  check(
    voice.includes('data-label-open-quote="“"') && /content:attr\(data-label-open-quote\)/.test(ui),
    "Testimonial: the quote marks are not labels",
  );
  check(
    /<a class="testimonial__source" href="\/g2">G2<\/a>/.test(voice) && voice.includes("May"),
    "Testimonial source",
  );
  const blocks = m(
    "t",
    Testimonial({
      quote: html`
        <p>A</p>
        <p>B</p>
      `,
      name: "N",
    }),
  );
  check(blocks.includes("testimonial__quote--blocks"), "Testimonial: a quote of paragraphs is not marked");
  check(
    m("tg", TestimonialGrid({ items: [{ quote: "Q", name: "N" }], columns: "2" })).includes("testimonial-grid--2"),
    "TestimonialGrid columns",
  );

  // SiteFooter: one navigation landmark, columns labelled by their titles, social links named, inverse ground.
  const foot = m(
    "sf",
    SiteFooter({
      id: "f",
      columns: [{ title: "A", links: [{ label: "x", href: "#" }] }, { title: "B", links: [] }],
      social: [{ ariaLabel: "Acme on GitHub", href: "#", icon: html`<i></i>` }],
      ground: "inverse",
    }),
  );
  check((foot.match(/<nav /g) ?? []).length === 1 && foot.includes('aria-label="Footer"'), `SiteFooter nav (${foot})`);
  check(
    /<h3 class="site-footer__title" id="f-col-1">A<\/h3> <ul class="site-footer__links" aria-labelledby="f-col-1">/
      .test(
        foot,
      ),
    "SiteFooter: a column is not an h3 directly followed by its labelled list",
  );
  check(
    foot.includes('aria-label="Acme on GitHub"') && foot.includes("site-footer--inverse"),
    "SiteFooter social / ground",
  );

  // Lightbox: announced steps, loading and error states, srcset.
  const box = m(
    "lb",
    Lightbox({ id: "l", items: [{ src: "a.jpg", srcset: "a.jpg 1x, b.jpg 2x", alt: "A" }] }),
  );
  check(
    box.includes("data-lightbox-error hidden") &&
      box.includes('srcset="a.jpg 1x, b.jpg 2x"') && box.includes('sizes="100vw"'),
    `Lightbox: no error slot or srcset (${box})`,
  );
  check(
    /\.lightbox::backdrop\{[^}]*var\(--lightbox-scrim, ?rgb\(0 0 0 ?\/ ?\.9\)\)/.test(ui),
    "Lightbox: the scrim is thin",
  );

  // CountUp: Chart format names; the final value is in the markup.
  const count = m("cu", CountUp({ value: 1840.4, format: "integer" }));
  check(count.includes('data-count-format="integer"') && count.includes(">1,840<"), `CountUp integer (${count})`);
}

// UI review: pickers
{
  const { Select } = await import("../../components/select/select.ts");
  const { TimePicker, formatTime12 } = await import("../../components/timepicker/timepicker.ts");
  const { DateTimePicker } = await import("../../components/datetimepicker/datetimepicker.ts");
  const { Segmented } = await import("../../components/segmented/segmented.ts");
  const { Switch } = await import("../../components/switch/switch.ts");
  const { Checkbox } = await import("../../components/choice/choice.ts");
  const { Rating } = await import("../../components/rating/rating.ts");
  const { ToggleGroup, Toggle } = await import("../../components/toggle/toggle.ts");
  const { ColorPicker } = await import("../../components/color-picker/color-picker.ts");
  const comboboxModule = await import("../../components/combobox/combobox.ts");
  const read = (path: string) => readTextFile(path);

  // Duplicates removed outright (no aliases): TagInput is Combobox({ multi, creatable, tags }).
  check(
    !("TagInput" in comboboxModule),
    "pickers: TagInput is gone; Combobox({ multi, creatable, tags }) is the one way",
  );
  check(!(await pathExists("components/tag-input")), "pickers: components/tag-input must not come back");
  const toggleTs = await read("components/toggle/toggle.ts");
  check(!toggleTs.includes("exclusive"), "pickers: ToggleGroup has no `exclusive` (Segmented is the single choice)");

  // B2: option tones — a dot and data-tone on the option, the token and the Select's closed value.
  const toned = render(Select({
    id: "pk-s",
    name: "pk-s",
    value: "b",
    clearable: true,
    size: "lg",
    options: [{ value: "a", label: "A", tone: "danger" }, { value: "b", label: "B", tone: "success" }],
  }));
  check(
    /class="combobox__option"[^>]*data-tone="danger"><span class="combobox__tone" aria-hidden="true"><\/span>/.test(
      toned,
    ),
    "pickers: a toned Select option carries data-tone and a leading dot",
  );
  check(/data-select-tone[^>]*data-tone="success"/.test(toned), "pickers: the closed Select shows its value's tone");
  check(
    toned.includes('class="select select--lg select--clearable"') &&
      /<button[^>]*select__clear[^>]*data-select-clear/.test(toned),
    "pickers: Select size + clearable render the size class and a clear button",
  );
  const plainSelect = render(Select({ id: "pk-p", options: [{ value: "a", label: "A" }] }));
  check(
    !plainSelect.includes("data-tone") && !plainSelect.includes("combobox__tone"),
    "pickers: an untoned option has no dot",
  );
  const tokens = render(comboboxModule.Combobox({
    id: "pk-c",
    name: "pk-c",
    multi: true,
    size: "sm",
    value: ["a"],
    options: [{ value: "a", label: "A", tone: "warning" }],
  }));
  check(
    /class="chip chip--removable combobox__token" data-tone="warning"><span class="combobox__tone"/.test(tokens),
    "pickers: a token is Chip markup with the option's tone",
  );
  check(tokens.includes("combobox--sm"), "pickers: Combobox size sm renders combobox--sm");

  // DatePicker: weekStart, disabled dates/weekdays, clearable, size, ariaLabel.
  const dp = render(DatePicker({
    id: "pk-d",
    name: "pk-d",
    value: "2026-09-16",
    today: "2026-09-14",
    weekStart: "sunday",
    disabledWeekdays: [0, 6],
    disabledDates: ["2026-09-17"],
    clearable: true,
    size: "sm",
    ariaLabel: "Visit",
  }));
  check(
    dp.includes('data-datepicker-week-start="sunday"') &&
      /datepicker__weekday" role="columnheader">S<\/span>\s*<span class="datepicker__weekday" role="columnheader">M/
        .test(dp),
    "pickers: weekStart sunday starts the week header on S M",
  );
  check(/data-day="2026-09-17"[^>]*disabled=""/.test(dp), "pickers: a disabledDates day is disabled");
  check(/data-day="2026-09-19"[^>]*disabled=""/.test(dp), "pickers: a disabledWeekdays (Saturday) day is disabled");
  check(!/data-day="2026-09-16"[^>]*disabled=""/.test(dp), "pickers: an allowed weekday stays enabled");
  check(
    dp.includes("datepicker--sm") && dp.includes("data-datepicker-clear"),
    "pickers: DatePicker size sm + clear button",
  );
  check(/aria-haspopup="dialog"/.test(dp), "pickers: the DatePicker's calendar button opens a dialog");
  check(/aria-labelledby="pk-d-name pk-d-month"/.test(dp), "pickers: ariaLabel names the DatePicker's parts");

  // MonthPicker / YearPicker: size and clearable.
  const mp = render(
    MonthPicker({ id: "pk-m", name: "pk-m", value: "2026-09", size: "lg", clearable: true, today: "2026-09" }),
  );
  check(
    mp.includes("datepicker--lg") && mp.includes("data-monthpicker-clear"),
    "pickers: MonthPicker size lg + clear button",
  );
  const yp = render(YearPicker({ id: "pk-y", name: "pk-y", size: "sm", clearable: true, today: 2026 }));
  check(
    /<button[^>]*data-monthpicker-clear[^>]*hidden/.test(yp),
    "pickers: an empty YearPicker hides its clear button",
  );

  // TimePicker: hour12 shows 1–12 + a meridiem segment and still posts 24-hour time.
  const tp = render(
    TimePicker({ id: "pk-t", name: "pk-t", value: "19:30", hour12: true, clearable: true, size: "lg" }),
  );
  check(
    /id="pk-t"[^>]*value="07"[^>]*aria-valuemin="1" aria-valuemax="12"/.test(tp),
    "pickers: hour12 renders hours 1–12 (19:30 → 07)",
  );
  check(
    /id="pk-t-meridiem"[^>]*value="PM"[^>]*data-timepicker-part="meridiem" data-validate-skip=""/.test(tp),
    "pickers: hour12 adds a meridiem spinbutton form.js skips",
  );
  check(/value="19:30"/.test(tp), "pickers: hour12 still posts HH:MM in 24-hour time");
  check(
    tp.includes("timepicker--lg") && tp.includes("data-timepicker-clear"),
    "pickers: TimePicker size lg + clear button",
  );
  check(
    formatTime12("00:05", "AM", "PM") === "12:05 AM" && formatTime12("12:00", "AM", "PM") === "12:00 PM",
    "pickers: formatTime12 midnight/noon",
  );
  const tp24 = render(TimePicker({ id: "pk-t2", name: "pk-t2", value: "19:30" }));
  check(
    !tp24.includes("meridiem") && !tp24.includes("timepicker__clear"),
    "pickers: a plain TimePicker has no meridiem or clear button",
  );
  const dtp = render(
    DateTimePicker({
      id: "pk-dt",
      name: "pk-dt",
      value: "2026-09-14T15:00:00Z",
      today: "2026-09-14",
      size: "sm",
      hour12: true,
      weekStart: "sunday",
    }),
  );
  check(
    dtp.includes("datetimepicker--sm") && dtp.includes("timepicker--sm") && dtp.includes("datepicker--sm") &&
      dtp.includes("pk-dt-time-meridiem") && dtp.includes('data-datepicker-week-start="sunday"'),
    "pickers: DateTimePicker passes size, hour12 and weekStart to both halves",
  );

  // Segmented / Switch / Rating: required and invalid for form.js.
  const seg = render(
    Segmented({
      id: "pk-g",
      name: "pk-g",
      required: true,
      requiredMessage: "Pick one.",
      invalid: true,
      size: "lg",
      describedBy: "pk-h",
      options: [{ value: "a", label: "A" }],
    }),
  );
  check(
    seg.includes("segmented--lg segmented--invalid") &&
      seg.includes('aria-invalid="true" aria-describedby="pk-h" aria-required="true"') &&
      seg.includes('required="" data-msg-required="Pick one."'),
    "pickers: Segmented required/invalid/size render on the group and radios",
  );
  const sw = render(
    Switch({ id: "pk-w", label: "W", size: "sm", required: true, requiredMessage: "On.", invalid: true }),
  );
  check(
    sw.includes("switch switch--sm switch--invalid") &&
      sw.includes('required="" aria-invalid="true" data-msg-required="On."'),
    "pickers: Switch size/required/invalid",
  );
  check(
    render(Switch({ label: "W" })).includes(
      'class="switch"><input type="checkbox" class="switch__input" role="switch">',
    ),
    "pickers: a plain Switch's markup is unchanged",
  );
  const rt = render(
    Rating({ id: "pk-r", name: "pk-r", ariaLabel: "Stay", required: true, requiredMessage: "Rate it.", invalid: true }),
  );
  check(
    rt.includes("rating--invalid") && rt.includes('aria-required="true"') &&
      rt.includes('required="" data-msg-required="Rate it."'),
    "pickers: Rating required/invalid",
  );
  const ch = render(Checkbox({ id: "pk-ch", label: "C", size: "lg", required: true, requiredMessage: "Tick it." }));
  check(
    ch.includes("choice choice--lg") && ch.includes('data-msg-required="Tick it."'),
    "pickers: Choice size + requiredMessage",
  );
  check(
    render(ColorPicker({ id: "pk-cp", name: "pk-cp", size: "sm" })).includes("color-picker--sm"),
    "pickers: ColorPicker size sm",
  );
  check(render(Toggle({ label: "B", size: "lg" })).includes("toggle--lg"), "pickers: Toggle size lg");
  check(
    render(ToggleGroup({ id: "pk-tg", size: "sm", items: [{ label: "B" }] })).includes("toggle-group--sm"),
    "pickers: ToggleGroup size sm sizes the tray",
  );

  // CSS: sizes come from the control-height tokens, never literal px; the
  // hover guard never repaints a selected ground; disabled choice text is a token, not opacity.
  const noPx = (path: string, css: string) => {
    // Shadows keep their blur in px (a shadow is drawn, not sized).
    const stripped = css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/box-shadow:[^;]*;/g, "");
    const hits = stripped.match(/[^\w-](?:[2-9]|[1-9]\d)px\b/g) ?? [];
    check(hits.length === 0, `pickers: ${path} holds literal px sizes (${hits.join(", ")}) — derive them from tokens`);
  };
  for (
    const path of ["components/switch/switch.css", "components/segmented/segmented.css", "components/toggle/toggle.css"]
  ) {
    noPx(path, await read(path));
  }
  const dpCss = await read("components/datepicker/datepicker.css");
  check(
    dpCss.includes(
      '.datepicker__day:hover:where(:not(:disabled, [aria-disabled="true"], .datepicker__day--start, .datepicker__day--end))',
    ),
    "pickers: hovering a selected DatePicker day must not repaint its fill (P1)",
  );
  const choiceCss = await read("components/choice/choice.css");
  check(
    !/\.choice__input:disabled ~ \.choice__label\s*{[^}]*opacity/.test(choiceCss) &&
      /\.choice__input:disabled ~ \.choice__hint\s*{[^}]*--color-text-subtle/.test(choiceCss),
    "pickers: a disabled choice's hint stays readable (--color-text-subtle; opacity 0.5 was 3.3:1)",
  );
  const ratingCss = await read("components/rating/rating.css");
  check(
    /\.rating--sm \.rating__label\s*{[^}]*min-width: var\(--space-5\)/.test(ratingCss),
    "pickers: an sm star is a 24px target",
  );
  const toggleCss = await read("components/toggle/toggle.css");
  check(
    /\.toggle-group--subtle > \.toggle\[aria-pressed="true"\]\s*{[^}]*border-color: var\(--color-border-control\)/.test(
      toggleCss,
    ),
    "pickers: the pressed tile in a subtle ToggleGroup has a 3:1 edge",
  );
  // Every picker's closed field takes its text size from one rule.
  const sharedField = await read("styles/shared.css");
  check(
    /\.combobox,\s*\.datepicker,\s*\.timepicker,\s*\.color-picker\s*{[^}]*--field-font-size: max\(var\(--field-font-size-min\), var\(--font-size-base\)\)/
      .test(sharedField),
    "pickers: a closed field's text is 15px (--font-size-base, styles/shared.css)",
  );

  // One picker shell: every picker opens through uiPicker.
  if (await pathExists("dist/ui.js")) {
    const bundle = await readTextFile("dist/ui.js");
    check(bundle.includes("uiPicker"), "pickers: dist/ui.js carries the uiPicker shell");
  }
  for (
    const path of [
      "components/datepicker/datepicker.js",
      "components/monthpicker/monthpicker.js",
      "components/timepicker/timepicker.js",
      "components/color-picker/color-picker.js",
      "components/combobox/combobox.js",
    ]
  ) {
    check((await read(path)).includes("uiPicker"), `pickers: ${path} opens through uiPicker`);
  }
}

/* ------------------------------------- the CSS rules (2026-12-21, rules 6–10) */
// CLAUDE.md "CSS rules: one definition, add-ons, no utilities": the checks
// that keep the consolidation round's mistakes from coming back, plus the
// round's two static bug checks (B02, B06). Each names the rule it holds.
{
  const { readDir } = await import("@tundralibs/compat/file");
  /** Every stylesheet a component or layout owns (components/<name>/*.css, layouts/*.css, layouts/<name>/*.css). */
  const ownCss: string[] = [];
  for (const dir of ["components", "layouts"]) {
    for await (const file of readDir(dir, { includeDirs: false, exts: [".css"] })) ownCss.push(`${dir}/${file.name}`);
    for await (const sub of readDir(dir, { includeFiles: false })) {
      for await (const file of readDir(`${dir}/${sub.name}`, { includeDirs: false, exts: [".css"] })) {
        ownCss.push(`${dir}/${sub.name}/${file.name}`);
      }
    }
  }
  ownCss.sort();
  const sources = new Map<string, string>();
  for (const path of ownCss) sources.set(path, (await readTextFile(path)).replace(/\/\*[\s\S]*?\*\//g, ""));
  /** A selector with every `:name(…)` group of the given names cut out (nesting respected). */
  const dropGroups = (selector: string, names: string[]) => {
    let out = "";
    for (let i = 0; i < selector.length; i++) {
      const name = names.find((n) => selector.startsWith(`:${n}(`, i));
      if (!name) {
        out += selector[i];
        continue;
      }
      let depth = 0;
      let j = i + name.length + 2;
      for (; j < selector.length; j++) {
        if (selector[j] === "(") depth++;
        else if (selector[j] === ")" && depth-- === 0) break;
      }
      i = j;
    }
    return out;
  };
  /** The innermost rule a node sits in (a declaration may sit in an @supports or @media inside it). */
  const ruleOf = (node: postcss.Node): postcss.Rule | undefined => {
    let p = node.parent;
    while (p && p.type !== "rule") p = p.parent;
    return p as postcss.Rule | undefined;
  };
  const bundlePresent = await pathExists("dist/ui.css");
  const bundleCss = bundlePresent ? await readTextFile("dist/ui.css") : "";
  const bundle = bundlePresent ? postcss.parse(bundleCss) : undefined;

  if (bundle) {
    // Rule 9 (bug B02): a browser without :has() (Firefox 108–120) drops a
    // whole selector list over one :has() member, plain members included.
    // A :has() inside :is()/:where() is forgiven, so it does not count.
    const mixed: string[] = [];
    bundle.walkRules((rule) => {
      const has = rule.selectors.map((s) => dropGroups(s, ["is", "where"]).includes(":has("));
      if (has.includes(true) && has.includes(false)) mixed.push(rule.selector);
    });
    check(
      mixed.length === 0,
      `dist/ui.css: ${mixed.length} selector list(s) mix a :has() member with plain ones — a browser without :has() drops the whole rule, plain members included; write two rules with the same body (CLAUDE.md CSS rule 9): ${
        mixed.slice(0, 5).join(" || ")
      }`,
    );

    // Rule 8: the reset's `[hidden] { display: none !important }` covers
    // every element, so a rule that only hides a [hidden] subject is dead.
    const deadHidden: string[] = [];
    bundle.walkRules((rule) => {
      const decls = rule.nodes.filter((n) => n.type === "decl") as postcss.Declaration[];
      if (rule.nodes.length !== 1 || decls.length !== 1) return;
      const [d] = decls;
      if (d.prop !== "display" || d.value !== "none" || d.important) return;
      const subjects = rule.selectors.map((s) => {
        const compounds = dropGroups(s, ["not", "is", "where", "has"]).trim().split(/\s*[>+~]\s*|\s+/);
        return compounds[compounds.length - 1] ?? "";
      });
      if (subjects.some((s) => s.includes("[hidden]"))) deadHidden.push(rule.selector);
    });
    check(
      deadHidden.length === 0,
      `dist/ui.css: ${deadHidden.length} rule(s) only hide a [hidden] element — the reset's [hidden] { display: none !important } already does; delete them (CLAUDE.md CSS rule 8): ${
        deadHidden.join(" || ")
      }`,
    );

    // A size ceiling, so growth is a decision rather than a drift. When a
    // feature needs the room, raise it deliberately in the same change.
    const CSS_BUNDLE_CEILING = 626_048; // bytes: room for labels and long words that wrap, menus that open on one line, enlarged text on a phone and panels over the next card (625,913)
    const bytes = new TextEncoder().encode(bundleCss).length;
    check(
      bytes <= CSS_BUNDLE_CEILING,
      `dist/ui.css is ${bytes} bytes, over the ${CSS_BUNDLE_CEILING}-byte ceiling — first look for a look written twice (CLAUDE.md CSS rules 1, 2 and 6); if the feature really needs the room, raise CSS_BUNDLE_CEILING in test-templates.ts deliberately`,
    );
  }

  // Rule 7: the focus ring is defined once, base.css's zero-specificity
  // default. Whether a component's own `@mixin focus-ring` is one the
  // default could draw is not something a parser can tell, so this is a
  // ratchet: the count is exact, in both directions.
  const FOCUS_RING_MIXINS = 36;
  const rings = [...sources.values()].reduce((n, css) => n + (css.match(/@mixin\s+focus-ring\b/g) ?? []).length, 0);
  check(
    rings <= FOCUS_RING_MIXINS,
    `components/ and layouts/ call @mixin focus-ring ${rings} times, over the ${FOCUS_RING_MIXINS} allowed — read CLAUDE.md CSS rule 7: where the default ring would do, write outline-offset alone; raise FOCUS_RING_MIXINS only for a ring the default cannot draw (the element sets outline at rest or outline: none on :focus, gets its tabindex from a script, or is a wrapper drawing a control's ring)`,
  );
  check(
    rings >= FOCUS_RING_MIXINS,
    `components/ and layouts/ call @mixin focus-ring ${rings} times, fewer than FOCUS_RING_MIXINS (${FOCUS_RING_MIXINS}) — good: lower the constant in test-templates.ts to ${rings} so the ratchet holds (CLAUDE.md CSS rule 7)`,
  );

  // Rule 6: a look several components share lives in styles/shared.css,
  // joined by selector list. Its mixins are not called anywhere else; the
  // one exception is the drawn checkbox and radio, whose only border the
  // field frame is.
  const sharedMixin = /@mixin\s+(control-frame|float-surface|close-button|field-clear)\b/g;
  const SHARED_MIXIN_USES = [
    "components/choice/choice.css control-frame", // the drawn checkbox and radio: the frame is their only border
  ];
  const mixinUses = [...sources].flatMap(([path, css]) => [...css.matchAll(sharedMixin)].map((m) => `${path} ${m[1]}`));
  check(
    JSON.stringify(mixinUses) === JSON.stringify(SHARED_MIXIN_USES),
    `the shared looks' mixins (control-frame, float-surface, close-button, field-clear) are called only in styles/shared.css — join its selector list instead of copying the look (CLAUDE.md CSS rule 6); found: ${
      mixinUses.join(", ")
    }`,
  );
  const shared = postcss.parse(await readTextFile("styles/shared.css"));
  const unsafe: string[] = [];
  shared.walkRules((rule) => {
    // A list whose every member needs :has() loses nothing with it (they all
    // drop together, as they would in rules of their own); :is() / :where()
    // forgive one inside them.
    const has = rule.selectors.map((s) => dropGroups(s, ["is", "where"]).includes(":has("));
    if (has.includes(true) && has.includes(false)) unsafe.push(rule.selector);
    if (/::-webkit-|::-moz-|:popover-open/.test(rule.selector)) unsafe.push(rule.selector);
  });
  check(
    unsafe.length === 0,
    `styles/shared.css: a shared list holds no vendor pseudo-element or :popover-open, and no :has() beside a member without it — a browser that does not know one drops the whole list, the plain members with it; give that member its own rule in its component, or make a second list whose every member needs :has() (CLAUDE.md CSS rule 6): ${
      unsafe.join(" || ")
    }`,
  );
  // B06: the escaped floating panel is shared (picker.js and popover.js use
  // it in any clipping box), so a custom build without the data table keeps
  // it. data-table.css only lifts the row and cell that hold one.
  const dataTable = postcss.parse(await readTextFile("components/data-table/data-table.css"));
  const escapedInTable: string[] = [];
  dataTable.walkRules((rule) => {
    if (rule.selectors.some((s) => dropGroups(s, ["has"]).includes(".float-escaped"))) {
      escapedInTable.push(rule.selector);
    }
  });
  const escapedShared: string[] = [];
  shared.walkRules((rule) => {
    if (rule.selector.includes(".float-escaped")) escapedShared.push(rule.selector);
  });
  check(
    escapedInTable.length === 0 && escapedShared.some((s) => s.includes(".float-escaped.float-escaped")) &&
      escapedShared.some((s) => s.includes(".float-escaped > .popover__arrow")),
    `.float-escaped is styled in styles/shared.css, not in data-table.css (CLAUDE.md CSS rule 6; data-table.css: ${
      escapedInTable.join(" || ") || "none"
    }; shared.css: ${escapedShared.join(" || ") || "none"})`,
  );

  // No literal colour in a component's or layout's stylesheet (the styling
  // rule: only tokens, so a theme file is enough). System colours are
  // keywords and pass; the shadow's `rgb(var(--shadow-color) / a)` reads a
  // token. The exceptions, each a colour no theme should change:
  const LITERAL_COLOUR_FILES = new Set([
    "components/color-picker/color-picker.css", // colour science: white/black fades, the hue spectrum, the checkerboard
  ]);
  // One rule that may keep a literal: "<path> <selector>", with the reason beside it. None today.
  const LITERAL_COLOUR_RULES = new Set<string>();
  const literals: string[] = [];
  for (const path of ownCss) {
    if (LITERAL_COLOUR_FILES.has(path)) continue;
    postcss.parse(sources.get(path)!).walkDecls((d) => {
      // A mask paints nothing: its colour is read only for its alpha.
      if (/^(-webkit-)?mask/.test(d.prop)) return;
      const value = d.value.replace(/rgba?\(\s*var\(--shadow-color\)/g, "");
      if (!/#[0-9a-f]{3,8}\b|\b(rgba?|hsla?)\(/i.test(value)) return;
      const selector = ruleOf(d)?.selector ?? "";
      // ::backdrop cannot read custom properties in older browsers: the reset's literal fallback, repeated.
      if (selector.includes("::backdrop") && /var\(--[\w-]+,\s*(rgb|#)/.test(d.value)) return;
      if (LITERAL_COLOUR_RULES.has(`${path} ${selector}`)) return;
      literals.push(`${path}: ${selector} { ${d.prop}: ${d.value} }`);
    });
  }
  check(
    literals.length === 0,
    `a component or layout stylesheet holds a literal colour — use a token (CLAUDE.md "Styling approach"): ${
      literals.join(" || ")
    }`,
  );

  // Rule 2: a variant declares only what differs. A single-member `.x--mod`
  // rule that sets a property to the very value `.x` gives it, in the same
  // file and the same @media/@supports context, restates its base. (A
  // shorthand earlier in the variant, `font: inherit` before `font-weight`,
  // resets the longhand, so restating it there is needed and not counted.)
  // The exception is a rule between the two that sets the property: the
  // variant then restores the base's value on purpose. Each is listed here
  // as "<path> <selector> <property>", with the rule it answers.
  const RESTATED = new Set([
    // Answers nav-current's `color: var(--nav-current-color, …)` on .menu__link--active just above it: a
    // parent that is both keeps the text colour.
    "components/menu/menu.css .menu__link--current-parent color",
  ]);
  const restated: string[] = [];
  for (const path of ownCss) {
    const blocks = new Map<string, { selector: string; decls: postcss.Declaration[] }>();
    postcss.parse(sources.get(path)!).walkRules((rule) => {
      if (!/^\.[a-z][\w-]*$/.test(rule.selector.trim())) return;
      const context: string[] = [];
      for (let p = rule.parent; p && p.type !== "root"; p = p.parent) {
        context.unshift(
          p.type === "atrule"
            ? `@${(p as postcss.AtRule).name} ${(p as postcss.AtRule).params}`
            : (p as postcss.Rule).selector,
        );
      }
      const key = `${context.join(" / ")}|${rule.selector.trim()}`;
      const block = blocks.get(key) ?? { selector: rule.selector.trim(), decls: [] };
      block.decls.push(...rule.nodes.filter((n) => n.type === "decl") as postcss.Declaration[]);
      blocks.set(key, block);
    });
    for (const [key, variant] of blocks) {
      const base = variant.selector.match(/^(\.[a-z][\w-]*?)--[\w-]+$/)?.[1];
      if (!base) continue;
      const own = blocks.get(`${key.split("|")[0]}|${base}`);
      if (!own) continue;
      const value = (d: postcss.Declaration) => `${d.value}${d.important ? " !important" : ""}`;
      variant.decls.forEach((d, i) => {
        if (variant.decls.slice(0, i).some((s) => d.prop.startsWith(`${s.prop}-`))) return;
        const same = own.decls.findLast((b) => b.prop === d.prop);
        if (!same || value(same) !== value(d) || RESTATED.has(`${path} ${variant.selector} ${d.prop}`)) return;
        restated.push(`${path}: ${variant.selector} { ${d.prop}: ${value(d)} } restates ${base}`);
      });
    }
  }
  check(
    restated.length === 0,
    `a variant restates its base's declaration — a variant declares only what differs (CLAUDE.md CSS rule 2); if a rule between the two sets the property and the variant restores it on purpose, list it in RESTATED with that rule: ${
      restated.join(" || ")
    }`,
  );

  // The reference and the demo site credit a shared.css class to the
  // component whose name is the longest prefix of its block
  // (examples/docs/css-hooks.ts); were that mapping to break, the dialog
  // shell's classes would vanish from Modal's page.
  const modalDoc = await readTextFile("docs/reference/components-modal.md");
  const hooks = modalDoc.match(/## CSS hooks\n([\s\S]*?)(?:\n## |$)/)?.[1] ?? "";
  check(
    hooks.includes("`.modal__header`"),
    "docs/reference/components-modal.md: the CSS hooks no longer list .modal__header — examples/docs/css-hooks.ts must credit styles/shared.css classes to their component (CLAUDE.md CSS rule 6)",
  );
}

/* ------------------------------------- round 5: navigation, layouts, theme */
{
  const { DocsLayout } = await import("../../layouts/docs/docs.ts");
  const { ThemeToggle } = await import("../../components/theme-toggle/theme-toggle.ts");
  const { Icon } = await import("../../shared/icons.ts");
  const links = [{ href: "/a", label: "A" }, { href: "/b", label: "B" }];

  // UI-16 / UI-17: the toggle at the trailing edge, or none at all.
  const plain = out(Navbar({ brand: "X", links }));
  const inverseBar = out(Navbar({ brand: "X", links, ground: "inverse" }));
  check(
    !plain.includes("data-ground") && out(Navbar({ brand: "X", links, ground: "default" })) === plain &&
      inverseBar.replace(' data-ground="inverse"', "") === plain && inverseBar !== plain,
    `Navbar({ ground }): more than one attribute, or one by default (${inverseBar.slice(0, 200)})`,
  );
  const end = out(Navbar({ brand: "X", links, toggle: "end" }));
  const none = out(Navbar({ brand: "X", links, toggle: false }));
  check(!/navbar--toggle-end|navbar--no-toggle/.test(plain), "Navbar: a default bar carries no toggle class");
  check(
    /class="navbar navbar--toggle-end"/.test(end) && end.includes("navbar__toggle"),
    `Navbar toggle "end" (${end})`,
  );
  check(
    /class="navbar navbar--no-toggle"/.test(none) && !none.includes("navbar__toggle") &&
      none.includes('class="navbar__nav" id="navbar-nav"'),
    `Navbar toggle false renders the links and no toggle (${none})`,
  );
  check(!out(Navbar({ brand: "X", toggle: false })).includes("navbar--no-toggle"), "Navbar toggle false without links");

  const docs = (extra = {}) => out(DocsLayout({ nav: html`n`, navId: "nv", content: html`c`, ...extra }));
  const list = out(Icon("columns", { size: 20 }));
  const drawer = docs({ drawerIcon: Icon("columns", { size: 20 }) });
  check(!docs().includes(list), "DocsLayout: the default drawer button keeps the menu icon");
  check(
    drawer.includes(`<span class="navbar__toggle-icon" aria-hidden="true">${list}`),
    `DocsLayout drawerIcon replaces the drawer button's glyph and keeps the x (${drawer})`,
  );

  // UI-21: both faces in the markup, a two-state button.
  const icon = out(ThemeToggle({ id: "t" }));
  const text = out(ThemeToggle({ text: true, transition: "wipe", size: "sm" }));
  check(
    /^<button class="theme-toggle btn btn--ghost js-only btn--icon"/.test(icon) &&
      icon.includes('aria-pressed="false"') &&
      icon.includes('aria-label="Dark mode"') && icon.includes('data-theme-when="light"') &&
      icon.includes('data-theme-when="dark"') && icon.includes('type="button"'),
    `ThemeToggle icon (${icon})`,
  );
  check(
    text.includes('data-theme-toggle="next"') && !text.includes("aria-pressed") && !text.includes("aria-label") &&
      text.includes('data-theme-transition="wipe"') && text.includes("btn--sm") && text.includes("Light mode"),
    `ThemeToggle text (${text})`,
  );

  const css = await readTextFile("dist/ui.css");
  check(
    /\[data-theme-fade\],\.theme-fade,body/.test(css.replace(/\s+/g, "")),
    "UI-06: data-theme-fade joins the cross-fade",
  );
  check(
    /\.layout--bleed \.layout__footer\{--layout-footer-padding: ?0;border-top:none\}/.test(css),
    "UI-18: bleed reaches the footer",
  );
  check(/var\(--layout-footer-padding,/.test(css), "UI-18: the footer reads --layout-footer-padding");
  check(/\.sidebar\.sidebar--panel-open/.test(css), "UI-32: a head/foot dropdown raises the sidebar");
  for (const sel of [".navbar__toggle", ".tabs>.tabs__list>.tabs__tab", ".site-footer__link", ".sidebar__close"]) {
    const coarse = [...css.matchAll(/@media ?\(pointer: ?coarse\)\{([\s\S]*?)\}\}/g)].map((m) => m[1]).join(" ");
    check(coarse.includes(sel), `UI-38: ${sel} has a 44px target at a coarse pointer`);
  }
}

// Round 5, forms (downstream UI-12, UI-22, UI-24, UI-34, UI-37): FormField names
// the label it renders and hands its id on (labelledBy), the controls whose
// no-script field is another element name it with that label and take
// describedBy, the save bar's Cancel link, and the yearly total line.
{
  const { FormField: Field } = await import("../../components/form-field/form-field.ts");
  const { Select: Sel } = await import("../../components/select/select.ts");
  const { Combobox: Combo } = await import("../../components/combobox/combobox.ts");
  const { TimePicker: Time } = await import("../../components/timepicker/timepicker.ts");
  const { DatePicker: DateP } = await import("../../components/datepicker/datepicker.ts");
  const { MonthPicker: Month } = await import("../../components/monthpicker/monthpicker.ts");
  const { DateTimePicker: DateTime } = await import("../../components/datetimepicker/datetimepicker.ts");
  const { ColorPicker: Colour } = await import("../../components/color-picker/color-picker.ts");
  const { Input: In } = await import("../../components/input/input.ts");
  const { Form: F } = await import("../../components/form/form.ts");
  const { PricingTable: Pricing } = await import("../../components/pricing/pricing.ts");
  const tag = (markup: string, re: RegExp) => markup.match(re)?.[0] ?? "";
  const opts = [{ value: "a", label: "A" }, { value: "b", label: "B" }];

  let seen: Record<string, unknown> = {};
  const field = out(Field({ id: "loc", label: "Location", help: "Where.", control: (a) => ((seen = a), html``) }));
  check(
    /<label class="form-field__label"\s+for="loc" id="loc-label">/.test(field) && seen.labelledBy === "loc-label",
    `FormField: the label should carry id="<id>-label" and the control get labelledBy (${field}; ${
      JSON.stringify(seen)
    })`,
  );
  out(Field({ id: "x", control: (a) => ((seen = a), html``) }));
  check(seen.labelledBy === undefined, "FormField without a label should pass no labelledBy");

  const sel = out(
    Field({ id: "loc", label: "Location", help: "Where.", control: (a) => Sel({ ...a, name: "loc", options: opts }) }),
  );
  const native = tag(sel, /<select[^>]*>/);
  const button = tag(sel, /<button[^>]*role="combobox"[^>]*>/);
  check(
    native.includes('aria-labelledby="loc-label"') && native.includes('aria-describedby="loc-help"'),
    `Select (UI-12/34): the native select should be named by the field's label and described by its help (${native})`,
  );
  check(
    button.includes('aria-describedby="loc-help"'),
    `Select (UI-34): the button should carry describedBy (${button})`,
  );
  const bare = out(Sel({ id: "s", name: "s", options: opts }));
  check(
    !/aria-labelledby|aria-describedby/.test(bare),
    `Select without the props should render neither attribute (${bare})`,
  );

  const combo = out(Combo({ id: "c", name: "c", options: opts, describedBy: "c-help", multi: true }));
  check(
    tag(combo, /<input[^>]*role="combobox"[^>]*>/).includes('aria-describedby="c-help c-selected"'),
    `Combobox (UI-34): describedBy should lead the input's aria-describedby (${
      tag(combo, /<input[^>]*role="combobox"[^>]*>/)
    })`,
  );
  const tags = out(
    Combo({ id: "t", name: "t", options: [], tags: true, multi: true, creatable: true, describedBy: "t-help" }),
  );
  check(/aria-describedby="t-help /.test(tags), "Combobox tags (UI-34): describedBy should reach the tag input");

  const time = tag(
    out(Time({ id: "tm", name: "tm", labelledBy: "tm-label", describedBy: "tm-help" })),
    /<input[^>]*timepicker__native[^>]*>/,
  );
  check(
    time.includes('aria-labelledby="tm-label"') && time.includes('aria-describedby="tm-help"'),
    `TimePicker (UI-12): the native time field should be named and described (${time})`,
  );
  const date = out(DateP({ id: "d", name: "d", labelledBy: "d-label", describedBy: "d-help" }));
  check(
    tag(date, /<input[^>]*datepicker__native[^>]*>/).includes('aria-labelledby="d-label"'),
    `DatePicker (UI-12): the native date field should be named by the label (${
      tag(date, /<input[^>]*datepicker__native[^>]*>/)
    })`,
  );
  const range = out(DateP({ id: "r", name: "r", range: true, labelledBy: "r-label" }));
  check(
    range.includes('aria-labelledby="r-label r-value"') && range.includes('aria-labelledby="r-label r-value-end"'),
    "DatePicker range (UI-12): each native field should read the label, then which end it is",
  );
  const month = out(Month({ id: "m", name: "m", range: true, labelledBy: "m-label" }));
  check(
    month.includes('aria-labelledby="m-label m-value"') && month.includes('aria-labelledby="m-label m-value-end"'),
    `MonthPicker range (UI-12): each native field should read the label, then which end it is`,
  );
  const dt = out(DateTime({ id: "dt", name: "dt", labelledBy: "dt-label", describedBy: "dt-help" }));
  check(
    (dt.match(/aria-labelledby="dt-label"/g) ?? []).length >= 2 && dt.includes('aria-describedby="dt-help"'),
    "DateTimePicker (UI-12/34): both no-script fields should be named by the label, and describedBy should reach the halves",
  );
  const colour = out(Colour({ id: "co", labelledBy: "co-label", describedBy: "co-help" }));
  check(
    (colour.match(/aria-labelledby="co-label"/g) ?? []).length === 2,
    "ColorPicker (UI-12): the trigger and the native input should be named by the field's label",
  );
  const viaInput = out(In({ id: "di", name: "di", type: "date", labelledBy: "di-label" }));
  check(
    viaInput.includes('aria-labelledby="di-label"'),
    "Input({ type: date }) should forward labelledBy to the DatePicker",
  );

  const cancel = out(F({ saveBar: { cancelHref: "/settings" }, content: html`` }));
  check(
    /<a[^>]*data-form-savebar-cancel[^>]*href="\/settings"/.test(cancel) && !cancel.includes('type="reset"'),
    `Form saveBar.cancelHref (UI-24): a Cancel link should replace Discard (${cancel})`,
  );
  check(out(F({ saveBar: true, content: html`` })).includes('type="reset"'), "Form saveBar: true keeps Discard");

  const priced = out(Pricing({
    toggle: { monthly: "M", yearly: "Y", billedYearly: true },
    plans: [
      { name: "Pro", amount: 59, amountYearly: 47, features: [], action: html`` },
      { name: "Team", amount: 10, amountYearly: 8, seats: { id: "s", max: 9, value: 3 }, features: [], action: html`` },
      { name: "Free", price: "$0", features: [], action: html`` },
    ],
  }));
  check(
    /data-pricing-billed[^>]*>.*?\$564.*? billed yearly<\/p>/.test(priced) && priced.includes("$288"),
    `PricingTable billedYearly (UI-37): amountYearly × 12 (× seats) under the price (${priced.slice(0, 600)})`,
  );
  check(
    (priced.match(/data-pricing-billed/g) ?? []).length === 2,
    "PricingTable billedYearly: only plans with amountYearly get the line",
  );
  const off = out(Pricing({
    toggle: { monthly: "M", yearly: "Y" },
    plans: [{ name: "Pro", amount: 59, amountYearly: 47, features: [], action: html`` }],
  }));
  check(!off.includes("data-pricing-billed"), "PricingTable: no yearly line without toggle.billedYearly");
}

/* ------------------------------------------ round 5: sign-in and locking */
{
  const { AuthLayout } = await import("../../layouts/auth/auth.ts");
  const { UnlockSequence, UnlockOpen, unlockFormAttrs } = await import("../../components/unlock/unlock.ts");
  const { LockScreen } = await import("../../components/lock-screen/lock-screen.ts");
  const { createCoreTemplate } = await import("../../templates/core.ts");
  const out = (h: Html) => render(h);
  const sha = async (s: string) =>
    [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))]
      .map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 16);

  // An AuthLayout without `sequence` renders what it rendered before it.
  const plain = await sha(out(AuthLayout({ content: html`<p>x</p>` })));
  const split = await sha(
    out(AuthLayout({ brand: html`<b>B</b>`, content: html`<p>x</p>`, narrative: html`<p>n</p>`, split: true })),
  );
  check(
    plain === "3d26e6750ccc610c" && split === "a33d781d5ca44034",
    `AuthLayout without sequence changed its markup (${plain}, ${split})`,
  );
  const seq = out(
    AuthLayout({ brand: html`<b>B</b>`, content: html`<p>x</p>`, sequence: { id: "s", effect: "fold" } }),
  );
  check(
    seq.includes("layout--auth-sequence") && seq.includes('data-unlock="locked"') &&
      seq.includes('data-unlock-effect="fold"') &&
      seq.includes('<div class="unlock__brand"><div class="layout__auth-brand"><b>B</b>'),
    "AuthLayout({ sequence }) must wrap the form in an UnlockSequence with the brand inside it",
  );

  // The frame: doors only for the doors, the pill is a polite status, the
  // state word follows `state`, no inline style anywhere.
  const doors = out(UnlockSequence({ id: "u", content: html`<form></form>`, brand: html`B`, foot: html`F` }));
  const vanish = out(UnlockSequence({ id: "v", effect: "vanish", state: "error", content: html`x` }));
  check(
    (doors.match(/unlock__door /g) ?? []).length === 2 && !vanish.includes("unlock__door") &&
      /id="u-status"[^>]*role="status"|role="status"[^>]*id="u-status"/.test(doors) &&
      doors.includes('data-ground="inverse"') && !vanish.includes("data-ground") &&
      vanish.includes(">Still locked<") && !doors.includes("data-unlock-min") &&
      !doors.includes("style=") && !vanish.includes("style="),
    "UnlockSequence: doors only for the doors effect, a status pill, the state word, no inline style",
  );
  const open = out(UnlockOpen({ next: "/home" }));
  check(
    open.includes("data-unlock-open") && open.includes('data-unlock-next="/home"'),
    "UnlockOpen must carry data-unlock-open and data-unlock-next",
  );
  const form = unlockFormAttrs({ action: "/unlock", target: "#u" });
  check(
    form.method === "post" && form.action === "/unlock" && form["data-action"] === "/unlock" &&
      form["data-swap-status"] === "422" && form["data-target"] === "#u",
    `unlockFormAttrs must post plainly without the runtime and swap a 422 with it (${JSON.stringify(form)})`,
  );

  // LockScreen: closed and empty unless the server says locked; sign out
  // is a POST with the CSRF field; the form waits in a template.
  const lock = (locked: boolean) =>
    out(LockScreen({
      user: { name: "Ada Lovelace" },
      content: html`<form id="pw"></form>`,
      signOut: { action: "/out", csrfToken: "t" },
      idle: 5,
      locked,
    }));
  const shut = lock(false);
  const on = lock(true);
  check(
    !/<dialog[^>]* open/.test(shut) && /<dialog[^>]* open/.test(on) && shut.includes('data-lock-idle="5"') &&
      /\[data-lock-slot\]|data-lock-slot><\/div>/.test(shut) && on.includes('<form id="pw">') &&
      /<template data-lock-form>\s*<form id="pw">/.test(shut) &&
      /method="post"[^>]*action="\/out"|action="\/out"[^>]*method="post"/.test(shut) &&
      shut.includes('value="t"') && shut.includes(">AL<"),
    "LockScreen: closed unless locked, the form in a template, a POST sign-out with CSRF, initials from the name",
  );

  // createCoreTemplate({ lockScreen }) is off by default; a function may opt a request out.
  const view = { requestId: "1", runtimePath: "/x.js", path: "/", asset: (p: string) => p, query: {} };
  const page = (options: Parameters<typeof createCoreTemplate>[0]) =>
    out(createCoreTemplate(options).render({ body: html`1`, title: "2" }, view) as Html);
  const props = { user: { name: "A" }, content: html`<form></form>` };
  check(
    !page({}).includes("data-lock-screen") && page({ lockScreen: props }).includes("data-lock-screen") &&
      !page({ lockScreen: () => undefined }).includes("data-lock-screen"),
    "createCoreTemplate({ lockScreen }): off by default, on with props, off when the function returns undefined",
  );
}

// Round 5, display rows: entrances off, the fill column, Empty
// headings, ListGroup actions, the icon registry.
{
  const { UptimeBar } = await import("../../components/uptime-bar/uptime-bar.ts");
  const { ActivityHeatmap } = await import("../../components/activity-heatmap/activity-heatmap.ts");
  const { Empty } = await import("../../components/empty/empty.ts");
  const { ListGroup } = await import("../../components/list-group/list-group.ts");
  const { Menu } = await import("../../components/menu/menu.ts");
  const icons = await import("../../shared/icons.ts");
  const days = [{ label: "Today" }];

  // UI-11
  const still = render(UptimeBar({ id: "u", days, entrance: false }));
  check(still.includes("data-uptime-still"), "UptimeBar entrance: false must render data-uptime-still");
  check(!render(UptimeBar({ id: "u", days })).includes("still"), "UptimeBar: the default render gained a still mark");
  const heat = (entrance?: boolean) =>
    render(ActivityHeatmap({ id: "h", title: "Reviews", days: [], end: "2026-12-18", weeks: 2, entrance }));
  check(heat(false).includes("data-heatmap-still") && !heat().includes("still"), "ActivityHeatmap entrance: false");

  // UI-14
  type R = Record<string, unknown>;
  const table = (fill: boolean, withRender = false) =>
    render(DataTable<R>({
      id: "t",
      columns: [{ key: "u", label: "URL", fill, render: withRender ? (r: R) => String(r.u) : undefined }],
      rows: [{ id: "1", u: "https://example.com/a/long/path" }],
      rowKey: (r) => String(r.id),
    }));
  check(
    table(true).includes("data-table__cell--fill") && table(true).includes('title="https://example.com/a/long/path"'),
    "DataTable fill: the cell carries data-table__cell--fill and the whole value as its title",
  );
  check(!table(true, true).includes("title="), "DataTable fill with render: no title of the kit's own");
  check(!table(false).includes("fill") && !table(false).includes("title="), "DataTable: a column without fill changed");

  // UI-23
  const empty = (headingLevel?: 2 | 3 | 4 | 5 | 6, variant?: "inline") =>
    render(Empty({ title: "Nothing", headingLevel, variant }));
  check(empty().includes('<span class="empty__title">Nothing</span>'), "Empty: the default title is no longer a span");
  check(empty(2).includes('<h2 class="empty__title">Nothing</h2>'), "Empty headingLevel 2 must render an <h2>");
  check(
    empty(4, "inline").includes('<div class="empty__body"><h4 class="empty__title">'),
    "Empty inline with a heading: the body must be a <div> (a heading cannot sit in a <span>)",
  );
  check(empty(undefined, "inline").includes('<span class="empty__body">'), "Empty inline: the default body changed");

  // UI-25
  const list = render(ListGroup({
    items: [
      { label: "Row", href: "/row", actions: Button({ label: "Copy" }) },
      { label: "Plain", href: "/plain" },
    ],
  }));
  const link = list.match(/<a class="list-group__link"[^>]*>([\s\S]*?)<\/a>/);
  check(link && !/<(a|button)\b/.test(link[1]), "ListGroup actions: the row link must hold nothing interactive");
  check(
    /list-group__item--stretched[\s\S]*list-group__actions"><button/.test(list),
    "ListGroup actions: the actions sit beside the link in the stretched row",
  );
  check(/<a class="list-group__item" href="\/plain">/.test(list), "ListGroup: a row without actions changed");

  // UI-20
  for (const name of ["circle", "smartphone", "qrCode", "key", "passkey"] as const) {
    const svg = render(icons.Icon(name));
    check(
      svg.includes("<svg") && !/ [cCsSqQtT][\d.-]/.test(svg),
      `Icon ${name}: missing, or drawn with curves other than arcs`,
    );
  }
  icons.registerIcons({ r5brand: '<rect x="4" y="4" width="16" height="16"/>' });
  // deno-lint-ignore no-explicit-any
  const brand = "r5brand" as any;
  check(
    render(icons.Icon(brand)).includes('<rect x="4" y="4" width="16" height="16"/>'),
    "registerIcons: Icon() ignores a registered name",
  );
  check(
    render(Button({ label: "Go", iconStart: brand })).includes('width="16" height="16" viewBox'),
    "Button iconStart: a registered name must draw the icon at 16px",
  );
  check(
    render(Button({ label: "Go", iconStart: "plus" })).includes("<svg"),
    "Button iconStart: a built-in name must draw it",
  );
  const menu = render(
    Menu({ id: "m", items: [{ label: "A", href: "#", icon: brand }, { label: "B", href: "#", icon: "★" }] }),
  );
  check(
    menu.includes('<rect x="4" y="4"') && menu.includes("★"),
    "Menu icon: a registered name draws, other text stays text",
  );
  check(render(icons.IconSprite()).includes('id="icon-r5brand"'), "IconSprite: a registered icon is missing");
  let threw = 0;
  try {
    icons.registerIcons({ plus: "<line/>" });
  } catch {
    threw++;
  }
  try {
    icons.Icon("nope" as never);
  } catch {
    threw++;
  }
  check(threw === 2, "registerIcons must refuse a built-in name and Icon() an unknown one");
}

/* ---------------------------------------------------------------------------
 * review round 3, review3Renames: kit-wide renames: the old names are gone, the new ones work.
 * Owned by one builder. Use what the file already imports, or
 * `await import(…)` inside the block: the import header stays as it is.
 * ------------------------------------------------------------------------- */
{
  // review3Renames
  const { Alert, FormErrorAlert } = await import("../../components/alert/alert.ts");
  const { Banner } = await import("../../components/banner/banner.ts");
  const { Toast, ToastTemplate, UndoToast } = await import("../../components/toast/toast.ts");
  const { Dropdown } = await import("../../components/dropdown/dropdown.ts");
  const { Accordion, Collapsible } = await import("../../components/collapsible/collapsible.ts");
  const { Explorer } = await import("../../components/explorer/explorer.ts");
  const { ScrollSteps } = await import("../../components/reveal/reveal.ts");
  const { Card } = await import("../../components/card/card.ts");
  const { LoadMore } = await import("../../components/load-more/load-more.ts");
  const { RailLayout } = await import("../../layouts/rail/rail.ts");
  const { Tour } = await import("../../components/tour/tour.ts");
  const { LiveFeed } = await import("../../components/live-feed/live-feed.ts");
  const { Presence } = await import("../../components/presence/presence.ts");
  const { ConfirmModal } = await import("../../components/modal/modal.ts");
  const x = html`x`;

  // Tone on the messages: the class, the icon and the role follow it; ink is Toast's one look.
  for (const tone of ["success", "warning", "danger", "info"] as const) {
    const urgent = tone === "warning" || tone === "danger" ? 'role="alert"' : 'role="status"';
    const a = out(Alert({ tone, body: "x" }));
    const b = out(Banner({ tone, body: "x" }));
    const t = out(Toast({ tone, body: "x" }));
    check(a.includes(`class="alert alert--${tone}"`) && a.includes(urgent), `Alert({ tone: "${tone}" }): ${a}`);
    check(b.includes(`class="banner banner--${tone}"`) && b.includes(urgent), `Banner({ tone: "${tone}" }): ${b}`);
    check(
      t.includes(`class="toast toast--${tone}"`) && t.includes("toast__icon"),
      `Toast({ tone: "${tone}" }) lost its class or icon: ${t}`,
    );
  }
  check(out(Banner({ tone: "accent", body: "x" })).includes("banner--accent"), "Banner lost its accent tone");
  const ink = out(Toast({ variant: "ink", body: "x" }));
  check(
    ink.includes('class="toast toast--ink"') && !ink.includes("toast__icon"),
    `Toast({ variant: "ink" }) is not the plain inverse toast: ${ink}`,
  );
  check(
    out(Toast({ variant: "ink", tone: "success", body: "x" })).includes('class="toast toast--success toast--ink"'),
    "Toast: tone and the ink variant do not combine",
  );
  check(
    out(UndoToast({ id: "u" })).includes('class="toast toast--ink toast--ring"') &&
      out(UndoToast({ id: "u", tone: "danger" })).includes('class="toast toast--danger toast--ring"') &&
      out(UndoToast({ id: "u", tone: "neutral" })).includes('class="toast toast--ring"'),
    "UndoToast: ink unless a tone is given, and a tone takes the plain surface",
  );
  check(
    out(ToastTemplate({ id: "t", tone: "info" })).includes('class="toast toast--info"') &&
      out(ToastTemplate({ id: "t", variant: "ink" })).includes('class="toast toast--ink"'),
    "ToastTemplate does not pass tone and variant on",
  );

  // Props.
  const errors = { message: "Fix", fields: { email: "Bad" } };
  check(
    out(FormErrorAlert(errors, { fieldLabels: { email: "Email address" } })).includes(">Email address</span>") &&
      out(
        Form({ content: x, error: errors, fieldLabels: { email: "Email address" } }),
      )
        .includes(">Email address</span>"),
    "FormErrorAlert / Form: fieldLabels does not name the field",
  );
  check(
    /role="menu"[^>]*aria-label="Row actions"/.test(
      out(Dropdown({ id: "d", trigger: "More", ariaLabel: "Row actions", items: [{ label: "Edit", href: "#" }] })),
    ),
    "Dropdown: ariaLabel does not name the menu",
  );
  check(
    /<details[^>]* open(=""|\s|>)/.test(out(Collapsible({ id: "c", title: "T", content: x, open: true }))) &&
      !/<details[^>]* open(=""|\s|>)/.test(out(Collapsible({ id: "c", title: "T", content: x }))) &&
      count(
          out(Accordion({ id: "a", items: [{ title: "1", content: x, open: true }, { title: "2", content: x }] })),
          /<details[^>]* open(=""|\s|>)/g,
        ) === 1,
    "Collapsible / Accordion: open does not render the row open",
  );
  check(
    count(
      out(TabLinks({ items: [{ label: "A", href: "/a", active: true }, { label: "B", href: "/b" }] })),
      'aria-current="page"',
    ) === 1,
    "TabLinks: active does not mark the current page",
  );
  check(
    out(Explorer({
      id: "ex",
      ariaLabel: "Files",
      items: [{ kind: "item" as const, id: "1", label: "One" }],
      columns: [{ key: "size", label: "Size", render: (row) => `${row.id} KB` }],
    })).includes("1 KB"),
    "Explorer: a column's render does not draw the cell",
  );
  check(
    out(ScrollSteps({ id: "s", steps: [], ariaLabel: "How it works" })).includes('aria-label="How it works"') &&
      // A caller without types still passing the old name must not be served by it.
      !out(ScrollSteps({ id: "s", steps: [], ...{ label: "Old" } })).includes("Old"),
    "ScrollSteps: ariaLabel alone names the steps",
  );
  check(
    out(Card({ tag: "button", body: "x" })).trimStart().startsWith("<button") &&
      out(LoadMore({ id: "m", href: "/n", tag: "li" })).startsWith("<li") &&
      out(LoadMore({ id: "m", href: "/n", tag: "tr", colspan: 2 })).startsWith("<tr"),
    "Card / LoadMore: tag does not choose the root element",
  );
  const rail = (showLabels?: boolean) =>
    out(RailLayout({ items: [{ href: "/", label: "Home", icon: x }], tabBar: { showLabels }, content: x }));
  check(
    rail(true).includes("layout--rail-labels") && !rail().includes("layout--rail-labels"),
    "RailLayout: tabBar.showLabels does not turn the words on",
  );

  // Attributes: the rendered markup carries the new names and none of the old.
  const tour = out(Tour({ id: "t", steps: [{ target: "#a", title: "1", body: "2" }] }));
  const feed = out(LiveFeed({ id: "f", channel: "news" }));
  const people = out(Presence({ id: "p", channel: "room" }));
  const confirm = out(ConfirmModal());
  const bulk = out(DataTable({
    id: "t",
    columns: [{ key: "id", label: "Id" }],
    rows: [{ id: "1" }],
    rowKey: (row) => row.id,
    selectable: true,
    bulkActions: x,
    selectAll: { total: 9 },
    labels: { countOne: "one", countOther: "{n} of them" },
  }));
  const carries: [string, string, string[], RegExp][] = [
    ["Tour", tour, [
      'data-tour-target="#a"',
      'data-label-next="Next"',
      'data-label-done="Done"',
      'data-label-progress="{n} of {total}"',
    ], /\sdata-(?:target|template|next-label|done-label)[\s=>]/],
    ["LiveFeed", feed, ['data-live-channel="news"'], /data-live-feed-channel/],
    ["Presence", people, ['data-live-channel="room"'], /data-presence-channel/],
    ["ConfirmModal", confirm, ['data-label-type="Type {value} to confirm."'], /data-confirm-type-label/],
    ["DataTable's bulk bar", bulk.slice(bulk.indexOf("data-bulk-bar"), bulk.indexOf("<thead")), [
      'data-label-count-one="one"',
      'data-label-count-other="{n} of them"',
      "data-label-select-all=",
      "data-label-all-selected=",
      "data-label-clear-selection=",
    ], /\sdata-(?:label|selected|clear|one|other)=/],
  ];
  for (const [name, markup, wanted, old] of carries) {
    for (const attr of wanted) check(markup.includes(attr), `${name}: ${attr} is not in the markup`);
    check(!old.test(markup), `${name}: still renders ${markup.match(old)?.[0].trim()}`);
  }

  // Nothing in the bundle still says an old name.
  if (await pathExists("dist/ui.js") && await pathExists("dist/ui.css")) {
    const built = { "dist/ui.js": await readTextFile("dist/ui.js"), "dist/ui.css": await readTextFile("dist/ui.css") };
    const gone = [
      "cardstack:choose",
      "pullrefresh:refresh",
      "like:change",
      "lock:locked",
      "lock:unlocked",
      "split:change",
      "stream:done",
      "shortcut:activate",
      "data-live-feed-channel",
      "data-presence-channel",
      "data-next-label",
      "data-done-label",
      "data-template",
      "data-confirm-type-label",
      "data-one",
      "data-other",
      "data-selected",
      "data-clear",
    ];
    for (const [file, text] of Object.entries(built)) {
      for (const name of gone) {
        check(!new RegExp(`(?<![\\w-])${name}(?![\\w-])`).test(text), `${file}: still says ${name}`);
      }
    }
    for (
      const name of [
        "card-stack:choose",
        "pull-refresh:refresh",
        "like-button:change",
        "lock-screen:lock",
        "lock-screen:unlock",
        "split-pane:change",
        "streaming-text:done",
        "shortcuts:activate",
      ]
    ) {
      check(built["dist/ui.js"].includes(name), `dist/ui.js: nothing dispatches ${name}`);
    }
  }
}

/* ---------------------------------------------------------------------------
 * review round 3, review3Fields: the field contract: every field control takes and honours the same props.
 * Owned by one builder. Use what the file already imports, or
 * `await import(…)` inside the block: the import header stays as it is.
 * ------------------------------------------------------------------------- */
{
  // review3Fields
  const { FormField: Field } = await import("../../components/form-field/form-field.ts");
  const json = (value: unknown) => JSON.stringify(value);
  const load = async (name: string) => await import(`../../components/${name}/${name}.ts`);
  type Given = {
    id: string;
    describedBy?: string;
    invalid?: boolean;
    required?: boolean;
    requiredMessage?: string;
    labelledBy?: string;
    ariaLabel?: string;
    disabled?: boolean;
  };
  type Tag = { name: string; attrs: Record<string, string> };
  /** Every start tag outside a <template>, with its attributes. */
  const tagsOf = (markup: string): Tag[] =>
    [
      ...markup.replace(/<template[\s\S]*?<\/template>/g, "").matchAll(
        /<([a-z][\w-]*)((?:\s+[^\s=>"]+(?:="[^"]*")?)*)\s*>/g,
      ),
    ]
      .map((m) => ({
        name: m[1],
        attrs: Object.fromEntries([...m[2].matchAll(/([^\s=>"]+)(?:="([^"]*)")?/g)].map((a) => [a[1], a[2] ?? ""])),
      }));
  const options = [{ value: "a", label: "A" }, { value: "b", label: "B" }];
  const today = "2026-12-02";

  /**
   * Every control that can sit in a FormField. `on` is the id of the
   * element that reports: it carries the name, aria-invalid and the
   * description (`f` is the field's id). `required: false`: the control
   * has no such rule. A new field control needs a row here.
   */
  const rows: { name: string; from: string; on: string; required?: false; props?: Record<string, unknown> }[] = [
    { name: "Input", from: "input", on: "f", props: { name: "n" } },
    { name: "Textarea", from: "textarea", on: "f", props: { name: "n" } },
    { name: "NumberInput", from: "number-input", on: "f", props: { name: "n" } },
    { name: "FileInput", from: "file-input", on: "f", props: { name: "n" } },
    { name: "Select", from: "select", on: "f", props: { name: "n", options } },
    { name: "Combobox", from: "combobox", on: "f", props: { name: "n", options } },
    { name: "Slider", from: "slider", on: "f", props: { name: "n" } },
    { name: "Segmented", from: "segmented", on: "f", props: { name: "n", options } },
    { name: "Rating", from: "rating", on: "f", props: { name: "n" } },
    { name: "Transfer", from: "transfer", on: "f-target", props: { name: "n", options } },
    { name: "ToggleGroup", from: "toggle", on: "f", required: false, props: { items: options } },
    { name: "Otp", from: "otp", on: "f-1", props: { name: "n", length: 4 } },
    { name: "Dropzone", from: "dropzone", on: "f-input", props: { name: "n" } },
    { name: "InlineEdit", from: "inline-edit", on: "f-input", props: { name: "n", form: false } },
    { name: "Editor", from: "editor", on: "f", props: { name: "n" } },
    { name: "Switch", from: "switch", on: "f", props: { name: "n", label: "On" } },
    { name: "Checkbox", from: "choice", on: "f", props: { name: "n", label: "Yes" } },
    { name: "Radio", from: "choice", on: "f", props: { name: "n", label: "Yes" } },
    { name: "Choice", from: "choice", on: "f", props: { type: "checkbox", name: "n", label: "Yes", hint: "More" } },
    { name: "ChoiceCard", from: "choice-card", on: "f", props: { type: "checkbox", name: "n", label: "Pro" } },
    { name: "ChoiceCardGroup", from: "choice-card", on: "f", props: { type: "radio", name: "n", items: options } },
    { name: "DatePicker", from: "datepicker", on: "f-day", props: { name: "n", today } },
    { name: "DatePicker", from: "datepicker", on: "f-trigger", props: { name: "n", today, week: true } },
    { name: "MonthPicker", from: "monthpicker", on: "f-trigger", props: { name: "n", today } },
    { name: "YearPicker", from: "monthpicker", on: "f-trigger", props: { name: "n", value: 2026, today } },
    { name: "TimePicker", from: "timepicker", on: "f", props: { name: "n" } },
    { name: "DateTimePicker", from: "datetimepicker", on: "f-date-day", props: { name: "n", today } },
    { name: "ColorPicker", from: "color-picker", on: "f", props: { name: "n" } },
    // The other shape of a control that has two.
    { name: "Slider", from: "slider", on: "f-end", props: { name: "n", range: true } },
    { name: "Combobox", from: "combobox", on: "f", props: { name: "n", options, multi: true, value: ["a"] } },
    {
      name: "Combobox",
      from: "combobox",
      on: "f",
      props: { name: "n", options: [], multi: true, creatable: true, tags: true },
    },
    { name: "DatePicker", from: "datepicker", on: "f-day", props: { name: "n", today, range: true } },
    { name: "Editor", from: "editor", on: "f-surface", props: { name: "n", mode: "html" } },
  ];
  /** Exported by the field components, and not a control a FormField wraps. */
  const notFields: Record<string, string> = {
    FormField: "the field itself",
    FormFieldset: "a group of fields",
    FormGrid: "layout",
    FormActions: "layout",
    Counter: "a part of a field",
    FloatingInput: "carries its own label",
    InputIcon: "wraps an Input",
    InputGroup: "wraps controls",
    CardFields: "renders its own FormFields",
    EditorMentionList: "a list fragment",
    ComboboxList: "a list fragment",
    ComboboxCreated: "a reply fragment",
    ChoiceGroup: "wraps Choices",
    Toggle: "a button; its field is the ToggleGroup",
    DatePickerPanel: "a panel fragment",
  };
  const covered = new Set(rows.map((row) => row.name));
  for (const dir of new Set(["form-field", "card-fields", ...rows.map((row) => row.from)])) {
    const source = await readTextFile(`components/${dir}/${dir}.ts`);
    for (const [, name] of source.matchAll(/^export function ([A-Z]\w*)/gm)) {
      check(
        covered.has(name) || name in notFields,
        `field contract: ${name} (${dir}) has no row in the table of field controls`,
      );
    }
  }

  const has = (tag: Tag | undefined, attr: string, token: string) =>
    (tag?.attrs[attr] ?? "").split(/\s+/).includes(token);
  for (const row of rows) {
    const component = (await load(row.from))[row.name] as (props: Record<string, unknown>) => ReturnType<typeof Field>;
    const shape = Object.keys(row.props ?? {}).filter((key) => /^(range|multi|tags|mode)$/.test(key)).join(" ");
    const who = `field contract: ${row.name}${shape && ` (${shape})`}`;
    const draw = (given: Partial<Given>) => component({ ...row.props, id: "f", ...given });

    // In a FormField with an error.
    const markup = out(Field({
      id: "f",
      label: "Colour",
      error: "Bad",
      required: row.required !== false,
      control: (a) => draw({ ...a, ...(row.required === false ? {} : { requiredMessage: "Need it" }) }),
    }));
    const tags = tagsOf(markup);
    const ids = tags.map((tag) => tag.attrs.id).filter(Boolean);
    const twice = ids.filter((id, i) => ids.indexOf(id) !== i);
    check(twice.length === 0, `${who}: an id is written twice in a FormField (${twice.join(", ")})`);
    const on = tags.find((tag) => tag.attrs.id === row.on);
    check(on, `${who}: no element #${row.on} (${markup})`);
    check(has(on, "aria-labelledby", "f-label"), `${who}: #${row.on} is not named by the field's label (${json(on)})`);
    for (const tag of tags) {
      const refs = `${tag.attrs["aria-labelledby"] ?? ""} ${tag.attrs["aria-describedby"] ?? ""}`.split(/\s+/);
      const lost = refs.filter((ref) => ref && !ids.includes(ref));
      check(lost.length === 0, `${who}: <${tag.name}> refers to ids that are not there (${lost.join(", ")})`);
      check(
        (tag.attrs["aria-labelledby"] ?? "").split(/\s+/).filter((ref) => ref === "f-label").length < 2,
        `${who}: a name says the field's label twice (${json(tag)})`,
      );
    }
    check(on?.attrs["aria-invalid"] === "true", `${who}: \`invalid\` does not reach #${row.on} (${json(on)})`);
    check(has(on, "aria-describedby", "f-error"), `${who}: \`describedBy\` does not reach #${row.on} (${json(on)})`);
    if (row.required !== false) {
      const rule = tags.find((tag) => "required" in tag.attrs || "data-combobox-required" in tag.attrs);
      check(rule, `${who}: \`required\` reaches no control`);
      check(
        tags.some((tag) => tag.attrs["data-msg-required"] === "Need it"),
        `${who}: \`requiredMessage\` is not on data-msg-required`,
      );
    }

    // Disabled: what reports, what posts and every part of an open group is off
    // (the controls of a closed panel cannot be reached).
    const off = tagsOf(out(draw({ disabled: true })));
    if (!off.some((tag) => tag.name === "fieldset" && "disabled" in tag.attrs)) {
      const live = off.filter((tag) =>
        /^(input|select|textarea|button)$/.test(tag.name) && !("disabled" in tag.attrs) &&
        (tag.attrs.name || tag.attrs.id === row.on || /^(ToggleGroup|Transfer)$/.test(row.name))
      );
      check(live.length === 0, `${who}: \`disabled\` leaves parts on (${json(live)})`);
    }

    // Alone, with a name of its own, which wins over a label's id.
    const named = out(draw({ ariaLabel: "Shade", labelledBy: "elsewhere" }));
    const alone = tagsOf(named);
    check(
      alone.some((tag) => tag.attrs["aria-label"] === "Shade") || named.includes(">Shade</span>"),
      `${who}: \`ariaLabel\` names nothing`,
    );
    check(
      !alone.some((tag) => /\belsewhere\b/.test(tag.attrs["aria-labelledby"] ?? "")),
      `${who}: \`labelledBy\` wins over \`ariaLabel\``,
    );
  }

  // Input hands the same props to whatever a `type` renders.
  const { Input: In } = await load("input");
  const types: { type: string; on?: string; props?: Record<string, unknown>; readonly?: false }[] = [
    { type: "text" },
    { type: "date", on: "f-day" },
    { type: "week", on: "f-trigger" },
    { type: "month", on: "f-trigger" },
    { type: "time" },
    { type: "password" },
    { type: "email", props: { domains: ["acme.com", "acme.io"] } },
    { type: "tel", props: { countries: [{ code: "+1", label: "US" }, { code: "+44", label: "UK" }] } },
    { type: "url", props: { scheme: "https://" } },
    { type: "search" },
    { type: "number" },
    { type: "text", props: { mask: "phone" } },
    // HTML has no read-only file, colour or range.
    { type: "file", readonly: false },
    { type: "color", readonly: false },
    { type: "range", readonly: false },
  ];
  for (const { type, on = "f", props, readonly } of types) {
    const who = `Input({ type: "${type}"${props ? `, ${Object.keys(props)[0]}` : ""} })`;
    const given = {
      ...props,
      type,
      id: "f",
      name: "n",
      size: "lg",
      invalid: true,
      describedBy: "note",
      labelledBy: "lab",
      required: true,
      requiredMessage: "Need it",
      messages: { min: "Too low" },
    };
    const markup = out(In(given));
    const tags = tagsOf(markup);
    const control = tags.find((tag) => tag.attrs.id === on);
    check(control?.attrs["aria-invalid"] === "true", `${who}: \`invalid\` is dropped (${json(control)})`);
    check(has(control, "aria-describedby", "note"), `${who}: \`describedBy\` is dropped (${json(control)})`);
    check(has(control, "aria-labelledby", "lab"), `${who}: \`labelledBy\` is dropped (${json(control)})`);
    check(tags.some((tag) => "required" in tag.attrs), `${who}: \`required\` is dropped`);
    check(
      tags.some((tag) => tag.attrs["data-msg-required"] === "Need it"),
      `${who}: \`requiredMessage\` is dropped`,
    );
    if (/^(text|date|time|password|number)$/.test(type)) {
      check(tags.some((tag) => tag.attrs["data-msg-min"] === "Too low"), `${who}: \`messages\` is dropped`);
    }
    if (type !== "range") {
      check(tags.some((tag) => /(^|\s)[\w-]+--lg(\s|$)/.test(tag.attrs.class ?? "")), `${who}: \`size\` is dropped`);
    }
    const off = tagsOf(out(In({ ...given, disabled: true }))).find((tag) => tag.attrs.id === on);
    check(off && "disabled" in off.attrs, `${who}: \`disabled\` is dropped (${json(off)})`);
    if (readonly !== false) {
      const kept = tagsOf(out(In({ ...given, readonly: true }))).find((tag) => tag.attrs.id === on);
      check(
        kept && ("readonly" in kept.attrs || kept.attrs["aria-readonly"] === "true"),
        `${who}: \`readonly\` is dropped (${json(kept)})`,
      );
    }
  }

  // Segmented: what the caller passes for the group and the radios is kept, and written once.
  const { Segmented: Seg } = await load("segmented");
  const seg = out(Seg({
    id: "s",
    name: "s",
    options,
    attrs: { "aria-label": "Range", id: "other", role: "group", class: "mine" },
    inputAttrs: { disabled: "", required: "", "data-table-filter": "", class: "yours" },
  }));
  const root = tagsOf(seg).find((tag) => "data-segmented" in tag.attrs);
  const radios = tagsOf(seg).filter((tag) => tag.attrs.type === "radio");
  check(root?.attrs["aria-label"] === "Range", `Segmented: attrs["aria-label"] is erased (${json(root)})`);
  check(!/<[^>]*\s(id|role|class)="[^>]*\s\1="/.test(seg), `Segmented: an attribute is written twice (${seg})`);
  check(
    radios.length === 2 && radios.every((radio) => "disabled" in radio.attrs && "required" in radio.attrs),
    `Segmented: inputAttrs' disabled and required are erased (${json(radios)})`,
  );
  check(
    tagsOf(out(Seg({ id: "s", name: "s", options, disabled: true }))).filter((tag) => "disabled" in tag.attrs)
      .length === 2,
    "Segmented: `disabled` does not disable every radio",
  );

  // CardFields: one requiredMessage for every required part; messages[part] is the malformed text.
  const { CardFields: Card } = await load("card-fields");
  const card = out(Card({ requiredMessage: "Need it", messages: { cvc: "3 digits" } }));
  check((card.match(/data-msg-required="Need it"/g) ?? []).length === 4, `CardFields: requiredMessage (${card})`);
  check(card.includes('data-msg-pattern="3 digits"'), "CardFields: messages.cvc is dropped");
}

/* ---------------------------------------------------------------------------
 * review round 3, review3Shared: shared helpers: keys, layers, dialogs, announcements, copy, dismissal.
 * Owned by one builder. Use what the file already imports, or
 * `await import(…)` inside the block: the import header stays as it is.
 * ------------------------------------------------------------------------- */
{
  // review3Shared
  const { fillLabel } = await import("../../shared/labels.ts");
  const filled = fillLabel("Remove {name} ({n}), {name}? {other}", { name: "$& $$5", n: 3, other: undefined });
  check(filled === "Remove $& $$5 (3), $& $$5? {other}", `fillLabel: got "${filled}"`);
  const { exports } = JSON.parse(await readTextFile("deno.json"));
  check(exports["./shared/vocabulary"] === "./shared/vocabulary.ts", "shared/vocabulary.ts is not exported");
  if (await pathExists("dist/ui.js")) {
    check(
      !(await readTextFile("dist/ui.js")).includes("data-modal-reset-on-close"),
      "dist/ui.js still reads data-modal-reset-on-close (now data-dialog-reset-on-close)",
    );
  }
  // The toast region is aria-live="off": a script that writes a message into it is not heard.
  const { readDir } = await import("@tundralibs/compat/file");
  const scripts: string[] = [];
  for await (const e of readDir("shared/js", { includeDirs: false, exts: [".js"] })) {
    scripts.push(`shared/js/${e.name}`);
  }
  for await (const e of readDir("components", { includeFiles: false })) {
    const path = `components/${e.name}/${e.name}.js`;
    if (e.name !== "toast" && await pathExists(path)) scripts.push(path);
  }
  for (const path of scripts) {
    check(
      !/(?:querySelector(?:All)?|getElementById|uiFind)\([^)]*toast-region/.test(await readTextFile(path)),
      `${path} looks up the toast region: speak through uiLive.announce`,
    );
  }
}

/* ---------------------------------------------------------------------------
 * review round 3, review3Css: the CSS sweep: grounds, offsets, disabled looks, touch, print queries.
 * Owned by one builder. Use what the file already imports, or
 * `await import(…)` inside the block: the import header stays as it is.
 * ------------------------------------------------------------------------- */
{
  // review3Css
  const { readDir } = await import("@tundralibs/compat/file");
  // X2-06: an A4 page is about 718px wide, so a width query that does not
  // name `screen` prints the phone layout.
  if (await pathExists("dist/ui.css")) {
    /** Width queries meant for paper as well, by their exact text. */
    const PAPER_TOO: string[] = [];
    const onPaper = new Set<string>();
    postcss.parse(await readTextFile("dist/ui.css")).walkAtRules("media", (rule) => {
      for (const query of rule.params.split(",").map((q) => q.trim())) {
        if (/\b(?:min-|max-)?width\b/.test(query) && !/^(?:only )?screen\b/.test(query) && !PAPER_TOO.includes(query)) {
          onPaper.add(query);
        }
      }
    });
    check(
      onPaper.size === 0,
      `dist/ui.css: width queries without \`screen\` (${
        [...onPaper].join(" || ")
      }) — a printed page is about 718px wide and would get the phone layout; write \`@media screen and (…)\`, and \`@media print, screen and (min-width: …)\` for a wide layout paper should have. One meant for paper goes in PAPER_TOO`,
    );
  }

  const sheets: string[] = ["styles/shared.css"];
  for (const dir of ["components", "layouts"]) {
    for await (const sub of readDir(dir, { includeFiles: false })) {
      for await (const file of readDir(`${dir}/${sub.name}`, { includeDirs: false, exts: [".css"] })) {
        sheets.push(`${dir}/${sub.name}/${file.name}`);
      }
    }
  }
  const literalOffset: string[] = [];
  const groundAsText: string[] = [];
  for (const path of sheets) {
    const css = (await readTextFile(path)).replace(/\/\*[\s\S]*?\*\//g, "");
    // X2-18: how far a focus ring sits is a token, in a rule or as the mixin's argument.
    for (const m of css.matchAll(/(?:outline-offset:|@mixin focus-ring)\s*(-?[\d.][^;]*);/g)) {
      literalOffset.push(`${path}: ${m[0]}`);
    }
    // X2-03: --color-disabled is a ground; as text it is about 1.1:1.
    for (const m of css.matchAll(/(?<=[\s;{])color:\s*var\(--color-disabled\)/g)) groundAsText.push(`${path}: ${m[0]}`);
  }
  check(
    literalOffset.length === 0,
    `a literal outline-offset (${
      literalOffset.slice(0, 5).join(" || ")
    }) — use --ring-offset (the default ring needs no rule), --ring-offset-tight (a small control) or --ring-offset-inset (inside a clipped box)`,
  );
  check(
    groundAsText.length === 0,
    `--color-disabled used as a text colour (${
      groundAsText.join(" || ")
    }) — it is the disabled ground; the text is --color-disabled-text`,
  );
}

/* ---------------------------------------------------------------------------
 * review round 3, review3A: slice A: fields and forms.
 * Owned by one builder. Use what the file already imports, or
 * `await import(…)` inside the block: the import header stays as it is.
 * ------------------------------------------------------------------------- */
{
  // review3A
  const { Input: Field, InputIcon: WithIcon } = await import("../../components/input/input.ts");
  const { CARD_FIELDS_LABELS: cards } = await import("../../components/card-fields/card-fields.ts");
  const { REPEATER_LABELS: rows } = await import("../../components/repeater/repeater.ts");
  const { FORM_LABELS: forms } = await import("../../components/form/form.ts");
  const { Editor: Text } = await import("../../components/editor/editor.ts");
  const { Dropzone: Drop } = await import("../../components/dropzone/dropzone.ts");
  // A-24: text that is not prose is left as typed by a phone's keyboard.
  for (
    const [what, markup] of [
      ["the email's local part", out(Field({ id: "m", name: "m", type: "email", domains: ["a.co"] }))],
      ["a URL's rest", out(Field({ id: "u", name: "u", type: "url", scheme: "https" }))],
      ["a password", out(Field({ id: "p", name: "p", type: "password" }))],
    ]
  ) {
    check(
      /autocapitalize="none"/.test(markup) && /spellcheck="false"/.test(markup),
      `Input: ${what} lets the keyboard change it (${markup})`,
    );
  }
  // A-27, A-09: a currency's own decimals; a fixed mask's message for a value that stops short.
  const decimals = (maskCurrency: string) =>
    /data-mask-decimals="(\d)"/.exec(out(Field({ id: "c", name: "c", mask: "currency", maskCurrency })))?.[1];
  check(
    ["USD", "JPY", "BHD"].map(decimals).join() === "2,0,3",
    `Input: a currency mask's decimals (${["USD", "JPY", "BHD"].map(decimals).join()})`,
  );
  check(
    out(Field({ id: "d", name: "d", mask: "time", messages: { incomplete: "All of it." } })).includes(
      'data-msg-incomplete="All of it."',
    ),
    "Input: messages.incomplete is not rendered",
  );
  check(out(WithIcon({ icon: "search", control: html`` })).includes("<svg"), "InputIcon: an icon's name draws no icon");
  // Sentences end; a limit reads right at one.
  for (
    const text of [
      cards.luhn,
      cards.expired,
      cards.expiryFormat,
      rows.removed,
      rows.moved,
      rows.min,
      rows.max,
      forms.mismatch,
    ]
  ) check(text.endsWith("."), `a default sentence without its full stop: "${text}"`);
  // The Editor's Write / Preview switch is off with the editor.
  const off = out(Text({ id: "e", name: "e", disabled: true }));
  check(
    (off.match(/<button[^>]*data-editor-view="(?:write|preview)"[^>]*disabled/g) ?? []).length === 2,
    "Editor: Write and Preview stay live in a disabled editor",
  );
  // A-08: the row the script clones can take a picked file out again.
  check(
    /<template data-dropzone-row>[\s\S]*data-dropzone-remove[\s\S]*<\/template>/.test(
      out(Drop({ id: "z", name: "z" })),
    ),
    "Dropzone: the picked file's row has no Remove",
  );
  // A-26: a selector from the markup goes through uiFind.
  const formScript = await readTextFile("components/form/form.js");
  check(
    !/querySelector\((?:match|control\.getAttribute)/.test(formScript),
    "form.js looks a data-* selector up unguarded",
  );
}

/* ---------------------------------------------------------------------------
 * review round 3, review3B: slice B: choices and pickers.
 * Owned by one builder. Use what the file already imports, or
 * `await import(…)` inside the block: the import header stays as it is.
 * ------------------------------------------------------------------------- */
{
  // review3B
  const { ChoiceGroup } = await import("../../components/choice/choice.ts");
  const { ComboboxCreated, Combobox } = await import("../../components/combobox/combobox.ts");
  const { DatePicker } = await import("../../components/datepicker/datepicker.ts");
  const { Segmented } = await import("../../components/segmented/segmented.ts");
  const { Toggle } = await import("../../components/toggle/toggle.ts");
  const { Transfer } = await import("../../components/transfer/transfer.ts");
  const slice =
    "select combobox choice choice-card switch segmented slider rating transfer datepicker monthpicker timepicker datetimepicker color-picker toggle"
      .split(" ");

  const off = out(Toggle({ id: "t", name: "t", value: "1", label: "T", pressed: true, disabled: true }));
  check(
    /<input[^>]*data-toggle-mirror[^>]*disabled/.test(off),
    `Toggle: a disabled pressed toggle still posts (${off})`,
  );
  const items = [html`<i></i>`];
  check(
    /role="group"[^>]*aria-labelledby="g-label"/.test(out(ChoiceGroup({ id: "g", label: "G", items }))) &&
      /role="group"[^>]*aria-label="G"/.test(out(ChoiceGroup({ ariaLabel: "G", items }))) &&
      !out(ChoiceGroup({ items })).includes("role="),
    "ChoiceGroup: a named group is a role=group, an unnamed one is not",
  );
  const iconed = out(
    html`${Toggle({ id: "t", label: "Star", icon: "star" })}${
      Segmented({ id: "s", name: "s", options: [{ value: "a", icon: "star", ariaLabel: "Star" }] })
    }`,
  );
  check(count(iconed, "<svg") === 2 && !iconed.includes(">star<"), `Toggle, Segmented: icon takes a kit icon's name`);
  const created = out(ComboboxCreated({ value: "a", label: "A", attrs: { class: "mine", "data-x": "1" } }));
  check(
    created.includes('class="combobox__created mine"') && created.includes('data-x="1"'),
    `ComboboxCreated: attrs do not reach its element (${created})`,
  );
  const limits = (n: number) =>
    out(Combobox({
      id: "c",
      name: "c",
      multi: true,
      creatable: true,
      tags: { max: n, maxLength: n },
      options: [],
    }));
  check(
    /data-msg-max="No more than \{max\} tag\."/.test(limits(1)) &&
      /data-msg-max="No more than \{max\} tags\."/.test(limits(2)) &&
      limits(1).includes("{max} character long.") && limits(2).includes("{max} characters long."),
    "Combobox tags: a limit of one is worded in the singular",
  );
  const lists = out(Transfer({ id: "x", name: "x", options: [], maxHeight: "lg" }));
  check(lists.includes("transfer--lg"), "Transfer: maxHeight does not set the lists' height");

  // A server-mode calendar has the same grid, and no link past its bounds.
  const served = out(DatePicker({
    id: "d",
    name: "d",
    today: "2026-09-14",
    min: "2026-09-02",
    buildDayHref: (day) => `?day=${day}`,
    buildMonthHref: (y, m) => `?m=${y}-${m}`,
  }));
  check(
    count(served, 'role="gridcell"') === 35 && count(served, 'role="row"') === 6 &&
      count(served, 'role="columnheader"') === 7 &&
      /<button[^>]*data-nav="prev"[^>]*aria-disabled="true"/.test(served) &&
      /<a[^>]*data-nav="next"/.test(served),
    `DatePicker: a server-mode calendar's grid or its bounded navigation is wrong`,
  );
  const late = out(DatePicker({ id: "d", name: "d", today: "2026-12-25", min: "2026-09-10", max: "2026-09-20" }));
  check(late.includes("September 2026"), "DatePicker: an empty calendar opens on a month outside min and max");
  for (const name of slice) {
    const [ts, js] = await Promise.all([
      readTextFile(`components/${name}/${name}.ts`),
      readTextFile(`components/${name}/${name}.js`).catch(() => ""),
    ]);
    check(!/\.replace\("\{/.test(ts + js), `${name}: a label is filled by hand (use fillLabel / uiFormat.fill)`);
    check(!/addEventListener\("reset"/.test(js), `${name}: a form reset is followed by hand (use uiReset)`);
  }
}

/* ---------------------------------------------------------------------------
 * review round 3, review3C: slice C: data and collections.
 * Owned by one builder. Use what the file already imports, or
 * `await import(…)` inside the block: the import header stays as it is.
 * ------------------------------------------------------------------------- */
{
  const { Card, CardFooter, CardHeader, CardMedia } = await import("../../components/card/card.ts");
  const { CardGrid } = await import("../../components/card-grid/card-grid.ts");
  const { CardStack } = await import("../../components/card-stack/card-stack.ts");
  const { Explorer } = await import("../../components/explorer/explorer.ts");
  const { KANBAN_LABELS } = await import("../../components/kanban/kanban.ts");
  const { Pagination } = await import("../../components/pagination/pagination.ts");
  const { SORTABLE_LABELS, SortableHandle } = await import("../../components/sortable/sortable.ts");

  type Row = { id: string; name: string };
  const base = {
    id: "r3",
    columns: [{ key: "name", label: "Name", sortable: true }, { key: "n", label: "N", numeric: true }],
    rowKey: (r: Row) => r.id,
    selectable: true,
  };
  const rows: Row[] = [{ id: "a1", name: "Ann $& Co" }, { id: "b2", name: "Bob" }];

  // C-06: a section heading that is markup starts a section per change, like one of text.
  const grouped = out(DataTable<Row>({ ...base, rows, rowGroup: (r) => html`<b>${r.name}</b>` }));
  check(count(grouped, /class="data-table__group"/g) === 2, "DataTable: rowGroup given Html draws one heading only");

  // C-07, X1-05: a checkbox is named by the row (its key without rowLabel); a `$` in the name is text.
  const named = out(DataTable<Row>({ ...base, rows, rowLabel: (r) => r.name }));
  check(
    named.includes('aria-label="Select row Ann $&amp; Co"') &&
      out(DataTable<Row>({ ...base, rows })).includes('aria-label="Select row a1"') &&
      out(DataTable<Row>({ ...base, rows, rowLabel: (r) => r.name, labels: { selectRow: "Zeile {key}" } })).includes(
        'aria-label="Zeile a1"',
      ),
    "DataTable: a row's checkbox is not named by rowLabel, else the key ({row} and {key})",
  );

  // C-18: heading cells say they head a column. A table with no rows has nothing to select.
  const full = out(DataTable<Row>({ ...base, rows, buildSortHref: () => "#", rowActions: () => html`x` }));
  const headCells = full.match(/<th[\s>][^>]*>/g) ?? [];
  check(
    headCells.length === 4 && headCells.every((th) => th.includes('scope="col"')),
    `DataTable: heading cells without scope="col" (${headCells.join(" ")})`,
  );
  const none = out(DataTable<Row>({ ...base, rows: [] }));
  check(
    !none.includes("data-select-all") && none.includes('<th class="data-table__select"></th>'),
    "DataTable: a table with no rows offers select-all",
  );

  // X1-24: attrs reach the element that holds a row's actions, whichever display draws it.
  for (const display of ["strip", "menu", "icons"] as const) {
    const one = out(RowActions({
      id: "ra",
      display,
      items: [{ label: "Open", icon: "folder", href: "#" }],
      attrs: { class: "mine", "data-mine": "1" },
    }));
    check(
      count(one, 'data-mine="1"') === 1 && /class="[^"]*\bmine\b/.test(one),
      `RowActions({ display: "${display}" }): attrs are not applied once`,
    );
  }

  // X1-24, X1-08: attrs on a card's parts merge; a Card keeps its own to itself; every tone is a status.
  const own = { class: "mine", "data-mine": "1" };
  for (
    const [name, part] of [
      ["card__media", CardMedia({ src: "/i.png", alt: "", attrs: own })],
      ["card__header", CardHeader({ title: "T", attrs: own })],
      ["card__footer", CardFooter({ content: "F", attrs: own })],
    ] as const
  ) {
    check(out(part).includes(`class="${name} mine" data-mine="1"`), `${name}: attrs do not merge (${out(part)})`);
  }
  check(
    count(out(Card({ title: "T", footer: "F", attrs: own })), 'data-mine="1"') === 1,
    "Card: its attrs leak into its header",
  );
  check(
    /card--status-accent[\s\S]*badge--accent/.test(out(Card({ title: "T", status: { tone: "accent", label: "New" } }))),
    "Card: status has no accent tone",
  );

  // C-01: a grid's cells are what a filter hides. C-11: the words say which cards.
  const grid = out(CardGrid({
    id: "g",
    bulkAction: "/b",
    selectable: true,
    items: [{ key: "a", label: "A", title: "A" }, { key: "b", label: "B", title: "B" }],
    bulkActions: html`x`,
  }));
  check(
    count(grid, /<li[^>]*class="card-grid__item"[^>]*data-filter-item=""/g) === 2 &&
      grid.includes("Select 2 on this page"),
    `CardGrid: the cells are no filter items, or select-all does not say which (${grid.slice(0, 400)})`,
  );

  // X1-09, C-22: an Explorer row's icon by name; names on icon buttons are data-tip.
  const explorer = out(Explorer({
    id: "e",
    ariaLabel: "Files",
    items: [{ kind: "item", id: "1", label: "x $1", icon: "image" }],
    actions: () => ({ quick: [{ label: "Get", icon: "download", href: "#" }], menu: [{ label: "Open", href: "#" }] }),
  }));
  check(
    /explorer__icon[^>]*><svg/.test(explorer) && !/ title="/.test(explorer) && explorer.includes('data-tip="Get"') &&
      explorer.includes('data-tip="Grid"') && explorer.includes("x $1"),
    "Explorer: a named icon, or a name shown by title instead of data-tip",
  );

  // C-17, X1-06, X1-17: the instructions name every key; `{…}` fills as text; the kit's words.
  check(
    /Home and End/.test(KANBAN_LABELS.instructions) && /Home and End/.test(SORTABLE_LABELS.instructions),
    "Kanban / Sortable: the instructions leave out Home and End",
  );
  check(
    out(SortableHandle({ label: "Ann $& Co" })).includes("Ann $&amp; Co"),
    "SortableHandle: a $ in the label is read as a pattern",
  );
  check(
    out(Pagination({ page: 1, totalPages: 1, total: 0, perPage: 10, buildHref: () => "#" })).includes(
      "Nothing to show.",
    ),
    "Pagination: an empty range is not worded as the kit words nothing",
  );
  check(
    !/role="status"|aria-live/.test(out(CardStack({ id: "s", label: "S", cards: [] }))),
    "CardStack: it still renders a live region of its own",
  );
}

/* ---------------------------------------------------------------------------
 * review round 3, review3D: slice D: display, content, realtime.
 * Owned by one builder. Use what the file already imports, or
 * `await import(…)` inside the block: the import header stays as it is.
 * ------------------------------------------------------------------------- */
{
  const { ActivityHeatmap } = await import("../../components/activity-heatmap/activity-heatmap.ts");
  const { Avatar } = await import("../../components/avatar/avatar.ts");
  const { Calendar } = await import("../../components/calendar/calendar.ts");
  const { Chart } = await import("../../components/chart/chart.ts");
  const { ChatComposer } = await import("../../components/chat/chat.ts");
  const { DiffView, diffLines } = await import("../../components/diff/diff.ts");
  const { Empty } = await import("../../components/empty/empty.ts");
  const { Presence } = await import("../../components/presence/presence.ts");
  const { Spinner } = await import("../../components/progress/progress.ts");
  const { Skeleton, SkeletonCard } = await import("../../components/skeleton/skeleton.ts");
  const { Stat } = await import("../../components/stat/stat.ts");
  const { Timeline } = await import("../../components/timeline/timeline.ts");
  const { UptimeBar } = await import("../../components/uptime-bar/uptime-bar.ts");

  // D-05, D-06: the table reads as the axis does; one class attribute.
  const chart = out(
    Chart({
      id: "c",
      type: "scatter",
      format: "currency:USD",
      xFormat: "percent",
      series: [{ name: "A", data: [{ x: 0.25, y: 1200 }] }],
      attrs: { class: "mine" },
    }),
  );
  check(
    chart.includes("<td>$1,200.00</td>") && chart.includes('<th scope="row">25%</th>'),
    `review3D: a chart's data table ignores format / xFormat (${chart})`,
  );
  check(
    chart.includes('class="chart mine"') && (chart.match(/ class="chart/g) ?? []).length >= 1 &&
      !/class="[^"]*"[^>]*\sclass=/.test(chart),
    "review3D: Chart drops the caller's class",
  );

  // D-10: the sparkline's points, in words.
  const stat = out(
    Stat({ label: "S", value: "3", sparkline: [1, 2, 3], sparklineLabels: ["Mon", "Tue", "Wed"], icon: "users" }),
  );
  check(
    /<ul class="sr-only"[\s\S]*Mon[\s\S]*Tue[\s\S]*Wed[\s\S]*<\/ul>/.test(stat) && stat.includes("<svg"),
    `review3D: a sparkline's labelled points are not in a list (${stat})`,
  );

  // D-11: no status is plain history; pending is said.
  check(!/timeline__item--/.test(out(Timeline({ items: [{ title: "A" }] }))), "review3D: a feed item has a status");
  check(
    out(Timeline({ items: [{ title: "A", status: "pending" }] })).includes("timeline__item--pending"),
    "review3D: a pending item lost its look",
  );

  // D-14: the week starts on Monday unless told.
  const days = [{ date: "2026-10-05", count: 1 }];
  check(
    !out(ActivityHeatmap({ id: "h", title: "T", days })).includes("heatmap--sunday") &&
      out(ActivityHeatmap({ id: "h", title: "T", days, weekStart: "sunday" })).includes("heatmap--sunday"),
    "review3D: ActivityHeatmap weekStart",
  );

  // D-15: one day is not "1 days".
  check(
    out(UptimeBar({ id: "u", title: "API", days: [{ label: "Today" }] })).includes("Uptime over the last day") &&
      out(UptimeBar({ id: "u", title: "API", days: [{ label: "Today" }] })).includes(
        'aria-labelledby="u-title u-name"',
      ),
    "review3D: UptimeBar's name",
  );

  // D-18: what went comes before what came.
  check(
    diffLines("a\nb\nc", "a\nB\nc").map((l) => l.type).join() === "context,remove,add,context",
    "review3D: diffLines puts an addition before the line it replaces",
  );
  check(
    out(DiffView({ lines: diffLines("a", "b") })).includes('<span class="sr-only">1 added</span>'),
    "review3D: the diff's counts have no words",
  );

  // D-19: a server-rendered error belongs to its field.
  const composer = out(ChatComposer({ id: "m", action: "/send", error: "No." }));
  check(
    /<textarea[^>]*aria-invalid="true"[^>]*aria-describedby="m-error"/.test(composer) &&
      composer.includes('id="m-error"'),
    `review3D: the chat composer's error is not tied to its field (${composer})`,
  );

  // D-23: letters are for the eye, the name for the ear; a picture carries its fallback.
  const face = out(Avatar({ initials: "AL", alt: "Ada Lovelace" }));
  check(
    face.includes('<span aria-hidden="true">AL</span><span class="sr-only">Ada Lovelace</span>'),
    `review3D: an avatar's alt is not announced with initials (${face})`,
  );
  check(
    out(Avatar({ src: "/a.png", alt: "Ada", initials: "AL" })).includes("<span data-avatar-fallback hidden>") &&
      !out(Avatar({ src: "/a.png", alt: "Ada" })).includes("data-avatar-fallback") &&
      out(Presence({ id: "p", channel: "p", users: [{ id: "a", name: "Ada", avatar: "/a.png" }] })).includes(
        "<span data-avatar-fallback hidden>",
      ),
    "review3D: the picture's fallback",
  );

  // D-24, D-25: an empty month says so; a table, not a grid.
  const month = out(Calendar({ id: "k", year: 2026, month: 0, events: [] }));
  check(
    month.includes("No events this month.") && month.includes('role="table"') && !/role="grid/.test(month),
    "review3D: Calendar's empty month or its roles",
  );
  check(
    out(Calendar({ id: "k", year: 2026, month: 0, events: [{ id: "e9", date: "2026-01-02", title: "x" }] })).includes(
      'data-event-id="e9"',
    ),
    "review3D: a calendar event's id is not rendered",
  );

  // D-30 and the small ones: attrs reach the root and cannot unmake it.
  const empty = out(Empty({ id: "e", title: "T", attrs: { class: "mine", "data-x": "1" } }));
  check(
    /<div class="empty mine"/.test(empty) && empty.includes('id="e"') && empty.includes('data-x="1"'),
    `review3D: Empty's id / attrs (${empty})`,
  );
  check(
    out(Skeleton({ attrs: { class: "mine" } })).includes('class="skeleton mine skeleton--text"') ||
      /class="skeleton [^"]*mine/.test(out(Skeleton({ attrs: { class: "mine" } }))),
    "review3D: Skeleton's attrs",
  );
  check(out(SkeletonCard({ attrs: { role: "group" } })).includes('role="status"'), "review3D: SkeletonCard's own role");
  check(
    out(Spinner({ size: "lg" })).includes("spinner--lg") && out(Spinner()).includes('aria-label="Loading…"'),
    "review3D: Spinner's size and words",
  );

  // X2-02: the engine's own <style> is unlayered, so the skin must be too.
  const unlayered = (await readTextFile("styles/index.css")).includes('@import "./chart-skin.css";');
  check(unlayered, "review3D: styles/chart-skin.css is not imported outside the layers");
}

/* ---------------------------------------------------------------------------
 * review round 3, review3E: slice E: navigation, structure, layouts.
 * Owned by one builder. Use what the file already imports, or
 * `await import(…)` inside the block: the import header stays as it is.
 * ------------------------------------------------------------------------- */
{
  const { Sidebar } = await import("../../components/sidebar/sidebar.ts");
  const { Menubar } = await import("../../components/menubar/menubar.ts");
  const { Menu } = await import("../../components/menu/menu.ts");
  const { Breadcrumb } = await import("../../components/breadcrumb/breadcrumb.ts");
  const { SplitPane } = await import("../../components/split-pane/split-pane.ts");
  const { ListGroup } = await import("../../components/list-group/list-group.ts");
  const { Tree } = await import("../../components/tree/tree.ts");
  const { TabLinks } = await import("../../components/tabs/tabs.ts");
  const { Command } = await import("../../components/command/command.ts");
  const { ShortcutsDialog } = await import("../../components/shortcuts/shortcuts.ts");
  const { SplitLayout } = await import("../../layouts/split/split.ts");
  const { RailLayout } = await import("../../layouts/rail/rail.ts");
  const { DocsLayout } = await import("../../layouts/docs/docs.ts");
  const { createLayoutTemplate } = await import("../../templates/layout.ts");
  const post = [{ label: "Sign out", post: "/out" }];
  const token = (markup: string, field = "_csrf") => markup.includes(`name="${field}" value="t0k"`);

  // E-02: a sidebar's posting items carry the token, in the main list and in a section.
  const side = out(Sidebar({
    id: "s",
    items: post,
    sections: [{ label: "More", items: post }],
    csrfToken: "t0k",
    csrfField: "_t",
    menuLabels: { submenu: "Under {label}" },
  }));
  check(side.split('name="_t" value="t0k"').length === 3, `Sidebar: csrfToken misses a posting item (${side})`);
  const labelled = out(
    Sidebar({
      id: "s",
      items: [{ label: "A", href: "/a", children: [{ label: "b" }] }],
      menuLabels: { submenu: "Under {label}" },
    }),
  );
  check(labelled.includes('aria-label="Under A"'), `Sidebar: menuLabels do not reach its Menu (${labelled})`);
  const frame = createLayoutTemplate({ sidebarItems: post });
  const render = (csrfToken?: string) =>
    out(
      frame.render(
        { body: html`x` },
        // deno-lint-ignore no-explicit-any
        { requestId: "1", runtimePath: "/r.js", path: "/", asset: (p: string) => p, query: {}, csrfToken } as any,
      ) as Html,
    );
  check(
    token(render("t0k")) && !render().includes("_csrf"),
    "createLayoutTemplate: the sidebar's posts miss the request's token",
  );
  check(
    out(
      createLayoutTemplate({ brand: "A & B" }).render(
        { body: html`x` },
        // deno-lint-ignore no-explicit-any
        { path: "/", query: {} } as any,
      ) as Html,
    ).includes("A &amp; B"),
    "createLayoutTemplate: a text brand is not escaped text",
  );

  // E-14: a split parent that is off goes nowhere; one that is on keeps its shortcut and question.
  const parent = { label: "Files", href: "/files", children: [{ label: "New", href: "/new" }] };
  const off = out(Menu({ id: "m", items: [{ ...parent, disabled: true }] }));
  check(
    !off.includes('href="/files"') && /<a[^>]*role="link"[^>]*aria-disabled="true"/.test(off),
    `Menu: a disabled split parent still links (${off})`,
  );
  const asked = out(Menu({ id: "m", items: [{ ...parent, confirm: "Sure?" }] }));
  check(/<a[^>]*data-confirm="Sure\?"/.test(asked), `Menu: a split parent drops confirm (${asked})`);
  const role = out(Menubar({ id: "b", items: [{ label: "File", children: [parent] }] }));
  check(
    /<ul[^>]*menu__sublist[^>]*>\s*<li[^>]*>\s*<a[^>]*href="\/files"/.test(role),
    `Menu in a menu: a parent's own href is lost (${role})`,
  );
  check(!/id="([^"]+)"[\s\S]*id="\1"/.test(role), `Menu in a menu: an id twice (${role})`);
  // E-18: each menubar panel is named by its button.
  check(
    /id="b-button-0"/.test(role) && /role="menu"[^>]*aria-labelledby="b-button-0"/.test(role),
    `Menubar: a panel is not named by its button (${role})`,
  );

  // E-16, E-17: `ariaLabel` names the landmark; a bare Navbar has a name of its own.
  check(out(Navbar({ id: "n" })).includes('aria-label="Site"'), "Navbar: the nav has no name");
  check(
    out(Navbar({ id: "n", attrs: { "aria-label": "Mine" } })).includes('aria-label="Mine"'),
    "Navbar: attrs cannot name the nav",
  );
  const named: [string, string][] = [
    ["Navbar", out(Navbar({ id: "n", ariaLabel: "Named" }))],
    ["Sidebar", out(Sidebar({ id: "n", items: post, ariaLabel: "Named" }))],
    ["Breadcrumb", out(Breadcrumb({ items: [{ label: "a" }], ariaLabel: "Named" }))],
    ["SplitPane", out(SplitPane({ id: "n", start: html`a`, end: html`b`, ariaLabel: "Named" }))],
  ];
  for (const [name, markup] of named) {
    check(markup.includes('aria-label="Named"'), `${name}: ariaLabel does not name it (${markup})`);
  }

  // E-25: no divider without the script that moves it.
  check(/split-pane__separator js-only/.test(named[3][1]), "SplitPane: a divider without the script");
  // X1-03: a dismissible list's forms use the app's field name.
  const list = out(ListGroup({
    items: [{ label: "a", dismissAction: "/x" }],
    dismissible: true,
    csrfToken: "t0k",
    csrfField: "_t",
  }));
  check(token(list, "_t"), `ListGroup: csrfField is ignored (${list})`);

  // X1-09: an icon slot takes a kit icon's name.
  const iconSlots: [string, string][] = [
    ["Navbar", out(Navbar({ id: "n", links: [{ label: "a", href: "#", icon: "home" }] }))],
    ["Tree", out(Tree({ id: "t", ariaLabel: "t", items: [{ label: "a", icon: "home" }] }))],
    ["TabLinks", out(TabLinks({ items: [{ label: "a", href: "#", icon: "home" }] }))],
    ["RailLayout", out(RailLayout({ items: [{ label: "a", href: "#", icon: "home" }], content: html`x` }))],
    ["DocsLayout", out(DocsLayout({ nav: html`x`, navId: "x", content: html`x`, drawerIcon: "home" }))],
  ];
  for (const [name, markup] of iconSlots) {
    check(
      !/>\s*home\s*</.test(markup) && markup.includes("<svg"),
      `${name}: an icon by name prints its name (${markup})`,
    );
  }

  // E-11, E-27, X1-24: palette rows are no Tab stops, the empty note is rendered, attrs reach the root.
  const palette = out(Command({
    id: "c",
    items: [{ label: "a", href: "#" }],
    attrs: { class: "own", "data-x": "1" },
  }));
  check(
    /class="command own"/.test(palette) && palette.includes('data-x="1"') &&
      /command__empty"[^>]*hidden/.test(palette) && palette.includes("No matches."),
    `Command: attrs, or the empty note (${palette})`,
  );
  const dialog = out(ShortcutsDialog({ attrs: { class: "own", "data-x": "1" } }));
  check(
    /class="[^"]*shortcuts own/.test(dialog) && dialog.includes('data-x="1"'),
    `ShortcutsDialog: attrs do not reach the dialog (${dialog.slice(0, 300)})`,
  );

  // E-06: whichever pane a phone shows is inside the one <main>.
  const split = out(SplitLayout({ pane: html`p`, content: html`c` }));
  check(
    /<main class="layout__body">[\s\S]*id="pane"[\s\S]*id="main-content"[\s\S]*<\/main>/.test(split),
    `SplitLayout: a pane outside <main> (${split})`,
  );

  // The scripts build no markup of their own here, and share one key helper.
  for (const file of ["command", "tree", "tabs", "menubar", "split-pane"]) {
    const source = await readTextFile(`components/${file}/${file}.js`);
    check(!source.includes("createElement("), `${file}.js: builds an element instead of cloning a template`);
    check(source.includes("uiKeys"), `${file}.js: its keys do not go through uiKeys`);
  }
}

/* ---------------------------------------------------------------------------
 * review round 3, review3F: slice F: actions, overlays, feedback.
 * Owned by one builder. Use what the file already imports, or
 * `await import(…)` inside the block: the import header stays as it is.
 * ------------------------------------------------------------------------- */
{
  // review3F
  const load = async (name: string) => await import(`../../components/${name}/${name}.ts`);
  const { Modal, ConfirmModal } = await load("modal");
  const { Alert } = await load("alert");
  const { Banner } = await load("banner");
  const { Toast, ToastRegion, ToastTemplate, UndoToast } = await load("toast");
  const { Popover, PopoverTrigger } = await load("popover");
  const { Dropdown } = await load("dropdown");
  const { ActionSheet } = await load("action-strip");
  const { SwipeRow } = await load("effects");
  const { NotificationBell } = await load("notification-bell");
  const { Fab } = await load("fab");
  const { Icon } = await import("../../shared/icons.ts");
  const { createErrorTemplate } = await import("../../templates/errors.ts");

  // F-19: the × is there without a title, and closable: false takes it away.
  const untitled = out(Modal({ id: "m", ariaLabel: "Plain", body: html`x` }));
  const held = out(Modal({ id: "m", title: "T", body: html`x`, closable: false }));
  check(untitled.includes("modal__close"), `Modal: no × without a title (${untitled})`);
  check(!held.includes("modal__close"), `Modal closable: false still draws the × (${held})`);

  // F-23: danger has its own icon, the same one in all three.
  const danger = out(html`${Icon("xCircle", { size: 17 })}`).match(/<path[^>]*>|<circle[^>]*>/g)!.join("");
  for (
    const [name, markup] of [
      ["Alert", out(Alert({ tone: "danger", body: "x" }))],
      ["Banner", out(Banner({ id: "b", tone: "danger", body: "x" }))],
      ["Toast", out(Toast({ tone: "danger", body: "x" }))],
    ]
  ) {
    check(
      (markup.match(/<path[^>]*>|<circle[^>]*>/g) ?? []).join("").includes(danger),
      `${name}: danger is not drawn with xCircle`,
    );
  }

  // F-20: the triggers say what they open.
  const pop = out(html`${PopoverTrigger({ controls: "p", label: "Open" })}`);
  check(pop.includes('aria-haspopup="dialog"'), `PopoverTrigger: no aria-haspopup (${pop})`);
  check(
    /aria-haspopup="\w+"/.test(out(Dropdown({ id: "d", trigger: "Open", items: [{ label: "A", href: "#" }] }))),
    "Dropdown: no aria-haspopup on its trigger",
  );

  // X1-24: attrs reach the root, and its class joins the component's own.
  for (
    const [name, markup] of [
      ["ActionSheet", out(ActionSheet({ attrs: { class: "mine", "data-x": "1" } }))],
      ["ConfirmModal", out(ConfirmModal({ attrs: { class: "mine", "data-x": "1" } }))],
      ["Popover", out(Popover({ id: "p", content: html`x`, attrs: { class: "mine", "data-x": "1" } }))],
      ["UndoToast", out(UndoToast({ id: "u", attrs: { class: "mine", "data-x": "1" } }))],
      ["ToastRegion", out(ToastRegion({ attrs: { class: "mine", "data-x": "1" } }))],
      ["ToastTemplate", out(ToastTemplate({ id: "t", body: "x", attrs: { class: "mine", "data-x": "1" } }))],
    ]
  ) {
    check(
      /class="[^"]*\bmine\b[^"]*"[^>]*data-x="1"|data-x="1"[^>]*class="[^"]*\bmine\b/.test(markup),
      `${name}: attrs did not reach it (${markup.slice(0, 300)})`,
    );
  }

  // X3-07: one notice template per kind, none when turned off.
  const kinds = [...out(ToastRegion({})).matchAll(/data-toast-notice="(\w+)"/g)].map((m) => m[1]).sort().join();
  check(kinds === "error,info,success,warning", `ToastRegion: notice templates for ${kinds}`);
  check(!out(ToastRegion({ notices: false })).includes("data-toast-notice"), "ToastRegion notices: false renders some");

  // X1-11: a swipe action posts, and may ask first.
  const swipe = out(SwipeRow({
    id: "s",
    item: "Draft",
    content: html`x`,
    actions: { end: [{ label: "Delete", tone: "info", post: "/x", confirm: "Sure?" }] },
  }));
  check(
    swipe.includes('data-action="/x"') && swipe.includes('data-confirm="Sure?"') &&
      swipe.includes("swipe-row__action--info"),
    `SwipeRow: post, confirm and the info tone (${swipe})`,
  );

  // F-25: a "$" in a label is text.
  const bell = out(
    NotificationBell({ id: "n", count: 3, labels: { name: "$& alerts", unread: "$& alerts, {n} unread" } }),
  );
  check(bell.includes("$&amp; alerts, 3 unread"), `NotificationBell: a $ in its label was read as a pattern (${bell})`);

  // X1-20: the error page's link says where it goes, and goes where it is told; its details table has row headers.
  const problem = out(
    createErrorTemplate({ homeHref: "/app" }).render({ status: 422, details: { field: "x" } }, {} as never) as Html,
  );
  check(
    problem.includes('href="/app"') && problem.includes("Go to the home page") && problem.includes('<th scope="row">'),
    `ErrorTemplate: homeHref, its label and the details table's row headers (${problem})`,
  );

  // F minors: a dial with no id gets a usable one from its label.
  const fab = out(Fab({ label: "New item", icon: "plus", actions: [{ label: "A", icon: "plus" }] }));
  check(/id="fab-new-item/.test(fab), `Fab: the fallback id is not made from the label (${fab.slice(0, 400)})`);
}

/* ---------------------------------------------------------------------------
 * review round 3, review3G: slice G: marketing, media, admin demo, sample themes.
 * Owned by one builder. Use what the file already imports, or
 * `await import(…)` inside the block: the import header stays as it is.
 * ------------------------------------------------------------------------- */
{
  // review3G
  const { Carousel } = await import("../../components/carousel/carousel.ts");
  const { LightboxLink } = await import("../../components/lightbox/lightbox.ts");
  const { CountUp } = await import("../../components/reveal/reveal.ts");
  const { LogoCloud } = await import("../../components/logo-cloud/logo-cloud.ts");
  const { FeatureGrid } = await import("../../components/feature-grid/feature-grid.ts");
  const { SiteFooter } = await import("../../components/site-footer/site-footer.ts");
  const { PricingTable } = await import("../../components/pricing/pricing.ts");
  type Plan = import("../../components/pricing/pricing.ts").PricingPlan;

  // CountUp: the decimals a figure has, in one locale from the markup to the last frame.
  const figure = (props: Parameters<typeof CountUp>[0]) => /<span[^>]*>(.*)<\/span>/.exec(out(CountUp(props)))![1];
  const figures: [string, string][] = [
    [figure({ value: 0.42, format: "percent" }), "42%"],
    [figure({ value: 0.045, format: "percent" }), "4.5%"],
    [figure({ value: 0.29, format: "percent" }), "29%"],
    [figure({ value: 4.8 }), "4.8"],
    [figure({ value: 4.85 }), "4.85"],
    [figure({ value: 12840 }), "12,840"],
    [figure({ value: 99.5, format: "currency:USD" }), "$99.50"],
    [figure({ value: 99.5, format: "currency:EUR", locale: "de-DE" }), "99,50\u00a0€"],
    [figure({ value: 98.6, format: { suffix: "%" } }), "98.6%"],
    [figure({ value: 0.42, format: "percent", decimals: 2 }), "42.00%"],
  ];
  for (const [got, want] of figures) check(got === want, `CountUp: "${got}", expected "${want}"`);
  check(
    out(CountUp({ value: 1 })).includes('data-count-locale="en"'),
    "CountUp: it counts in another locale than its markup was written in",
  );

  // LogoCloud headingLevel; an icon by name; what a lightbox link opens; the carousel's track.
  const logos = [{ src: "a.svg", alt: "A", width: 1, height: 1 }];
  check(
    out(LogoCloud({ id: "l", title: "T", headingLevel: 2, logos })).includes(
      '<h2 class="logo-cloud__title" id="l-title">T</h2>',
    ) && out(LogoCloud({ id: "l", title: "T", logos })).includes('<p class="logo-cloud__title" id="l-title">T</p>'),
    "LogoCloud: headingLevel",
  );
  check(
    /feature-grid__icon"[^>]*><svg/.test(out(FeatureGrid({ items: [{ icon: "bell", title: "T", text: "X" }] }))) &&
      /aria-label="Mail"[^>]*><svg/.test(
        out(SiteFooter({ columns: [], social: [{ ariaLabel: "Mail", href: "#", icon: "mail" }] })),
      ),
    "FeatureGrid / SiteFooter: an icon given by its name",
  );
  check(
    out(LightboxLink({ controls: "l", index: 0, href: "#", content: html`x` })).includes('aria-haspopup="dialog"'),
    "LightboxLink: it does not say it opens a dialog",
  );
  check(
    /data-carousel-track role="group" aria-label="Slides" tabindex="0"/.test(
      out(Carousel({ ariaLabel: "C", items: [html`1`] })),
    ),
    "Carousel: the track has no role or name",
  );
  const carousel = await readTextFile("components/carousel/carousel.js");
  check(
    (carousel.match(/^\s*addEventListener\("resize"/gm) ?? []).length === 1,
    "carousel.js: a window resize listener per carousel",
  );

  // A plan needs a price (checked by the compiler: the directive fails if this ever compiles).
  // @ts-expect-error neither `price` nor `amount`
  const free: Plan = { name: "N", features: [], action: html`x` };
  void free;
  check(
    out(PricingTable({ plans: [], toggle: { monthly: "M", yearly: "Y" }, labels: { periodShown: "{period}!" } }))
      .includes('data-label-period-shown="{period}!"'),
    "PricingTable: labels.periodShown",
  );

  // The sample themes: the accent reads on the inverse band and as white text's ground, the lightest text on the sunken one.
  const lum = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const pairs = [["accent-inverse", "surface-inverse"], ["text-subtle", "surface-sunken"], ["accent", "canvas"]];
  /** The `:root` blocks that set colours; a rule for something inside `:root` is not a palette. */
  const palettes = (css: string) =>
    [...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/(:root[^{};]*)\{([^}]*)\}/g)]
      .filter(([, selector, body]) =>
        selector.split(",").every((s) => !/\s/.test(s.trim())) && /--color-[\w-]+:/.test(body)
      )
      .map(([, selector, body]) => ({ dark: selector.includes("data-theme"), body }));
  const base = palettes(await readTextFile("tokens/default.css"));
  for (const theme of ["admin", "console", "ledger", "portal", "sunset"]) {
    const blocks = palettes(await readTextFile(`examples/themes/${theme}.css`));
    check(blocks.length >= 2, `${theme}.css: ${blocks.length} palette block(s) found, expected a light and a dark one`);
    const plain = blocks.find((b) => !b.dark)?.body ?? "";
    for (const [at, block] of blocks.entries()) {
      // What a block leaves out comes from the theme's plain :root (unlayered, so
      // it outranks the base's dark block too), then from the base's own palette.
      const sources = [block.body, plain, base.find((b) => b.dark === block.dark)?.body ?? ""];
      const value = (name: string) => {
        const set = sources.map((body) => new RegExp(`--color-${name}:\\s*([^;]+);`).exec(body)?.[1].trim());
        const first = set.find((v) => v !== undefined);
        return first && /^#[0-9a-f]{6}$/i.test(first) ? first : undefined;
      };
      const compared = pairs.filter(([ink, ground]) => value(ink) && value(ground));
      check(
        compared.length === pairs.length,
        `${theme}.css :root block ${at + 1}: ${compared.length} of ${pairs.length} colour pairs could be compared ` +
          "(write these colours as six-digit hex)",
      );
      for (const [ink, ground] of compared) {
        const [a, b] = [value(ink)!, value(ground)!];
        const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
        const ratio = (hi + 0.05) / (lo + 0.05);
        check(
          ratio >= 4.5,
          `${theme}.css :root block ${at + 1}: --color-${ink} on --color-${ground} is ${ratio.toFixed(2)}:1`,
        );
      }
    }
  }
}

/* ---------------------------------------------------------------------------
 * review round 3, review3Docs: docs and the demo site.
 * Owned by one builder. Use what the file already imports, or
 * `await import(…)` inside the block: the import header stays as it is.
 * ------------------------------------------------------------------------- */
{
  const { mdTable, checkTables, typeRepr } = await import("../../scripts/reference-markdown.ts");
  const { eventDocs, firedNames } = await import("../docs/js-hooks.ts");
  const { withRecipeHtml } = await import("../docs/recipe-html.ts");
  const { readDir } = await import("@tundralibs/compat/file");

  // A union type in a cell keeps its row whole: GitHub splits at a pipe inside a code span too.
  const table = mdTable(["Prop", "Type"], [["tone", '`"a" | "b"`']]);
  check(table.includes('"a" \\| "b"'), "mdTable leaves a pipe unescaped inside a code span");
  let refused = false;
  try {
    checkTables("| a | b |\n| --- | --- |\n| `x | y` | z |", "sample");
  } catch {
    refused = true;
  }
  check(refused, "checkTables accepts a row with more cells than its head");

  // A reference page is the same bytes whether `deno doc` coloured its output or not (NO_COLOR, a terminal, CI).
  const pattern = { kind: "literal", value: { kind: "template" } };
  check(
    typeRepr({ ...pattern, repr: "currency:${string}" }) === "currency:${string}" &&
      typeRepr({ ...pattern, repr: "currency:${\u001b[0m\u001b[36mstring\u001b[0m}" }) === "currency:${string}",
    "typeRepr renders a template literal differently when `deno doc` colours it: the reference drifts on CI",
  );

  // The HTML in the recipes guide is the recipes' own render.
  const guide = await readTextFile("docs/UI-Recipes.md");
  check(
    withRecipeHtml(guide) === guide,
    "docs/UI-Recipes.md: its HTML is not what the recipes render (run `deno task docs`)",
  );

  // Every event a script fires by name is in its header comment, which is where the reference reads it.
  const files: string[] = ["shared/js"].concat(
    (await Array.fromAsync(readDir("components", { includeFiles: false }))).map((d) => `components/${d.name}`),
  );
  const scripts: { path: string; fired: string[]; told: Set<string> }[] = [];
  // What a script sends to another component (`select:refresh`) is told once, by the `@listens` line of the one it is for.
  const heard = new Set<string>();
  for (const dir of files) {
    for await (const entry of readDir(dir, { includeDirs: false, exts: [".js"] })) {
      const path = `${dir}/${entry.name}`;
      const source = await readTextFile(path);
      const docs = eventDocs(source, path);
      docs.filter((e) => e.listens).forEach((e) => heard.add(e.name));
      scripts.push({ path, fired: firedNames(source), told: new Set(docs.map((e) => e.name)) });
    }
  }
  for (const { path, fired, told } of scripts) {
    for (const name of fired) {
      check(told.has(name) || heard.has(name), `${path} fires ${name} but its header has no \`@event ${name}\` line`);
    }
  }

  // The upgrade page and the guides are plain Markdown tables as well.
  for await (const entry of readDir("docs", { includeDirs: false, exts: [".md"] })) {
    try {
      checkTables(await readTextFile(`docs/${entry.name}`), `docs/${entry.name}`);
    } catch (e) {
      check(false, (e as Error).message);
    }
  }

  // Text written with backticks reaches the demo site as <code>, never as a raw backtick.
  if (await pathExists("demo/pages.json")) {
    const { site } = JSON.parse(await readTextFile("demo/pages.json")) as { site: string[] };
    for (const page of site) {
      const markup = (await readTextFile(`demo/${page}`)).replace(
        /<(script|style|pre|textarea|template)\b[\s\S]*?<\/\1>/g,
        "",
      );
      for (
        const m of markup.matchAll(
          /<(?:p|h[1-6]|li)\b[^>]*class="(?:cat-case__label|text-muted|page-header[^"]*)"[^>]*>([^<]*`[^<]*)</g,
        )
      ) {
        check(false, `demo/${page}: a raw backtick in "${m[1]!.trim().slice(0, 80)}"`);
      }
    }
  }
}

/* ---------------------------------------------------------------------------
 * review round 3, review3J: what the second review found in scripts and templates.
 * Owned by one builder. Use what the file already imports, or
 * `await import(…)` inside the block: the import header stays as it is.
 * ------------------------------------------------------------------------- */
{
  // review3J
  const { ChoiceCard } = await import("../../components/choice-card/choice-card.ts");
  const { DateTimePicker } = await import("../../components/datetimepicker/datetimepicker.ts");
  const { Menu } = await import("../../components/menu/menu.ts");

  // DateTimePicker: requiredMessage words the empty field, never the missing time.
  const dtp = out(
    DateTimePicker({ id: "w", name: "w", required: true, requiredMessage: "When?", today: "2026-12-02" }),
  );
  check(
    /<div[^>]*data-datetimepicker=""[^>]*data-msg-required="When\?"/.test(dtp) && dtp.split("When?").length === 2,
    `DateTimePicker: requiredMessage belongs on the root alone, for the missing date (${dtp.slice(0, 400)})`,
  );

  // A disabled url field posts neither part.
  const scheme = (disabled: boolean) =>
    out(Input({ type: "url", id: "u", scheme: "https://", disabled })).match(/<input[^>]*name="u-scheme"[^>]*>/)?.[0] ??
      "";
  check(/ disabled=""/.test(scheme(true)), `Input url: a disabled field still posts its scheme (${scheme(true)})`);
  check(scheme(false) && !/disabled/.test(scheme(false)), `Input url: the scheme does not post (${scheme(false)})`);

  // role="menu": the button of a parent that is also a page keeps the caller's look, name and hooks.
  const parent = out(
    Menu({
      id: "m",
      menu: true,
      items: [{
        label: html`<svg></svg>`,
        href: "/d",
        confirm: "Leave?",
        attrs: { class: "x", "aria-label": "Domains", "data-tour": "d", "data-action": "/d", "data-modal-open": "#a" },
        children: [{ label: "All", href: "/all" }],
      }],
    }),
  );
  const button = parent.match(/<button[^>]*aria-haspopup="menu"[^>]*>/)?.[0] ?? "";
  const link = parent.match(/<a[^>]*href="\/d"[^>]*>/)?.[0] ?? "";
  check(
    /class="[^"]*\bx\b/.test(button) && button.includes('aria-label="Domains"') && button.includes('data-tour="d"'),
    `Menu: a parent with a page drops attrs on its button (${button})`,
  );
  check(
    !/data-(confirm|action|modal-open)/.test(button) && /data-confirm=/.test(link) && link.includes('data-action="/d"'),
    `Menu: what a press does belongs on the page's link, not the button that opens the submenu (${button} ${link})`,
  );
  check(
    /<ul[^>]*role="menu"[^>]*aria-label="Domains"/.test(parent),
    `Menu: the submenu of an item with a drawn label has no name (${parent})`,
  );

  // ChoiceCard: an outside label names a card without an id.
  const card = (id?: string) => out(ChoiceCard({ type: "checkbox", id, name: "n", label: "Pro", labelledBy: "LBL" }));
  check(card().includes('aria-labelledby="LBL"'), `ChoiceCard: labelledBy without an id is dropped (${card()})`);
  check(card("c").includes('aria-labelledby="LBL c-title"'), `ChoiceCard: labelledBy with an id (${card("c")})`);

  // Button: attrs.type stands while the prop is not given, and is written once.
  const typeOf = (markup: Html) => [...out(markup).matchAll(/\stype="([^"]*)"/g)].map((m) => m[1]).join();
  check(typeOf(Button({ label: "A", attrs: { type: "submit" } })) === "submit", "Button: attrs.type is dropped");
  check(
    typeOf(Button({ label: "A", type: "reset", attrs: { type: "submit" } })) === "reset" &&
      typeOf(Button({ label: "A" })) === "button",
    "Button: the type prop wins over attrs.type, and the default is button",
  );

  // The demo: one element per id (a <template>'s copy is not in the page), one type per tag.
  if (await pathExists("demo/pages.json")) {
    const pages = JSON.parse(await readTextFile("demo/pages.json")) as Record<string, string[]>;
    for (const path of Object.values(pages).flat().filter((p) => /(^|\/)components\//.test(p))) {
      let markup = await readTextFile(`demo/${path}`);
      for (let before = ""; before !== markup;) {
        before = markup;
        markup = markup.replace(/<template\b(?:(?!<template\b)[\s\S])*?<\/template>/g, "");
      }
      const ids = [...markup.matchAll(/<[a-z][^<>]*?\sid="([^"]*)"/g)].map((m) => m[1]);
      const twice = [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];
      check(twice.length === 0, `demo/${path}: an id is on the page twice (${twice.join(", ")})`);
      const typed = markup.match(/<(?:button|input)\b[^<>]*\stype="[^<>]*\stype="[^<>]*>/)?.[0];
      check(!typed, `demo/${path}: a tag has two type attributes, the second is ignored (${typed})`);
    }
  }
}

/* ---------------------------------------------------------------------------
 * review round 3, review3S: what the second review found in stylesheets.
 * Owned by one builder. Use what the file already imports, or
 * `await import(…)` inside the block: the import header stays as it is.
 * ------------------------------------------------------------------------- */
{
  // review3S
  // edge-fade writes each side once: 18 rules in the bundle repeated the same gradient.
  const fade = /@define-mixin edge-fade[\s\S]*?\n\}/.exec(await readTextFile("styles/mixins.css"))?.[0] ?? "";
  check((fade.match(/mask-image:/g) ?? []).length === 3, "styles/mixins.css: edge-fade repeats a side's gradient");
  // What subtracts the header from the window reads the room it takes, not the sticky offset (0 when it is static).
  for (const path of ["components/hero/hero.css", "components/error-page/error-page.css"]) {
    const css = await readTextFile(path);
    check(
      !/(?<!--layout-header-room, )var\(--scroll-padding-top\)/.test(css) && css.includes("--layout-header-room"),
      `${path}: subtracts --scroll-padding-top, which is 0 under a static header (use --layout-header-room)`,
    );
  }
}

/* ---------------------------------------------------------------------------
 * decisions round, decidedNames: state hooks, custom properties and script globals: one spelling each.
 * Owned by one builder. Use what the file already imports, or
 * `await import(…)` inside the block: the import header stays as it is.
 * ------------------------------------------------------------------------- */
{
  // decidedNames
  const { readDir } = await import("@tundralibs/compat/file");
  const camel = (name: string) => name.replace(/(^|-)([a-z0-9])/g, (_m, _d, c: string) => c.toUpperCase());
  const theming = "docs/UI-Theming.md, Names you can rely on";
  const folders: string[] = [];
  const files: string[] = [];
  const walk = async (dir: string) => {
    for await (const item of readDir(dir)) {
      if (item.isDirectory) {
        if (dir === "components") folders.push(item.name);
        await walk(`${dir}/${item.name}`);
      } else if (/\.(css|js)$/.test(item.name)) files.push(`${dir}/${item.name}`);
    }
  };
  for (const dir of ["components", "layouts", "styles", "shared/js"]) await walk(dir);
  const text = new Map<string, string>();
  for (const path of files.sort()) {
    // Comments may name what a rule is not; line comments only where one starts a line or follows a space.
    const raw = (await readTextFile(path)).replace(/\/\*[\s\S]*?\*\//g, "");
    text.set(path, path.endsWith(".js") ? raw.replace(/(^|\s)\/\/.*$/gm, "$1") : raw);
  }
  check(folders.length > 100 && files.length > 200, `decidedNames: read ${files.length} files of ${folders.length}`);

  // One hook per state.
  const NOT_A_STATE = new Set([
    "data-datepicker-disabled", // a value: the list of dates that cannot be picked
    "data-datepicker-disabled-days", // a value: the weekdays that cannot be picked
    "data-editor-was-disabled", // bookkeeping: which tools to leave off when the HTML view closes
    "data-show-disabled", // bookkeeping: which controls show-when.js disabled itself
    "data-sortable-disabled", // a setting of sortableAttrs(), which dresses any markup and has no class of its own
  ]);
  const rules: [RegExp, string][] = [
    [/[\w-]*[\w]--open\b(?!-)/g, "an open element is .is-open (.combobox.is-open), not a --open modifier"],
    [/\bis-[a-z]+(?:-[a-z]+)*-dragging\b/g, "a dragged element is .is-dragging beside its component's class"],
    [/\bdata-[a-z]+(?:-[a-z]+)*-dragging\b/g, "a dragged element is .is-dragging, not a data attribute"],
    [/\bdata-open\b(?!-)|\bdataset\.open\b/g, "an open element is .is-open, not data-open"],
    [/\bdata-[a-z]+(?:-[a-z]+)*-disabled\b(?:-[a-z]+)*/g, "disabled is the --disabled modifier, not a data attribute"],
  ];
  for (const [pattern, rule] of rules) {
    const found = [...text].flatMap(([path, css]) =>
      [...css.matchAll(pattern)].filter((m) => !NOT_A_STATE.has(m[0])).map((m) => `${path}: ${m[0]}`)
    );
    check(found.length === 0, `${rule} (${theming}); found ${[...new Set(found)].join(", ")}`);
  }

  // The server renders the same hooks the scripts set.
  const { ColorPicker } = await import("../../components/color-picker/color-picker.ts");
  const { Transfer } = await import("../../components/transfer/transfer.ts");
  const options = [{ value: "a", label: "A" }];
  const hooks: [string, string, string, string][] = [
    [
      "ColorPicker disabled",
      render(ColorPicker({ id: "n-cp", name: "c", disabled: true })),
      render(ColorPicker({ id: "n-cp", name: "c" })),
      "color-picker--disabled",
    ],
    [
      "Transfer disabled",
      render(Transfer({ id: "n-tr", name: "t", options, disabled: true })),
      render(Transfer({ id: "n-tr", name: "t", options })),
      "transfer--disabled",
    ],
    [
      "DatePicker open",
      render(DatePicker({ id: "n-dp", name: "d", year: 2026, month: 12, open: true })),
      render(DatePicker({ id: "n-dp", name: "d", year: 2026, month: 12 })),
      "is-open",
    ],
    [
      "MonthPicker open",
      render(MonthPicker({ id: "n-mp", name: "m", year: 2026, open: true })),
      render(MonthPicker({ id: "n-mp", name: "m", year: 2026 })),
      "is-open",
    ],
    [
      "Combobox open",
      render(Combobox({ id: "n-cb", name: "b", options, open: true })),
      render(Combobox({ id: "n-cb", name: "b", options })),
      "is-open",
    ],
  ];
  for (const [what, on, off, hook] of hooks) {
    const classOf = (markup: string) => (/class="([^"]*)"/.exec(markup)?.[1] ?? "").split(/\s+/);
    check(
      classOf(on).includes(hook) && !classOf(off).includes(hook),
      `${what}: the root's class should hold ${hook} only in that state (${classOf(on)} / ${classOf(off)})`,
    );
  }

  // Custom properties: --<component>-<thing>, words in full.
  for (const file of ["dist/ui.css", "dist/ui.js"]) {
    if (!(await pathExists(file))) continue;
    const old = (await readTextFile(file)).match(
      /--cp-[\w-]*|--[a-z][\w-]*-pad\b(?!-)|--cursor-color\b|--effect-decode-color\b/g,
    );
    check(
      !old,
      `${file}: a custom property is --<component>-<thing> with its words in full, -padding and not -pad (${theming}); found ${
        [
          ...new Set(old ?? []),
        ].join(", ")
      }`,
    );
  }

  // Script globals: ui + the component, or a function it exports; ui + the file for a shared one.
  const GLOBALS = new Set([
    "shared/js/init.js uiFind", // a second, one-line helper of the file every script needs
    "shared/js/form-reset.js uiReset", // named for what it does; the file name says to what
    "shared/js/card-number.js uiCard", // the payment card's number, shared by card-fields and the input mask
  ]);
  const seen = new Set<string>();
  for (const [path, js] of text) {
    if (!path.endsWith(".js")) continue;
    const base = path.split("/").pop()!.slice(0, -3);
    const own = [`ui${camel(base)}`];
    const template = path.replace(/\.js$/, ".ts");
    if (path.startsWith("components/") && await pathExists(template)) {
      for (const m of (await readTextFile(template)).matchAll(/^export function (\w+)/gm)) own.push(`ui${m[1]}`);
    }
    for (const m of js.matchAll(/\b(?:globalThis|window|self)\.(\w+)\s*=(?!=)/g)) {
      const key = `${path} ${m[1]}`;
      seen.add(key);
      check(
        GLOBALS.has(key) || own.includes(m[1]),
        `${path} defines ${m[1]}: a script's global is ${
          own[0]
        }, or ui + a function its template exports (${theming}, Script globals)`,
      );
    }
  }
  const staleGlobals = [...GLOBALS].filter((key) => !seen.has(key));
  check(staleGlobals.length === 0, `the script globals' allowlist names what no longer exists: ${staleGlobals}`);

  // A component's main class is its folder's name.
  const SHORT = new Map([
    // Kept by the owner's decision: apps and themes already use them. The
    // sixth, .kbd, is the keycap in shortcuts, whose own class is .shortcuts.
    ["button", "btn"],
    ["notification-bell", "bell"],
    ["uptime-bar", "uptime"],
    ["activity-heatmap", "heatmap"],
    ["like-button", "like"],
    // Not a component with a root: behaviours on any element, and the swipe row.
    ["effects", "swipe-row"],
  ]);
  const declares = (css: string, name: string) =>
    new RegExp(`\\.${name}(?=__|--|[^\\w-]|$)`).test(css.replace(/\{[^{}]*\}/g, "{}"));
  for (const name of folders.sort()) {
    const css = text.get(`components/${name}/${name}.css`);
    if (css === undefined) continue;
    const want = SHORT.get(name) ?? name;
    check(
      declares(css, want),
      `components/${name}/${name}.css declares no .${want}: a component's main class is its folder's name. Six short names are kept because apps use them; do not add a seventh (${theming})`,
    );
    check(
      want === name || !declares(css, name),
      `components/${name}/${name}.css now declares .${name}: take it off the short-name list in this check`,
    );
  }
  check(
    declares(text.get("components/shortcuts/shortcuts.css") ?? "", "kbd"),
    "shortcuts.css: the keycap's class is .kbd, one of the six short names that stay",
  );
}

/* ---------------------------------------------------------------------------
 * decisions round, decidedTyped: props and events renamed to match their siblings.
 * Owned by one builder. Use what the file already imports, or
 * `await import(…)` inside the block: the import header stays as it is.
 * ------------------------------------------------------------------------- */
{
  // decidedTyped
  const { Hero } = await import("../../components/hero/hero.ts");
  const { Switch, SWITCH_LABELS } = await import("../../components/switch/switch.ts");
  const { Tree } = await import("../../components/tree/tree.ts");
  const { Explorer } = await import("../../components/explorer/explorer.ts");
  const { ListGroup } = await import("../../components/list-group/list-group.ts");
  const { TabLinks, Tabs } = await import("../../components/tabs/tabs.ts");
  const { Command } = await import("../../components/command/command.ts");
  const { Menubar } = await import("../../components/menubar/menubar.ts");
  const { withLabels } = await import("../../shared/labels.ts");
  const text = (h: Html) => out(h).replace(/\s+/g, " ");

  // Hero: `lead`, in the class a theme already styles.
  check(
    text(Hero({ title: "T", lead: "Under it" })).includes('<p class="hero__lead">Under it</p>'),
    "Hero: `lead` is not the paragraph under the title",
  );
  check(
    !text(Hero({ title: "T", text: "Under it" } as never)).includes("Under it"),
    "Hero: the old `text` still works",
  );

  // Explorer: the selection props are DataTable's.
  type Row = { kind: "folder" | "item"; id: string; label: string };
  const rows: Row[] = [{ kind: "folder", id: "f", label: "F" }, { kind: "item", id: "i", label: "I" }];
  const bar = html`<button type="submit" name="op" value="x">X</button>`;
  const base = { id: "ex", ariaLabel: "Things", items: rows };
  const picked = text(Explorer<Row>({
    ...base,
    selectable: true,
    selectName: "things",
    selected: ["i"],
    bulkAction: "/bulk",
    bulkActions: bar,
    selectAll: { total: 40 },
    rowSelectable: (row) => row.kind === "item",
  }));
  const boxes = picked.match(/<input[^>]*data-select-row[^>]*>/g) ?? [];
  check(
    boxes.length === 1 && boxes[0]!.includes('name="things"') && boxes[0]!.includes('value="i"') &&
      /\schecked/.test(boxes[0]!) && picked.includes('action="/bulk"') && picked.includes('value="x">X<') &&
      picked.includes("40"),
    `Explorer: DataTable's selection props do not reach the table (${boxes.join()})`,
  );
  const old = text(Explorer<Row>({ ...base, selection: { action: "/bulk", actions: bar } } as never));
  check(!old.includes("data-select-row") && !old.includes("/bulk"), "Explorer: the old `selection` object still works");

  // Explorer: the phone folder picker draws an icon given by name, as the tree does.
  const named = text(Explorer<Row>({ ...base, tree: { nodes: [{ label: "A", href: "/a", icon: "folder" }] } }));
  check(
    /explorer__pick-icon"><svg/.test(named) && !/explorer__pick-icon">\s*folder/.test(named),
    "Explorer: the phone folder picker prints an icon's name instead of drawing it",
  );

  // Tree: `active` marks the current node, as `selected` did.
  const tree = text(Tree({ id: "t", ariaLabel: "T", items: [{ label: "A", href: "/a", active: true }] }));
  check(
    !tree.includes("tree__item--selected") && tree.includes('aria-selected="true"') &&
      tree.includes('aria-current="page"'),
    `Tree: \`active\` does not mark the node (${tree})`,
  );
  check(
    !text(Tree({ id: "t", ariaLabel: "T", items: [{ label: "A", href: "/a", selected: true }] } as never)).includes(
      'aria-current="page"',
    ),
    "Tree: the old `selected` still works",
  );

  // Sub-items are `children`.
  const kids = [{ label: "Kid", href: "/kid" }];
  const nav = text(Navbar({ links: [{ label: "P", children: kids }] }));
  check(nav.includes("data-navbar-panel") && nav.includes('href="/kid"'), "Navbar: a link's `children` open no panel");
  check(
    !text(Navbar({ links: [{ label: "P", href: "/p", items: kids }] } as never)).includes("/kid"),
    "Navbar: a link's old `items` still work",
  );
  check(
    text(Menubar({ id: "m", items: [{ label: "File", children: kids }] })).includes('href="/kid"'),
    "Menubar: a menu's `children` are not in its panel",
  );

  // A badge is text, a number (0 too) or markup; an empty one draws nothing.
  const own = html`<i>own</i>`;
  const pill = (label: string) => `<span class="badge badge--neutral">${label}</span>`;
  const slots: [string, (badge: string | number | Html) => string][] = [
    ["ListGroup", (badge) => text(ListGroup({ items: [{ label: "A", badge }] }))],
    [
      "ListGroup with actions",
      (badge) => text(ListGroup({ items: [{ label: "A", href: "/a", actions: own, badge }] })),
    ],
    ["Tabs", (badge) => text(Tabs({ items: [{ id: "a", label: "A", content: html`c`, badge }] }))],
    ["TabLinks", (badge) => text(TabLinks({ items: [{ label: "A", href: "/a", badge }] }))],
  ];
  for (const [name, draw] of slots) {
    check(
      draw("New").includes(pill("New")) && draw(0).includes(pill("0")) && draw(12).includes(pill("12")),
      `${name}: a text or number badge is not drawn as a Badge (${draw("New")})`,
    );
    const markup = draw(html`<b>mine</b>`);
    check(
      markup.includes("<b>mine</b>") && !markup.includes('class="badge') && !draw("").includes("badge"),
      `${name}: an Html badge does not go in as it is, or an empty one leaves a box`,
    );
  }

  // Command: the two letters in the icon's place are a `mark`.
  const palette = (item: Record<string, string>) =>
    text(Command({ id: "c", items: [{ label: "INV-1", href: "/1", ...item }] } as never));
  check(
    palette({ mark: "IN" }).includes('<span class="command__item-mark">IN</span>'),
    "Command: `mark` is not drawn",
  );
  check(!palette({ badge: "IN" }).includes("command__item-mark"), "Command: the old `badge` still works");

  // Switch: the state words follow the labels contract.
  const words = (h: Html) => (text(h).match(/switch__state--(?:on|off)">([^<]*)</g) ?? []).map((m) => m.slice(0, -1));
  const shown = (on: string, off: string) => `switch__state--on">${on},switch__state--off">${off}`;
  check(words(Switch({ name: "s", showState: true })).join() === shown("On", "Off"), "Switch: showState, the defaults");
  check(
    words(Switch({ name: "s", showState: true, labels: { on: "Shown" } })).join() === shown("Shown", "Off"),
    "Switch: one label replaced keeps the other's default",
  );
  const SwitchDe = withLabels(Switch, { on: "Ein", off: "Aus" });
  check(
    words(SwitchDe({ name: "s", showState: true })).join() === shown("Ein", "Aus") &&
      words(SwitchDe({ name: "s", showState: true, labels: SWITCH_LABELS })).join() === shown("On", "Off"),
    "Switch: withLabels does not translate the state words, or a call's own labels do not win",
  );
  check(words(SwitchDe({ name: "s", label: "L" })).length === 0, "Switch: `labels` without showState draws words");
}

/* ---------------------------------------------------------------------------
 * decisions round, decidedSite: the demo site: the command palette and the component pages.
 * Owned by one builder. Use what the file already imports, or
 * `await import(…)` inside the block: the import header stays as it is.
 * ------------------------------------------------------------------------- */
{
  // decidedSite
  const { inlineMarkdown, parseReference, propsByFunction, readReference } = await import(
    "../pages/site/reference.ts"
  );
  // A page with several functions, as the generator writes it.
  const page = parseReference([
    "## Functions",
    "### `Row`",
    "```ts",
    "Row(props: BoxProps, at: number): Html",
    "```",
    "One row.",
    "",
    "A second paragraph.",
    "### `Box`",
    "```ts",
    "Box(props: BoxProps): Html",
    "```",
    "### `rowOf`",
    "```ts",
    "rowOf(text: string): BoxProps",
    "```",
    "## Types",
    "### `BoxTone`",
    '- `"a"`',
    "### `Base`",
    "| Prop | Type | Required | Default | Description |",
    "| --- | --- | --- | --- | --- |",
    "| `id` | `string` | yes |  |  |",
    "### `BoxProps`",
    'Extends `Omit<Base, "x">`.',
    "| Prop | Type | Required | Default | Description |",
    "| --- | --- | --- | --- | --- |",
    '| `tone` | `"a" \\| "b"` |  | `"a"` | Its tone, `a \\| b`. |',
    "## Usage",
    "```html",
    "### not a heading",
    "```",
  ].join("\n"));
  check(
    JSON.stringify(page.types.get("BoxProps")) === JSON.stringify({
      name: "BoxProps",
      props: [{
        name: "tone",
        type: '"a" | "b"',
        required: false,
        default: '`"a"`',
        description: "Its tone, `a | b`.",
      }],
      extends: ['Omit<Base, "x">'],
    }),
    `site reference: a props table is read wrong (${JSON.stringify(page.types.get("BoxProps"))})`,
  );
  check(
    page.types.get("BoxTone")?.props.length === 0 && page.types.get("Base")?.props[0]?.required === true &&
      page.functions[0]?.doc === "One row.",
    "site reference: a union, a required prop or a function's first paragraph is read wrong",
  );
  const placed = propsByFunction(page).map((f) =>
    `${f.fn.name}: ${f.tables.map((t) => t.type).join("+") || "-"} / ${f.elsewhere.join("+") || "-"}`
  );
  check(
    placed.join("; ") === "Row: - / BoxProps+Base; Box: BoxProps+Base / -; rowOf: - / -",
    `site reference: a shared type goes under the function it is named after, once (${placed.join("; ")})`,
  );
  // A committed page: Card's functions, each with its own table.
  const card = propsByFunction(await readReference("card"));
  const own = card.filter((f) => f.tables.some((t) => t.type === `${f.fn.name}Props`)).map((f) => f.fn.name);
  check(
    ["CardMedia", "CardHeader", "CardFooter", "Card", "CardEdit"].every((name) => own.includes(name)),
    `site reference: a Card function has no table of its own (${own.join(", ")})`,
  );
  const ratio = card.flatMap((f) => f.tables).find((t) => t.type === "CardMediaProps")?.props;
  check(
    ratio?.[0]?.name === "src" && ratio[0].required && ratio.some((p) => p.type === '"lazy" | "eager"'),
    `site reference: CardMediaProps is read wrong (${JSON.stringify(ratio?.slice(0, 4))})`,
  );
  // A reference without a props table is a page without one, not an error.
  const bare = propsByFunction(parseReference("## Functions\n\n### `f`\n\n```ts\nf(n: number): Html\n```\n"));
  check(
    bare.length === 1 && !bare[0]!.tables.length && !bare[0]!.elsewhere.length,
    "site reference: a function without documented props must have no table",
  );
  const missing = await readReference("no-such-component").then(() => "", (e) => String(e));
  check(missing.includes("components-no-such-component.md"), "site reference: a missing page is not named");
  const prose = out(inlineMarkdown("a `<b>` [`X`](y.md#x) **c** `html\\`d\\`` `", (href) => `/r/${href}`));
  check(
    prose ===
      'a <code>&lt;b&gt;</code> <a href="/r/y.md#x"><code>X</code></a> <strong>c</strong> <code>html`d`</code> `',
    `site reference: inline Markdown is drawn wrong (${prose})`,
  );
}

/* ---------------------------------------------------------------------------
 * decisions round, decidedApp: the example app: CSRF on every post.
 * Owned by one builder. Use what the file already imports, or
 * `await import(…)` inside the block: the import header stays as it is.
 * ------------------------------------------------------------------------- */
{
  // decidedApp
  const { catalogue, catalogueHtml } = await import("../shared/catalogue.ts");
  const { layoutSamples } = await import("../shared/layout-samples.ts");
  type Posted = { tag: string; where: string; token?: string };
  /** Every form in the markup, the ones inside a `<template>` too, with the CSRF field it holds. */
  const formsIn = (markup: string): Posted[] => {
    let where = "";
    const forms: Posted[] = [];
    for (const m of markup.matchAll(/data-case="([^"]*)"|(<form\b[^>]*>)([\s\S]*?)<\/form>/g)) {
      if (m[1] !== undefined) where = m[1];
      else {
        forms.push({
          tag: m[2]!,
          where,
          token: m[3]!.match(/type="hidden" name="_(?:csrf|token)" value="([^"]*)"/)?.[1],
        });
      }
    }
    return forms;
  };
  const posts = (form: Posted) => /\smethod="post"/.test(form.tag);
  const token = "app-token";
  const live = formsIn(
    render(catalogueHtml(catalogue({ ...staticRoutes, csrfToken: token }))) +
      render(layoutSamples(undefined, token).auth),
  );
  check(live.filter(posts).length > 200, `example app: only ${live.filter(posts).length} posting forms were found`);
  for (const form of live.filter((f) => posts(f) && f.token !== token)) {
    check(
      false,
      `example app: a form that posts lacks the CSRF token (pass \`csrfToken: routes.csrfToken\`) in the case "${
        form.where.slice(0, 70)
      }": ${form.tag.slice(0, 120)}`,
    );
  }
  for (const form of live.filter((f) => !posts(f) && f.token !== undefined)) {
    check(false, `example app: a GET form carries the CSRF token into its URL: ${form.tag.slice(0, 120)}`);
  }
  // On the static pages the app's token is absent; a few cases show a made-up one.
  const inert = formsIn(render(catalogueHtml(catalogue())) + render(layoutSamples().auth));
  const samples = new Set(inert.map((f) => f.token).filter((t) => t !== undefined));
  check(
    inert.length === live.length && [...samples].every((t) => ["demo-token", "catalogue-token", "demo"].includes(t)),
    `example app: a static page carries a CSRF token of the app's (${[...samples].join(", ")})`,
  );

  // The guide's example of an app drawing view.notice on a full page.
  const { noticeLayout } = await import("../docs/notices.ts");
  const page = (notice?: { text: string; kind: "success" | "info" | "warning" | "error" }) =>
    render(noticeLayout.render({ body: html`<p>Members</p>` }, { path: "/members", notice } as never));
  const saved = page({ text: "Invitation sent <now>", kind: "success" });
  check(
    saved.includes("alert--success") && saved.includes("Invitation sent &lt;now&gt;") &&
      saved.indexOf("Invitation sent") < saved.indexOf("<p>Members</p>"),
    "docs/UI-Rapid.md Notices: the example does not show the notice above the page",
  );
  check(
    page({ text: "No seat left", kind: "error" }).includes("alert--danger"),
    "docs/UI-Rapid.md Notices: an error notice is not drawn as a danger alert",
  );
  check(!page().includes("alert"), "docs/UI-Rapid.md Notices: a page without a notice draws an empty alert");
  const example = (await readTextFile("examples/docs/notices.ts")).split("\n\nexport const")[1]!;
  check(
    (await readTextFile("docs/UI-Rapid.md")).includes(`export const${example}`),
    "docs/UI-Rapid.md Notices: the block differs from examples/docs/notices.ts",
  );
}

/* ---------------------------------------------------------------------------
 * decisions round, decidedFields: fields and pickers: what the owner decided.
 * Owned by one builder. Use what the file already imports, or
 * `await import(…)` inside the block: the import header stays as it is.
 * ------------------------------------------------------------------------- */
{
  // decidedFields
  const { Input } = await import("../../components/input/input.ts");
  const { TIME_PICKER_LABELS, TimePicker } = await import("../../components/timepicker/timepicker.ts");
  const email = out(
    Input({ type: "email", name: "e", domains: ["a.co", "b.co"], labels: { emailDomainRefused: "L1" } }),
  );
  const countries = [{ code: "+1" }, { code: "+1242" }];
  const tel = out(
    Input({ type: "tel", name: "p", countries, value: "+1242 555 0100", labels: { countryCodeRefused: "L2" } }),
  );
  check(
    email.includes('data-label-email-domain-refused="L1"') && tel.includes('data-label-country-code-refused="L2"'),
    "Input: a split field does not carry the words for a domain or a country code that is not offered",
  );
  check(
    tel.includes('value="555 0100"') && /<option value="\+1242"[^>]* selected/.test(tel),
    "Input: a number whose code starts with a shorter offered code is split at the shorter one",
  );
  const script = await readTextFile("components/timepicker/timepicker.js");
  const time = out(TimePicker({ id: "t", name: "t", messages: { impossible: "L3" } }));
  check(
    script.includes(`"${TIME_PICKER_LABELS.impossible}"`) && time.includes('data-msg-impossible="L3"'),
    "TimePicker: the words for an impossible time differ between script and labels, or a field cannot set its own",
  );
}

/* ---------------------------------------------------------------------------
 * decisions round, decidedData: tables, the explorer, kanban and sortable: what the owner decided.
 * Owned by one builder. Use what the file already imports, or
 * `await import(…)` inside the block: the import header stays as it is.
 * ------------------------------------------------------------------------- */
{
  // decidedData
  const { DataTable } = await import("../../components/data-table/data-table.ts");
  const { Kanban, kanbanMove } = await import("../../components/kanban/kanban.ts");
  const { SortableHandle, SortableList } = await import("../../components/sortable/sortable.ts");
  const tight = (markup: Html) => out(markup).replace(/\s+/g, " ").replace(/> </g, "><");

  // 1: moving without a drag is on by default, and can be turned off.
  const board = {
    id: "b",
    columns: [{ id: "x", title: "X", cards: [{ id: "1", title: "One" }, { id: "2", title: "Two" }] }, {
      id: "y",
      title: "Y",
      cards: [],
    }],
  };
  const client = tight(Kanban(board));
  check(
    count(client, "data-kanban-move=") === 2 && client.includes('<span class="sr-only">Move One</span>') &&
      !client.includes("<form") && client.includes('type="button" data-kanban-to="y"'),
    "decisions 1: a client-only board has no Move menu of plain buttons on its cards",
  );
  check(
    !tight(Kanban({ ...board, moveMenu: false })).includes("kanban__move") &&
      tight(Kanban({ ...board, moveMenu: false, action: "/m" })).includes("kanban__move--no-script"),
    "decisions 1: moveMenu: false leaves a menu on a client-only board, or takes a posting board's no-script one",
  );
  check(
    JSON.stringify(kanbanMove({ card: "1", from: "x", index: "0" })) ===
        '{"card":"1","column":"x","from":"x","index":0}' &&
      JSON.stringify(kanbanMove({ card: "1", from: "x", index: "end" })) === '{"card":"1","column":"x","from":"x"}' &&
      kanbanMove({ card: "1", from: "x" }) === undefined,
    "decisions 1: kanbanMove reads a no-script move to the top or bottom wrongly",
  );
  const items = [{ id: "a", label: "A" }, { id: "b", label: "B" }];
  const list = tight(SortableList({ id: "s", items }));
  check(
    count(list, "data-sortable-move=") === 4 && count(list, "js-only") >= 4 &&
      /aria-label="Move A up" data-sortable-move="up" disabled=""/.test(list) &&
      /aria-label="Move B down" data-sortable-move="down" disabled=""/.test(list) &&
      !tight(SortableList({ id: "s", items, moveButtons: false })).includes("data-sortable-move") &&
      count(tight(SortableHandle({ label: "A" })), "data-sortable-move=") === 2 &&
      !tight(SortableHandle({ label: "A", moveButtons: false })).includes("data-sortable-move"),
    `decisions 1: the Move up / Move down buttons of a sortable item (${list.slice(0, 900)})`,
  );

  // 2: "Sort by" exists only with cards, a sortable column and rows.
  type R = { id: string; name: string; size: number };
  const table = (href: (key: string, dir: string) => string, more: Record<string, unknown> = {}) =>
    tight(DataTable<R>({
      id: "t",
      responsive: "cards",
      columns: [{ key: "name", label: "Name", sortable: true, rowHeader: true }, {
        key: "size",
        label: "Size",
        sortable: true,
      }, { key: "id", label: "Id" }],
      rows: [{ id: "1", name: "One", size: 1 }],
      rowKey: (r) => r.id,
      sort: { key: "size", dir: "desc" },
      buildSortHref: href,
      ...more,
    }));
  const apart = table((k, d) => `/f?q=a%26b&sort=${k}&dir=${d}`);
  check(
    !table((k, d) => `?s=${k}${d}`, { responsive: "scroll" }).includes("sort-by") &&
      !table((k, d) => `?s=${k}${d}`, { rows: [] }).includes("sort-by") &&
      !table((k, d) => `?s=${k}${d}`, { buildSortHref: undefined }).includes("sort-by"),
    "decisions 2: a table whose header always shows, or with nothing to sort, renders a Sort by",
  );

  // 20g: a row header is one column's cells, and no other.
  check(
    count(apart, '<th scope="row" class="data-table__row-header') === 1 && count(apart, "<td") === 2,
    "decisions 20g: rowHeader does not render exactly its own column as th scope=row",
  );
}

/* ---------------------------------------------------------------------------
 * decisions round, decidedEditor: the editor, chat and forms: what the owner decided.
 * Owned by one builder. Use what the file already imports, or
 * `await import(…)` inside the block: the import header stays as it is.
 * ------------------------------------------------------------------------- */
{
  // decidedEditor
  const { ChatComposer: Composer } = await import("../../components/chat/chat.ts");
  const { Editor } = await import("../../components/editor/editor.ts");
  // Only the kit's own keys reminder goes on a touch screen; an app's hint stays.
  check(
    out(Composer({ id: "c" })).includes("chat__hint--keys") &&
      !out(Composer({ id: "c", hint: "Replies in a day" })).includes("chat__hint--keys"),
    "ChatComposer: the hook of the keys reminder",
  );
  // The way out of a table is said on the surface, and the HTML view's textarea keeps the field's description.
  const rich = out(Editor({ id: "e", name: "e", mode: "html", sourceView: true, describedBy: "e-help" }));
  check(
    /<div[^>]*data-editor-surface[^>]*aria-describedby="e-help e-keys"/.test(rich) &&
      /<textarea[^>]*aria-describedby="e-help"/.test(rich) &&
      /id="e-keys" hidden>[^<]*Press Escape, then Tab/.test(rich),
    "Editor: the surface's keyboard help, or the HTML view's description",
  );
}

/* ---------------------------------------------------------------------------
 * decisions round, decidedOverlays: dialogs, tips, menus and banners: what the owner decided.
 * Owned by one builder. Use what the file already imports, or
 * `await import(…)` inside the block: the import header stays as it is.
 * ------------------------------------------------------------------------- */
{
  // decidedOverlays
}

/* ---------------------------------------------------------------------------
 * decisions round, decidedNav: navigation, density and display: what the owner decided.
 * Owned by one builder. Use what the file already imports, or
 * `await import(…)` inside the block: the import header stays as it is.
 * ------------------------------------------------------------------------- */
{
  // decidedNav
  const { Tree } = await import("../../components/tree/tree.ts");
  const { LogoCloud } = await import("../../components/logo-cloud/logo-cloud.ts");
  const { Carousel } = await import("../../components/carousel/carousel.ts");
  const { shortcutAttrs, ShortcutKeys } = await import("../../components/shortcuts/shortcuts.ts");
  const out = (markup: Html) => render(markup).replace(/\s+/g, " ").trim();
  const css = await readTextFile("dist/ui.css");

  // 11: a row's padding carries its control height, and nothing of it at the base height.
  for (
    const [selector, size, pad] of [
      [".combobox__option", "md", "--space-2"],
      [".command__item", "md", "--space-2"],
      [".tabs__tab", "md", "--space-2"],
      [".navbar__link", "md", "--space-2"],
      [".navbar__sublink", "md", "--space-2"],
      [".list-group__item", "md", "--space-3"],
      [".list-group--sm .list-group__item", "sm", "--space-2"],
      [".list-group--lg .list-group__item", "lg", "--space-3"],
      [".tree__link", "sm", "--space-1"],
      [".menu__list--lg .menu__link", "lg", "--space-2"],
    ]
  ) {
    const rule =
      `padding-block:calc(var(${pad}) + (var(--control-height-${size}) - var(--control-height-${size}-base)) / 2)`;
    const at = css.replaceAll("}", "}\n").split("\n").some((r) => {
      // Alone, or one member of a list (the 8px rows are one rule in styles/shared.css).
      const list = r.slice(0, r.indexOf("{")).split(",");
      return list.includes(selector) && r.includes(rule);
    });
    check(at, `density: ${selector} does not follow --control-height-${size}`);
  }

  // 20i: `mod` is one neutral form in the markup, without a plus sign.
  const keys = out(ShortcutKeys({ keys: "mod+K" }));
  check(
    keys ===
      '<span class="kbd shortcut-keys"><kbd class="kbd__key" data-shortcut-mod>Ctrl</kbd> <kbd class="kbd__key">K</kbd></span>',
    `ShortcutKeys: mod+K does not read "Ctrl K" on the server (${keys})`,
  );
  const mod = shortcutAttrs({ keys: "mod+K", label: "Open", activate: true });
  check(
    mod["data-shortcut"] === "mod+K" && mod["aria-keyshortcuts"] === "Control+K",
    `shortcutAttrs: mod (${JSON.stringify(mod)})`,
  );

  // 20k: a disabled node: no link, no Tab stop; a usable child of one says so for itself.
  const tree = out(Tree({
    id: "t",
    ariaLabel: "T",
    items: [
      { label: "A", href: "/a", disabled: true, active: true },
      { label: "B", disabled: true, expanded: true, children: [{ label: "C", href: "/c" }] },
      { label: "D" },
    ],
  }));
  const li = (id: string) => tree.match(new RegExp(`<li[^>]*id="${id}"[^>]*>`))?.[0] ?? "";
  check(
    !tree.includes('href="/a"') && li("t-0").includes('aria-disabled="true"') && li("t-0").includes('tabindex="-1"') &&
      li("t-0").includes("tree__item--disabled"),
    `Tree: a disabled node is still a link or a Tab stop (${li("t-0")})`,
  );
  check(
    /data-tree-toggle disabled/.test(tree) && li("t-1-0").includes('aria-disabled="false"') &&
      tree.includes('href="/c"') && !li("t-2").includes("aria-disabled"),
    `Tree: the branch of a disabled node (${tree})`,
  );

  // 20n: the very same button in both.
  const button = (markup: string) =>
    (markup.match(/<button[^>]*data-pause.*?<\/button>/)?.[0] ?? "none").replace(/aria-label="[^"]*"/, "")
      .replace(/ (carousel__rotate|logo-cloud__pause)"/, '"');
  const slides = button(out(Carousel({ ariaLabel: "C", autoplay: 3000, items: [html`1`, html`2`] })));
  const logos = button(out(LogoCloud({ marquee: true, logos: [{ src: "a.svg", alt: "A", width: 1, height: 1 }] })));
  check(
    slides === logos && slides.includes('aria-pressed="false"'),
    `the Carousel and the LogoCloud do not share one pause button (${slides} / ${logos})`,
  );
}

/* ---------------------------------------------------------------------------
 * decisions round, decidedTouch: touch sizes of packed controls.
 * Owned by one builder. Use what the file already imports, or
 * `await import(…)` inside the block: the import header stays as it is.
 * ------------------------------------------------------------------------- */
{
  // decidedTouch
  const css = await readTextFile("dist/ui.css");
  // The bundle without its touch blocks: a rule that is for a finger only may not be left in it.
  let mouse = "";
  for (let at = 0; at < css.length;) {
    const next = css.indexOf("@media", at);
    mouse += css.slice(at, next < 0 ? undefined : next);
    if (next < 0) break;
    const open = css.indexOf("{", next);
    if (
      !css.slice(next + 6, open).split(",").every((query) => /pointer: ?coarse/.test(query) && !/not all/.test(query))
    ) {
      mouse += css.slice(next, open + 1);
      at = open + 1;
      continue;
    }
    at = open + 1;
    for (let depth = 1; depth; at++) depth += css[at] === "{" ? 1 : css[at] === "}" ? -1 : 0;
  }
  for (
    const name of ["--press-room-block", "--press-room-inline", "--rating-star-size", "--field-part-height"]
  ) {
    check(css.includes(name), `decidedTouch: the bundle has no ${name}`);
    check(
      !mouse.includes(name),
      `decidedTouch: ${name} is used outside @media (pointer: coarse): a mouse layout changes`,
    );
  }
  // One definition: the area is the press-area mixin, listed in styles/shared.css.
  const shared = await readTextFile("styles/shared.css");
  check(
    (shared.match(/@mixin press-area/g) ?? []).length === 2,
    "decidedTouch: styles/shared.css draws a press area in two lists (small buttons; icon buttons)",
  );
  for (const small of [".btn--sm", ".btn-group--sm > .btn", ".toggle--sm", ".datepicker--sm .datepicker__trigger"]) {
    check(
      new RegExp(`:where\\([^{]*${small.replace(/[.>]/g, "\\$&")}[,)][^{]*\\{\\s*@mixin press-area`).test(shared),
      `decidedTouch: ${small} is not in the small controls' press-area list of styles/shared.css`,
    );
  }
}

/* ---------------------------------------------------------------------------
 * decisions round, decidedClosedField: one closed-field design for every picker.
 * Owned by one builder. Use what the file already imports, or
 * `await import(…)` inside the block: the import header stays as it is.
 * ------------------------------------------------------------------------- */
{
  // decidedClosedField
  const { ColorPicker } = await import("../../components/color-picker/color-picker.ts");
  const { Combobox, COMBOBOX_LABELS } = await import("../../components/combobox/combobox.ts");
  const colour = (props: Omit<Parameters<typeof ColorPicker>[0], "id">) => out(ColorPicker({ id: "k", ...props }));
  const error = (markup: string) =>
    markup.match(/<p class="color-picker__error" id="k-field-error"[^>]*hidden>([^<]*)<\/p>/)?.[1].trim();

  // clearable: empty without a value, a × that hides with nothing to clear; off by default and inline.
  const empty = colour({ clearable: true });
  check(
    empty.includes("Pick a colour") && /data-color=""/.test(empty) &&
      /aria-label="Clear colour" data-color-picker-clear=""[^>]*hidden/.test(empty),
    `ColorPicker clearable: starts empty, its × hidden (${empty.slice(0, 900)})`,
  );
  for (const props of [{}, { required: true }, { clearable: true, inline: true }]) {
    const markup = colour(props);
    check(
      !markup.includes("data-color-picker-clear") && markup.includes('data-color="#3b82f6"'),
      `ColorPicker ${JSON.stringify(props)}: no × and a colour to start with`,
    );
  }
  check(
    colour({ compact: true }).includes("color-picker--compact") && !colour({}).includes("color-picker--compact"),
    "ColorPicker compact: its class, only when asked",
  );

  // The message for text that is no colour: with the formats, in the page's words, on what is seen.
  check(
    error(colour({})) === "This is not a colour. Use #rgb, #rgba, #rrggbb, #rrggbbaa, rgb(), hsl().",
    `ColorPicker: the message names the formats (${error(colour({}))})`,
  );
  check(
    error(colour({ labels: { invalid: "Formats: {formats}" } }))?.startsWith("Formats: #rgb, "),
    "ColorPicker labels.invalid: {formats} is filled in",
  );
  check(
    colour({}).includes('data-validate-proxy="#k"') &&
      colour({ inline: true }).includes('data-validate-proxy="#k-field"'),
    "ColorPicker: the hidden native input is reported on the trigger, inline on the text field",
  );

  // Combobox clearable: a single field only.
  const options = [{ value: "a", label: "Alpha" }];
  const box = (props: Record<string, unknown>) => out(Combobox({ id: "k", name: "k", options, ...props }));
  check(
    box({ clearable: true, value: "a" }).includes(`class="combobox__clear" aria-label="${COMBOBOX_LABELS.clear}"`) &&
      !box({ value: "a" }).includes("combobox__clear") &&
      !box({ clearable: true, multi: true, value: ["a"] }).includes("combobox__clear"),
    "Combobox clearable: a named × in a single field, none by default or in a multi one",
  );
}

/* ---------------------------------------------------------------------------
 * decisions round, decidedDateField: the typeable date field.
 * Owned by one builder. Use what the file already imports, or
 * `await import(…)` inside the block: the import header stays as it is.
 * ------------------------------------------------------------------------- */
{
  // decidedDateField
  const { withLabels } = await import("../../shared/labels.ts");
  const { DATE_PICKER_LABELS } = await import("../../components/datepicker/datepicker.ts");
  const { DateTimePicker: Both } = await import("../../components/datetimepicker/datetimepicker.ts");
  const today = "2026-09-14";
  /** The parts in order, and what stands between them: "day/month/year". */
  const shape = (markup: string) =>
    [...live(markup).matchAll(/data-datepicker-part="(\w+)"|class="datepicker__sep" aria-hidden="true"\s*>([^<]*)</g)]
      .map((m) => m[1] ?? m[2]).join("");
  const written = (format: string, extra = {}) =>
    shape(
      out(DatePicker({ id: "d", name: "d", today, value: "2026-12-25", format: format as "dd/mm/yyyy", ...extra })),
    );

  for (
    const [format, want] of [
      ["dd/mm/yyyy", "day/month/year"],
      ["mm-dd-yyyy", "month-day-year"],
      ["yyyy.mm.dd", "year.month.day"],
      ["dd mm yyyy", "day\u00a0month\u00a0year"],
      // (What is no format throws: decidedReview.)
    ]
  ) check(written(format) === want, `DatePicker: format "${format}" is drawn as "${written(format)}"`);

  // The default travels through the labels: once for an app, a field's own wins, and Input and DateTimePicker carry it.
  const Us = withLabels(DatePicker, { format: "mm/dd/yyyy" });
  const orders = [
    shape(out(DatePicker({ id: "d", name: "d", today }))),
    shape(out(Us({ id: "d", name: "d", today }))),
    shape(out(Us({ id: "d", name: "d", today, format: "yyyy-mm-dd" }))),
    shape(out(Input({ type: "date", name: "d", pickerLabels: { format: "mm/dd/yyyy" } }))),
    shape(out(Input({ type: "date", name: "d", format: "yyyy-mm-dd" }))),
    shape(out(Both({ id: "d", name: "d", today, format: "mm/dd/yyyy" }))),
  ];
  check(
    orders.join() ===
      "day/month/year,month/day/year,year-month-day,month/day/year,year-month-day,month/day/year",
    `DatePicker: where a format comes from (${orders.join(" | ")})`,
  );
  check(DATE_PICKER_LABELS.format === "dd/mm/yyyy", "DatePicker: the default format is not dd/mm/yyyy");

  // What posts does not follow the format, and no part has a name of its own.
  const posts = out(
    DatePicker({ id: "d", name: "due", today, value: "2026-12-25", format: "mm/dd/yyyy", range: true }),
  );
  const named = [...posts.matchAll(/<input[^>]*\sname="([^"]+)"[^>]*\svalue="([^"]*)"/g)].map((m) => `${m[1]}=${m[2]}`);
  check(named.join() === "due=2026-12-25,due_end=", `DatePicker: a typed range posts ${named.join()}`);

  // No calendar: no button, no panel; the date still has its rules.
  const born = out(Input({ type: "date", name: "born", id: "born", calendar: false, max: "2026-09-14" }));
  check(
    !/datepicker__toggle|datepicker__panel|<template/.test(born) && shape(born) === "day/month/year" &&
      born.includes('data-datepicker-max="2026-09-14"'),
    "DatePicker: calendar: false leaves the calendar or its button, or drops the field",
  );

  // Weeks and a server-mode calendar are picked, not typed.
  for (
    const [what, markup] of [
      ["week", out(DatePicker({ id: "d", name: "d", today, week: true }))],
      ["server mode", out(DatePicker({ id: "d", name: "d", today, buildDayHref: (d) => `?d=${d}` }))],
    ]
  ) {
    check(
      shape(markup) === "" && markup.includes("datepicker__trigger") && !markup.includes("data-datepicker-typed"),
      `DatePicker: ${what} should stay pick-only`,
    );
  }

  // A screen reader hears the field, (a range) which date, and the part.
  const range = out(DatePicker({ id: "d", name: "d", today, range: true, labelledBy: "lab" }));
  check(
    range.includes('aria-labelledby="lab d-end-group d-end-year"') &&
      /id="d-end-group" role="group" aria-label="End date"/.test(range) &&
      /<input[^>]*id="d-day"[^>]*inputmode="numeric"[^>]*role="spinbutton"[^>]*aria-label="Day"/.test(range),
    `DatePicker: the parts' names (${range.slice(0, 1500)})`,
  );
  const wordy = out(DatePicker({
    id: "d",
    name: "d",
    today,
    required: true,
    requiredMessage: "When?",
    messages: { impossible: "No such day.", unavailable: "Closed." },
  }));
  check(
    wordy.includes('data-msg-required="When?"') && wordy.includes('data-msg-impossible="No such day."') &&
      wordy.includes('data-msg-unavailable="Closed."'),
    "DatePicker: messages do not travel to the script",
  );

  // The mask it replaces is gone.
  const inputSources = await Promise.all(["ts", "js"].map((ext) => readTextFile(`components/input/input.${ext}`)));
  check(!/maskDate|mask-order|mask: "date"/.test(inputSources.join()), 'Input: mask "date" is still there');
}

/* ---------------------------------------------------------------------------
 * Decisions round (2026-12-25), decidedFollowUps.
 * Owned by one builder. Use what the file already imports, or
 * `await import(…)` inside the block: the import header stays as it is.
 * ------------------------------------------------------------------------- */
{
  // decidedFollowUps
  const { Input } = await import("../../components/input/input.ts");
  const { DatePicker } = await import("../../components/datepicker/datepicker.ts");
  const { DataTable } = await import("../../components/data-table/data-table.ts");
  const { emailFrom, telFrom } = await import("../../shared/compose.ts");

  // 1: a stored value that is not offered shows whole; what is offered splits, whatever its case.
  const domains = ["acme.com", "acme.io"];
  const countries = [{ code: "+1" }, { code: "+44" }];
  const mail = (value: string, more: Record<string, unknown> = {}) =>
    out(Input({ type: "email", id: "m", name: "m", domains, value, ...more }));
  const tel = (value: string, more: Record<string, unknown> = {}) =>
    out(Input({ type: "tel", id: "t", name: "t", countries, value, ...more }));
  check(
    mail("ada@other.example").includes('value="ada@other.example"') &&
      mail("ada@other.example", { domains: ["acme.com"] }).includes('value="ada@other.example"') &&
      mail("ada@other.example", { invalid: true }).includes('aria-invalid="true"') &&
      mail("Ada@ACME.io").includes('value="Ada"') &&
      /<option value="acme.io"[^>]* selected/.test(mail("Ada@ACME.io")) &&
      tel("+33 1 23 45 67 89").includes('value="+33 1 23 45 67 89"'),
    "follow-ups 1: a stored address or number that is not offered is cut, or an offered one is not split",
  );
  check(
    !mail("ada@other.example", { readonly: true }).includes("acme.com") &&
      !tel("+33 1 23 45 67 89", { readonly: true }).includes("+1") &&
      mail("ada@acme.io", { readonly: true }).includes("acme.io"),
    "follow-ups 1: a read-only field shows a domain or a code that is not its value's",
  );
  check(
    emailFrom({ m: "ada@other.example", "m-domain": "acme.com" }, "m") === "ada@other.example" &&
      telFrom({ t: "+33 1 23 45 67 89", "t-country": "+1" }, "t") === "+33 1 23 45 67 89",
    "follow-ups 1: emailFrom or telFrom joins a whole value to the select's part",
  );

  // 4: sort URLs of any shape are links without the script; no form stands in.
  const sorted = out(DataTable<{ id: string }>({
    id: "t",
    responsive: "cards",
    columns: [{ key: "id", label: "Id", sortable: true }],
    rows: [{ id: "1" }],
    rowKey: (r) => r.id,
    sort: { key: "id", dir: "desc" },
    buildSortHref: (key, dir) => `/sort/${key}/${dir}`,
  }));
  const fold = /<details[\s\S]*?<\/details>/.exec(sorted)?.[0] ?? "";
  check(
    fold.includes('href="/sort/id/asc"') && /href="\/sort\/id\/desc" aria-current="true"/.test(fold) &&
      fold.split("aria-current").length === 2 && !sorted.includes("<form"),
    `follow-ups 4: the no-script Sort by of a table whose sort is in the path (${fold})`,
  );

  // The table, or an Explorer, inside a caller's form: no form of its own closes that one early.
  const { Form } = await import("../../components/form/form.ts");
  const { Explorer } = await import("../../components/explorer/explorer.ts");
  const sort = { key: "id", dir: "asc" as const };
  const buildSortHref = (key: string, dir: string) => `?sort=${key}&dir=${dir}`;
  for (
    const [what, table] of [
      [
        "DataTable",
        DataTable<{ id: string }>({
          id: "t",
          responsive: "cards",
          columns: [{ key: "id", label: "Id", sortable: true }],
          rows: [{ id: "1" }],
          rowKey: (r) => r.id,
          sort,
          buildSortHref,
        }),
      ],
      [
        "Explorer",
        Explorer({
          id: "x",
          ariaLabel: "Files",
          items: [{ kind: "item", id: "1", label: "One" }],
          columns: [],
          name: { sortable: true },
          sort: { key: "name", dir: "asc" },
          buildSortHref,
        }),
      ],
    ] as const
  ) {
    const outer = out(Form({ content: html`${table}<input name="after"><button type="submit">Save</button>` }));
    check(
      outer.includes("data-table__sort-fold") && nestedForms(outer) === 0,
      `follow-ups 4: a sortable ${what} inside a form renders a form in it, or no Sort by`,
    );
  }

  // 7: Input hands clearable to its pickers, and only when asked.
  for (const type of ["date", "week", "month", "time"]) {
    const has = (clearable?: boolean) =>
      /data-(?:date|month|time)picker-clear[\s>=]/.test(out(Input({ type, id: "c", name: "c", clearable })));
    check(has(true) && !has(), `follow-ups 7: Input type ${type} does not hand clearable to its picker`);
  }

  // 8: a birth date says what its parts are; every other date stays off.
  const tokens = (markup: string) => [...markup.matchAll(/autocomplete="([^"]*)"/g)].map((m) => m[1]).join();
  const born = out(Input({ type: "date", id: "b", name: "b", autocomplete: "bday" }));
  const plain = (more: Record<string, unknown>) => tokens(out(DatePicker({ id: "b", name: "b", ...more })));
  check(
    tokens(born) === "bday-day,bday-month,bday-year,bday" && plain({}) === "off,off,off" &&
      plain({ autocomplete: "bday", range: true }) === "off,off,off,off,off,off" &&
      tokens(out(Input({ type: "date", id: "b", name: "b", autocomplete: "name" }))) === "off,off,off",
    `follow-ups 8: the autocomplete of a birth date (${tokens(born)})`,
  );
}

/* ---------------------------------------------------------------------------
 * Decisions round (2026-12-25), decidedHover.
 * Owned by one builder. Use what the file already imports, or
 * `await import(…)` inside the block: the import header stays as it is.
 * ------------------------------------------------------------------------- */
{
  // decidedHover
  const { readDir } = await import("@tundralibs/compat/file");
  const sheets: string[] = [];
  const collect = async (dir: string): Promise<void> => {
    for await (const file of readDir(dir, { includeDirs: false, exts: [".css"] })) sheets.push(`${dir}/${file.name}`);
    for await (const sub of readDir(dir, { includeFiles: false })) await collect(`${dir}/${sub.name}`);
  };
  for (const dir of ["components", "layouts", "styles", "tokens", "examples/themes"]) await collect(dir);

  // A hover ground that may name the sunken surface itself: the file, what its selector holds, why.
  const SUNKEN_HOVER: [string, string, string][] = [
    [
      "styles/shared.css",
      ".data-table__bulk .btn:hover",
      "an ink bar's buttons: the light fill a browser without color-mix() gets on the dark bar",
    ],
  ];
  const usedExemptions = new Set<string>();
  /** The one form a hover ground is read in (`@mixin hover-ground`, or spelled out). */
  const READ = "var(--color-hover, var(--color-surface-sunken))";
  for (const path of sheets) {
    const root = postcss.parse(await readTextFile(path));
    root.walkDecls((decl) => {
      if (decl.prop.startsWith("--")) return;
      // Nested rules: the hover may be on any rule around the declaration.
      const chain: string[] = [];
      for (let p = decl.parent as postcss.Container | undefined; p && p.type !== "root"; p = p.parent as never) {
        if (p.type === "rule") chain.unshift((p as postcss.Rule).selector);
      }
      const selector = chain.join(" ").replace(/\s+/g, " ");
      if (!/^background(-color)?$/.test(decl.prop) || !selector.includes(":hover")) return;
      if (decl.value === READ || !/--color-(hover|surface-sunken)/.test(decl.value)) return;
      const exempt = SUNKEN_HOVER.find(([file, part]) => file === path && selector.includes(part));
      if (exempt) usedExemptions.add(exempt[1]);
      else {check(
          false,
          `hover token: ${path} spells its hover ground "${decl.value}" (${selector}); use @mixin hover-ground`,
        );}
    });
    // Unset by default: a value on :root is worked out there, and a region's own sunken surface would no longer count.
    root.walkDecls("--color-hover", (decl) => {
      const rule = decl.parent as postcss.Rule;
      check(
        !/:root|^html|^body/.test(rule.selector ?? ""),
        `hover token: ${path} declares --color-hover on ${rule.selector}; it stays unset by default`,
      );
      check(
        !decl.value.includes("--color-surface-sunken"),
        `hover token: ${path} points --color-hover at the sunken surface on ${rule.selector}, which is what unset means`,
      );
    });
  }
  const readers = count((await readTextFile("dist/ui.css")).replace(/\s+/g, ""), READ.replace(/\s+/g, ""));
  check(readers >= 50, `hover token: only ${readers} rules of the bundle read --color-hover`);
  for (const [file, part] of SUNKEN_HOVER) {
    check(usedExemptions.has(part), `hover token: the exemption for ${part} in ${file} is not needed any more`);
  }

  // The old per-host knob is gone, everywhere it could be set, read or taught.
  const OLD = ["--btn", "ghost-hover-ground"].join("-");
  const guides = ["", "-Forms", "-Data", "-Structure", "-Navigation", "-Actions", "-Feedback", "-Marketing"]
    .map((group) => `docs/UI-Components${group}.md`);
  const places = [...sheets, "docs/UI-Theming.md", ...guides, "dist/ui.css"];
  for (const path of places) {
    check(!(await readTextFile(path)).includes(OLD), `hover token: ${path} still names ${OLD}`);
  }
}

/* ---------------------------------------------------------------------------
 * Decisions round (2026-12-25), decidedOpenPanels.
 * Owned by one builder. Use what the file already imports, or
 * `await import(…)` inside the block: the import header stays as it is.
 * ------------------------------------------------------------------------- */
{
  // decidedOpenPanels
}

/* ---------------------------------------------------------------------------
 * Decisions round (2026-12-25), decidedReview.
 * Owned by one builder. Use what the file already imports, or
 * `await import(…)` inside the block: the import header stays as it is.
 * ------------------------------------------------------------------------- */
{
  // decidedReview
  // RXT: one definition per look, and the leftover names.
  const { readDir } = await import("@tundralibs/compat/file");
  const bare = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, "");
  const sharedCss = bare(await readTextFile("styles/shared.css"));
  const mixinsCss = bare(await readTextFile("styles/mixins.css"));
  // RV-CSS 8: every mixin a stylesheet expands is in mixins.css, or in that same file, so a custom build that
  // imports mixins.css, shared.css and one component compiles.
  const defined = (css: string) => new Set([...css.matchAll(/@define-mixin\s+([\w-]+)/g)].map((m) => m[1]));
  const everywhere = defined(mixinsCss);
  const homeless: string[] = [];
  const everyFile: [string, string][] = [];
  for (const dir of ["components", "layouts"]) {
    for await (const sub of readDir(dir, { includeFiles: false })) {
      for await (const file of readDir(`${dir}/${sub.name}`, { includeDirs: false, exts: [".css", ".ts", ".js"] })) {
        everyFile.push([`${dir}/${sub.name}/${file.name}`, await readTextFile(`${dir}/${sub.name}/${file.name}`)]);
      }
    }
  }
  for await (const file of readDir("shared/js", { includeDirs: false, exts: [".js"] })) {
    everyFile.push([`shared/js/${file.name}`, await readTextFile(`shared/js/${file.name}`)]);
  }
  for (const [path, source] of [...everyFile, ["styles/shared.css", sharedCss]]) {
    if (!path.endsWith(".css")) continue;
    const own = defined(source);
    for (const [, name] of bare(source).matchAll(/@mixin\s+([\w-]+)/g)) {
      if (!everywhere.has(name) && !own.has(name)) homeless.push(`${path} ${name}`);
    }
  }
  check(
    homeless.length === 0,
    `a stylesheet expands a mixin that another component defines, so a custom build without that component does not compile — define it in styles/mixins.css: ${
      homeless.join(", ")
    }`,
  );
  // RV-CSS 10, 11, 12: each of these looks is one rule in shared.css.
  const owners = (pattern: RegExp) =>
    everyFile.filter(([path, css]) => path.endsWith(".css") && pattern.test(bare(css))).map(([path]) => path);
  const rows = owners(/@mixin\s+density-row\s+md,\s*var\(--space-2\)/);
  check(
    rows.length === 0 && /\.tabs__clip-tab\s*\{\s*@mixin density-row md, var\(--space-2\)/.test(sharedCss),
    `the 8px rows that follow the density are one list in styles/shared.css; also written in ${rows.join(", ")}`,
  );
  const frames = owners(/:has\(:focus-visible\)\s*\{\s*@mixin focus-ring var\(--ring-offset-tight\)/);
  check(
    frames.length === 0,
    `the focus frame a wrapper draws is one :has() list in styles/shared.css; also written in: ${frames.join(", ")}`,
  );
  check(
    owners(/\(var\(--field-glyph-size\) - /).length === 0,
    `a typed field's end button is placed in styles/shared.css, from --field-button-size; also in ${
      owners(/\(var\(--field-glyph-size\) - /).join(", ")
    }`,
  );
  // The renames: no template, script or stylesheet says an old name.
  const gone = [
    "color-picker--empty",
    "tree__item--selected",
    "timepicker__segment",
    "data-segment=",
    "[data-segment]",
    "[data-segment='",
    '"data-segment"',
    "hero__text",
    "command__item-badge",
    "is-sorting",
    "(detail.opener)",
    "{ opener:",
  ];
  const left = [...everyFile, ["styles/shared.css", sharedCss]].flatMap(([path, source]) =>
    gone.filter((name) => source.includes(name)).map((name) => `${path} ${name}`)
  );
  check(
    left.length === 0,
    `an old name is still used (docs/UI-Theming.md, "Names you can rely on"): ${left.join(", ")}`,
  );

  // RXA: fields, pickers, editor, chat.
  const { ChatComposer } = await import("../../components/chat/chat.ts");
  const { ColorPicker } = await import("../../components/color-picker/color-picker.ts");
  const { DateTimePicker } = await import("../../components/datetimepicker/datetimepicker.ts");
  const { pad } = await import("../../shared/pad.ts");
  // J15: a wrong date format cannot pass unseen, from the prop or from the labels.
  const said = (make: () => Html) => {
    try {
      out(make());
      return "";
    } catch (error) {
      return String(error);
    }
  };
  const wrongFormat = "dd/mm/yy" as "dd/mm/yyyy";
  check(
    said(() => DatePicker({ id: "d", name: "d", format: wrongFormat })).includes("dd/mm/yy") &&
      said(() => DatePicker({ id: "d", name: "d", labels: { format: wrongFormat } })).includes("dd/mm/yy") &&
      said(() => DateTimePicker({ id: "d", name: "d", format: wrongFormat })).includes("dd/mm/yy") &&
      said(() => DatePicker({ id: "d", name: "d", format: "dd/dd/yyyy" as "dd/mm/yyyy" })).includes("dd/dd/yyyy") &&
      said(() => DatePicker({ id: "d", name: "d", format: "yyyy mm dd" })) === "",
    "DatePicker: a format that is none of DatePickerFormat renders without a word (it must throw)",
  );
  // J16, J11: a colour field's own words, and × beside `required`.
  const colour = out(ColorPicker({
    id: "c",
    name: "c",
    clearable: true,
    required: true,
    messages: { invalid: "Not a colour: {formats}" },
  }));
  check(colour.includes(">Not a colour: #rgb"), "ColorPicker: messages.invalid is not what the field reports");
  check(
    out(Input({ type: "color", id: "c", name: "c", messages: { invalid: "No such colour" } })).includes(
      "No such colour",
    ),
    "Input type color: messages.invalid does not reach the ColorPicker",
  );
  check(
    colour.includes("data-color-picker-clear") && colour.includes('data-label-required="Pick a colour."'),
    "ColorPicker: clearable and required renders no ×, or no words for an emptied field",
  );
  // A page without the script shows and posts the colour given, whatever its spelling.
  const nativeOf = (value: string) =>
    out(ColorPicker({ id: "c", name: "c", value })).match(/<input type="color"[^>]*\bvalue="([^"]*)"/)?.[1];
  const spelled: [string, string][] = [
    ["#0af", "#00aaff"],
    ["#0AF8", "#00aaff"],
    ["#12345678", "#123456"],
    ["#123456", "#123456"],
    ["rgb(255 128 0 / 50%)", "#ff8000"],
    ["rgba(1, 2, 3, 0.5)", "#010203"],
    ["hsl(120 100% 25%)", "#008000"],
    ["hsl(210deg 50% 40%)", "#336699"],
    ["no colour", "#3b82f6"],
  ];
  const misread = spelled.filter(([value, want]) => nativeOf(value) !== want).map(([v]) => `${v} as ${nativeOf(v)}`);
  check(misread.length === 0, `ColorPicker: without the script the field holds ${misread.join(", ")}`);
  // J19: one `pad` for the templates.
  const padded = everyFile.filter(([path, code]) => path.endsWith(".ts") && /const pad = /.test(code)).map(([path]) =>
    path
  );
  check(
    padded.length === 0 && pad(4) === "04" && pad(812, 4) === "0812",
    `a template pads numbers itself; import pad from shared/pad.ts: ${padded.join(", ")}`,
  );
  // J18: one × for every field that can be emptied, and one rule for when it shows.
  const { ClearButton } = await import("../../shared/clear.ts");
  // Not a field's ×: FileInput's takes the chosen file away (and reads "Remove" under an avatar), CardGrid's drops a
  // selection in the bulk bar.
  const otherClear = ["components/file-input/file-input.ts", "components/card-grid/card-grid.ts"];
  const ownClear = everyFile.filter(([path, code]) =>
    path.endsWith(".ts") && !otherClear.includes(path) &&
    /<button\b[^>]*class="[^"]*(__clear|input-clear__button)[" ]/.test(code)
  ).map(([path]) => path);
  const clearOf = (filled: boolean, disabled?: boolean) =>
    out(ClearButton({ label: "Clear", class: "x__clear", hook: "data-x-clear", filled, disabled }));
  const shown = (markup: string) => !/\shidden\b/.test(markup);
  check(
    ownClear.length === 0 && shown(clearOf(true)) && !shown(clearOf(false)) && !shown(clearOf(true, true)) &&
      /\sdisabled\b/.test(clearOf(true, true)) && clearOf(true) === clearOf(true).trim(),
    `a field writes its own × (use ClearButton from shared/clear.ts), or the × shows when it should not: ${
      ownClear.join(", ")
    }`,
  );
  // Safari drew the digit of an Otp cell that was still waiting for its animation at the cell's bottom edge, until a
  // click: the cells stagger with a negative delay, so each one animates from the first frame.
  const otpCss = await readTextFile("components/otp/otp.css");
  const otpDelays = [...otpCss.matchAll(/animation-delay:\s*([^;]+);/g)].map((m) => m[1]);
  check(
    otpDelays.length > 0 && otpDelays.every((delay) => /- var\(--duration-slow\) \* 3\)$/.test(delay)),
    `Otp: a cell's animation waits on a positive delay (${otpDelays.join(" | ")}); start it one turn back instead`,
  );
  // J20: client-mode dates have no words on a trigger.
  const datepickerJs = await readTextFile("components/datepicker/datepicker.js");
  check(
    !datepickerJs.includes('"Pick a date"'),
    "datepicker.js still words a day on the trigger, which only a week has",
  );
  // RV-CSS 2: only the part that reports a time is marked invalid, so nothing is left red once it is right.
  check(
    count(out(TimePicker({ id: "t", name: "t", invalid: true })), /<input[^>]*timepicker__part[^>]*aria-invalid/) === 1,
    "TimePicker: a part that reports nothing carries the server's aria-invalid, and no script takes it off",
  );
  // A time's boxes are its parts, as a date's are.
  const segments = everyFile.filter(([path, code]) => /picker\//.test(path) && /\bsegments?\b/i.test(code)).map((
    [path],
  ) => path);
  check(segments.length === 0, `a time's boxes are "parts", not "segments": ${segments.join(", ")}`);
  // A link is not held and follows no request: none of that markup.
  const link = out(Button({ href: "/x", label: "Go", hold: true, progress: true }));
  check(
    link === out(Button({ href: "/x", label: "Go" })),
    `Button: a link renders the markup of hold or progress (${link})`,
  );
  // The runtime posts a form without data-method, whatever its method says.
  const ask = (method?: "get" | "post") => out(ChatComposer({ id: "a", action: "/a", target: "#l", method }));
  check(
    ask("get").includes('data-method="get"') && !ask("post").includes("data-method") && !ask().includes("data-method"),
    'ChatComposer: method "get" is posted by the runtime',
  );

  // RXB: badge tones, the toggle's own transition, and every sample form that posts carries the app's token.
  const rxb = {
    ...await import("../../components/list-group/list-group.ts"),
    ...await import("../../components/tabs/tabs.ts"),
    ...await import("../../components/theme-toggle/theme-toggle.ts"),
    ...await import("../../components/toast/toast.ts"),
    ...await import("../shared/catalogue.ts"),
  };
  const toned = { label: "Abuse", badge: 2, badgeTone: "danger" } as const;
  for (
    const [name, markup] of [
      ["ListGroup", rxb.ListGroup({ items: [toned] })],
      ["ListGroup with actions", rxb.ListGroup({ items: [{ ...toned, href: "#", actions: html`<b></b>` }] })],
      ["Tabs", rxb.Tabs({ items: [{ ...toned, id: "a", content: html`<p></p>` }] })],
      ["TabLinks", rxb.TabLinks({ items: [{ ...toned, href: "#" }] })],
    ] as const
  ) {
    check(render(markup).includes("badge--danger"), `${name}: an item's badgeTone does not reach its badge`);
  }
  check(
    render(rxb.ThemeToggle({ transition: "fade" })).includes('data-theme-transition="fade"') &&
      !render(rxb.ThemeToggle()).includes("data-theme-transition"),
    'ThemeToggle: transition "fade" must say so on the button (a page-wide wipe wins otherwise), and no transition nothing',
  );
  const { staticRoutes: routes } = await import("../shared/data.ts");
  const app = render(rxb.catalogueHtml(rxb.catalogue({ ...routes, csrfToken: "app-token" })));
  const misnamed = [...app.matchAll(/<input[^>]*value="app-token"[^>]*>/g)].filter(([tag]) =>
    !tag.includes('name="_csrf"')
  );
  check(
    misnamed.length === 0,
    `example app: a sample posts its token under a name the app's csrf() does not read: ${misnamed[0]}`,
  );
}

/* ---------------------------------------------------------------------------
 * Decisions round (2026-12-25), decidedDocs.
 * Owned by one builder. Use what the file already imports, or
 * `await import(…)` inside the block: the import header stays as it is.
 * ------------------------------------------------------------------------- */
{
  // decidedDocs: the components guide is an index and one page per group.
  const { readDir } = await import("@tundralibs/compat/file");
  const { COMPONENT_TREE, COMPONENTS } = await import("../pages/site/nav.ts");
  const { catalogue } = await import("../shared/catalogue.ts");
  /** The demo site's groups, and the guide page each one is written in. */
  const PAGES: Record<string, string> = {
    forms: "UI-Components-Forms",
    data: "UI-Components-Data",
    charts: "UI-Charts",
    structure: "UI-Components-Structure",
    navigation: "UI-Components-Navigation",
    actions: "UI-Components-Actions",
    feedback: "UI-Components-Feedback",
    marketing: "UI-Components-Marketing",
  };
  /** What the index may say beside its component lines, and how large a group page may grow, in characters. */
  const INDEX_TEXT_CEILING = 2_500;
  const PAGE_CEILING = 100_000;

  const files = new Map<string, string>([["README.md", await readTextFile("README.md")]]);
  for (const dir of ["docs", "docs/reference"]) {
    for await (const entry of readDir(dir, { includeDirs: false, exts: [".md"] })) {
      files.set(`${dir}/${entry.name}`, await readTextFile(`${dir}/${entry.name}`));
    }
  }
  /** A page without its code blocks: a `#` or a link inside one is not the page's. */
  const prose = (text: string) => text.replace(/^([ \t]*)(`{3,})[^\n]*\n[\s\S]*?^\1\2[ \t]*$/gm, "");
  /** The `#anchor`s of a page as GitHub makes them: punctuation goes, every space is a hyphen, a repeat gets `-1`. */
  const anchorsOf = (text: string) => {
    const seen = new Map<string, number>();
    return [...prose(text).matchAll(/^#{1,6} +(.+?) *$/gm)].map((m) => {
      const slug = m[1]!.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").toLowerCase()
        .replace(/[^\p{L}\p{M}\p{N}\p{Pc}\- ]/gu, "").replace(/ /g, "-");
      const n = seen.get(slug) ?? 0;
      seen.set(slug, n + 1);
      return n ? `${slug}-${n}` : slug;
    });
  };
  check(
    anchorsOf("## [A](./b.md), `C({ d })`\n## Same\n## Same").join(" ") === "a-c-d- same same-1",
    "decidedDocs: this check no longer makes anchors the way GitHub does",
  );

  // Every relative link between the documents, and every anchor, resolves.
  const anchors = new Map([...files].map(([path, text]) => [path, new Set(anchorsOf(text))]));
  for (const [path, text] of files) {
    for (const [, target] of prose(text).replace(/`[^`\n]*`/g, "").matchAll(/\]\(([^)\s]+)\)/g)) {
      if (/^[a-z]+:/i.test(target!)) continue;
      const [to, anchor] = target!.split("#") as [string, string | undefined];
      const at = to ? new URL(to, `file:///${path}`).pathname.slice(1) : path;
      const known = files.has(at) || await pathExists(at);
      check(known, `${path}: the link ${target} goes to a file that does not exist`);
      if (known && anchor && anchors.has(at)) {
        check(anchors.get(at)!.has(anchor), `${path}: the link ${target} names a heading ${at} does not have`);
      }
    }
  }

  // Every component: one section, on its group's page, and one line in the index that leads to it.
  const listed = COMPONENT_TREE.flatMap((g) => g.sections.flatMap((s) => s.items.map((id) => ({ id, group: g.id }))));
  for (const { name: id } of catalogue()) {
    check(listed.some((c) => c.id === id), `${id} is catalogued but has no place in the demo site's COMPONENT_TREE`);
  }
  const index = files.get("docs/UI-Components.md")!;
  const indexBlocks = index.split(/\n(?=- |#|\n)/).map((b) => b.replace(/\s+/g, " ").trim()).filter(Boolean);
  const guides = [...files].filter(([path]) => /^docs\/UI-(Components|Charts)/.test(path));
  for (const { id, group } of listed) {
    const page = `docs/${PAGES[group]}.md`;
    const link = `](./reference/components-${id}.md)`;
    const found = guides.flatMap(([path, text]) =>
      prose(text).split("\n").filter((line) => /^##/.test(line)).flatMap((line, at) =>
        line.includes(link) ? [{ path, line, at }] : []
      )
    );
    check(found.length, `${id} has no section in ${page}: write one, headed "### [Name${link}"`);
    if (!found.length) continue;
    // Two headings in a row are one section in two parts (Reveal and its scroll-driven half).
    check(
      found.every((f, i) => f.path === page && f.at === found[0]!.at + i),
      `${id} has a section in more than one place, or not on ${page}: ${found.map((f) => f.path).join(", ")}`,
    );
    const to = `./${PAGES[group]}.md#${anchorsOf(found[0]!.line)[0]}`;
    const blurb = COMPONENTS[id]!.blurb.replace(/\s+/g, " ");
    const mine = indexBlocks.filter((b) => b.startsWith("- [") && b.includes(`](${to})`) && b.endsWith(`: ${blurb}`));
    check(
      mine.length === 1,
      `docs/UI-Components.md needs one line for ${id}, "- [Name](${to}): ${blurb}" (its blurb in examples/pages/site/nav.ts); it has ${mine.length}`,
    );
  }
  const componentLines = indexBlocks.filter((b) => /^- \[[^\]]+\]\(\.\/UI-[\w-]+\.md#/.test(b));
  check(
    componentLines.length === listed.length,
    `docs/UI-Components.md has ${componentLines.length} component lines for ${listed.length} components`,
  );

  // The index stays an index, and no group page becomes the old single page again.
  const besides = indexBlocks.filter((b) => !componentLines.includes(b)).join("\n").length;
  check(!index.includes("```"), "docs/UI-Components.md holds a code block: usage belongs on the group's page");
  check(
    besides <= INDEX_TEXT_CEILING,
    `docs/UI-Components.md has ${besides} characters beside its component lines (at most ${INDEX_TEXT_CEILING}): move text to a group's page`,
  );
  for (const name of Object.values(PAGES)) {
    const size = files.get(`docs/${name}.md`)?.length ?? 0;
    check(size > 0, `docs/${name}.md is missing`);
    check(size <= PAGE_CEILING, `docs/${name}.md has ${size} characters (at most ${PAGE_CEILING}): split the page`);
  }

  // Every field's section leads to the one place that explains validation.
  const forms = files.get("docs/UI-Components-Forms.md") ?? "";
  check(/^## Validation$/m.test(forms), "docs/UI-Components-Forms.md has no Validation section");
  for (const part of forms.split(/^## Validation$/m)[0]!.split(/^(?=#{2,3} )/m)) {
    const heading = part.split("\n", 1)[0]!;
    if (!heading.startsWith("### ")) continue;
    check(
      part.includes("See also: [Validation](#validation)"),
      `docs/UI-Components-Forms.md: "${heading}" does not end with a link to Validation`,
    );
  }
}

/* ---------------------------------------------------------------------------
 * Decisions round (2026-12-25), decidedAgentGuide.
 * Owned by one builder. Use what the file already imports, or
 * `await import(…)` inside the block: the import header stays as it is.
 * ------------------------------------------------------------------------- */
{
  // decidedAgentGuide
  // Every agent that works here loads CLAUDE.md whole. It had grown to 286 KB of history, round by round.
  const AGENT_GUIDE_CEILING = 64 * 1024;
  const guide = await readTextFile("CLAUDE.md");
  const bytes = new TextEncoder().encode(guide).length;
  check(
    bytes < AGENT_GUIDE_CEILING,
    `CLAUDE.md is ${bytes} bytes, over the ${AGENT_GUIDE_CEILING}-byte ceiling: every agent loads all of it, so it holds rules and settled decisions only. Put history in the commit and the pull request, let a new rule replace the one it changes, and do not raise the ceiling`,
  );
  // The headings that checks and scripts send people to.
  for (
    const heading of [
      "### 2. Interactivity is `data-*` attributes",
      "### 9. No inline styles or scripts",
      "## CSS rules: one definition, add-ons, no utilities",
      "## Styling approach",
    ]
  ) {
    check(guide.split("\n").includes(heading), `CLAUDE.md: "${heading}" is cited by checks and scripts and is gone`);
  }
}

/* ---------------------------------------------------------------------------
 * Decisions round (2026-12-25), decidedProps.
 * Owned by one builder. Use what the file already imports, or
 * `await import(…)` inside the block: the import header stays as it is.
 * ------------------------------------------------------------------------- */
{
  // decidedProps
  const { checkDescribed, undescribed } = await import("../../scripts/reference-markdown.ts");
  const prop = (name: string, jsDoc?: { doc?: string; tags?: { kind: string; value: string }[] }) => ({ name, jsDoc });
  const planted = [
    {
      name: "XProps",
      declarations: [{
        kind: "typeAlias",
        declarationKind: "export",
        def: {
          tsType: {
            kind: "typeLiteral",
            value: {
              properties: [
                prop("bare"),
                prop("defaultOnly", { tags: [{ kind: "default", value: '"md"' }] }),
                prop("inline", { doc: '@default "md"' }),
                prop("described", { doc: "The control's size.", tags: [{ kind: "default", value: '"md"' }] }),
              ],
            },
          },
        },
      }],
    },
    { name: "bareFn", declarations: [{ kind: "function", declarationKind: "export" }] },
    {
      name: "Hidden",
      declarations: [{ kind: "function", declarationKind: "private" }],
    },
  ];
  const missing = undescribed("x.ts", planted);
  const expected = ["x.ts XProps.bare", "x.ts XProps.defaultOnly", "x.ts XProps.inline", "x.ts bareFn()"];
  if (JSON.stringify(missing) !== JSON.stringify(expected)) {
    issues.push(`descriptions: the planted input reports ${JSON.stringify(missing)}`);
  }
  const failure = (run: () => void): string => {
    try {
      run();
      return "";
    } catch (error) {
      return (error as Error).message;
    }
  };
  if (!expected.every((name) => failure(() => checkDescribed(missing)).includes(name))) {
    issues.push("descriptions: checkDescribed does not name each missing one");
  }
  const exempt = Object.fromEntries(expected.map((name) => [name, "why"]));
  if (failure(() => checkDescribed(missing, exempt))) issues.push("descriptions: an exemption is not honoured");
  if (!failure(() => checkDescribed([], { "x.ts XProps.bare": "why" })).includes("x.ts XProps.bare")) {
    issues.push("descriptions: a stale exemption passes");
  }
}

/* ---------------------------------------------------------------------------
 * Refactor round (2026-12-26), refactorSelection: one selection module for DataTable and CardGrid.
 * Owned by one builder. Use what the file already imports, or
 * `await import(…)` inside the block: the import header stays as it is.
 * ------------------------------------------------------------------------- */
{
  // refactorSelection: the set of ticked boxes lives once, and both components call it.
  for (const path of ["components/data-table/data-table.js", "components/card-grid/card-grid.js"]) {
    const js = (await readTextFile(path)).replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, "");
    check(js.includes("uiSelection({"), `${path}: its selection does not go through uiSelection`);
    const copies: [string, RegExp][] = [
      ["follows a filter", /"filter:applied"/],
      ["keeps the other end of a range", /\banchors?\b/],
      ["words the count", /getAttribute\("data-label-count-/],
      ["marks the picked item", /classList\.toggle\("[\w-]*--selected"/],
    ];
    for (const [what, copy] of copies) {
      check(!copy.test(js), `${path}: ${what} by itself again; that is shared/js/selection.js`);
    }
  }
}

/* ---------------------------------------------------------------------------
 * Refactor round (2026-12-26), refactorFlyout: one owner for the collapsed sidebar's flyout.
 * Owned by one builder. Use what the file already imports, or
 * `await import(…)` inside the block: the import header stays as it is.
 * ------------------------------------------------------------------------- */
{
  // refactorFlyout
  // Only its owner writes a flyout's state; every other script asks `uiCollapseSidebar.flyout`.
  const { readDir } = await import("@tundralibs/compat/file");
  const OWNER = "shared/js/collapse-sidebar.js";
  const scripts: string[] = [];
  for await (const { name } of readDir("shared/js", { includeDirs: false, exts: [".js"] })) {
    scripts.push(`shared/js/${name}`);
  }
  for await (const { name } of readDir("components", { includeFiles: false })) {
    const path = `components/${name}/${name}.js`;
    if (await pathExists(path)) scripts.push(path);
  }
  check(scripts.includes(OWNER) && scripts.includes("components/menu/menu.js"), "flyout: the scripts were not read");
  for (const path of scripts) {
    if (path === OWNER) continue;
    const source = await readTextFile(path);
    for (const name of ["menu__sublist--flyout", "sidebar--flyout-open", "data-flyout-restore"]) {
      check(
        !source.includes(name),
        `${path} reads or writes "${name}": ask uiCollapseSidebar.flyout (${OWNER}) instead`,
      );
    }
  }
  const owner = await readTextFile(OWNER);
  check(
    owner.split("classList.add(FLYOUT)").length === 2 && owner.split("classList.remove(FLYOUT)").length === 2,
    `${OWNER}: a flyout opens or closes in more than one place`,
  );
}

/* ---------------------------------------------------------------------------
 * Refactor round (2026-12-26), refactorPickers: the picker contract held in uiPicker.
 * Owned by one builder. Use what the file already imports, or
 * `await import(…)` inside the block: the import header stays as it is.
 * ------------------------------------------------------------------------- */
{
  // refactorPickers
  const shell = await readTextFile("shared/js/picker.js");
  const header = shell.slice(0, shell.indexOf("*/"));
  for (const part of ["clearable", "left", "movedOn", "blocked", "keep"]) {
    check(header.includes(`uiPicker.${part}(`), `picker.js: its header does not say what uiPicker.${part} does`);
  }
  // Each part is asked of the shell, and the copy a picker used to hold is gone.
  const uses: Record<string, string[]> = {
    clearable: ["select", "combobox", "datepicker", "monthpicker", "timepicker", "datetimepicker", "color-picker"],
    movedOn: ["combobox", "datepicker", "monthpicker", "color-picker"],
    left: ["datepicker", "timepicker", "datetimepicker"],
    blocked: ["combobox", "datepicker", "monthpicker", "timepicker", "color-picker"],
    keep: ["datepicker", "monthpicker", "timepicker"],
  };
  const copies: [RegExp, string][] = [
    [/closest\??\.?\("\[data-[\w-]+-clear\]"\)/, "finds its × in a click handler of its own"],
    [/\bclear(?:Button)?\.hidden\s*=/, "shows or hides its × itself"],
    [/pressedIn\((?:root|dp)\)\)\s*return/, "asks for a press inside itself when focus leaves"],
    [/\bto\.contains\((?:root|dp)\)/, "works out by itself where focus went"],
    [/(?:input|carrier)\.type = "hidden"/, "turns its native field into a hidden one itself"],
  ];
  for (const name of uses.clearable) {
    const script = await readTextFile(`components/${name}/${name}.js`);
    for (const [part, users] of Object.entries(uses)) {
      if (users.includes(name)) {
        check(script.includes(`uiPicker.${part}(`), `${name}.js does not take uiPicker.${part} (shared/js/picker.js)`);
      }
    }
    for (const [copy, what] of copies) check(!copy.test(script), `${name}.js ${what} (shared/js/picker.js does)`);
  }
}

/* ---------------------------------------------------------------------------
 * optionsForms: what the options of examples/tests/catalogue/options-forms.ts
 * put in the markup, and that a call without them renders what it always did.
 * ------------------------------------------------------------------------- */
{
  // optionsForms
  const { Button } = await import("../../components/button/button.ts");
  const { Checkbox, ChoiceGroup } = await import("../../components/choice/choice.ts");
  const { ChoiceCardGroup } = await import("../../components/choice-card/choice-card.ts");
  const { LockScreen } = await import("../../components/lock-screen/lock-screen.ts");
  const { PricingTable } = await import("../../components/pricing/pricing.ts");
  const { ThemeChoice } = await import("../../components/theme-toggle/theme-toggle.ts");
  const { Icon } = await import("../../shared/icons.ts");
  const nasty = '"><b>x';

  const items = [Checkbox({ name: "n", label: "A" })];
  const cards = { id: "c", type: "checkbox" as const, name: "c", label: "C", items: [{ value: "a", label: "A" }] };
  const screen = { id: "l", user: { name: "Ada" }, content: html`` };
  const plan = { name: "A", price: "$1", features: [], action: html`` };
  const none: [string, Html, RegExp][] = [
    ["ChoiceGroup without min", ChoiceGroup({ items }), /data-choice-min|data-validate-group|data-label/],
    ["ChoiceCardGroup without min", ChoiceCardGroup(cards), /data-choice-min|data-label/],
    ["LockScreen without reasonText", LockScreen(screen), /data-label-(?:text|reason)/],
    ["PricingTable without attrs", PricingTable({ plans: [plan] }), /plan" data-spotlight-item (?!>)/],
    ["Button without tone", Button({ label: "A", variant: "ghost" }), /tone/],
    ["Icon without tone", Icon("info"), /class=/],
  ];
  for (const [name, markup, extra] of none) check(!extra.test(out(markup)), `${name}: its markup changed`);

  const group = out(ChoiceGroup({ min: 2, minMessage: `Pick {n} ${nasty}`, items }));
  check(
    group.includes('data-choice-min="2"') && group.includes('data-label-min="Pick 2 &quot;&gt;&lt;b&gt;x"'),
    `ChoiceGroup minMessage: {n} is filled and the text escaped (${group})`,
  );
  check(
    out(ChoiceGroup({ min: 1, items })).includes('data-label-min="Pick at least one."') &&
      out(ChoiceCardGroup({ ...cards, min: 1 })).includes('data-label-min="Pick at least one."') &&
      !out(ChoiceCardGroup({ ...cards, type: "radio", min: 1 })).includes("data-choice-min"),
    "min: one box has its own words, and a radio set takes no min",
  );
  const lock = out(LockScreen({ ...screen, locked: true, reasonText: { idle: nasty, server: "By <us>" } }));
  check(
    lock.includes('data-label-reason-idle="&quot;&gt;&lt;b&gt;x"') && !lock.includes("reason-tab") &&
      />By &lt;us&gt;<\/p>/.test(lock),
    `LockScreen reasonText: escaped, only what was given, a server lock's in the markup (${lock.slice(0, 600)})`,
  );
  const plans = out(PricingTable({
    plans: [{ ...plan, attrs: { id: "p", class: "mine", "data-spotlight-item": undefined } }, {
      ...plan,
      price: undefined,
      amount: 2,
      attrs: { class: "mine", title: nasty },
    }],
  }));
  check(
    (plans.match(/class="pricing__plan[^"]* mine"/g) ?? []).length === 2 &&
      (plans.match(/data-spotlight-item/g) ?? []).length === 2 && plans.includes('title="&quot;&gt;&lt;b&gt;x"'),
    `PricingPlan attrs: merged beside the plan's own, escaped (${plans})`,
  );
  const choice = out(ThemeChoice({ id: "t", value: "dark" }));
  check(
    (choice.match(/data-theme-set/g) ?? []).length === 3 && (choice.match(/form="t-scope"/g) ?? []).length === 3 &&
      /value="dark"[^>]*checked/.test(choice) && choice.includes("js-only"),
    `ThemeChoice: three radios of no form, the server's one checked (${choice})`,
  );
  check(
    out(Button({ label: "A", variant: "ghost", tone: "danger" })).includes("btn--ghost btn--tone-danger") &&
      out(Icon("info", { tone: "danger", className: "x" })).includes('class="x icon--danger"'),
    "tone: one add-on class on a Button and on an Icon",
  );
}

/* ---------------------------------------------------------------------------
 * asksControls: the markup of a Select's groups, an Alert whose x posts, a
 * ColorPicker measured against another colour and an Inbox without its
 * "mark as read" buttons. examples/tests/catalogue/asks-controls.ts drives
 * them in Chrome.
 * ------------------------------------------------------------------------- */
{
  // asksControls
  const { Select } = await import("../../components/select/select.ts");
  const { Alert } = await import("../../components/alert/alert.ts");
  const { ColorPicker } = await import("../../components/color-picker/color-picker.ts");
  const { Inbox, InboxItem } = await import("../../components/inbox/inbox.ts");
  const out = (value: unknown) => String(render(value as never)).replace(/\s+/g, " ").replace(/> </g, "><");
  const nasty = '"><b>x';

  // The array's order stays; a group that comes back starts a new heading.
  const groups = out(Select({
    id: "s",
    name: "s",
    value: "d",
    options: [
      { value: "a", label: "A" },
      { value: "b", label: "B", group: nasty },
      { value: "c", label: "C", group: nasty },
      { value: "d", label: "D", group: "Two" },
      { value: "e", label: "E", group: nasty },
    ],
  }));
  check(
    (groups.match(/<optgroup label="&quot;&gt;&lt;b&gt;x">/g) ?? []).length === 2 &&
      (groups.match(/<optgroup label="Two"><option value="d" selected/g) ?? []).length === 1 &&
      (groups.match(/class="combobox__group"/g) ?? []).length === 3 && !groups.includes("<b>x"),
    `Select group: an optgroup and a heading for each run of a group, escaped (${groups})`,
  );
  check(
    !/optgroup|combobox__group/.test(out(Select({ name: "s", options: [{ value: "a", label: "A" }] }))),
    "Select: no group, no mark",
  );

  const posts = out(Alert({
    id: "n",
    body: "x",
    dismissAction: `/off?${nasty}`,
    csrfToken: "t",
    csrfField: "f",
    storageKey: "k",
  }));
  check(
    posts.includes('data-dismissible=""') && posts.includes('data-alert-key="k"') &&
      /<form method="post" class="alert__dismiss" action="\/off\?&quot;&gt;&lt;b&gt;x" data-action="[^"]+" data-target="#n" data-swap="outer"><input type="hidden" name="f" value="t"><button type="submit" class="alert__close" data-dismiss/
        .test(posts),
    `Alert dismissAction: a one-button POST form (${posts})`,
  );
  check(
    !out(Alert({ body: "x", dismissAction: "/off", dismissible: false })).includes("<form") &&
      !out(Alert({ body: "x", dismissAction: "/off" })).includes("data-target") &&
      out(Alert({ body: "x", dismissible: true })).includes('<button type="button" class="alert__close"'),
    "Alert dismissAction: dismissible: false wins, no id means no target, and a plain x stays a button",
  );

  const plain = out(ColorPicker({ id: "c", name: "c" }));
  const against = out(ColorPicker({ id: "c", name: "c", contrastWith: nasty, minContrast: 4.5 }));
  check(
    !/contrast-with|min-contrast|low-contrast|validate-group/.test(plain) &&
      against.includes('data-contrast-with="&quot;&gt;&lt;b&gt;x"') && against.includes('data-min-contrast="4.5"') &&
      against.includes("data-validate-group"),
    `ColorPicker contrastWith, minContrast: only when asked, escaped (${against.slice(0, 700)})`,
  );

  const item = { id: "1", href: "#", text: "x", time: "now", unread: true };
  const bare = out(Inbox({
    id: "i",
    items: [{ ...item, markRead: false }],
    markAll: false,
    markAllAction: "/all",
    action: "/{id}",
  }));
  check(
    !bare.includes("<form") && !bare.includes("inbox__all") && !bare.includes("inbox__read") &&
      bare.includes("inbox__dot"),
    `Inbox markAll: false, markRead: false: a button is left (${bare})`,
  );
  check(
    out(Inbox({ id: "i", items: [item] })) ===
        out(Inbox({ id: "i", items: [{ ...item, markRead: true }], markAll: true })) &&
      out(InboxItem(item)).includes("inbox__read-button"),
    "Inbox: both buttons are there unless they are turned off",
  );
}

/* ---------------------------------------------------------------------------
 * catalogueFiles: the catalogue suite's own files (examples/tests/catalogue/).
 * A block nobody registers never runs and nothing says so, and one file for
 * everything is what the split undid.
 * ------------------------------------------------------------------------- */
{
  // catalogueFiles
  const { readDir } = await import("@tundralibs/compat/file");
  const dir = "examples/tests/catalogue";
  const registry = await readTextFile(`${dir}/blocks.ts`);
  // The names in the two lists, not the import of a block above them.
  const named = new Set(
    [...registry.matchAll(/^const (?:R3|OLDER)_BLOCKS\b[^{]*\{([^}]*)\}/gm)].flatMap((list) =>
      list[1].match(/\w+/g) ?? []
    ),
  );
  const runner = await readTextFile("examples/tests/test-catalogue.ts");
  let blocks = 0;
  for await (const { name } of readDir(dir, { includeDirs: false, exts: [".ts"] })) {
    const file = await readTextFile(`${dir}/${name}`);
    const lines = file.trimEnd().split("\n").length;
    check(lines <= 3000, `${dir}/${name} has ${lines} lines: move a block to another file (3,000 at most)`);
    if (name === "harness.ts" || name === "blocks.ts") continue;
    for (const [, fn] of file.matchAll(/^export (?:async )?(?:function|const) (\w+)/gm)) {
      // The runner itself calls the passes that are not blocks (coverage, renderPass, inlineSteps, …).
      if (new RegExp(`\\b${fn}\\(`).test(runner)) continue;
      blocks++;
      check(named.has(fn), `${dir}/${name}: ${fn} is not in blocks.ts, so it never runs`);
    }
  }
  check(blocks > 0 && blocks === named.size, `${dir}: ${blocks} blocks exported, ${named.size} registered`);
}

/* Grouped tables, totals and bars: the markup the filter, the widths and the bars' line hang on. */
{
  type Row = { id: string; team: string; n: number };
  const row = (id: string, team: string, n: number): Row => ({ id, team, n });
  const props: DataTableProps<Row> = {
    id: "asks",
    columns: [
      { key: "id", label: "Id" },
      { key: "team", label: "Team", headAttrs: { class: "mine hide-md" }, cellAttrs: { class: "hide-md hide-lg-up" } },
      { key: "n", label: "N", chart: { type: "bar" } },
    ],
    rows: [row("1", "A", 5), row("2", "B", 1234567)],
    rowKey: (r) => r.id,
    rowGroup: (r) => r.team,
    totals: { team: "2" },
  };
  const plain = render(DataTable(props));
  check(
    plain.match(/<tr class="data-table__group" data-filter-heading>/g)?.length === 2,
    "DataTable: a rowGroup heading is not marked data-filter-heading",
  );
  const sections = render(DataTable({ ...props, groups: { count: true } }));
  check(
    sections.match(/<tbody class="data-table__section"[^>]* data-filter-group/g)?.length === 2 &&
      !sections.includes("data-filter-heading"),
    "DataTable: a section is not marked data-filter-group",
  );
  const foot = plain.slice(plain.indexOf("<tfoot>"));
  check(
    /<td class="hide-md hide-lg-up"[^>]*>2<\/td>/.test(foot) && !foot.includes("mine"),
    `DataTable: a total does not take its column's hide classes, and only those (${foot.slice(0, 300)})`,
  );
  const widths = (markup: Html) =>
    [...render(markup).matchAll(/class="data-table__chart-value([^"]*)"/g)].map((m) => m[1]);
  const wide = " data-table__chart-value--9";
  check(
    widths(DataTable(props)).join() === `${wide},${wide}`,
    "DataTable: a bar's figure is not as wide as the longest",
  );
  check(
    widths(DataTable({ ...props, rows: props.rows.slice(0, 1) })).join() === "",
    "DataTable: a column of short figures carries a width class",
  );
  // A pushed row: with the page's rows it lines up with them; alone it knows only itself.
  const one = [row("3", "A", 7)];
  check(
    widths(DataTableRows(props, one)).join() === wide &&
      widths(DataTableRows({ ...props, rows: one }, one)).join() === "",
    "DataTableRows: a pushed row's figure is not as wide as the page's longest",
  );
}

{
  // asksExplorer
  const { SplitPane } = await import("../../components/split-pane/split-pane.ts");
  const { Tree } = await import("../../components/tree/tree.ts");
  const { RailLayout } = await import("../../layouts/rail/rail.ts");
  const { SidebarLayout } = await import("../../layouts/sidebar/sidebar.ts");
  const text = html`x`;

  // split-pane.css reads the share digit by digit: a whole percent inside the limits, which is what is announced.
  for (const [initial, want] of [[33.4, 33], [5, 20], [95, 80], [undefined, 50]] as const) {
    const split = out(SplitPane({ id: "s", initial, start: text, end: text }));
    check(
      split.includes(`data-split-initial="${want}"`) && split.includes(`aria-valuenow="${want}"`),
      `SplitPane: initial ${initial} is written as ${want} (${split})`,
    );
  }

  // A tree without `search` has no wrapper; with it the tree itself is the same.
  const items = [{ label: "A", expanded: true, children: [{ label: "a" }] }];
  const plain = out(Tree({ id: "t", ariaLabel: "T", items })).trim();
  const searched = out(Tree({ id: "t", ariaLabel: "T", items, search: true }));
  check(plain.startsWith("<ul") && plain.endsWith("</ul>"), `Tree: a wrapper without search (${plain})`);
  check(
    searched.includes(plain) && /<input[^>]*\bform="t-search-scope"/.test(searched) &&
      searched.includes('id="t-box"') && /<input[^>]*aria-label="Search the tree"/.test(searched),
    `Tree: search changes the tree, or its box belongs to a form around it (${searched})`,
  );
  const worded = out(
    Tree({ id: "t", ariaLabel: "T", items, search: { placeholder: "Find…", ariaLabel: "Find a page" } }),
  );
  check(
    worded.includes('placeholder="Find…"') && worded.includes('aria-label="Find a page"'),
    `Tree: search's own words (${worded})`,
  );

  // What `items` cannot say about the pages in More's slots.
  const pages = ["a", "b", "c"].map((label) => ({ label, href: `#${label}`, icon: "link" as const }));
  type More = { moreActive?: boolean; moreAlert?: boolean };
  const bars: Record<string, (more: More) => string> = {
    SidebarLayout: (more) =>
      out(
        SidebarLayout({
          sidebar: text,
          sidebarId: "s",
          content: text,
          tabBar: { items: pages, moreEnd: text, ...more },
        }),
      ),
    RailLayout: (more) => out(RailLayout({ items: pages, content: text, tabBar: { moreEnd: text, ...more } })),
  };
  for (const [name, bar] of Object.entries(bars)) {
    check(!/is-current|needs attention/.test(bar({})), `${name}: More is marked with nothing behind it`);
    const active = bar({ moreActive: true });
    check(
      active.includes("is-current") && !active.includes("needs attention"),
      `${name}: moreActive marks More as current`,
    );
    const alert = bar({ moreAlert: true });
    check(
      alert.includes('aria-label="More, needs attention"') && !alert.includes("is-current"),
      `${name}: moreAlert puts the dot on More`,
    );
  }
}

/* ---------------------------------------------------------------------------
 * asksForms: the markup of Input({ action }) and of a group's `max`.
 * ------------------------------------------------------------------------- */
{
  const { Input, FloatingInput } = await import("../../components/input/input.ts");
  const { Checkbox, ChoiceGroup } = await import("../../components/choice/choice.ts");
  const { ChoiceCardGroup } = await import("../../components/choice-card/choice-card.ts");
  const out = (markup: Html) => render(markup);
  const ask = { action: '/a?k="1"', target: "#t" };
  for (const type of ["text", "search", "email", "url", "tel", "number"]) {
    const field = out(Input({ id: "f", name: "f", type, ...ask, delay: 500 }));
    check(
      (field.match(/data-input-action="\/a\?k=&quot;1&quot;"/g) ?? []).length === 1 &&
        field.includes('data-input-target="#t"') && field.includes('data-input-delay="500"') &&
        !field.includes("data-action"),
      `Input ${type}: action, target and delay once, never the runtime's own attribute (${field})`,
    );
  }
  check(
    out(FloatingInput({ id: "f", name: "f", label: "F", ...ask })).includes("data-input-action"),
    "FloatingInput: passes the action on",
  );
  for (const type of ["password", "date", "file", "color"]) {
    check(!out(Input({ id: "f", name: "f", type, ...ask })).includes("data-input-"), `Input ${type}: no action`);
  }
  // @ts-expect-error an action needs a target
  check(!out(Input({ name: "f", action: "/a" })).includes("data-input-"), "Input action without a target: nothing");
  check(!out(Input({ name: "f" })).includes("data-input-"), "Input without an action: nothing of it");

  const items = [Checkbox({ name: "a", value: "1", label: "1" })];
  const max = out(ChoiceGroup({ max: 3, items }));
  check(
    max.includes('data-choice-max="3"') && max.includes('data-label-max="Pick no more than 3."') &&
      max.includes("data-validate-group") && !max.includes("data-choice-min") && !max.includes("data-label-min"),
    `ChoiceGroup max: alone, with its message (${max})`,
  );
  check(!out(ChoiceGroup({ max: 0, items })).includes("data-choice"), "ChoiceGroup max 0: no rule");
  const cards = [{ value: "1", label: "1" }];
  const card = out(
    ChoiceCardGroup({ id: "c", type: "checkbox", name: "c", label: "C", max: 2, maxMessage: "{n}!", items: cards }),
  );
  check(
    card.includes('data-label-max="2!"') && !/<legend[^>]*>[^<]*\*|required/.test(card),
    `ChoiceCardGroup max: its own words, and not marked required (${card})`,
  );
  check(
    !out(ChoiceCardGroup({ id: "c", type: "radio", name: "c", label: "C", max: 1, items: cards })).includes(
      "data-choice",
    ),
    "ChoiceCardGroup max: radios ignore it",
  );
}

/* ---------------------------------------------------------------------------
 * asksHeatmap: the markup of a week of hours, and that a grid of days is what it was.
 * ------------------------------------------------------------------------- */
{
  const { ActivityHeatmap } = await import("../../components/activity-heatmap/activity-heatmap.ts");
  type Hour = { weekday: number; hour: number; count: number };
  const hours = (list: Hour[], more = {}) => render(ActivityHeatmap({ id: "h", title: "T", hours: list, ...more }));
  const cells = (markup: string) =>
    [...markup.matchAll(
      /<li class="heatmap__day heatmap__day--l(\d)" tabindex="(-?\d)"><span class="sr-only">([^<]*)</g,
    )]
      .map(([, level, tab, name]) => ({ level, tab, name }));

  const week = hours([
    { weekday: 3, hour: 14, count: 1200 },
    { weekday: 3, hour: 14, count: 34 },
    { weekday: 7, hour: 23, count: 1 },
    { weekday: 0, hour: 22, count: 700 },
    { weekday: 5, hour: 5, count: -4 },
    ...[-1, 8, 1.5, NaN].map((weekday) => ({ weekday, hour: 0, count: 9999 })),
    ...[-1, 24, 1.5, NaN].map((hour) => ({ weekday: 1, hour, count: 9999 })),
  ]);
  const list = cells(week);
  const said = (i: number) => `${list[i]?.level} ${list[i]?.name}`;
  check(
    list.length === 168 && said(0) === "0 No contributions on Monday at 00:00" &&
      said(24) === "0 No contributions on Tuesday at 00:00" &&
      said(62) === "4 1,234 contributions on Wednesday at 14:00" &&
      said(101) === "0 No contributions on Friday at 05:00" &&
      said(166) === "3 700 contributions on Sunday at 22:00" && said(167) === "1 1 contribution on Sunday at 23:00",
    `ActivityHeatmap hours: day by day, repeats added up, 0 and 7 both Sunday, names and levels (${
      [0, 24, 62, 101, 166, 167].map(said).join(" · ")
    })`,
  );
  check(
    list.filter((c) => c.level !== "0").length === 3 && week.includes(">1,935 contributions</span>"),
    "ActivityHeatmap hours: a cell outside the week is left out, of the grid and of the sum",
  );
  check(
    list.findIndex((c) => c.tab === "0") === 62 && list.filter((c) => c.tab === "0").length === 1 &&
      cells(hours([])).findIndex((c) => c.tab === "0") === 0,
    "ActivityHeatmap hours: the Tab stop is the busiest hour, the first when nothing happened",
  );
  check(
    week.includes('data-heatmap="hours"') && !week.includes("style=") &&
      /heatmap__hours" aria-hidden="true"><span>00:00<\/span><span>06:00<\/span><span>12:00<\/span><span>18:00<\/span></
        .test(week),
    "ActivityHeatmap hours: a caption every six hours",
  );
  const sunday = hours([{ weekday: 0, hour: 1, count: 2 }], { weekStart: "sunday" });
  check(
    cells(sunday)[1].name === "2 contributions on Sunday at 01:00" &&
      sunday.includes("<span>Sun</span><span>Mon</span>"),
    "ActivityHeatmap hours: weekStart sunday puts Sunday's row first",
  );

  const day = { id: "h", title: "T" };
  const days = [{ date: "2026-03-04", count: 12 }, { date: "2026-03-05", count: 1 }];
  // @ts-expect-error the counts are days or hours, not both
  ActivityHeatmap({ ...day, days, hours: [] });
  // @ts-expect-error weeks belongs to days
  ActivityHeatmap({ ...day, hours: [], weeks: 2 });
  // @ts-expect-error one of the two is needed
  (() => ActivityHeatmap(day));

  const pinned = render(ActivityHeatmap({ ...day, days, weeks: 20 })) +
    render(
      ActivityHeatmap({ ...day, days, end: "2026-03-07", weeks: 2, weekStart: "sunday", levels: [1, 5], idle: "I" }),
    );
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(pinned));
  const hash = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
  check(
    hash === "219a6cf2dc7f3830293e40f284815138dc0bc57e67a15658403f95fa96d5108d",
    `ActivityHeatmap: a grid of days renders the bytes it did before hours came (${hash})`,
  );
}

/* ---------------------------------------------------------------------------
 * CompareTable({ collapsible }): the markup of groups that fold.
 * ------------------------------------------------------------------------- */
{
  const { CompareTable } = await import("../../components/compare-table/compare-table.ts");
  const features = [{ label: "A", values: [true, false] }];
  const table = (more: Partial<Parameters<typeof CompareTable>[0]> = {}) =>
    render(CompareTable({
      id: "c",
      caption: "C",
      plans: [{ name: "P" }, { name: "Q", recommended: true }],
      groups: [{ title: "G", features }, { title: "H", collapsed: true, features }, { collapsed: true, features }],
      headingLevel: 3,
      ...more,
    }));
  const plain = table();
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(plain)));
  const hash = [...digest.slice(0, 8)].map((b) => b.toString(16).padStart(2, "0")).join("");
  check(hash === "8eebc37fcd8f635d", `CompareTable without collapsible: the markup changed (${hash})`);
  check(table({ collapsible: false }) === plain, "CompareTable collapsible: false is not the plain table");
  const folds = table({ collapsible: true });
  const bodies = folds.match(/<tbody[^>]*>/g) ?? [];
  check(
    bodies.length === 3 && bodies[0].includes('id="c-group-1"') && !bodies[0].includes("data-collapsed") &&
      bodies[1].includes('id="c-group-2"') && bodies[1].includes("data-collapsed") &&
      bodies[2] === '<tbody class="compare-table__body">',
    `CompareTable collapsible: which groups fold (${bodies.join(" ")})`,
  );
  check(
    (folds.match(/<th scope="rowgroup"[^>]*><h3[^>]*>\s*<button type="button"/g) ?? []).length === 2 &&
      /aria-expanded="true" aria-controls="c-group-1"/.test(folds) &&
      /aria-expanded="false" aria-controls="c-group-2"/.test(folds),
    `CompareTable collapsible: a button in each heading (${folds})`,
  );
}

console.log(`\n${issues.length} issue(s) in the template and bundle rules.`);
if (issues.length) {
  console.log(issues.map((i) => `  - ${i}`).join("\n"));
  exit(1);
}
