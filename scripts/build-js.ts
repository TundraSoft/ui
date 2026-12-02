/**
 * Concatenates every behaviour script into dist/ui.js: shared/js/init.js
 * (the `uiInit` hook every script registers with as it loads), the rest
 * of shared/js/*.js (sorted), then components/<name>/<name>.js for every
 * component that has one (sorted). Each file is an IIFE; order matters for
 * init.js, which must come first, and for the order in which setup runs
 * when markup arrives (registration order). Each
 * one is wrapped in its own error guard (scripts/join-scripts.ts), and the
 * result is minified (scripts/minify.ts) before it is written.
 * Runtime-agnostic via @tundralibs/compat.
 */
import { ensureDir, pathExists, readDir, readTextFile, writeTextFile } from "@tundralibs/compat/file";
import { joinScripts } from "./join-scripts.ts";
import { minify } from "./minify.ts";

const outDir = "dist";
const outFile = `${outDir}/ui.js`;

const files: string[] = [];

for await (const entry of readDir("shared/js", { includeDirs: false, exts: [".js"] })) {
  files.push(`shared/js/${entry.name}`);
}
const FIRST = "shared/js/init.js";
files.sort((a, b) => a === FIRST ? -1 : b === FIRST ? 1 : a.localeCompare(b));

const componentNames: string[] = [];
for await (const entry of readDir("components", { includeFiles: false })) {
  componentNames.push(entry.name);
}
componentNames.sort((a, b) => a.localeCompare(b));

for (const name of componentNames) {
  const behaviorPath = `components/${name}/${name}.js`;
  if (await pathExists(behaviorPath)) files.push(behaviorPath);
}

const scripts = await Promise.all(files.map(async (path) => ({ path, source: await readTextFile(path) })));

await ensureDir(outDir);
await writeTextFile(outFile, await minify(joinScripts(scripts), "js"));
console.log(`Built ${outFile} (${files.length} files)`);
