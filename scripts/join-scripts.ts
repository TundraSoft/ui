/**
 * Joins the behaviour scripts into one bundle, each inside its own error
 * guard. The bundle is one file on purpose (one request, one integrity
 * hash), so without the guard a script that throws while it starts would
 * stop every script after it. With it, the failing script is named in the
 * console and the rest of the page keeps working.
 *
 * A guard cannot catch a script the browser fails to *parse*; the
 * minifier's browser target (scripts/minify.ts) covers that, by refusing or
 * rewriting syntax newer than the floor.
 */
export type Script = { path: string; source: string };

export function joinScripts(scripts: Script[]): string {
  return scripts.map(({ path, source }) =>
    `/* ${path} */\ntry {\n${source}\n} catch (error) {\n  console.error(${
      JSON.stringify(`@tundralibs/ui: ${path} failed to start`)
    }, error);\n}`
  ).join("\n");
}
