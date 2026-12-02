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
import { DatePicker } from "../../components/datepicker/datepicker.ts";
import { Dropzone } from "../../components/dropzone/dropzone.ts";
import { FormField } from "../../components/form-field/form-field.ts";
import { Form } from "../../components/form/form.ts";
import { Input } from "../../components/input/input.ts";
import { Lightbox } from "../../components/lightbox/lightbox.ts";
import { Sidebar } from "../../components/sidebar/sidebar.ts";
import { SiteFooter } from "../../components/site-footer/site-footer.ts";
import { Switch } from "../../components/switch/switch.ts";
import { TimePicker } from "../../components/timepicker/timepicker.ts";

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
  const { CHIP_LABELS, Chip } = await import("../../components/badge/badge.ts");
  const { BANNER_LABELS, Banner } = await import("../../components/banner/banner.ts");
  const { BREADCRUMB_LABELS, Breadcrumb } = await import("../../components/breadcrumb/breadcrumb.ts");
  const { COPY_BUTTON_LABELS, CopyButton } = await import("../../components/button/button.ts");
  const { CALENDAR_LABELS, Calendar } = await import("../../components/calendar/calendar.ts");
  const { CARD_LABELS, Card } = await import("../../components/card/card.ts");
  const { CARD_FIELDS_LABELS, CardFields } = await import("../../components/card-fields/card-fields.ts");
  const { CAROUSEL_LABELS, Carousel } = await import("../../components/carousel/carousel.ts");
  const { CHART_TEXT, Chart } = await import("../../components/chart/chart.ts");
  const { CODE_BLOCK_LABELS, CodeBlock } = await import("../../components/code/code.ts");
  const { COLOR_PICKER_LABELS, ColorPicker } = await import("../../components/color-picker/color-picker.ts");
  const { COMMAND_LABELS, Command, CommandList } = await import("../../components/command/command.ts");
  const { CONSENT_BANNER_LABELS, ConsentBanner } = await import("../../components/consent/consent.ts");
  const { ContextMenu } = await import("../../components/context-menu/context-menu.ts");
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
    options: { script?: string; own?: boolean; allow?: string[] } = {},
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
    const source = await readTextFile(options.script);
    for (const attr of emitted) {
      check(source.includes(`"${attr}"`), `${name}: ${attr} is emitted and ${options.script} never reads it`);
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
  {
    const l = marked(COPY_BUTTON_LABELS);
    await translated(
      "CopyButton",
      COPY_BUTTON_LABELS,
      out(html`${CopyButton({ value: "1", labels: l })}${CopyButton({ value: "1", label: false, labels: l })}`),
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
    await translated("Calendar", CALENDAR_LABELS, out(html`${year}`));
  }
  await translated("Card", CARD_LABELS, out(Card({ href: "#", body: "1", labels: marked(CARD_LABELS) })));
  await translated(
    "CardFields",
    CARD_FIELDS_LABELS,
    out(CardFields({ luhn: true, labels: marked(CARD_FIELDS_LABELS) })),
    { script: "components/card-fields/card-fields.js" },
  );
  await translated(
    "Carousel",
    CAROUSEL_LABELS,
    out(Carousel({ ariaLabel: "1", items: [html`2`, html`3`], labels: marked(CAROUSEL_LABELS) })),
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
  );
  await translated(
    "ColorPicker",
    COLOR_PICKER_LABELS,
    out(ColorPicker({
      id: "c",
      value: "#000000",
      alpha: true,
      presets: ["#000000"],
      labels: marked(COLOR_PICKER_LABELS),
    })),
    { script: "components/color-picker/color-picker.js" },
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
    out(ConsentBanner({ title: "1", body: "2", labels: marked(CONSENT_BANNER_LABELS) })),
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
    { script: "components/datetimepicker/datetimepicker.js", own: false },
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
      files: [{ name: "1", progress: 40 }, { name: "2", removeHref: "/r" }],
      labels: marked(DROPZONE_LABELS),
    })),
    { script: "components/dropzone/dropzone.js" },
  );
  {
    const l = marked(EDITOR_LABELS);
    await translated(
      "Editor",
      EDITOR_LABELS,
      out(html`${Editor({ id: "m", name: "m", labels: l })}${Editor({ id: "h", name: "h", mode: "html", labels: l })}`),
      // The code-block form's language options are identifiers, not words.
      {
        script: "components/editor/editor.js",
        allow: ["js", "ts", "html", "css", "json", "bash", "sql", "python"],
      },
    );
  }
  await translated(
    "Form",
    FORM_LABELS,
    out(PlainForm({ validate: true, content: html``, labels: marked(FORM_LABELS) })),
    { script: "components/form/form.js" },
  );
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
        !row.includes("dropzone__remove"),
      `Dropzone: no pending row in a <template data-dropzone-row> (${row || zone})`,
    );
    const script = await readTextFile("components/dropzone/dropzone.js");
    check(
      script.includes("template[data-dropzone-row]") && script.includes("cloneNode(true)"),
      "dropzone.js does not clone the template's row",
    );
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
    has("BackToTop label", BackToTop({ label: "old" }), 'aria-label="old"', 'title="old"');
    has("BackToTop ariaLabel", BackToTop({ label: "old", ariaLabel: "new" }), 'aria-label="new"');
    has("Carousel label", Carousel({ label: "old", items: [] }), 'aria-label="old"');
    has("Carousel ariaLabel", Carousel({ label: "old", ariaLabel: "new", items: [] }), 'aria-label="new"');
    has("ColorPicker label", ColorPicker({ id: "c", label: "old" }), 'aria-label="old"');
    has("ColorPicker ariaLabel", ColorPicker({ id: "c", label: "old", ariaLabel: "new" }), 'aria-label="new"');
    has(
      "Command label / placeholder / emptyText",
      Command({ id: "c", items: [], label: "old", placeholder: "find", emptyText: "none" }),
      'aria-label="old"',
      'placeholder="find"',
      ">none<",
      'data-label-empty="none"',
    );
    has("Command ariaLabel", Command({ id: "c", items: [], label: "old", ariaLabel: "new" }), 'aria-label="new"');
    has("ContextMenu label", ContextMenu({ id: "c", content: html``, label: "old" }), 'aria-label="old"');
    has(
      "ContextMenu ariaLabel",
      ContextMenu({ id: "c", content: html``, label: "old", ariaLabel: "new" }),
      'aria-label="new"',
    );
    has("Lightbox label", Viewer({ id: "l", items: [], label: "old" }), 'aria-label="old"');
    has("Lightbox ariaLabel", Viewer({ id: "l", items: [], label: "old", ariaLabel: "new" }), 'aria-label="new"');
    has("Editor label", Editor({ id: "e", name: "e", mode: "html", label: "old" }), 'aria-label="old"');
    const named = has(
      "Editor ariaLabel",
      Editor({ id: "e", name: "e", mode: "html", label: "old", ariaLabel: "new" }),
      'aria-label="new"',
    );
    check(!named.includes('aria-label="old"'), "Editor: ariaLabel must win over label");
    has("Avatar statusLabel", Avatar({ initials: "1", status: "busy", statusLabel: "old" }), ">old<");
    has("CopyButton doneLabel", CopyButton({ value: "1", doneLabel: "old" }), "old</span>", 'data-copy-announce="old"');
    has("CodeBlock copyLabel", CodeBlock({ code: "1", copyLabel: "old" }), 'aria-label="old"');
    has(
      "ConsentBanner accept / reject",
      ConsentBanner({ title: "1", body: "2", accept: "yes", reject: "no" }),
      ">yes<",
      ">no<",
    );
    has(
      "DateTimePicker clearLabel / messages.date",
      DateTimePicker({ id: "d", name: "d", clearable: true, clearLabel: "old", messages: { date: "when" } }),
      ">old</button>",
      'data-msg-date="when"',
      'data-label-date-required="when"',
    );
    has(
      "Dropdown searchLabel / searchPlaceholder / emptyText",
      Dropdown({
        id: "d",
        trigger: "1",
        content: html``,
        searchLabel: "find",
        searchPlaceholder: "type",
        emptyText: "none",
      }),
      'aria-label="find"',
      'placeholder="type"',
      ">none<",
    );
    has(
      "CardFields messages.luhn / expired",
      CardFields({ luhn: true, messages: { luhn: "sum", expired: "late" } }),
      'data-msg-luhn="sum"',
      'data-label-luhn="sum"',
      'data-msg-expired="late"',
      'data-label-expired="late"',
    );
    // A prop set at the call site wins over the same entry of `labels`.
    has(
      "Dropdown emptyText over labels.empty",
      Dropdown({ id: "d", trigger: "1", content: html``, emptyText: "prop", labels: { empty: "label" } }),
      ">prop<",
    );
  }
}

console.log(`\n${issues.length} issue(s) in the template and bundle rules.`);
if (issues.length) {
  console.log(issues.map((i) => `  - ${i}`).join("\n"));
  exit(1);
}
