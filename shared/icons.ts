import { type Html, html, raw } from "@tundralibs/rapid/ui";
import { cx } from "./classnames.ts";
import { inline } from "./inline.ts";
import type { Tone } from "./vocabulary.ts";

/**
 * A small, consistent line-icon set — 24x24, stroke-based, so `color`
 * (e.g. from an icon chip's `--stat-color`) controls it everywhere.
 * Every path here is built from plain primitives (circle/rect/line/
 * polyline/straight-line paths) rather than hand-authored bezier
 * curves, specifically so nothing risks rendering as a malformed blob.
 */
const ICONS = {
  dashboard:
    '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a8 8 0 0 1 16 0v1"/>',
  users:
    '<circle cx="9" cy="8" r="3.2"/><circle cx="17" cy="9" r="2.6"/><path d="M2.5 20c0-3.3 2.9-5 6.5-5s6.5 1.7 6.5 5"/><path d="M15 15.2c2.7.4 4 2 4 4.8"/>',
  invoice:
    '<path d="M6 2h12v20l-3-2-3 2-3-2-3 2V2z"/><line x1="9" y1="7" x2="15" y2="7"/><line x1="9" y1="11" x2="15" y2="11"/>',
  table:
    '<rect x="3" y="4" width="18" height="16" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="3" y1="15" x2="21" y2="15"/><line x1="9" y1="9" x2="9" y2="21"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5l4 4L7 21l-4 1 1-4z"/>',
  settings:
    '<line x1="4" y1="6" x2="20" y2="6"/><circle cx="9" cy="6" r="2"/><line x1="4" y1="12" x2="20" y2="12"/><circle cx="15" cy="12" r="2"/><line x1="4" y1="18" x2="20" y2="18"/><circle cx="7" cy="18" r="2"/>',
  folder: '<path d="M3 6a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6z"/>',
  chevronRight: '<polyline points="9 6 15 12 9 18"/>',
  chevronLeft: '<polyline points="15 6 9 12 15 18"/>',
  chevronsLeft: '<polyline points="13 6 7 12 13 18"/><polyline points="19 6 13 12 19 18"/>',
  chevronsRight: '<polyline points="11 6 17 12 11 18"/><polyline points="5 6 11 12 5 18"/>',
  search: '<circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 5 2 6 2 6H4s2-1 2-6"/><path d="M10 21a2 2 0 0 0 4 0"/>',
  moon: '<path d="M21 12.5A9 9 0 1 1 11.5 3a7 7 0 0 0 9.5 9.5z"/>',
  kebab: '<circle cx="12" cy="5" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="12" cy="19" r="1.4"/>',
  more: '<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>',
  coin:
    '<circle cx="12" cy="12" r="8.5"/><path d="M12 8v8M9 10.5c0-1.1 1.3-1.5 3-1.5s3 .5 3 1.5-1.3 1.5-3 1.5-3 .4-3 1.5 1.3 1.5 3 1.5 3-.4 3-1.5"/>',
  trendUp: '<polyline points="3 17 9 11 13 15 21 6"/><polyline points="15 6 21 6 21 12"/>',
  trendDown: '<polyline points="3 7 9 13 13 9 21 18"/><polyline points="15 18 21 18 21 12"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  plug: '<path d="M9 3v4M15 3v4M7 7h10l-1 6a5 5 0 0 1-10 0z"/><path d="M12 17v4"/>',
  check: '<polyline points="20 6 9 17 4 12"/>',
  x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
  chevronDown: '<polyline points="6 9 12 15 18 9"/>',
  chevronUp: '<polyline points="18 15 12 9 6 15"/>',
  calendar:
    '<rect x="3" y="5" width="18" height="16" rx="2"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="8" y1="3" x2="8" y2="6"/><line x1="16" y1="3" x2="16" y2="6"/>',
  upload:
    '<path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/><polyline points="8 9 12 5 16 9"/><line x1="12" y1="5" x2="12" y2="15"/>',
  filter:
    '<line x1="4" y1="7" x2="20" y2="7"/><line x1="7" y1="12" x2="17" y2="12"/><line x1="10" y1="17" x2="14" y2="17"/>',
  list:
    '<line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="20" y2="17"/>',
  info:
    '<circle cx="12" cy="12" r="9"/><line x1="12" y1="11" x2="12" y2="16"/><line x1="12" y1="7.8" x2="12" y2="7.9"/>',
  warning:
    '<circle cx="12" cy="12" r="9"/><line x1="12" y1="8" x2="12" y2="13"/><line x1="12" y1="16.4" x2="12" y2="16.5"/>',
  plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
  terminal: '<rect x="3" y="4" width="18" height="16" rx="2"/><polyline points="8 9 11 12 8 15"/>',
  eye: '<path d="M2 12a11 11 0 0 1 20 0a11 11 0 0 1-20 0z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff:
    '<path d="M2 12a11 11 0 0 1 20 0a11 11 0 0 1-20 0z"/><circle cx="12" cy="12" r="3"/><line x1="4" y1="4" x2="20" y2="20"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  lockOpen: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.6-1.7"/>',
  creditCard:
    '<rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/><line x1="6" y1="15" x2="10" y2="15"/>',
  globe:
    '<circle cx="12" cy="12" r="9"/><line x1="3" y1="12" x2="21" y2="12"/><path d="M12 3a14 14 0 0 1 0 18a14 14 0 0 1 0-18z"/>',
  phone: '<path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z"/>',
  xCircle: '<circle cx="12" cy="12" r="9"/><line x1="9" y1="9" x2="15" y2="15"/><line x1="15" y1="9" x2="9" y2="15"/>',
  checkCircle: '<circle cx="12" cy="12" r="9"/><polyline points="8 12 11 15 16 9"/>',
  chevronCircle: '<circle cx="12" cy="12" r="9"/><polyline points="8 10.5 12 14.5 16 10.5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/>',
  trash:
    '<line x1="3" y1="6" x2="21" y2="6"/><polyline points="8 6 8 4 16 4 16 6"/><rect x="5" y="6" width="14" height="15" rx="1"/><line x1="10" y1="10" x2="10" y2="17"/><line x1="14" y1="10" x2="14" y2="17"/>',
  copy:
    '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>',
  download:
    '<path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/><polyline points="8 11 12 15 16 11"/><line x1="12" y1="15" x2="12" y2="5"/>',
  externalLink:
    '<path d="M18 13v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h5"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>',
  home: '<polyline points="3 11 12 4 21 11"/><polyline points="5 10 5 20 19 20 19 10"/>',
  logout:
    '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
  refresh: '<path d="M20 12a8 8 0 1 1-2.3-5.7"/><polyline points="20 3 20 8 15 8"/>',
  star: '<polygon points="12 3 14.8 9 21 9.6 16.4 14 17.7 20.4 12 17.2 6.3 20.4 7.6 14 3 9.6 9.2 9"/>',
  heart: '<path d="M12 20.6 L4.38 12.38 A4.6 4.6 0 1 1 12 7.49 A4.6 4.6 0 1 1 19.62 12.38 Z"/>',
  minus: '<line x1="5" y1="12" x2="19" y2="12"/>',
  menu:
    '<line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="20" y2="17"/>',
  image:
    '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="9" r="2"/><polyline points="21 16 16 11 6 20"/>',
  file: '<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z"/><polyline points="14 3 14 8 19 8"/>',
  send: '<line x1="21" y1="3" x2="10" y2="14"/><polygon points="21 3 14 21 10 14 3 10"/>',
  help:
    '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 4 2l-1.5 1.2v1.3"/><line x1="12" y1="17" x2="12" y2="17.1"/>',
  shield: '<path d="M12 3l8 3v6a9 9 0 0 1-8 9a9 9 0 0 1-8-9V6z"/>',
  tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7" cy="8" r="1.4"/>',
  /* v3.1 (2026-10-28): editor toolbar, panes, scroll helpers. Primitives
     and arcs only, like everything above. */
  arrowUp: '<line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/>',
  arrowDown: '<line x1="12" y1="5" x2="12" y2="19"/><polyline points="19 12 12 19 5 12"/>',
  arrowLeft: '<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>',
  arrowRight: '<line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>',
  grip:
    '<circle cx="9" cy="6" r="1.3"/><circle cx="15" cy="6" r="1.3"/><circle cx="9" cy="12" r="1.3"/><circle cx="15" cy="12" r="1.3"/><circle cx="9" cy="18" r="1.3"/><circle cx="15" cy="18" r="1.3"/>',
  maximize:
    '<polyline points="15 4 20 4 20 9"/><polyline points="9 20 4 20 4 15"/><line x1="20" y1="4" x2="14" y2="10"/><line x1="4" y1="20" x2="10" y2="14"/>',
  minimize:
    '<polyline points="4 14 9 14 9 19"/><polyline points="20 10 15 10 15 5"/><line x1="9" y1="14" x2="3" y2="20"/><line x1="15" y1="10" x2="21" y2="4"/>',
  undo: '<polyline points="8 6 3 11 8 16"/><path d="M3 11h11a5 5 0 0 1 0 10h-3"/>',
  redo: '<polyline points="16 6 21 11 16 16"/><path d="M21 11H10a5 5 0 0 0 0 10h3"/>',
  listChecks:
    '<polyline points="3 6 5 8 8 5"/><polyline points="3 12 5 14 8 11"/><polyline points="3 18 5 20 8 17"/><line x1="11" y1="6" x2="21" y2="6"/><line x1="11" y1="12" x2="21" y2="12"/><line x1="11" y1="18" x2="21" y2="18"/>',
  alignLeft:
    '<line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="10" x2="14" y2="10"/><line x1="4" y1="14" x2="20" y2="14"/><line x1="4" y1="18" x2="14" y2="18"/>',
  alignCenter:
    '<line x1="4" y1="6" x2="20" y2="6"/><line x1="7" y1="10" x2="17" y2="10"/><line x1="4" y1="14" x2="20" y2="14"/><line x1="7" y1="18" x2="17" y2="18"/>',
  alignRight:
    '<line x1="4" y1="6" x2="20" y2="6"/><line x1="10" y1="10" x2="20" y2="10"/><line x1="4" y1="14" x2="20" y2="14"/><line x1="10" y1="18" x2="20" y2="18"/>',
  indent:
    '<line x1="4" y1="6" x2="20" y2="6"/><line x1="11" y1="10" x2="20" y2="10"/><line x1="11" y1="14" x2="20" y2="14"/><line x1="4" y1="18" x2="20" y2="18"/><polyline points="4 9 7 12 4 15"/>',
  outdent:
    '<line x1="4" y1="6" x2="20" y2="6"/><line x1="11" y1="10" x2="20" y2="10"/><line x1="11" y1="14" x2="20" y2="14"/><line x1="4" y1="18" x2="20" y2="18"/><polyline points="7 9 4 12 7 15"/>',
  link:
    '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1.5 1.5"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1.5-1.5"/>',
  bold: '<path d="M7 4h6a4 4 0 0 1 0 8H7z"/><path d="M7 12h7a4 4 0 0 1 0 8H7z"/>',
  italic:
    '<line x1="19" y1="4" x2="10" y2="4"/><line x1="14" y1="20" x2="5" y2="20"/><line x1="15" y1="4" x2="9" y2="20"/>',
  underline: '<path d="M6 4v6a6 6 0 0 0 12 0V4"/><line x1="4" y1="20" x2="20" y2="20"/>',
  strike:
    '<line x1="4" y1="12" x2="20" y2="12"/><path d="M16 6.5A5 3 0 0 0 8 7c0 2 2 3 4 3.5"/><path d="M8 17.5a5 3 0 0 0 8-.5c0-2-2-3-4-3.5"/>',
  code: '<polyline points="8 7 3 12 8 17"/><polyline points="16 7 21 12 16 17"/>',
  quote: '<path d="M6 11h4v6H5v-4a5 5 0 0 1 5-5"/><path d="M15 11h4v6h-5v-4a5 5 0 0 1 5-5"/>',
  heading:
    '<line x1="5" y1="4" x2="5" y2="20"/><line x1="19" y1="4" x2="19" y2="20"/><line x1="5" y1="12" x2="19" y2="12"/>',
  palette:
    '<circle cx="12" cy="12" r="9"/><circle cx="8" cy="10" r="1.2"/><circle cx="12" cy="7" r="1.2"/><circle cx="16" cy="10" r="1.2"/><circle cx="10" cy="15" r="1.2"/>',
  play: '<polygon points="7 4 20 12 7 20"/>',
  pause: '<rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>',
  sun:
    '<circle cx="12" cy="12" r="4"/><line x1="12" y1="2" x2="12" y2="5"/><line x1="12" y1="19" x2="12" y2="22"/><line x1="2" y1="12" x2="5" y2="12"/><line x1="19" y1="12" x2="22" y2="12"/><line x1="4.9" y1="4.9" x2="7" y2="7"/><line x1="17" y1="17" x2="19.1" y2="19.1"/><line x1="4.9" y1="19.1" x2="7" y2="17"/><line x1="17" y1="7" x2="19.1" y2="4.9"/>',
  columns: '<rect x="3" y="4" width="18" height="16" rx="2"/><line x1="12" y1="4" x2="12" y2="20"/>',
  cursor: '<polygon points="5 3 19 12 12 13 9 20"/>',
  /* Round 5 (2026-12-21): sign-in and devices. Primitives and arcs only. */
  circle: '<circle cx="12" cy="12" r="9"/>',
  monitor:
    '<rect x="2" y="4" width="20" height="13" rx="2"/><line x1="12" y1="17" x2="12" y2="21"/><line x1="8" y1="21" x2="16" y2="21"/>',
  smartphone: '<rect x="6" y="2" width="12" height="20" rx="2"/><line x1="11" y1="18" x2="13" y2="18"/>',
  qrCode:
    '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><polyline points="14 14 17 14 17 17"/><polyline points="17 21 21 21 21 17"/><line x1="21" y1="14" x2="21" y2="14.1"/><line x1="14" y1="21" x2="14" y2="17.5"/>',
  key:
    '<circle cx="7.5" cy="16.5" r="4.5"/><line x1="10.7" y1="13.3" x2="20" y2="4"/><line x1="16" y1="8" x2="19" y2="11"/><line x1="18.5" y1="5.5" x2="21" y2="8"/>',
  passkey:
    '<circle cx="9" cy="7" r="4"/><path d="M2 21v-1a7 7 0 0 1 10.5-6"/><circle cx="18" cy="12.5" r="2.5"/><polyline points="18 15 18 21 20.5 21"/><line x1="18" y1="18" x2="20.5" y2="18"/>',
} as const;

