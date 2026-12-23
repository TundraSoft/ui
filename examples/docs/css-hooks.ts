/**
 * The CSS class hooks a component's reference lists. Shared by the reference
 * generator (scripts/build-docs.ts) and the demo site's component pages.
 *
 * A component's own stylesheet names most of its classes. A look several
 * components share is written once in styles/shared.css, so a class named
 * only there is credited to the component whose name is the longest prefix
 * of the class's block (`card-grid__bar` → card-grid, `input-group` → input).
 */
import { pathExists, readDir, readTextFile } from "@tundralibs/compat/file";

/** The stylesheet the shared looks are written in. */
export const SHARED_CSS = "styles/shared.css";

/** Every class a stylesheet names, without the dot, sorted. A missing file names none. */
export async function cssHooks(path: string): Promise<string[]> {
  if (!(await pathExists(path))) return [];
  const css = await readTextFile(path);
  const out = new Set<string>();
  for (const m of css.matchAll(/(?:^|[\s,>+~(])\.([a-z][a-z0-9_-]*)/gm)) out.add(m[1]!);
  return [...out].sort();
}

let componentIds: Promise<string[]> | undefined;
let sharedClasses: Promise<string[]> | undefined;

async function listComponents(): Promise<string[]> {
  const ids: string[] = [];
  for await (const entry of readDir("components", { includeFiles: false })) ids.push(entry.name);
  return ids;
}

/**
 * The classes of styles/shared.css that belong to one component (a
 * directory name under components/), sorted. The caller drops the ones the
 * component's own stylesheet already names.
 */
export async function sharedHooks(component: string): Promise<string[]> {
  componentIds ??= listComponents();
  sharedClasses ??= cssHooks(SHARED_CSS);
  const [ids, classes] = await Promise.all([componentIds, sharedClasses]);
  return classes.filter((cls) => {
    const block = cls.split(/__|--/)[0]!;
    const owner = ids
      .filter((id) => block === id || block.startsWith(`${id}-`))
      .sort((a, b) => b.length - a.length)[0];
    return owner === component;
  });
}
