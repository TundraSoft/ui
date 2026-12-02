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
import { Combobox, ComboboxList, TagInput } from "../../components/combobox/combobox.ts";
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
import { picksFrom, tagsFrom } from "../../shared/compose.ts";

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

/* ------------------------------------- creatable Combobox and TagInput */
{
  const cities = [{ value: "accra", label: "Accra" }, { value: "athens", label: "Athens", disabled: true }];
  // The formatter reflows templates: read the markup with its whitespace
  // collapsed (one space inside a tag, none between tags).
  const out = (markup: Html) => render(markup).replace(/\s+/g, " ").replace(/ >/g, ">").replace(/> </g, "><").trim();
  const tag = (markup: string, pattern: RegExp) => markup.match(pattern)?.[0] ?? "";
  const entry = (markup: string) => tag(markup, /<input class="combobox__input"[^>]*>/);

  // Untouched unless asked: the text box of a plain Combobox is never
  // submitted, its value input is live, and nothing of the new parts shows.
  const plain = out(Combobox({ id: "c", name: "city", options: cities, selected: "accra" }));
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
  const made = out(Combobox({ id: "c", name: "city", options: cities, creatable: true, selected: "Zanzibar" }));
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
      selected: ["accra", "Zanzibar"],
    }),
  );
  check(
    count(tokens, 'name="stops-new"') === 2 &&
      tokens.includes('<input type="hidden" name="stops-new" value="Zanzibar" data-combobox-new>') &&
      !tokens.includes('name="stops-new" value="accra"') && !/\srequired/.test(entry(tokens)),
    `Combobox creatable multi: only a created token has a <name>-new twin (${tokens.slice(0, 700)})`,
  );
  check(
    tokens.includes('id="c-selected" data-combobox-selected>2 selected: Accra, Zanzibar.</span>') &&
      tokens.includes('role="status" data-combobox-status') && entry(tokens).includes('aria-describedby="c-selected"'),
    "Combobox multi: the input is not described by its tokens, or has no status region",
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
    !offered({ query: "zanzibar", multi: true, selected: ["Zanzibar"] }),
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
    ComboboxList({ id: "c", query: "Zan", options: [], create: " Zan ", createLabel: 'New city "{value}"' }),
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
      selected: ["accra", "Zanzibar"],
    }),
  );
  check(
    /\sdisabled=""/.test(entry(off)) && count(off, /<input type="hidden"[^>]*disabled=""/g) === 3 &&
      count(off, /<button type="button" class="combobox__token-remove"[^>]*disabled=""/g) === 2 &&
      tag(off, /<div class="combobox[^>]*>/).includes("combobox--disabled"),
    `Combobox disabled: something can still be posted or removed (${off.slice(0, 600)})`,
  );
  const failed = out(Combobox({ id: "c", name: "city", options: cities, error: "Pick another.", hint: "Any city." }));
  check(
    failed.includes('<p class="form-field__error" id="c-error" role="alert">Pick another.</p>') &&
      entry(failed).includes('aria-invalid="true"') && entry(failed).includes('aria-describedby="c-error"') &&
      /<span class="form-field__help" hidden="">Any city\.<\/span>/.test(failed) &&
      tag(failed, /<div class="combobox[^>]*>/).includes("combobox--invalid"),
    `Combobox error: not rendered as the field's error (${failed.slice(-300)})`,
  );

  // TagInput, as markup: one text box, named for the field, holding the
  // list — trimmed, de-duplicated — and nothing a no-script page cannot use.
  const tags = out(
    TagInput({ id: "t", name: "tags", label: "Tags", value: [" design ", "ops", "Design", ""], required: true }),
  );
  check(
    count(tags, "<input") === 1 && entry(tags).includes('name="tags"') && entry(tags).includes('value="design, ops"') &&
      /\srequired=""/.test(entry(tags)) && entry(tags).includes('data-combobox-required="Add at least one tag."') &&
      !tags.includes("combobox__token") && !entry(tags).includes("role=") && !tags.includes("combobox__list") &&
      !tags.includes("<template"),
    `TagInput: the markup is not one named text box holding the list (${tags})`,
  );
  check(
    tags.includes("data-tag-input") && tags.includes('data-tag-separators="[&quot;,&quot;]"') &&
      !/data-tag-(max|max-length|pattern)=/.test(tags) && !/data-msg-/.test(tags) &&
      !/data-label-(remove|added)=/.test(tags) &&
      tags.includes('data-label-selected="{count} added: {list}."'),
    `TagInput: rules or labels nobody set are rendered (${tag(tags, /<div class="combobox[^>]*>/)})`,
  );
  const ruled = out(TagInput({
    id: "t",
    name: "tags",
    ariaLabel: "Tags",
    separators: [" ", ""],
    value: ["a", "b"],
    max: 3,
    maxLength: 8,
    pattern: "[a-z]+",
    addOnBlur: false,
    labels: { remove: "Drop {label}", max: "Three is plenty." },
  }));
  check(
    entry(ruled).includes('value="a b"') && ruled.includes('data-tag-separators="[&quot; &quot;]"') &&
      ruled.includes('data-tag-max="3"') && ruled.includes('data-tag-max-length="8"') &&
      ruled.includes('data-tag-pattern="[a-z]+"') && ruled.includes('data-tag-blur="false"') &&
      entry(ruled).includes('data-msg-max="Three is plenty."') && entry(ruled).includes("data-msg-max-length=") &&
      entry(ruled).includes("data-msg-pattern=") && ruled.includes('data-label-remove="Drop {label}"') &&
      entry(ruled).includes('aria-label="Tags"') && !/maxlength=|\spattern=/.test(entry(ruled)),
    `TagInput: separators, rules or labels do not reach the markup (${ruled})`,
  );
  check(
    out(TagInput({ id: "t", name: "tags", separators: [] })).includes('data-tag-separators="[&quot;,&quot;]"'),
    "TagInput: no separator at all must fall back to the comma",
  );
  // With suggestions it is a combobox: a listbox, the picked ones ticked,
  // and the row to clone.
  const suggest = out(
    TagInput({ id: "t", name: "tags", label: "Tags", value: ["deno"], suggestions: ["deno", "node"] }),
  );
  check(
    entry(suggest).includes('role="combobox"') && entry(suggest).includes('aria-controls="t-list"') &&
      entry(suggest).includes('data-combobox-open-on="type"') &&
      /<div class="combobox__list" id="t-list" role="listbox" aria-multiselectable="true" aria-labelledby="t-label" hidden>/
        .test(suggest) &&
      /aria-selected="true"[^>]*data-value="deno"/.test(suggest) && suggest.includes("data-combobox-hide-selected") &&
      suggest.includes("<template data-combobox-create-template>") &&
      suggest.includes('data-label-create="Add &quot;{value}&quot;"'),
    `TagInput suggestions: not a creatable multi combobox (${suggest.slice(0, 900)})`,
  );
  check(
    nestedForms(out(Form({ id: "f", content: html`${suggest}` }))) === 0 && !suggest.includes("<form"),
    "TagInput renders a form",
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