/** The names of the icons the kit ships. */
export type BuiltinIconName = keyof typeof ICONS;

/**
 * Names an app adds with {@link registerIcons}, for the type checker. Extend
 * it by declaration merging (an `interface` for that reason alone), next to
 * the call:
 *
 * ```ts
 * declare module "@tundralibs/ui/shared/icons" {
 *   interface IconRegistry { google: true; github: true }
 * }
 * ```
 *
 * The module name is the specifier the app imports the icon module by.
 */
// deno-lint-ignore no-empty-interface
export interface IconRegistry {}

/** An icon the kit ships, or one the app registered. */
export type IconName = BuiltinIconName | Extract<keyof IconRegistry, string>;

/** Every built-in icon name, for galleries and the shipped sprite. */
export const iconNames: readonly BuiltinIconName[] = Object.keys(ICONS) as BuiltinIconName[];

const registered = new Map<string, string>();

/**
 * Adds icons the kit does not ship (a brand mark, a product glyph): each
 * value is the inner markup of a 24×24 `viewBox` drawn the way the set
 * is (`fill="none"`, `stroke="currentColor"`, 2px round strokes — or
 * your own `fill`s on the shapes). After this, `Icon("google")`,
 * `Button({ iconStart: "google" })` and a `MenuItem`'s `icon: "google"`
 * draw it, and `IconSprite()` includes it. Call it once at startup. The
 * markup is inserted as is: pass constants from your own code, never
 * text from a request. A built-in name cannot be replaced.
 */
