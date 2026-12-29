/**
 * Generates docs/reference/*.md — one page per component, layout and
 * template module — from `deno doc --json` output (.docs-api.json, written
 * by the `docs` task) plus the module's own CSS and JS: every exported
 * function with its signature and JSDoc, every exported type with its
 * properties (JSDoc per prop) or union members, constants, the CSS class
 * hooks a theme can target, the data-* attributes the behaviour script
 * uses, and the events it fires (whether each can be cancelled and what its
 * `detail` holds: the `@event` lines, see examples/docs/js-hooks.ts). It
 * also prints the HTML blocks of docs/UI-Recipes.md. Committed, and checked for drift in CI, so the
 * reference can never lag the code.
 *
 * Runtime-agnostic via @tundralibs/compat (the `deno doc` step itself is
 * Deno-only — it is the one dev tool that needs Deno; the generated files
 * are what ship).
 */
import { ensureDir, readTextFile, writeTextFile } from "@tundralibs/compat/file";
import { render } from "@tundralibs/rapid/ui";
import { usage } from "../examples/docs/usage.ts";
import { prettyHtml } from "../examples/docs/pretty-html.ts";
import { usageSnippets } from "../examples/docs/snippets.ts";
import { cssHooks, SHARED_CSS, sharedHooks } from "../examples/docs/css-hooks.ts";
import { type EventDoc, jsHooks, sharedEvents } from "../examples/docs/js-hooks.ts";
import { withRecipeHtml } from "../examples/docs/recipe-html.ts";
import {
  checkDescribed,
  checkTables,
  code,
  docText,
  type JsDoc,
  type LinkTo,
  mdTable,
  type Param,
  paramName,
  propsOf,
  propsTable,
  type TsType,
  typeRepr,
  undescribed,
} from "./reference-markdown.ts";

type Decl = {
  kind: string;
  declarationKind?: string;
  jsDoc?: JsDoc;
  def?: {
    tsType?: TsType;
    typeParams?: { name: string }[];
    params?: Param[];
    returnType?: TsType;
    kind?: string;
  };
};
type Symbol = { name: string; declarations: Decl[] };
type Api = { nodes: Record<string, { symbols: Symbol[] }> };

const api = JSON.parse(await readTextFile(".docs-api.json")) as Api;
const files = Object.keys(api.nodes);
const rootUrl = (() => {
  const f = files.find((k) => k.includes("/components/")) ?? files[0] ?? "";
  return f.slice(0, f.indexOf("/components/"));
})();
const rel = (fileUrl: string) => fileUrl.replace(rootUrl + "/", "");
function signature(name: string, d: Decl): string {
  const f = d.def ?? {};
  const tp = f.typeParams?.length ? `<${f.typeParams.map((t) => t.name).join(", ")}>` : "";
  const params = (f.params ?? []).map((p) => {
    const t = p.kind === "assign" && p.left ? p.left.tsType : p.tsType;
    const name = p.kind === "assign" && p.left ? `${paramName(p.left)}?` : `${paramName(p)}${p.optional ? "?" : ""}`;
    return `${name}: ${typeRepr(t)}`;
  }).join(", ");
  return `${name}${tp}(${params}): ${typeRepr(f.returnType)}`;
}

const snippets = await usageSnippets();

type Entry = { name: string; decl: Decl };
type Module = {
  id: string;
  file: string;
  entries: Entry[];
  css?: string;
  js?: string;
  group: "components" | "layouts" | "templates" | "package";
};

