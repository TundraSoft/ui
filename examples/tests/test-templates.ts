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
import { Navbar } from "../../components/navbar/navbar.ts";
import { Sidebar } from "../../components/sidebar/sidebar.ts";
import { SiteFooter } from "../../components/site-footer/site-footer.ts";
import { Switch } from "../../components/switch/switch.ts";
import { TabLinks, Tabs } from "../../components/tabs/tabs.ts";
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

/* ------------------------------------- Navbar: the markup that must not move */
{
  // Brevily's website and console style .navbar* themselves: a Navbar that
  // uses none of the panel props renders, byte for byte, what it always has.
  const plain = out(Navbar({
    id: "n",
    brand: "Acme",
    links: [{ href: "/", label: "Home", active: true }, { href: "/docs", label: "Docs" }],
    actions: "Sign in",
  }));
  const expected = '\n    <nav  class="navbar" id="n"><div class="navbar__brand">Acme</div>\n' +
    '        <button type="button" class="navbar__toggle js-only" data-toggle="#n-nav" aria-expanded="false"\n' +
    '          aria-controls="n-nav" aria-label="Toggle navigation">&#9776;</button><div class="navbar__nav"\n' +
    '          id="n-nav"><a class="navbar__link navbar__link--active" href="/">Home</a>' +
    '<a class="navbar__link" href="/docs">Docs</a></div>\n' +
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
        items: [
          { href: "/a", label: "Analytics", description: "Clicks & <referrers>", icon: html`<svg></svg>` },
          { href: "/b", label: "Link pages", active: true, attrs: { "data-action": "/b", class: "mine" } },
        ],
      },
      { href: "/docs", label: "Docs $& all", items: [{ href: "/docs/start", label: "Start" }] },
      {
        label: "Platform",
        mega: [{ title: "Build", items: [{ href: "/links", label: "Short links" }] }, {
          items: [{ href: "/qr", label: "QR" }],
        }],
        featured: html`<p>Featured</p>`,
      },
      { href: "/about", label: "About", mega: html`<p>Own markup</p>` },
      { href: "/pricing", label: "Pricing", items: [] },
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
  const defaults = out(Navbar({ links: [{ href: "/docs", label: "Docs", items: [{ href: "/x", label: "X" }] }] }));
  check(
    defaults.includes('aria-label="Docs submenu"') && defaults.includes('id="navbar-nav-panel-0"'),
    `Navbar: default labels / ids (${defaults.slice(0, 500)})`,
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
    items: [{ label: "One", href: "/one", current: true }],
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
