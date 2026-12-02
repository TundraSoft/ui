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
import { Button } from "../../components/button/button.ts";
import { DataTable, RowActions } from "../../components/data-table/data-table.ts";
import { DatePicker, formatWeek, isoWeek, weekDates } from "../../components/datepicker/datepicker.ts";
import { formatMonth, MonthPicker, YearPicker } from "../../components/monthpicker/monthpicker.ts";
import { Dropzone } from "../../components/dropzone/dropzone.ts";
import { FormField } from "../../components/form-field/form-field.ts";
import { Form } from "../../components/form/form.ts";
import { Input } from "../../components/input/input.ts";
import { Lightbox } from "../../components/lightbox/lightbox.ts";
import { Sidebar } from "../../components/sidebar/sidebar.ts";
import { SiteFooter } from "../../components/site-footer/site-footer.ts";
import { Switch } from "../../components/switch/switch.ts";
import { TimePicker } from "../../components/timepicker/timepicker.ts";
import { usage as monthpickerUsage } from "../docs/usage/monthpicker.ts";
import { entry as monthpickerEntry } from "../shared/catalogue/monthpicker.ts";
import { staticRoutes } from "../shared/data.ts";

const issues: string[] = [];
const check = (cond: unknown, message: string) => {
  if (!cond) issues.push(message);
};
const out = (markup: Html) => render(markup);
const count = (text: string, needle: string | RegExp) =>
  typeof needle === "string" ? text.split(needle).length - 1 : (text.match(needle) ?? []).length;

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
    messages: { required: "Pick a date." },
    attrs: { "aria-describedby": "d-help" },
  }));
  check(
    /<input[^>]*type="date"[^>]*required/.test(date),
    "Input type=date: `required` does not reach the native field",
  );
  check(date.includes('data-validate-proxy="#d-trigger"'), "Input type=date: a required picker has no reporting field");
  check(date.includes('data-msg-required="Pick a date."'), "Input type=date: messages.required is dropped");
  check(
    /<button[^>]*id="d-trigger"[^>]*aria-invalid="true"/.test(date),
    "Input type=date: `invalid` is not on the trigger",
  );
  check(/<button[^>]*aria-describedby="d-help"/.test(date), "Input type=date: aria-describedby is dropped");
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
    end: "2026-06",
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
  const week = out(DatePicker({ id: "w", name: "sheet", week: true, start: "2026-W53", today: "2026-12-02" }));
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
    count(week, "data-week=") === 5 && count(week, 'aria-pressed="true"') === 7 &&
      week.includes(">December 2026<") && /data-week="2026-W53"/.test(week) &&
      /data-day="2027-01-03"[^>]*aria-label="3 January 2027, Week 53, 2026"[^>]*aria-pressed="true"/.test(week) &&
      week.includes('<span class="datepicker__weekday">Wk</span>'),
    "DatePicker week: rows, week numbers or the picked week are wrong",
  );
  check(
    out(DatePicker({ id: "w", name: "w", week: true, start: "2025-W01", today: "2026-12-02" }))
      .includes(">January 2025<") &&
      out(DatePicker({ id: "w", name: "w", week: true, start: "2024-12-30", today: "2026-12-02" }))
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
    messages: { required: "Pick one." },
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
      out(DatePicker({ id: "w", name: "w", week: true, start: "2026-W49", today: "2026-12-02" })),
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
        label: `Actions for ${r.name}`,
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

/* -------------------------------------------------- the generated demo pages */
if (await pathExists("demo/pages.json")) {
  const pages = JSON.parse(await readTextFile("demo/pages.json")) as Record<string, string[]>;
  for (const path of Object.values(pages).flat()) {
    const file = `demo/${path}`;
    if (!(await pathExists(file))) continue;
    const text = await readTextFile(file);
    const nested = nestedForms(text);
    check(nested === 0, `${path}: ${nested} form(s) rendered inside another form`);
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
} else {
  console.log("dist/ is not built: the bundle checks were skipped (run `deno task build`).");
}

console.log(`\n${issues.length} issue(s) in the template and bundle rules.`);
if (issues.length) {
  console.log(issues.map((i) => `  - ${i}`).join("\n"));
  exit(1);
}