export function registerIcons(icons: Readonly<Record<string, string>>): void {
  for (const [name, markup] of Object.entries(icons)) {
    if (!/^[A-Za-z][\w-]*$/.test(name)) throw new Error(`registerIcons: "${name}" is not a valid icon name`);
    if (Object.hasOwn(ICONS, name)) throw new Error(`registerIcons: "${name}" is a built-in icon`);
    registered.set(name, markup);
  }
}

/** Whether `name` is a built-in or registered icon (a menu's `icon` string that is not one stays text). */
export function isIconName(name: string): name is IconName {
  return Object.hasOwn(ICONS, name) || registered.has(name);
}

/** The inner markup of an icon by name; undefined for an unknown name. */
function markupOf(name: string): string | undefined {
  return Object.hasOwn(ICONS, name) ? ICONS[name as BuiltinIconName] : registered.get(name);
}

/**
 * An icon slot's value as markup: a name becomes `Icon(name, { size })`,
 * `Html` passes through. What components with an `icon` prop that takes
 * a name use.
 */
export function iconOf(value: IconName | Html, size?: number): Html {
  return typeof value === "string" ? Icon(value, { size }) : value;
}

const SYMBOL_ATTRS =
  'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';

/**
 * The whole set as one hidden `<svg>` of `<symbol id="icon-<name>">`s, for
 * inlining once per page; any element can then draw an icon with
 * `<svg width="16" height="16"><use href="#icon-search"></use></svg>` — no
 * template, no script. This is the plain-HTML answer to `Icon()`.
 */