const modules: Module[] = [];
for (const [fileUrl, { symbols }] of Object.entries(api.nodes)) {
  const file = rel(fileUrl);
  const entries: Entry[] = [];
  for (const s of symbols) {
    for (const d of s.declarations) {
      if (d.declarationKind === "export" && ["function", "typeAlias", "variable"].includes(d.kind)) {
        entries.push({ name: s.name, decl: d });
      }
    }
  }
  if (!entries.length) continue;
  const m = file.match(/^(components|layouts)\/([a-z-]+)\/[a-z-]+\.ts$/);
  if (m) {
    modules.push({
      id: m[2],
      file,
      entries,
      css: `${m[1]}/${m[2]}/${m[2]}.css`,
      js: `${m[1]}/${m[2]}/${m[2]}.js`,
      group: m[1] as Module["group"],
    });
  } else if (/^layouts\/mod\.ts$/.test(file)) {
    continue; // the barrel re-exports what the per-layout pages document
  } else if (/^templates\/[a-z]+\.ts$/.test(file)) {
    modules.push({ id: file.replace(/^templates\/|\.ts$/g, ""), file, entries, group: "templates" });
  } else if (/^(assets|version)\.ts$/.test(file) || /^shared\/[a-z]+\.ts$/.test(file)) {
    modules.push({ id: file.replace(/\.ts$/, "").replace("/", "-"), file, entries, group: "package" });
  }
}
modules.sort((a, b) => a.group.localeCompare(b.group) || a.id.localeCompare(b.id));

/** The phone tab bar of RailLayout and SidebarLayout. */
const TAB_BAR_CSS = "layouts/tab-bar.css";

/**
 * Props and functions allowed to have no description, as
 * `"components/x/x.ts XProps.name": "why"`. Only for one whose effect the code
 * does not settle; an entry that is described by now fails the build.
 */
const UNDESCRIBED: Record<string, string> = {};

// Before anything is written: every exported prop and function says what it is.
checkDescribed(
  Object.entries(api.nodes).filter(([url]) => modules.some((m) => m.file === rel(url)))
    .flatMap(([url, { symbols }]) => undescribed(rel(url), symbols)),
  UNDESCRIBED,
);

const exportPath = (m: Module): string => {
  if (m.group === "components") return `@tundralibs/ui/${m.id}`;
  if (m.group === "layouts") return `@tundralibs/ui/layouts/${m.id}`;
  if (m.group === "templates") return `@tundralibs/ui/templates/${m.id}`;
  if (m.id === "assets" || m.id === "version") return `@tundralibs/ui/${m.id}`;
  return `@tundralibs/ui/${m.id.replace("-", "/")}`;
};

const pageOf = (m: Module) => `${m.group}-${m.id}.md`;
/** The page that documents each exported name, for `{@link Name}`. */
const homes = new Map<string, Module>();
for (const m of modules) for (const e of m.entries) if (!homes.has(e.name)) homes.set(e.name, m);

/** The events of a script as a table: what it fires, or what a page can send it. */
const eventTable = (events: EventDoc[], extra?: (e: EventDoc) => string) =>
  mdTable(
    ["Event", "Can be cancelled", "`detail`", "When", ...(extra ? ["Script"] : [])],
    events.map((e) => [
      code(e.name),
      e.cancelable ? "yes" : "",
      e.detail.map(code).join(", "),
      e.text,
      ...(extra ? [extra(e)] : []),
    ]),
  );

