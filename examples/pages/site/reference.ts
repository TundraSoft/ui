/**
 * What the committed reference page of a component
 * (docs/reference/components-<name>.md, generated from the JSDoc by
 * scripts/build-docs.ts) says about its functions and their props, read
 * back at build time. The site prints that instead of running `deno doc`:
 * the pages are committed, and the site builds under Node and Bun too.
 */
import { type Html, html } from "@tundralibs/rapid/ui";
import { pathExists, readTextFile } from "@tundralibs/compat/file";
import { cellsOf } from "../../../scripts/reference-markdown.ts";

/** One prop as the reference's table has it. The text cells are Markdown; an empty one stays empty. */
export type PropDoc = { name: string; type: string; required: boolean; default: string; description: string };

/** A documented type: its table's rows (none for a union or an alias) and what it extends, as written. */
export type TypeDoc = { name: string; props: PropDoc[]; extends: string[] };

/** A documented function. `types` are the documented types its parameters name, in order. */
export type FunctionDoc = { name: string; signature: string; doc: string; types: string[] };

export type ReferencePage = { functions: FunctionDoc[]; types: Map<string, TypeDoc> };

const COLUMNS = ["Prop", "Type", "Required", "Default", "Description"];

const uncode = (cell: string) => cell.replace(/^`(.*)`$/, "$1");

/** The `### ` entries of one `## ` section, fenced code left alone: a sample may hold a line that looks like a heading. */
function entriesOf(markdown: string, section: string): { name: string; lines: string[] }[] {
  const out: { name: string; lines: string[] }[] = [];
  let fenced = false;
  let inside = false;
  for (const line of markdown.split("\n")) {
    if (line.startsWith("```")) fenced = !fenced;
    if (!fenced && line.startsWith("## ")) inside = line === `## ${section}`;
    else if (inside && !fenced && line.startsWith("### ")) out.push({ name: uncode(line.slice(4).trim()), lines: [] });
    else if (inside) out.at(-1)?.lines.push(line);
  }
  return out;
}

function propsIn(lines: string[], where: string): PropDoc[] {
  const rows = lines.filter((line) => line.startsWith("|")).map((line) =>
    cellsOf(line).map((cell) => cell.replace(/\\\|/g, "|"))
  );
  if (!rows.length) return [];
  if (rows[0]!.join() !== COLUMNS.join()) {
    throw new Error(`${where}: a props table has the columns ${rows[0]!.join(", ")}, expected ${COLUMNS.join(", ")}`);
  }
  return rows.slice(2).map(([name, type, required, fallback, description]) => ({
    name: uncode(name!),
    type: uncode(type!),
    required: required === "yes",
    default: fallback ?? "",
    description: description ?? "",
  }));
}

/** Reads a reference page's Functions and Types sections. */
export function parseReference(markdown: string): ReferencePage {
  const types = new Map<string, TypeDoc>();
  for (const { name, lines } of entriesOf(markdown, "Types")) {
    const ext = lines.find((line) => /^Extends `.*`\.$/.test(line));
    types.set(name, {
      name,
      props: propsIn(lines, name),
      extends: ext ? ext.slice("Extends ".length, -1).split(/(?<=`), (?=`)/).map(uncode) : [],
    });
  }
  const functions = entriesOf(markdown, "Functions").map(({ name, lines }) => {
    const open = lines.indexOf("```ts");
    const close = lines.indexOf("```", open + 1);
    const signature = lines.slice(open + 1, close).join("\n");
    const params = signature.slice(name.length, signature.lastIndexOf("): "));
    const named = [...new Set(params.match(/\b[A-Z]\w*/g) ?? [])].filter((type) => types.has(type));
    const doc = lines.slice(close + 1).join("\n").trim().split(/\n\s*\n/)[0]!.replace(/\s*\n\s*/g, " ");
    return { name, signature, doc, types: named };
  });
  return { functions, types };
}

/** The reference page's path in the repository. */
export const referencePath = (component: string): string => `docs/reference/components-${component}.md`;

/** The reference page on GitHub, where its Markdown is rendered. */
export const referenceUrl = (file: string): string =>
  `https://github.com/TundraSoft/ui/blob/main/docs/reference/${file}`;

/** The committed reference of a component; a missing page stops the build and says which. */
export async function readReference(component: string): Promise<ReferencePage> {
  const path = referencePath(component);
  if (!await pathExists(path)) {
    throw new Error(`${path} is missing: the ${component} page prints its props from it (run \`deno task docs\`)`);
  }
  return parseReference(await readTextFile(path));
}

export type PropsTable = { type: string; props: PropDoc[] };
export type FunctionProps = {
  fn: FunctionDoc;
  /** The tables printed under this function. */
  tables: PropsTable[];
  /** Types of its parameters whose table is printed under another function. */
  elsewhere: string[];
};

/**
 * Which table goes under which function. A type several functions take is
 * printed once, under the function it is named after (`DataTableProps`
 * under `DataTable`), else the first that takes it; the others point there.
 * What a type extends on the same page is printed after it.
 */
export function propsByFunction(ref: ReferencePage): FunctionProps[] {
  const wants = new Map<string, string[]>();
  for (const fn of ref.functions) {
    const seen: string[] = [];
    const visit = (name: string) => {
      const type = ref.types.get(name);
      if (!type || seen.includes(name)) return;
      seen.push(name);
      for (const ext of type.extends) for (const inner of ext.match(/\b[A-Z]\w*/g) ?? []) visit(inner);
    };
    fn.types.forEach(visit);
    wants.set(fn.name, seen.filter((name) => ref.types.get(name)!.props.length));
  }
  const home = new Map<string, string>();
  for (const [fn, types] of wants) for (const type of types) if (type === `${fn}Props`) home.set(type, fn);
  // The functions with props of their own come first: what those props extend goes with them.
  const named = [...wants].sort(([a], [b]) =>
    Number(wants.get(b)!.includes(`${b}Props`)) - Number(wants.get(a)!.includes(`${a}Props`))
  );
  for (const [fn, types] of named) for (const type of types) if (!home.has(type)) home.set(type, fn);
  return ref.functions.map((fn) => {
    const types = wants.get(fn.name)!;
    return {
      fn,
      tables: types.filter((t) => home.get(t) === fn.name).map((type) => ({ type, props: ref.types.get(type)!.props })),
      elsewhere: types.filter((t) => home.get(t) !== fn.name),
    };
  });
}

/**
 * The inline Markdown the reference uses, as `Html`: code spans, bold and
 * links. A backtick inside a code span is written with a backslash before
 * it. A link's address is relative to docs/reference/; `linkTo` says where
 * it goes from here.
 */
export function inlineMarkdown(text: string, linkTo: (href: string) => string): Html {
  return html`${
    text.split(/(\[(?:`[^`]+`|[^\]`]+)\]\([^()\s]+\)|`(?:\\`|[^`])+`|\*\*[^*]+\*\*)/).map((part) => {
      const link = part.match(/^\[(.+)\]\(([^()]+)\)$/);
      if (link) return html`<a href="${linkTo(link[2]!)}">${inlineMarkdown(link[1]!, linkTo)}</a>`;
      if (/^`.+`$/.test(part)) return html`<code>${part.slice(1, -1).replace(/\\`/g, "`")}</code>`;
      if (/^\*\*[^*]+\*\*$/.test(part)) return html`<strong>${part.slice(2, -2)}</strong>`;
      return part;
    })
  }`;
}
