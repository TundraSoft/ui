/**
 * Type-checks every fenced `ts` block of the guides (docs/UI-*.md) and the
 * README against the library, so an example cannot name a prop, a type or
 * an export that is gone. `deno task check` runs it.
 *
 * A block is checked as a module of its own. What it leaves out is put in:
 *
 * - a name this package or rAPId exports is imported when the block uses it
 *   without an import;
 * - a name in PLACEHOLDERS (`ctx`, `app`, `invoices`…) stands for the
 *   reader's own code and is declared;
 * - an ellipsis standing for "and so on" (`{ id, … }`, `[a, …]`) is dropped.
 *
 * Any other unknown name is an error. A comment on the line above a block
 * changes how it is read:
 *
 *   <!-- snippet: props -->           the block is part of an object literal
 *   <!-- snippet: skip, <why> -->     not checked; counted in the output
 *
 * UI-Recipes.md reads as one program, so its blocks see what the ones
 * before them declared.
 *
 * It needs the `deno` binary (as `deno task check` and `deno doc` do); under
 * Node or Bun it still runs, with Deno installed.
 */
import { spawnSync } from "node:child_process";
import { ensureDir, readDir, readTextFile, removeDir, writeTextFile } from "@tundralibs/compat/file";
import { exit } from "@tundralibs/compat/runtime";

const OUT = ".test-output/doc-snippets";
const ONE_PROGRAM = "docs/UI-Recipes.md";

// The DOM's own library would add hundreds of global names (name, status…) that hide a missing one.
const DOCUMENT = "{ addEventListener(type: string, listener: (event: any) => void): void; " +
  "dispatchEvent(event: any): boolean; querySelector(selector: string): any; getElementById(id: string): any }";

/**
 * Names an example may use without declaring: the reader's own code, by the
 * type it stands for. A name that is not here and that nothing exports is
 * an error, so add one only when the example really means "yours".
 */
const PLACEHOLDERS: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries({
    'import("@tundralibs/rapid").Application': "app",
    'import("@tundralibs/rapid").HTTPContext': "ctx",
    'import("@tundralibs/rapid/ui").RapidView': "view",
    'import("@tundralibs/rapid/ui").Html':
      "aside billingAddress brand content darkToggle exportButton featured footer form launcherItems nav newButton " +
      "newFolderLink passwordField planCards presetStrip requestId reminderFields searchInput signupFields socialButtons " +
      "statusLinks statusSelect step1 step2 unlockForm userMenu bulkButtons cardFields fileField chartFromElsewhere markAllForm",
    "any[]":
      "cards categories cities clients columns days editors folders items labels links logos messages options photos posts " +
      "recent rows series statuses steps team tiles",
    string:
      "sentAt action csrfToken dir markAllAction openId q renderedMarkdown shikiOutput src text trustedHtml value valueEnd",
    number: "total totalPages",
    boolean: "canDelete checked",
    Date: "now",
    "(page: number) => string": "buildHref",
    "(...args: any[]) => any": "activityItem actions handler loadOptions reload sanitize verify",
    "{ parse(value: unknown): Record<string, string> }": "SignupSchema",
    [DOCUMENT]: "document",
    // Records, stores and templates of the app: nothing to say about their shape.
    any:
      "a activityCard after b before c body changelog cookies drafts fields filters kebab next page preview shot1 shot2 start stored InvoiceBody SignInPage " +
      "SignupView Clean Comment CommentRow Data Feed GOOGLE_G_SVG_INNER Home InboxList Invoice InvoiceLines InvoicesTable Link LinkSummary " +
      "LinkView MembersTable Mentions Post PostView Step attachmentsStore boardProps feed " +
      "formError invite invoices leads people project query reports row search sent session shell sort source user url users values window",
  }).flatMap(([type, names]) => names.split(" ").map((name) => [name, type])),
);

/** Packages an example names that this repository does not install. */
const ELSEWHERE = ["some-flag-set", "lucide-static"];

type Block = { file: string; line: number; text: string; mode: "module" | "props" | "skip" };