const allEvents: EventDoc[] = [];
await ensureDir("docs/reference");
for (const m of modules) {
  const linkTo: LinkTo = (name) => {
    const own = m.entries.some((e) => e.name === name);
    const home = own ? m : homes.get(name);
    // A constant is a list item, not a heading: the page is as close as a link gets.
    const isHeading = home?.entries.some((e) => e.name === name && e.decl.kind !== "variable");
    if (!home) return undefined;
    return `${own ? "" : pageOf(home)}${isHeading ? `#${name.toLowerCase()}` : own ? "#constants" : ""}`;
  };
  const L: string[] = [];
  L.push(`# ${m.group}/${m.id}`, "");
  L.push(`<!-- GENERATED by scripts/build-docs.ts from ${m.file} — edit the source, then \`deno task docs\`. -->`, "");
  L.push(
    `Import: ${
      code(`import { ${
        m.entries.filter((e) => e.decl.kind === "function").map((e) =>
          e.name
        ).join(", ") || "…"
      } } from "${exportPath(m)}"`)
    }`,
    "",
  );
  if (m.group === "components" || m.group === "layouts") {
    L.push(
      `Shown on its demo page (\`deno task build:demos\`, then \`demo/${m.group}/${m.id}.html\`). Guides: [Getting started](../UI-Getting-Started.md) · [rAPId integration](../UI-Rapid.md) · [Theming](../UI-Theming.md).`,
      "",
    );
  }

  const fns = m.entries.filter((e) => e.decl.kind === "function");
  const types = m.entries.filter((e) => e.decl.kind === "typeAlias");
  const vars = m.entries.filter((e) => e.decl.kind === "variable");

  if (fns.length) {
    L.push("## Functions", "");
    for (const f of fns) {
      L.push(`### \`${f.name}\``, "", "```ts", signature(f.name, f.decl), "```", "");
      if (docText(f.decl.jsDoc, linkTo)) L.push(docText(f.decl.jsDoc, linkTo), "");
    }
  }
  if (types.length) {
    L.push("## Types", "");
    for (const t of types) {
      const tt = t.decl.def?.tsType;
      L.push(`### \`${t.name}\``, "");
      if (docText(t.decl.jsDoc, linkTo)) L.push(docText(t.decl.jsDoc, linkTo), "");
      const { props, extends: ext } = propsOf(tt);
      if (ext.length) L.push(`Extends ${ext.map(code).join(", ")}.`, "");
      if (props.length) L.push(propsTable(props, linkTo), "");
      else if (tt?.kind === "union") L.push((tt.value as TsType[]).map((u) => `- ${code(typeRepr(u))}`).join("\n"), "");
      else if (!ext.length) L.push("```ts", `type ${t.name} = ${typeRepr(tt)}`, "```", "");
    }
  }
  if (vars.length) {
    L.push("## Constants", "");
    for (const v of vars) {
      L.push(
        `- ${code(v.name)}: ${code(typeRepr(v.decl.def?.tsType))}${
          docText(v.decl.jsDoc, linkTo) ? ` — ${docText(v.decl.jsDoc, linkTo).replace(/\s*\n\s*/g, " ")}` : ""
        }`,
      );
    }
    L.push("");
  }
  if (m.group === "components" || m.group === "layouts") {
    // Usage: each example is real code (examples/docs/usage.ts) — the
    // snippet shown is that function's own source, the HTML its render.
    const examples = usage[`${m.group}/${m.id}`];
    if (!examples?.length) {
      throw new Error(`${m.group}/${m.id} has no usage examples — add them to examples/docs/usage.ts`);
    }
    L.push(
      "## Usage",
      "",
      "Each example as the rAPId call and the HTML it renders — the markup a plain page writes by hand. Icons are inline SVG in the real output; they are shortened to `<svg …>…</svg>` here.",
      "",
    );
    for (const [i, ex] of examples.entries()) {
      L.push(`### ${ex.title}`, "");
      if (ex.note) L.push(ex.note, "");
      L.push(
        "```ts",
        snippets[`${m.group}/${m.id}`]?.[i] ?? "",
        "```",
        "",
        "```html",
        prettyHtml(render(ex.render())),
        "```",
        "",
      );
    }
  }
  if (m.css) {
    const own = await cssHooks(m.css);
    // The tab bar two layouts draw has its own stylesheet; a class named for one of them is that one's.
    const bar = {
      rail: "layout__tabbar-(alert|badge|end|icon|slots)|layout__rail|layout--rail",
      sidebar: "layout__tabbar|layout--tabbar",
    }[m.id];
    const tabBar = m.group === "layouts" && bar
      ? (await cssHooks(TAB_BAR_CSS)).filter((h) => new RegExp(`^(${bar})`).test(h) && !own.includes(h))
      : [];
    const shared = m.group === "components" ? (await sharedHooks(m.id)).filter((h) => !own.includes(h)) : tabBar;
    const hooks = [...own, ...shared].sort();
    if (hooks.length) {
      const where = shared.length
        ? m.group === "components"
          ? `\`${m.css}\` and, for the looks it shares with other components, \`${SHARED_CSS}\``
          : `\`${m.css}\` and, for the phone tab bar, \`${TAB_BAR_CSS}\``
        : `\`${m.css}\``;
      L.push(
        "## CSS hooks",
        "",
        `Classes defined by ${where} — structural, token-driven; override from an unlayered stylesheet (see [Theming](../UI-Theming.md)):`,
        "",
      );
      L.push(hooks.map((h) => code(`.${h}`)).join(", "), "");
    }
  }
  if (m.js) {
    const { attrs, events, listens } = await jsHooks(m.js, m.group === "components" ? m.id : undefined);
    allEvents.push(...events, ...listens);
    if (attrs.length || events.length) {
      const shared = [...new Set([...events, ...listens].map((e) => e.file))].filter((file) => file !== m.js);
      const files = [...(attrs.length ? [m.js] : []), ...shared].map((file) => `\`${file}\``);
      L.push(
        "## Behaviour",
        "",
        `${files.join(" and ")} ${
          files.length > 1 ? "ship" : "ships"
        } in \`ui.js\` (delegated on \`document\`, set up again for markup a swap brings).`,
        "",
      );
      if (attrs.length) L.push(`Attributes it reads or writes: ${attrs.map(code).join(", ")}.`, "");
      if (events.length) {
        L.push(
          "Events it fires (all bubble; `preventDefault()` on one that can be cancelled stops what comes next):",
          "",
          eventTable(events),
          "",
        );
      }
      if (listens.length) L.push("Events a page can send it:", "", eventTable(listens), "");
    }
  }
  const page = L.join("\n").replace(/\n{3,}/g, "\n\n");
  checkTables(page, pageOf(m));
  await writeTextFile(`docs/reference/${pageOf(m)}`, page);
}

