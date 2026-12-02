/**
 * Last step of the CSS and JS builds: esbuild's minifier, plus a license
 * banner (the only comment that survives). Sources stay readable in the
 * repo; what ships — and what the version manifest hashes — is minified.
 * esbuild keeps `@supports` blocks and cascade layers, and leaves the JS
 * IIFEs as they are.
 */
import * as esbuild from "esbuild";

/**
 * The oldest browsers the bundle is built for (all late 2022). esbuild
 * adds the vendor prefixes these still need (`-webkit-user-select`,
 * `-webkit-hyphens`), lowers CSS syntax they lack (media range queries),
 * and rewrites or refuses JavaScript syntax newer than them — so a regex
 * lookbehind, which Safari 16 cannot parse, can no longer take the whole
 * bundle down. The README's browser support statement names the same
 * versions; change both together.
 */
export const BROWSER_TARGET: string[] = ["chrome105", "edge105", "firefox108", "safari16"];

export async function minify(source: string, loader: "css" | "js"): Promise<string> {
  // No version in the banner: version.ts hashes the built files, and the
  // release PR bumps the version without rebuilding — the bytes must not
  // depend on it.
  const banner = "/*! @tundralibs/ui — MIT — https://github.com/TundraSoft/ui */";
  const { code } = await esbuild.transform(source, {
    loader,
    minify: true,
    target: BROWSER_TARGET,
    legalComments: "none",
  });
  await esbuild.stop();
  return `${banner}\n${code}`;
}
