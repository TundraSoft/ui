/**
 * The pure half of the reference generator (scripts/build-docs.ts): types,
 * JSDoc and tables as Markdown. Apart from it so that a test can call it.
 */

export type TsType = { repr?: string; kind?: string; value?: unknown };
export type JsDocTag = { kind: string; doc?: string; value?: string };
export type JsDoc = { doc?: string; tags?: JsDocTag[] };
export type Prop = { name: string; optional?: boolean; tsType?: TsType; jsDoc?: JsDoc };
export type Param = { kind: string; name?: string; optional?: boolean; tsType?: TsType; left?: Param };

/** Where `{@link Name}` goes: the page and heading of an export, or nothing for a name no page has. */
export type LinkTo = (name: string) => string | undefined;

/* ------------------------------------------------------------------ text */

const oneLine = (s: string) => s.replace(/\s*\n\s*/g, " ").trim();

/** A code span. The text loses its own backticks. */
export const code = (s: string) => `\`${oneLine(s).replace(/`/g, "'")}\``;

/** `{@link Name}`, `{@link Name.prop}` and `{@link Name | text}` as a link, or as code when there is no page for it. */
export const withLinks = (s: string, linkTo: LinkTo): string =>
  s.replace(/\{@link(?:code|plain)?\s+([^\s|}]+)\s*(?:\|?\s*([^}]*))?\}/g, (_all, target: string, text: string) => {
    if (/^https?:/.test(target)) return `[${text?.trim() || target}](${target})`;
    const href = linkTo(target.split(".")[0]!);
    const shown = code(text?.trim() || target);
    return href ? `[${shown}](${href})` : shown;
  });

// A default that is a value: a string, a number, a list, true or false.
const VALUE = /^(?:"[^"]*"|'[^']*'|-?\d+(?:\.\d+)?|true|false|\[[^\]]*\])/;