// Every event of the kit on one page: the component pages have their own, a shared script has no page.
const listed = new Set(allEvents.map((e) => e.name));
allEvents.push(...(await sharedEvents()).filter((e) => !listed.has(e.name)));
allEvents.sort((a, b) => a.name.localeCompare(b.name));
const eventsPage = [
  "# package/events",
  "",
  "<!-- GENERATED by scripts/build-docs.ts from the scripts' `@event` lines — edit those, then `deno task docs`. -->",
  "",
  "Every custom event the kit's scripts fire. All of them bubble, so one listener on `document` hears each of them. `preventDefault()` on one that can be cancelled stops what the kit would do next; the others report something that has happened.",
  "",
  eventTable(allEvents.filter((e) => !e.listens), (e) => code(e.file)),
  "",
  "## Events a page sends",
  "",
  "Dispatched by your own script on the element named, to make a component follow a change it cannot see.",
  "",
  eventTable(allEvents.filter((e) => e.listens), (e) => code(e.file)),
  "",
].join("\n");
checkTables(eventsPage, "package-events.md");
await writeTextFile("docs/reference/package-events.md", eventsPage);

// The recipes guide prints what its code renders (examples/docs/recipes.ts).
await writeTextFile("docs/UI-Recipes.md", withRecipeHtml(await readTextFile("docs/UI-Recipes.md")));

const groups: Module["group"][] = ["components", "layouts", "templates", "package"];
const I = [
  "# Reference",
  "",
  "<!-- GENERATED by scripts/build-docs.ts — edit the sources, then `deno task docs`. -->",
  "",
  "Every exported function, type and constant, one page per module. Guides: [Getting started](UI-Getting-Started.md) · [rAPId integration](UI-Rapid.md) · [Layouts](UI-Layouts.md) · [Theming](UI-Theming.md) · [Charts](UI-Charts.md).",
  "",
];
for (const g of groups) {
  const of = modules.filter((m) => m.group === g);
  if (!of.length) continue;
  I.push(`## ${g}`, "");
  for (const m of of) {
    const names = m.entries.filter((e) => e.decl.kind === "function").map((e) => code(e.name)).join(", ");
    I.push(`- [${m.id}](reference/${m.group}-${m.id}.md)${names ? ` — ${names}` : ""}`);
  }
  if (g === "package") I.push("- [events](reference/package-events.md) — every custom event the scripts fire");
  I.push("");
}
await writeTextFile("docs/Reference.md", I.join("\n"));
console.log(`Built docs/reference/*.md for ${modules.length} modules and docs/Reference.md`);