export function IconSprite(): Html {
  return raw(spriteSvg(true));
}

/**
 * The same sprite as a standalone SVG document — what `dist/icons.svg`
 * is. Reference it same-origin (`<use href="/ui/icons.svg#icon-search">`);
 * browsers refuse cross-origin `use`, so from the CDN inline `IconSprite()`
 * instead. Registered icons ({@link registerIcons}) are included too; the
 * built `dist/icons.svg` holds the built-in set only.
 */
export function spriteSvg(inline = false): string {
  const names: string[] = [...iconNames, ...registered.keys()];
  const symbols = names.map((name) => `<symbol id="icon-${name}" ${SYMBOL_ATTRS}>${markupOf(name)}</symbol>`).join("");
  return inline
    ? `<svg xmlns="http://www.w3.org/2000/svg" hidden aria-hidden="true">${symbols}</svg>`
    : `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg">${symbols}</svg>\n`;
}

/**
 * One icon as an inline `<svg>` (`aria-hidden`; name the control it sits
 * in). A registered name works too (see {@link registerIcons}); an unknown
 * one throws, so a typo fails at render, not as an empty square.
 *
 * `tone` colours it by what it says (a danger warning, a success tick);
 * without one it takes the colour of the text around it, which is what an
 * icon inside a button or a link wants. `size` is its box in px (20).
 */
export function Icon(
  name: IconName,
  opts: { size?: number; className?: string; tone?: Tone } = {},
): Html {
  const markup = markupOf(name);
  if (markup === undefined) throw new Error(`Icon: unknown icon "${name}" (register it with registerIcons)`);
  // Only the constant path data is raw(); size and class are escaped.
  const size = Number(opts.size ?? 20);
  const className = cx(opts.className, opts.tone && `icon--${opts.tone}`);
  return inline(html`
    <svg${className
      ? html`
        class="${className}"
      `
      : ""} width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${raw(markup)}</svg>
  `);
}
