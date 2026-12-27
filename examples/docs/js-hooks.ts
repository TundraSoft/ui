/**
 * What a component's script reads and says: its data-* attributes and its
 * custom events. Shared by the reference generator (scripts/build-docs.ts)
 * and the demo site's component pages.
 *
 * An event's name alone does not say whether it can be cancelled or what
 * it carries, and some names are built in code (`${name}:open`), so the
 * script says it in its header comment, one line per event:
 *
 *   * @event card-stack:choose (can be cancelled) { card, choice, element }: on the
 *   *   root, before the card leaves
 *   * @event modal:open, sheet:open { trigger }: on the dialog, once it is open
 *   * @listens datepicker:refresh { value? }: puts a new value in and repaints
 *
 * `@event` is one the script fires, `@listens` one a page sends to it. The
 * parenthesis and the braces are left out when there is nothing to say; a
 * line that is indented further than the tag continues it. Every event
 * bubbles, so a listener on `document` hears it.
 *
 * An event of a shared script (shared/js/*.js) belongs to the component its
 * name starts with (`sheet:open` → sheet); the rest are on the page that
 * lists them all (docs/reference/package-events.md).
 */
import { pathExists, readDir, readTextFile } from "@tundralibs/compat/file";

export type EventDoc = {
  name: string;
  /** `event.preventDefault()` changes what the kit does next. */
  cancelable: boolean;
  /** The keys of `event.detail`; empty when it carries nothing (or the line does not say). */
  detail: string[];
  /** Where it fires and when, as one line. */
  text: string;
  /** Sent to the component by the page, rather than fired by it. */
  listens: boolean;
  /** The script it is in. */
  file: string;
};

const LINE =
  /^\s*\*\s+@(event|listens)\s+([a-z][a-z-]*:[a-z-]+(?:,\s*[a-z][a-z-]*:[a-z-]+)*)(\s+\(can be cancelled\))?(?:\s+\{([^}]*)\})?:\s*(\S.*)$/;

/** The `@event` / `@listens` lines of a script. Throws on one it cannot read. */
export function eventDocs(source: string, file: string): EventDoc[] {
  const out: EventDoc[] = [];
  const lines = source.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const at = lines[i]!.match(/^\s*\*\s+@(?:event|listens)\b/);
    if (!at) continue;
    let line = lines[i]!;
    const indent = line.indexOf("@");
    while (i + 1 < lines.length) {
      const next = lines[i + 1]!.match(/^(\s*\*\s+)(?!@)(\S.*)$/);
      if (!next || next[1]!.length <= indent) break;
      line += ` ${next[2]}`;
      i++;
    }
    const m = line.match(LINE);
    if (!m) throw new Error(`${file}: cannot read "${line.trim()}" (see examples/docs/js-hooks.ts for the form)`);
    for (const name of m[2]!.split(",")) {
      out.push({
        name: name.trim(),
        cancelable: Boolean(m[3]),
        detail: (m[4] ?? "").split(",").map((key) => key.trim()).filter(Boolean),
        text: m[5]!.trim(),
        listens: m[1] === "listens",
        file,
      });
    }
  }
  return out;
}

/** The names a script passes to `new CustomEvent("…")` as plain strings. */
export const firedNames = (source: string): string[] => [
  ...new Set([...source.matchAll(/new CustomEvent\(\s*"([a-z][a-z-]*:[a-z-]+)"/g)].map((m) => m[1]!)),
];

let sharedDocs: Promise<EventDoc[]> | undefined;
/** Every event line of shared/js. */
export function sharedEvents(): Promise<EventDoc[]> {
  sharedDocs ??= (async () => {
    const names = (await Array.fromAsync(readDir("shared/js", { includeDirs: false, exts: [".js"] })))
      .map((entry) => entry.name).sort();
    const all = await Promise.all(
      names.map(async (name) => eventDocs(await readTextFile(`shared/js/${name}`), `shared/js/${name}`)),
    );
    return all.flat();
  })();
  return sharedDocs;
}

export type JsHooks = {
  attrs: string[];
  /** What it fires. A name found in the code with no `@event` line has an empty `text`. */
  events: EventDoc[];
  /** What it answers to: the `@listens` lines. */
  listens: EventDoc[];
};

/** The hooks of components/<id>/<id>.js, with the shared scripts' events that carry its name (none for a layout: no id). */
export async function jsHooks(path: string, id?: string): Promise<JsHooks> {
  const source = (await pathExists(path)) ? await readTextFile(path) : "";
  const attrs = [...new Set([...source.matchAll(/data-[a-z][a-z0-9-]*[a-z0-9]/g)].map((m) => m[0]))].sort();
  const docs = [
    ...eventDocs(source, path),
    ...(await sharedEvents()).filter((event) => id && event.name.startsWith(`${id}:`)),
  ];
  const known = new Set(docs.map((event) => event.name));
  for (const name of firedNames(source)) {
    if (known.has(name) || !id || !name.startsWith(`${id}:`)) continue;
    docs.push({ name, cancelable: false, detail: [], text: "", listens: false, file: path });
  }
  docs.sort((a, b) => a.name.localeCompare(b.name));
  return { attrs, events: docs.filter((e) => !e.listens), listens: docs.filter((e) => e.listens) };
}
