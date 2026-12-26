/**
 * One component's page: what it is, how to import it, the page's sections
 * as links, the usage examples as TypeScript and the HTML they render, the
 * props of every exported function (from the committed reference page, see
 * reference.ts), every catalogued case live (the exhaustive inventory from
 * examples/shared/catalogue.ts), and the hooks: the CSS classes a theme can
 * target and the data-* attributes and events its script uses.
 */
import { type Html, html, render } from "@tundralibs/rapid/ui";
import { readTextFile } from "@tundralibs/compat/file";
import { Badge } from "../../../components/badge/badge.ts";
import { CodeBlock } from "../../../components/code/code.ts";
import { DataTable } from "../../../components/data-table/data-table.ts";
import { DescriptionList } from "../../../components/description-list/description-list.ts";
import { PageHeader } from "../../../components/page-header/page-header.ts";
import { Tabs } from "../../../components/tabs/tabs.ts";
import type { CatalogueEntry } from "../../shared/catalogue.ts";
import type { UsageExample } from "../../docs/usage.ts";
import { prettyHtml } from "../../docs/pretty-html.ts";
import { cssHooks, sharedHooks } from "../../docs/css-hooks.ts";
import { type EventDoc, jsHooks } from "../../docs/js-hooks.ts";
import { COMPONENTS } from "./nav.ts";
import {
  type FunctionProps,
  inlineMarkdown,
  type PropDoc,
  propsByFunction,
  readReference,
  referenceUrl,
} from "./reference.ts";

/** A section with an anchored heading — the building block of every page. */
export const section = (id: string, title: string, body: Html, intro?: string | Html): Html =>
  html`
    <section class="site-section" id="${id}">
      <h2 class="site-section__title">${title}</h2>${intro
        ? html`<p class="site-section__intro">${intro}</p>`
        : ""}${body}
    </section>
  `;

/** A wrapping row of code-styled chips (class names, attributes, events). */
export const chips = (items: string[]): Html =>
  html`<div class="site-chips">${items.map((label) => Badge({ label, mono: true }))}</div>`;

/** One line of prose: its `code` spans become `<code>`, the rest is escaped as usual. */
export const prose = (text: string): Html =>
  html`${text.split(/(`[^`]+`)/).map((part) => /^`.+`$/.test(part) ? html`<code>${part.slice(1, -1)}</code>` : part)}`;

/** Every `export function Name(` in a module. */
async function exportedFunctions(file: string): Promise<string[]> {
  return [...(await readTextFile(file)).matchAll(/export function ([A-Za-z]\w*)[<(]/g)].map((m) => m[1]!);
}

/** The events, each with what it carries and when it fires. */
const eventList = (events: EventDoc[]): Html =>
  html`<ul class="stack stack--sm">${
    events.map((event) =>
      html`<li><code>${event.name}</code>${event.cancelable ? " (can be cancelled)" : ""}${
        event.detail.length
          ? html`
            <code>{ ${event.detail.join(", ")} }</code>
          `
          : ""
      }${event.text ? html`: ${prose(event.text)}` : ""}</li>`
    )
  }</ul>`;

/** The live cases. Ids and data-* hooks are what examples/tests/test-catalogue.ts drives. */
function casesHtml(entry: CatalogueEntry): Html {
  return html`
    <section class="site-section cat-section" id="cat-${entry.name}" data-catalogue="${entry.name}">
      <h2 class="site-section__title">Examples</h2>
      <p class="site-section__intro">Every variant, size and state the component declares — ${String(
        entry.cases.length,
      )} cases.</p>${entry.cases.map((k) =>
        html`
          <div class="cat-case" data-case="${k.label}">
            <p class="cat-case__label">${prose(k.label)}</p>
            <div class="cat-case__body">${k.html}</div>
          </div>
        `
      )}
    </section>
  `;
}

function usageHtml(name: string, examples: UsageExample[], snippets: string[]): Html {
  if (!examples.length) return html``;
  return section(
    "usage",
    "Usage",
    html`${
      examples.map((ex, i) => {
        const id = `usage-${name}-${i}`;
        return html`
          <div class="site-usage">
            <h3 class="site-usage__title">${prose(ex.title)}</h3>${ex.note
              ? html`<p class="text-muted">${prose(ex.note)}</p>`
              : ""}${Tabs({
                id,
                items: [
                  {
                    id: `${id}-ts`,
                    label: "TypeScript",
                    content: CodeBlock({ code: snippets[i] ?? "", language: "ts", maxHeight: "md" }),
                  },
                  {
                    id: `${id}-html`,
                    label: "HTML",
                    content: CodeBlock({ code: prettyHtml(render(ex.render())), language: "html", maxHeight: "md" }),
                  },
                ],
              })}
          </div>
        `;
      })
    }`,
    "Real call sites: the template call in a rAPId route, and the markup it renders for a plain HTML page.",
  );
}

/** The id of a type's props table, for the links to it. */
const propsId = (type: string) => `props-${type.toLowerCase()}`;

/** Every exported function with the table of its props, as the component's reference page documents them. */
async function propsHtml(name: string): Promise<Html> {
  const file = `components-${name}.md`;
  // The component's own function first (Card before CardMedia), the rest in the reference's order.
  const main = ({ fn }: FunctionProps) => Number(fn.name.toLowerCase() === name.replaceAll("-", ""));
  const functions = propsByFunction(await readReference(name)).sort((a, b) => main(b) - main(a));
  const printed = new Set(functions.flatMap((f) => f.tables.map((t) => propsId(t.type))));
  // A type printed on this page is linked here; anything else is a heading of the reference.
  const linkTo = (href: string) => {
    if (/^https?:/.test(href)) return href;
    if (!href.startsWith("#")) return referenceUrl(href);
    return printed.has(`props-${href.slice(1)}`) ? `#props-${href.slice(1)}` : referenceUrl(file + href);
  };
  const text = (markdown: string) => inlineMarkdown(markdown, linkTo);
  // One element per cell: a card on a phone lays the cell's children out as a grid.
  const cell = (markdown: string) => markdown ? html`<span>${text(markdown)}</span>` : "";
  const typeLink = (type: string) => html`<a href="#${propsId(type)}"><code>${type}</code></a>`;
  return section(
    "props",
    "Props",
    html`${
      functions.map(({ fn, tables, elsewhere }) =>
        html`
          <div class="site-props" data-props-of="${fn.name}">
            <h3 class="site-usage__title"><code>${fn.name}()</code></h3>
            <p class="site-props__signature"><code>${fn.signature}</code></p>${fn.doc
              ? html`<p class="site-section__intro">${text(fn.doc)}</p>`
              : ""}${elsewhere.length
              ? html`<p class="site-section__intro">See also ${
                elsewhere.map((type, i) => html`${i ? ", " : ""}${typeLink(type)}`)
              }.</p>`
              : ""}${tables.map(({ type, props }) =>
                DataTable<PropDoc>({
                  id: propsId(type),
                  ariaLabel: type,
                  density: "compact",
                  responsive: "cards",
                  attrs: { class: "site-props__table" },
                  rows: props,
                  rowKey: (prop) => prop.name,
                  columns: [
                    {
                      key: "name",
                      label: "Name",
                      render: (prop) =>
                        html`<code>${prop.name}</code>${
                          prop.required
                            ? html`
                              <span class="site-props__required">required</span>
                            `
                            : ""
                        }`,
                    },
                    { key: "type", label: "Type", render: (prop) => html`<code>${prop.type}</code>` },
                    { key: "default", label: "Default", render: (prop) => cell(prop.default) },
                    { key: "description", label: "Description", render: (prop) => cell(prop.description) },
                  ],
                })
              )}
          </div>
        `
      )
    }`,
    html`What each function takes. The types they refer to are in the <a href="${
      referenceUrl(file)
    }">full reference</a>.`,
  );
}