async function blocksOf(file: string): Promise<Block[]> {
  const lines = (await readTextFile(file)).split("\n");
  const out: Block[] = [];
  let note = "";
  for (let i = 0; i < lines.length; i++) {
    const comment = lines[i]!.match(/^\s*<!-- snippet: (.+?) -->$/);
    if (comment) {
      note = comment[1]!;
      continue;
    }
    const fence = lines[i]!.match(/^(\s*)```(\w*)/);
    if (!fence) {
      if (lines[i]!.trim() && note) throw new Error(`${file}:${i + 1}: "snippet: ${note}" is not above a code block`);
      continue;
    }
    const start = i++;
    while (i < lines.length && !lines[i]!.trim().startsWith("```")) i++;
    if (note && !/^(props|skip, \S.*)$/.test(note)) throw new Error(`${file}:${start}: unknown "snippet: ${note}"`);
    if (fence[2] === "ts") {
      out.push({
        file,
        line: start + 1,
        text: lines.slice(start + 1, i).join("\n"),
        mode: note === "props" ? "props" : note ? "skip" : "module",
      });
    }
    note = "";
  }
  return out;
}

type Source = { from: string; type: boolean };

/** Every name the package and rAPId's UI entry points export, and where from. */
async function exportedNames(): Promise<Map<string, Source>> {
  const names = new Map<string, Source>();
  for (
    const [name, type] of [
      ["html", false],
      ["raw", false],
      ["template", false],
      ["render", false],
      ["withQuery", false],
      ["formState", false],
      ["Html", true],
      ["RapidFormError", true],
      ["RapidTemplate", true],
      ["RapidView", true],
    ] as const
  ) {
    names.set(name, { from: "@tundralibs/rapid/ui", type });
  }
  names.set("Application", { from: "@tundralibs/rapid", type: false });
  const manifest = JSON.parse(await readTextFile("deno.json")) as { exports: Record<string, string> };
  for (const [entry, path] of Object.entries(manifest.exports)) {
    const source = await readTextFile(path);
    for (const m of source.matchAll(/^export (?:async )?(function|const|type|interface)\s+(\w+)/gm)) {
      if (!names.has(m[2]!)) {
        names.set(m[2]!, { from: `@tundralibs/ui${entry.slice(1)}`, type: m[1] === "type" || m[1] === "interface" });
      }
    }
  }
  return names;
}

/** The code with strings' words and comments out of the way, for finding names. Template holes stay. */
const bare = (code: string) =>
  code.replace(/\/\*[\s\S]*?\*\/|(?<![:"'`])\/\/.*$/gm, "").replace(
    /"(?:[^"\\\n$]|\\.|\$(?!\{))*"|'(?:[^'\\\n]|\\.)*'/g,
    '""',
  );

const uses = (code: string, name: string) =>
  new RegExp(`(?<![\\w$.])${name}(?![\\w$]|\\s*\\??:(?!:))|(?<=\\.\\.\\.)${name}(?![\\w$])|(?<=\\? )${name}(?= :)`)
    .test(code);

/** The names a block's top level declares or imports. */
function declared(code: string): Set<string> {
  const out = new Set<string>();
  for (const m of code.matchAll(/^(?:export )?(?:async )?(?:const|let|function|type|interface|class)\s+(\w+)/gm)) {
    out.add(m[1]!);
  }
  for (const m of code.matchAll(/^import\s+(?:type\s+)?([^;]*?)\s+from/gm)) {
    for (const part of m[1]!.replace(/[{}]/g, ",").split(",")) {
      const name = part.trim().replace(/^type\s+/, "").split(/\s+as\s+/).pop()!;
      if (name) out.add(name);
    }
  }
  return out;
}

const withoutEllipses = (code: string) =>
  code.replace(/,\s*…(?=\s*,?\s*[\]})])/g, "").replace(/(?<=[{[(]\s*)…,?(?=\s)/g, "").replace(
    /(?<=[{[(])…(?=[\]})])/g,
    "",
  );

const files = [
  ...(await Array.fromAsync(readDir("docs", { includeDirs: false, exts: [".md"] })))
    .filter((entry) => entry.name.startsWith("UI-")).map((entry) => `docs/${entry.name}`).sort(),
  "README.md",
];
const exported = await exportedNames();
const blocks = (await Promise.all(files.map(blocksOf))).flat();

await removeDir(OUT, { recursive: true }).catch(() => {});
await ensureDir(OUT);
const nameOf = (b: Block) => `${b.file.replace(/^.*\//, "").replace(/\.md$/, "")}_${b.line}.ts`;
const written = new Map<string, Block>();
/** For a guide that reads as one program: the module that declared each name last. */
const earlier = new Map<string, Source>();

for (const block of blocks) {
  if (block.mode === "skip") continue;
  const text = withoutEllipses(block.text)
    .replace(
      /^import (\w+|\{[^}]*\}) from "([\w-]+)";/gm,
      (all, names: string, from: string) =>
        ELSEWHERE.includes(from) ? `declare const ${names.replace(/[{}\s]/g, "")}: any;` : all,
    );
  const code = bare(text);
  const own = declared(code);
  const prelude: string[] = [];
  const add = (name: string, from: Source) =>
    prelude.push(`import { ${from.type ? "type " : ""}${name} } from "${from.from}";`);
  const known = new Set(own);
  if (block.file === ONE_PROGRAM) {
    for (const [name, from] of earlier) {
      if (!known.has(name) && uses(code, name)) add(name, from), known.add(name);
    }
  }
  for (const [name, from] of exported) {
    if (!known.has(name) && uses(code, name)) add(name, from), known.add(name);
  }
  for (const [name, type] of Object.entries(PLACEHOLDERS)) {
    if (!known.has(name) && uses(code, name)) {
      prelude.push(`declare const ${name}: ${type};${type === "any" ? ` type ${name} = any;` : ""}`);
    }
  }
  // Everything put in goes on the first line, so a line of the module is a line of the guide.
  const first = `${prelude.join(" ")} export {};${block.mode === "props" ? " export const _props = {" : ""}`;
  const last = block.mode === "props" ? "\n};" : "";
  const exportsLine = block.file === ONE_PROGRAM && own.size
    ? `\n${
      [...own].filter((name) => !new RegExp(`^export .*\\b${name}\\b`, "m").test(text) && !importedIn(code, name))
        .map((name) => isType(code, name) ? `export type { ${name} };` : `export { ${name} };`).join(" ")
    }`
    : "";
  await writeTextFile(`${OUT}/${nameOf(block)}`, `${first}\n${text}${last}${exportsLine}\n`);
  written.set(nameOf(block), block);
  if (block.file === ONE_PROGRAM) {
    for (const name of own) {
      if (!importedIn(code, name)) earlier.set(name, { from: `./${nameOf(block)}`, type: isType(code, name) });
    }
  }
}

function importedIn(code: string, name: string): boolean {
  return [...code.matchAll(/^import\s+([^;]*?)\s+from/gm)].some((m) => new RegExp(`\\b${name}\\b`).test(m[1]!));
}
function isType(code: string, name: string): boolean {
  return new RegExp(`^(?:export )?(?:type|interface)\\s+${name}\\b`, "m").test(code);
}

const run = spawnSync("deno", ["check", ...[...written.keys()].map((name) => `${OUT}/${name}`)], { encoding: "utf8" });
if (run.error) {
  console.error(`The guides' examples were not checked: ${run.error.message} (this step needs Deno).`);
  exit(1);
}
// deno-lint-ignore no-control-regex
const output = `${run.stdout}${run.stderr}`.replace(/\u001b\[[0-9;]*m/g, "")
  .replace(/^Check .*\n/gm, "")
  .replace(/(?:at )?file:\/\/\S*\/doc-snippets\/([\w-]+\.ts):(\d+):(\d+)/g, (all, name: string, line: string) => {
    const block = written.get(name);
    return block ? `at ${block.file}:${block.line + Number(line) - 1}` : all;
  });
const skipped = blocks.filter((b) => b.mode === "skip");
if (run.status !== 0) {
  console.error(output.trim());
  exit(1);
}
console.log(
  `Checked ${written.size} examples in ${files.length} guides; ${skipped.length} opted out${
    skipped.length ? `: ${skipped.map((b) => `${b.file}:${b.line}`).join(", ")}` : ""
  }.`,
);