/** `"md" — the rest` → the value as code and what follows it; anything else is prose up to the end of its sentence. */
function splitDefault(raw: string): { value: string; rest: string } {
  const text = oneLine(raw);
  // A value alone on the tag's line: the lines under it are the description.
  const [first, ...under] = raw.trim().split("\n");
  if (under.length && first!.trim().match(VALUE)?.[0] === first!.trim()) {
    return { value: code(first!), rest: oneLine(under.join("\n")) };
  }
  const value = text.match(VALUE)?.[0];
  const after = value ? text.slice(value.length) : "";
  if (value && /^(?:\.?$|\.\s|\s+—\s)/.test(after)) {
    return { value: code(value), rest: after.replace(/^\.\s*|^\s+—\s*/, "") };
  }
  const end = text.search(/\.\s+(?=[A-Z`])|\s+—\s/);
  const head = end < 0 ? text.replace(/\.$/, "") : text.slice(0, end);
  const rest = end < 0 ? "" : text.slice(end).replace(/^\.\s*|^\s+—\s*/, "");
  return { value: value && head.startsWith(value) ? `${code(value)}${head.slice(value.length)}` : head, rest };
}

/**
 * A declaration's JSDoc as one line of prose, and its `@default` apart.
 * `deno doc` moves `@deprecated` and a `@default` on a line of its own out
 * of the text; one inside the text stays there. Both are found.
 */
export function docParts(jsDoc: JsDoc | undefined, linkTo: LinkTo): { text: string; default: string } {
  const parts: string[] = [];
  let value = "";
  const take = (raw: string) => {
    const split = splitDefault(raw);
    value ||= split.value;
    if (split.rest) parts.push(split.rest);
  };
  const doc = jsDoc?.doc?.trim() ?? "";
  // Written as code (`@default "x"` in backticks) it is about the tag, not one.
  const at = doc.search(/(?<!`)@default\s/);
  const said = doc.match(/\sDefault ("[^"]*"|\d+|true|false)\.$/);
  if (at < 0 && said) {
    parts.push(doc.slice(0, said.index));
    value = code(said[1]!);
  } else if (at < 0) parts.push(doc);
  else {
    parts.push(doc.slice(0, at).trim());
    take(doc.slice(at + "@default".length));
  }
  for (const tag of jsDoc?.tags ?? []) {
    if (tag.kind === "deprecated") parts.push(`**Deprecated.** ${tag.doc?.trim() ?? ""}`.trim());
    else if (tag.kind === "default" && tag.value) take(tag.value);
    else if (tag.kind === "unsupported" && tag.value?.startsWith("@default")) {
      take(tag.value.slice("@default".length));
    }
  }
  return {
    text: withLinks(parts.filter(Boolean).join(" "), linkTo),
    default: withLinks(value, linkTo),
  };
}

/** The same as one paragraph, for a function, a type or a constant. */
export function docText(jsDoc: JsDoc | undefined, linkTo: LinkTo): string {
  const { text, default: value } = docParts(jsDoc, linkTo);
  return [text, value ? `Default: ${value}.` : ""].filter(Boolean).join(" ");
}

/* ----------------------------------------------------------------- types */

// deno-lint-ignore no-control-regex
const ANSI = /\u001b\[[0-9;]*m/g;

export function paramName(p: Param): string {
  if (p.kind === "identifier") return p.name ?? "arg";
  if (p.kind === "assign" && p.left) return `${paramName(p.left)} = …`;
  if (p.kind === "object") return "{ … }";
  if (p.kind === "array") return "[ … ]";
  return p.name ?? "arg";
}

/** A type as it is written, type arguments included. */
export function typeRepr(t?: TsType): string {
  if (!t) return "unknown";
  if (t.repr && t.repr.search(ANSI) >= 0) return t.repr.replace(ANSI, "");
  const list = (value: unknown, by: string) => (value as TsType[]).map(typeRepr).join(by);
  if (t.kind === "union" && Array.isArray(t.value)) return list(t.value, " | ");
  if (t.kind === "intersection" && Array.isArray(t.value)) return list(t.value, " & ");
  if (t.kind === "tuple" && Array.isArray(t.value)) return `[${list(t.value, ", ")}]`;
  if (t.kind === "typeRef") {
    const ref = t.value as { typeName?: string; typeParams?: TsType[] };
    const name = ref?.typeName ?? t.repr ?? "unknown";
    return ref?.typeParams?.length ? `${name}<${list(ref.typeParams, ", ")}>` : name;
  }
  if (t.kind === "typeLiteral") {
    const literal = t.value as {
      properties?: Prop[];
      indexSignatures?: { params?: Param[]; tsType?: TsType }[];
    };
    const members = [
      ...(literal?.indexSignatures ?? []).map((s) =>
        `[${(s.params ?? []).map((p) => `${paramName(p)}: ${typeRepr(p.tsType)}`).join(", ")}]: ${typeRepr(s.tsType)}`
      ),
      ...(literal?.properties ?? []).map((p) => `${p.name}${p.optional ? "?" : ""}: ${typeRepr(p.tsType)}`),
    ];
    return `{ ${members.join("; ")} }`;
  }
  if (t.kind === "array") return `${typeRepr(t.value as TsType)}[]`;
  if (t.kind === "typeOperator") {
    const op = t.value as { operator: string; tsType: TsType };
    return `${op.operator} ${typeRepr(op.tsType)}`;
  }
  if (t.kind === "indexedAccess") {
    const access = t.value as { objType: TsType; indexType: TsType };
    return `${typeRepr(access.objType)}[${typeRepr(access.indexType)}]`;
  }
  if (t.kind === "fnOrConstructor") {
    const f = t.value as { params?: Param[]; tsType?: TsType };
    const params = (f.params ?? []).map((p) => `${paramName(p)}${p.optional ? "?" : ""}: ${typeRepr(p.tsType)}`);
    return `(${params.join(", ")}) => ${typeRepr(f.tsType)}`;
  }
  if (t.kind === "parenthesized") return `(${typeRepr(t.value as TsType)})`;
  if (t.kind === "typeQuery") return `typeof ${t.repr ?? String(t.value)}`;
  if (t.kind === "literal" && t.repr !== undefined) {
    // A template literal reads as its pattern, unquoted. `deno doc` colours the
    // pattern's parts unless NO_COLOR is set, and the line above then returns
    // the same text: the page must not depend on which way it was generated.
    return (t.value as { kind?: string } | undefined)?.kind === "string" ? JSON.stringify(t.repr) : t.repr;
  }
  if (t.repr) return t.repr;
  return t.kind ?? "unknown";
}

/** Properties of a type literal, or of every literal member of an intersection. */
export function propsOf(t?: TsType): { props: Prop[]; extends: string[] } {
  if (!t) return { props: [], extends: [] };
  if (t.kind === "typeLiteral") return { props: (t.value as { properties?: Prop[] })?.properties ?? [], extends: [] };
  if (t.kind === "intersection" && Array.isArray(t.value)) {
    const out = { props: [] as Prop[], extends: [] as string[] };
    for (const m of t.value as TsType[]) {
      if (m.kind === "typeLiteral") out.props.push(...propsOf(m).props);
      else out.extends.push(typeRepr(m));
    }
    return out;
  }
  return { props: [], extends: [] };
}

/* ---------------------------------------------------------- descriptions */

export type Documented = {
  name: string;
  declarations: { kind: string; declarationKind?: string; jsDoc?: JsDoc; def?: { tsType?: TsType } }[];
};

/**
 * What the reference would print with an empty description, as
 * `"<file> <Type>.<prop>"` or `"<file> <function>()"`: a prop of an exported
 * type's object literal (an intersection's literals included) and an exported
 * function (overloads count once, one described overload is enough). The test
 * is the description cell's own, so an `@default` alone is none.
 */
export function undescribed(file: string, symbols: Documented[]): string[] {
  const out: string[] = [];
  const said = (jsDoc: JsDoc | undefined) => docParts(jsDoc, () => undefined).text !== "";
  for (const symbol of symbols) {
    const own = symbol.declarations.filter((d) => d.declarationKind === "export");
    const functions = own.filter((d) => d.kind === "function");
    if (functions.length && !functions.some((d) => said(d.jsDoc))) out.push(`${file} ${symbol.name}()`);
    for (const d of own.filter((d) => d.kind === "typeAlias")) {
      for (const p of propsOf(d.def?.tsType).props) {
        if (!said(p.jsDoc)) out.push(`${file} ${symbol.name}.${p.name}`);
      }
    }
  }
  return out;
}

/**
 * Throws, naming each one, for a description that is missing and not
 * exempted, and for an exemption that no longer matches a missing one.
 */
export function checkDescribed(missing: string[], exempt: Record<string, string> = {}): void {
  const found = new Set(missing);
  const bare = missing.filter((name) => !(name in exempt));
  const stale = Object.keys(exempt).filter((name) => !found.has(name));
  const problems = [
    ...(bare.length ? [`${bare.length} without a description (write its JSDoc):`, ...bare.map((n) => `  ${n}`)] : []),
    ...(stale.length ? ["Exempted but not missing (remove the entry):", ...stale.map((n) => `  ${n}`)] : []),
  ];
  if (problems.length) throw new Error(problems.join("\n"));
}

/* ---------------------------------------------------------------- tables */

/** The cells of a table row as GitHub splits them: at every pipe that is not escaped, code spans included. */
export const cellsOf = (row: string): string[] =>
  row.trim().replace(/^\|/, "").replace(/(?<!\\)\|$/, "").split(/(?<!\\)\|/).map((cell) => cell.trim());

/**
 * A Markdown table. Every pipe in a cell is escaped, in a code span too:
 * GitHub splits the row there all the same, and the type is cut short.
 */
export function mdTable(head: string[], rows: string[][]): string {
  const line = (cells: string[]) => `| ${cells.map((c) => oneLine(c).replace(/\|/g, "\\|")).join(" | ")} |`;
  return [line(head), line(head.map(() => "---")), ...rows.map(line)].join("\n");
}

/** Throws when a row of a table has more or fewer cells than its head. Fenced code is not looked at. */
export function checkTables(markdown: string, where: string): void {
  let fenced = false;
  let columns = 0;
  for (const line of markdown.split("\n")) {
    if (line.startsWith("```")) fenced = !fenced;
    if (fenced || !line.startsWith("|")) {
      columns = 0;
      continue;
    }
    const cells = cellsOf(line).length;
    columns ||= cells;
    if (cells !== columns) {
      throw new Error(`${where}: a table row has ${cells} cells, its head has ${columns}: ${line.slice(0, 160)}`);
    }
  }
}

/** The properties of a type as a table. */
export function propsTable(props: Prop[], linkTo: LinkTo): string {
  return mdTable(
    ["Prop", "Type", "Required", "Default", "Description"],
    props.map((p) => {
      const doc = docParts(p.jsDoc, linkTo);
      return [code(p.name), code(typeRepr(p.tsType)), p.optional ? "" : "yes", doc.default, doc.text];
    }),
  );
}
