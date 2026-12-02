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
  const legacy = out(DataTable<Row>({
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
  check(
    fnv(legacy) === "62463f98",
    `DataTable: the markup of a table without the opt-in props changed (hash ${fnv(legacy)})`,
  );
  for (const added of ["data-table__expand", "data-table__filters", "data-table__columns", "data-filter-", "hidden="]) {
    check(!legacy.includes(added), `DataTable: "${added}" appears in a table that asked for none of it`);
  }
  check(count(legacy, "data-col=") === 1, "DataTable: cells are keyed (data-col) without columnToggle or a filter");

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
        label: `Actions for ${r.name}`,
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
  const detailRows = [...all.matchAll(/<tr class="data-table__detail"[^>]*>/g)].map((m) => m[0]);
  check(
    detailRows.length === 3 &&
      detailRows.every((tag) => !tag.includes("data-row-key") && tag.includes("data-filter-follow")) &&
      detailRows.filter((tag) => tag.includes("data-open")).length === 1 &&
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
      client.includes("data-filter-empty hidden>No matching rows.") &&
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
