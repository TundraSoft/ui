/**
 * The HTML blocks of docs/UI-Recipes.md, printed from what recipes.ts
 * renders. A block follows a `<!-- recipe-html: <name> -->` comment;
 * `deno task docs` rewrites it, and test-templates.ts fails when the
 * committed guide differs.
 */
import { prettyHtml } from "./pretty-html.ts";
import { rendered } from "./recipes.ts";

/** One element of a pretty-printed render: from the first line that holds `start` to its closing tag. */
function cut(pretty: string, start: string): string {
  const lines = pretty.split("\n");
  const from = lines.findIndex((line) => line.includes(start));
  if (from < 0) throw new Error(`recipe-html: nothing in the render holds ${start}`);
  const pad = lines[from]!.match(/^ */)![0];
  const to = lines.findIndex((line, i) => i > from && line.startsWith(`${pad}</`));
  return lines.slice(from, to + 1).map((line) => line.slice(pad.length)).join("\n");
}

const contact = prettyHtml(rendered.contact!);

const blocks: Readonly<Record<string, string>> = {
  shell: prettyHtml(rendered.shell!),
  signin: prettyHtml(rendered.signin!),
  signinError: prettyHtml(rendered.signinError!),
  // The guide's plain page has no lazy region: the tiles are in it from the start.
  dashboard: prettyHtml(
    rendered.dashboard!.replace(
      /<div id="stats"[\s\S]*?(?=<div class="grid)/,
      `<div id="stats">${rendered.stats}</div>`,
    ),
  ),
  invoices: prettyHtml(rendered.invoices!),
  upload: prettyHtml(rendered.upload!),
  search: prettyHtml(rendered.search!),
  toast: [
    `<template id="reminder-toast">`,
    prettyHtml(rendered.toast!).replace(/^/gm, "  "),
    `</template>`,
    "",
    `<button type="button" class="btn btn--sm" data-toast-open="#reminder-toast">Send reminder</button>`,
  ].join("\n"),
  "contact-email": cut(contact, "data-email-domains"),
  "contact-phone": `${cut(contact, "data-tel-countries")}\n\n${cut(contact, "data-url-scheme")}`,
};

const BLOCK = /(<!-- recipe-html: ([\w-]+) -->\n\n```html\n)[\s\S]*?(```)/g;

/** The guide with every marked block replaced by its render. Throws on an unknown name, or on a block the guide lacks. */
export function withRecipeHtml(markdown: string): string {
  const used = new Set<string>();
  const out = markdown.replace(BLOCK, (_all, open: string, name: string, close: string) => {
    const block = blocks[name];
    if (block === undefined) throw new Error(`recipe-html: no block named ${name}`);
    used.add(name);
    return `${open}${block}\n${close}`;
  });
  const missing = Object.keys(blocks).filter((name) => !used.has(name));
  if (missing.length) throw new Error(`recipe-html: docs/UI-Recipes.md has no block for ${missing.join(", ")}`);
  return out;
}
