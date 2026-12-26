import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { inline } from "../../shared/inline.ts";
import { resolveLabels } from "../../shared/labels.ts";
import { Modal } from "../modal/modal.ts";

/** The text the keyboard-shortcut list prints of its own. */
export type ShortcutsLabels = {
  /** The dialog's heading. @default "Keyboard shortcuts" */
  title: string;
  /** Accessible name of the dialog's × button. @default "Close" */
  close: string;
  /** The filter box's placeholder and name. @default "Filter shortcuts" */
  filter: string;
  /** Shown when the filter matches nothing. @default "No matches." */
  empty: string;
  /** Between the steps of a sequence ("g then b"). @default "then" */
  then: string;
  /** Between alternatives ("j or k"). @default "or" */
  or: string;
  /** The group of a shortcut that names none. @default "Other" */
  other: string;
  /** The group of the dialog's own entry (`?`). @default "Help" */
  help: string;
  /** The dialog's own entry. @default "Show keyboard shortcuts" */
  show: string;
};

/** English defaults of `ShortcutsLabels`. */
export const SHORTCUTS_LABELS: ShortcutsLabels = {
  title: "Keyboard shortcuts",
  close: "Close",
  filter: "Filter shortcuts",
  empty: "No matches.",
  then: "then",
  or: "or",
  other: "Other",
  help: "Help",
  show: "Show keyboard shortcuts",
};

/**
 * A key spec, split: alternatives (`/` between them) of sequences (a space
 * between steps) of chords (`+` between keys). `"g b"` is one alternative
 * of two one-key steps, `"mod+K"` one step of two keys, `"j / k"` two
 * alternatives. A lone `/` or `+` is the key itself.
 */
export function parseShortcut(keys: string): string[][][] {
  const tokens = keys.trim().split(/\s+/).filter(Boolean);
  const alternatives: string[][][] = [[]];
  tokens.forEach((token, i) => {
    if (token === "/" && i > 0 && i < tokens.length - 1) alternatives.push([]);
    else alternatives[alternatives.length - 1].push(chord(token));
  });
  return alternatives.filter((steps) => steps.length > 0);
}

/** `"mod+K"` → `["mod", "K"]`; `"+"` and `"Ctrl++"` keep their plus key. */
function chord(token: string): string[] {
  if (token === "+") return ["+"];
  if (token.endsWith("++")) return [...token.slice(0, -2).split("+").filter(Boolean), "+"];
  return token.split("+").filter(Boolean);
}

/** The platform's command key: ⌘ on Apple's, Ctrl elsewhere. The markup says Ctrl; shortcuts.js completes it. */
const isMod = (key: string) => key.toLowerCase() === "mod";
const cap = (key: string) =>
  isMod(key) ? html`<kbd class="kbd__key" data-shortcut-mod>Ctrl</kbd>` : html`<kbd class="kbd__key">${key}</kbd>`;
const plus = html`<span class="kbd__plus" aria-hidden="true">+</span>`;
const word = (text: string) => html`<span class="kbd__plus shortcut-keys__word">${text}</span>`;

/** Between a chord's keys: `+`, or only a space when it holds `mod` ("Ctrl K", "⌘ K"). */
const joint = (keys: string[]): Html | string => keys.some(isMod) ? " " : plus;

/** Keycap size: `sm` for a menu row or a tooltip. */
export type ShortcutKeysSize = "sm" | "md";

export type ShortcutKeysProps = {
  /**
   * A key spec: `"?"`, `"mod+K"`, `"g b"` (g then b), `"j / k"` (j or k).
   * `mod` is the platform's command key: ⌘ on Apple's, Ctrl elsewhere (and
   * without the script).
   */
  keys: string;
  /** `sm` draws smaller keycaps, for a menu row or a tooltip. @default "md" */
  size?: ShortcutKeysSize;
  /** Built-in text (`then`, `or`); see `ShortcutsLabels`. */
  labels?: Partial<ShortcutsLabels>;
  /** Extra attributes on the root `<span>`; a `class` merges. */
  attrs?: Attrs;
};

/**
 * A key spec drawn as keycaps: chords joined
 * by `+` (a `mod` chord by a space: ⌘ K, Ctrl K), the steps of a sequence by "then", alternatives by "or". The
 * keyboard-shortcut dialog draws every entry this way; use it in a menu
 * item, a tooltip or a help page so they read the same. It is the kit's
 * one key renderer: menu rows and the command palette's chips draw through it.
 */
export function ShortcutKeys(props: ShortcutKeysProps): Html {
  const l = resolveLabels(SHORTCUTS_LABELS, props.labels);
  const alternatives = parseShortcut(props.keys).map((steps) =>
    steps.map((keys, i) =>
      html`${i > 0 ? word(l.then) : ""}${keys.map((k, j) => html`${j > 0 ? joint(keys) : ""}${cap(k)}`)}`
    )
  );
  return inline(
    html`<span${classAttrs("kbd shortcut-keys", props.attrs, props.size === "sm" && "kbd--sm")}>${
      alternatives.map((steps, i) => html`${i > 0 ? word(l.or) : ""}${steps}`)
    }</span>`,
  );
}