/** The CSS classes, script attributes and events; nothing for a component that has none of them. */
async function hooksHtml(name: string): Promise<Html | undefined> {
  const dir = `components/${name}`;
  // Its own stylesheet's classes, and the ones styles/shared.css draws for it.
  const css = [...new Set([...await cssHooks(`${dir}/${name}.css`), ...await sharedHooks(name)])]
    .sort()
    .map((cls) => `.${cls}`);
  const js = await jsHooks(`${dir}/${name}.js`, name);
  const items = [
    css.length ? { term: "CSS classes", description: chips(css) } : undefined,
    js.attrs.length ? { term: "Script attributes", description: chips(js.attrs) } : undefined,
    js.events.length ? { term: "Events", description: eventList(js.events) } : undefined,
    js.listens.length ? { term: "Events it listens to", description: eventList(js.listens) } : undefined,
  ].filter((x) => x !== undefined);
  if (!items.length) return undefined;
  return section("hooks", "Hooks", DescriptionList({ items, layout: "inline", divided: true }));
}

/** The page's sections as links, in the order they come. */
const onThisPage = (links: { id: string; label: string }[]): Html =>
  html`
    <nav class="site-toc" aria-labelledby="on-this-page">
      <h2 class="site-toc__title" id="on-this-page">On this page</h2>
      <ul class="site-toc__list">${links.map((link) => html`<li><a href="#${link.id}">${link.label}</a></li>`)}</ul>
    </nav>
  `;

export async function componentPage(
  entry: CatalogueEntry,
  context: { group: string },
  usage: UsageExample[],
  snippets: string[],
): Promise<Html> {
  const info = COMPONENTS[entry.name]!;
  const fns = await exportedFunctions(`components/${entry.name}/${entry.name}.ts`);
  const importLine = `import { ${fns.join(", ")} } from "@tundralibs/ui/${entry.name}";`;
  const hooks = await hooksHtml(entry.name);
  return html`${
    PageHeader({
      title: info.label,
      subtitle: prose(info.blurb),
      badge: Badge({ label: context.group, tone: "neutral" }),
    })
  }${CodeBlock({ code: importLine, language: "ts", attrs: { class: "site-import" } })}${
    onThisPage([
      ...(usage.length ? [{ id: "usage", label: "Usage" }] : []),
      { id: "props", label: "Props" },
      { id: `cat-${entry.name}`, label: "Examples" },
      ...(hooks ? [{ id: "hooks", label: "Hooks" }] : []),
    ])
  }${usageHtml(entry.name, usage, snippets)}${await propsHtml(entry.name)}${casesHtml(entry)}${hooks ?? ""}`;
}