export type ShortcutAttrsOptions = {
  /** The key spec: `"?"`, `"mod+K"` (⌘ on Apple's platforms, Ctrl elsewhere), `"g b"` (g then b), `"j / k"` (j or k). */
  keys: string;
  /** What the shortcut does, as the dialog lists it ("Go to the board"). */
  label: string;
  /** The dialog's heading it is listed under ("Navigation"). @default the dialog's `labels.other` */
  group?: string;
  /**
   * Press the element (`click()`) when its keys are typed: a link follows,
   * a button runs. Never while typing in a field, never with a modifier
   * the spec does not name; a sequence's next key must come within a
   * second. shortcuts.js dispatches a cancelable `shortcuts:activate`
   * first (`detail.keys` is the alternative typed); preventing it keeps
   * the click, for an element whose script handles the keys itself.
   */
  activate?: boolean;
  /**
   * With `activate`: also press the element while it is not rendered — a
   * menu item in a closed Dropdown, a command in the closed palette. A
   * disabled element, or one in an inert region or a closed dialog, still
   * never fires.
   */
  whenHidden?: boolean;
};

const ARIA_KEYS: Record<string, string> = {
  "⌘": "Meta",
  cmd: "Meta",
  meta: "Meta",
  mod: "Control",
  "⌃": "Control",
  ctrl: "Control",
  control: "Control",
  "⌥": "Alt",
  alt: "Alt",
  option: "Alt",
  "⇧": "Shift",
  shift: "Shift",
  esc: "Escape",
  "↵": "Enter",
};

/**
 * The attributes that declare a keyboard shortcut on any element, for the
 * page's `ShortcutsDialog` to list (`?` opens it) and, with `activate`,
 * for shortcuts.js to press. An activating shortcut without a sequence
 * also gets `aria-keyshortcuts`, so a screen reader announces it (`mod`
 * reads "Control"; shortcuts.js makes it "Meta" on Apple's platforms).
 */
export function shortcutAttrs(options: ShortcutAttrsOptions): Attrs {
  const alternatives = parseShortcut(options.keys);
  const simple = options.activate && alternatives.every((steps) => steps.length === 1);
  return {
    "data-shortcut": options.keys,
    "data-shortcut-group": options.group,
    "data-shortcut-label": options.label,
    "data-shortcut-activate": options.activate ? (options.whenHidden ? "hidden" : "") : undefined,
    "aria-keyshortcuts": simple
      ? alternatives.map((steps) => steps[0].map((k) => ARIA_KEYS[k.toLowerCase()] ?? ARIA_KEYS[k] ?? k).join("+"))
        .join(" ")
      : undefined,
  };
}

export type ShortcutsDialogProps = {
  /** The `<dialog>`'s id; the list inside it is `<id>-groups`. @default "shortcuts" */
  id?: string;
  /** Render the filter box above the list. @default true */
  filter?: boolean;
  /** Built-in text; see `ShortcutsLabels`. */
  labels?: Partial<ShortcutsLabels>;
  /** Extra attributes on the `<dialog>`; its own win, `class` merges. */
  attrs?: Attrs;
};

/**
 * The page's keyboard-shortcut list: a native `<dialog>` (the kit's
 * `Modal`) that `?` opens anywhere on the page — not while typing in a
 * field, not with a modifier held — and any `[data-shortcuts-open]`
 * button opens too. Each time it opens, shortcuts.js lists every element
 * carrying `data-shortcut` (`shortcutAttrs()`), under its
 * `data-shortcut-group` heading in the order the page declares them, the
 * keys drawn as `ShortcutKeys` from the `<template>`s rendered here; the
 * filter box narrows the list by what a shortcut does, its group or its
 * keys. Escape, the × or the backdrop close it, focus going back to where
 * it was. Like the command palette it opens and closes without animation:
 * it is a keyboard tool. Render it once per page (`createCoreTemplate({
 * shortcutsDialog: true })`).
 */
export function ShortcutsDialog(props: ShortcutsDialogProps = {}): Html {
  const l = resolveLabels(SHORTCUTS_LABELS, props.labels);
  const id = props.id ?? "shortcuts";
  const filter = props.filter !== false;
  return Modal({
    id,
    title: l.title,
    labels: { close: l.close },
    attrs: mergeAttrs(props.attrs, {
      class: cx("shortcuts", props.attrs?.class),
      "data-shortcuts-dialog": "",
      "data-label-other": l.other,
    }),
    body: html`
      ${filter
        ? html`
          <input class="input shortcuts__filter" type="search" autocomplete="off" spellcheck="false" placeholder="${l
            .filter}"
            aria-label="${l.filter}" aria-controls="${id}-groups" data-shortcuts-filter>
        `
        : ""}<div class="shortcuts__groups" id="${id}-groups" data-shortcuts-groups></div><p
        class="shortcuts__empty" data-shortcuts-empty hidden>${l.empty}</p><span hidden data-shortcut="?"
        data-shortcut-group="${l.help}" data-shortcut-label="${l.show}"></span><template data-shortcuts-group>
        <section class="shortcuts__group">
          <h3 class="shortcuts__heading"></h3>
          <dl class="shortcuts__list"></dl>
        </section>
      </template><template data-shortcuts-row>
        <div class="shortcuts__row">
          <dt class="shortcuts__label"></dt>
          <dd class="shortcuts__keys"><span class="kbd shortcut-keys"></span></dd>
        </div>
      </template><template data-shortcuts-key>${cap("")}</template><template
        data-shortcuts-plus>${plus}</template><template data-shortcuts-then>${word(l.then)}</template><template
        data-shortcuts-or>${word(l.or)}</template>
    `,
  });
}
