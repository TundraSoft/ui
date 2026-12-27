import {
  type Html,
  html,
  type RapidCoreData,
  type RapidTemplate,
  type RapidView,
  raw,
  template,
} from "@tundralibs/rapid/ui";
import { ConsentBanner, type ConsentBannerProps } from "../components/consent/consent.ts";
import { LoadingBar, type LoadingBarProps } from "../components/loading-bar/loading-bar.ts";
import { ConfirmModal, type ConfirmModalProps } from "../components/modal/modal.ts";
import { ActionSheet, type ActionSheetProps } from "../components/action-strip/action-strip.ts";
import { ShortcutsDialog, type ShortcutsDialogProps } from "../components/shortcuts/shortcuts.ts";
import { LockScreen, type LockScreenProps } from "../components/lock-screen/lock-screen.ts";
import { ToastRegion, type ToastRegionProps } from "../components/toast/toast.ts";
import { type Attrs, renderAttrs } from "../shared/attrs.ts";
import { resolveLabels } from "../shared/labels.ts";
import { UI_CSS, UI_JS } from "../version.ts";

/**
 * The text the document shell prints of its own. The parts it renders
 * bring theirs: pass a `ConfirmModal`'s through `confirmDialog`, a
 * `LoadingBar`'s through `loadingBar`, a `ConsentBanner`'s through
 * `consent`.
 */
export type CoreLabels = {
  /** The skip link, the first thing on every page (it jumps to `#main-content`). @default "Skip to content" */
  skipLink: string;
};

/** English defaults of {@link CoreLabels}. */
export const CORE_LABELS: CoreLabels = { skipLink: "Skip to content" };

/**
 * Where the document shell loads `ui.css` / `ui.js` from.
 *
 * - `"cdn"` (default): the versioned jsDelivr URLs from version.ts, with
 *   subresource integrity — zero setup, one fewer thing to serve.
 * - A URL prefix such as `"/ui"`: self-hosted. The app mounts the
 *   package's `dist/` there (`server.static: { "/ui": { root, fingerprint:
 *   true } }`, see `copyUiAssets()` in `@tundralibs/ui/assets`) and every
 *   URL goes through `view.asset()` for cache-busting (§8).
 */
export type CoreAssets = "cdn" | `/${string}`;

/**
 * Attributes for `<html>` or `<body>`: fixed, or worked out per request
 * from the page's data and the view bag — a theme the person chose
 * (`data-theme` on `<html>`, so the first paint is already right), the
 * runtime's `<body data-*>` overrides, a page class.
 */
export type DocumentAttrs = Attrs | ((data: RapidCoreData, view: RapidView) => Attrs);

/**
 * Markup for one of the document's slots (`head`, `bodyEnd`): fixed, or a
 * function of the request — JSON-LD for the page in view, a script only
 * blog posts load, theme variables read per site. Return `undefined` for
 * nothing. Build it with `html` like any template (values stay escaped).
 */
export type DocumentSlot = Html | ((data: RapidCoreData, view: RapidView) => Html | undefined);

export type CoreOptions = {
  /** Where `ui.css` and `ui.js` load from: the jsDelivr CDN, or a URL prefix the app serves them at (see {@link CoreAssets}). @default "cdn" */
  assets?: CoreAssets;
  /** `<html lang>`. @default "en" */
  lang?: string;
  /**
   * Extra stylesheets after ui.css — a theme override file, fonts. A
   * path starting with `/` is passed through `view.asset()`; anything
   * else (a full URL) is used verbatim.
   */
  stylesheets?: readonly string[];
  /**
   * Extra scripts after ui.js, same path rules as `stylesheets`. An
   * object form carries a subresource-integrity hash for a third-party
   * CDN script (e.g. `APEXCHARTS` from `@tundralibs/ui/chart`).
   */
  scripts?: readonly (string | { src: string; integrity?: string })[];
  /**
   * Extra `<head>` markup for every page (preconnects, icons, analytics),
   * fixed or per request; see {@link DocumentSlot}. It follows this
   * library's stylesheets, and a route's own `head` (rAPId's route
   * `template` option, `RapidCoreData.head`) follows it.
   */
  head?: DocumentSlot;
  /**
   * Markup just before `</body>` for every page, after every script the
   * core loads — embeds, deferred third-party tags — fixed or per
   * request; see {@link DocumentSlot}. A route's own `bodyEnd`
   * (`RapidCoreData.bodyEnd`) follows it.
   */
  bodyEnd?: DocumentSlot;
  /**
   * The shared `ToastRegion` every page gets: `false` for none, or its
   * props (`position`, `stack`, `hotkey`, `labels`…). @default true
   */
  toastRegion?: boolean | ToastRegionProps;
  /**
   * Also load rAPId's opt-in history module (`/__rapid/history.js`) —
   * pair with `ui: { history: true }`. @default false
   */
  history?: boolean;
  /** Also load rAPId's live bridge (`/__rapid/live.js`) — pair with `ui: { live: true }`. @default false */
  live?: boolean;
  /**
   * The viewport meta's content — `"width=device-width, initial-scale=1,
   * viewport-fit=cover"` for a layout that reads `env(safe-area-inset-*)`.
   * @default "width=device-width, initial-scale=1"
   */
  viewport?: string;
  /** Attributes on `<html>` (besides `lang`), see {@link DocumentAttrs}. */
  htmlAttrs?: DocumentAttrs;
  /** Attributes on `<body>`, see {@link DocumentAttrs}. */
  bodyAttrs?: DocumentAttrs;
  /**
   * Render the page's `ConfirmModal`, which every `data-confirm` trigger
   * asks in (without it modal.js uses the browser's `confirm()`). Its
   * props instead of `true` word it: `{ labels: { title, confirm, cancel,
   * close } }`. @default true
   */
  confirmDialog?: boolean | ConfirmModalProps;
  /**
   * Render the page's `ActionSheet`, which every `ActionStrip`'s phone
   * kebab opens (without it the kebab shows the icons in place). Its props
   * instead of `true` word it. @default false
   */
  actionSheet?: boolean | ActionSheetProps;
  /**
   * Render the page's `ShortcutsDialog`, which `?` opens to list every
   * `data-shortcut` the page declares (`shortcutAttrs()`). Its props
   * instead of `true` word it. @default false
   */
  shortcutsDialog?: boolean | ShortcutsDialogProps;
  /**
   * Render a `LockScreen` on every page: it covers the app in place after
   * `idle` minutes without input, on a `[data-lock-now]` click, or at once
   * when the server says the session is locked (`locked: true`). Its props
   * name who is signed in and carry the unlock form, so it is usually a
   * function of the request; return `undefined` for a page without one
   * (signed out). Off by default.
   */
  lockScreen?: LockScreenProps | ((data: RapidCoreData, view: RapidView) => LockScreenProps | undefined);
  /**
   * Render a `ConsentBanner` on every page (hidden until consent.js finds
   * no stored choice) — the analytics loaders run only after Accept.
   */
  consent?: ConsentBannerProps;
  /**
   * Render a `LoadingBar`: a thin bar across the top of the page while a
   * rAPId swap has been in flight for more than a moment. Its props
   * instead of `true` set its name and delay. @default false
   */
  loadingBar?: boolean | LoadingBarProps;
  /** Built-in text of the shell itself, any subset replaced — see {@link CoreLabels}. */
  labels?: Partial<CoreLabels>;
};

const HISTORY_PATH = "/__rapid/history.js";
const LIVE_PATH = "/__rapid/live.js";

const href = (path: string, view: RapidView): string => path.startsWith("/") ? view.asset(path) : path;

const slot = (value: DocumentSlot | undefined, data: RapidCoreData, view: RapidView): Html | "" =>
  (typeof value === "function" ? value(data, view) : value) ?? "";

const resolve = (attrs: DocumentAttrs | undefined, data: RapidCoreData, view: RapidView): Attrs =>
  typeof attrs === "function" ? attrs(data, view) : attrs ?? {};

/**
 * Per-page metadata, as rAPId's `htmlDocument` writes it: `canonical` a
 * `<link rel="canonical">`, an `og:` / `twitter:` key a `<meta property>`,
 * any other key a `<meta name>` — every value escaped.
 */
function pageMeta(meta: Readonly<Record<string, string>> | undefined): Html[] {
  return Object.entries(meta ?? {}).map(([key, value]) =>
    key === "canonical"
      ? html`
        <link rel="canonical" ${renderAttrs({ href: value })}>
      `
      : key.startsWith("og:") || key.startsWith("twitter:")
      ? html`<meta${renderAttrs({ property: key, content: value })}>`
      : html`<meta${renderAttrs({ name: key, content: value })}>`
  );
}

/**
 * The document: rAPId's `htmlDocument` preamble (doctype, `lang`, charset,
 * viewport, title, page meta) plus what it has no hook for — attributes
 * on `<html>` and `<body>` and a configurable viewport. Built from short
 * constant pieces and escaped interpolations only.
 */
function htmlPage(p: {
  lang: string;
  title?: string;
  meta?: Readonly<Record<string, string>>;
  viewport: string;
  htmlAttrs: Attrs;
  bodyAttrs: Attrs;
  head: Html;
  body: Html;
}): Html {
  const { lang: _ignored, ...htmlRest } = p.htmlAttrs;
  return html`${raw("<!doctype html>")}<html${renderAttrs({ lang: p.lang, ...htmlRest })}>${
    raw('<head><meta charset="utf-8">')
  }<meta name="viewport"${renderAttrs({ content: p.viewport })}><title>${p.title ?? ""}</title>${
    pageMeta(p.meta)
  }${p.head}${raw("</head>")}<body${renderAttrs(p.bodyAttrs)}>${p.body}${raw("</body></html>")}`;
}

/** The page's `LockScreen`, when the core renders one for this request. */
function lockScreenOf(option: CoreOptions["lockScreen"], data: RapidCoreData, view: RapidView): Html | string {
  const props = typeof option === "function" ? option(data, view) : option;
  return props ? LockScreen(props) : "";
}

/**
 * Builds the document shell — `Application.initialize({ ui: { core:
 * createCoreTemplate({...}) } })`. Head/meta/viewport, this library's
 * assets (CDN or self-hosted), a skip-link, the toast region, the
 * confirmation dialog and, with `loadingBar`, the bar that shows while a
 * swap is in flight; `htmlAttrs` / `bodyAttrs` / `viewport` reach the
 * parts rAPId's `htmlDocument` keeps fixed.
 */
export function createCoreTemplate(options: CoreOptions = {}): RapidTemplate<RapidCoreData> {
  const assets = options.assets ?? "cdn";
  const prefix = assets === "cdn" ? "" : assets.replace(/\/$/, "");
  const extraCss = options.stylesheets ?? [];
  const extraJs = options.scripts ?? [];
  const l = resolveLabels(CORE_LABELS, options.labels);
  const skipLink = html`<a class="skip-link" href="#main-content">${l.skipLink}</a>`;
  const loadingBar = options.loadingBar ? LoadingBar(options.loadingBar === true ? {} : options.loadingBar) : "";
  const confirmDialog = options.confirmDialog === false
    ? ""
    : ConfirmModal(typeof options.confirmDialog === "object" ? options.confirmDialog : {});
  const actionSheet = options.actionSheet
    ? ActionSheet(typeof options.actionSheet === "object" ? options.actionSheet : {})
    : "";
  const shortcutsDialog = options.shortcutsDialog
    ? ShortcutsDialog(typeof options.shortcutsDialog === "object" ? options.shortcutsDialog : {})
    : "";

  return template<RapidCoreData>((data, view) => {
    // The shortcuts dialog, then the lock screen (when this request has one).
    const dialogs = html`${shortcutsDialog}${lockScreenOf(options.lockScreen, data, view)}`;
    const css = assets === "cdn"
      ? html`<link rel="stylesheet" href="${UI_CSS.url}" integrity="${UI_CSS.integrity}" crossorigin="anonymous">`
      : html`<link rel="stylesheet" href="${view.asset(`${prefix}/${UI_CSS.file}`)}">`;
    const js = assets === "cdn"
      ? html`<script src="${UI_JS.url}" integrity="${UI_JS.integrity}" crossorigin="anonymous" defer></script>`
      : html`<script src="${view.asset(`${prefix}/${UI_JS.file}`)}" defer></script>`;

    return htmlPage({
      lang: options.lang ?? "en",
      title: data.title,
      meta: data.meta,
      viewport: options.viewport ?? "width=device-width, initial-scale=1",
      htmlAttrs: resolve(options.htmlAttrs, data, view),
      bodyAttrs: resolve(options.bodyAttrs, data, view),
      head: html`${css}${extraCss.map((s) => html`<link rel="stylesheet" href="${href(s, view)}">`)}${
        slot(options.head, data, view)
      }${data.head ?? ""}`,
      // rAPId's swap runtime first (it owns `window.rapid`, which
      // combobox/command call), then this library's behaviours, then
      // the app's own — all deferred, so `<body data-*>` overrides are
      // in place before any of them evaluate.
      body: html`
        ${skipLink}${loadingBar}${data
          .body}${options.toastRegion === false ? "" : ToastRegion(
            typeof options.toastRegion === "object" ? options.toastRegion : {},
          )}${confirmDialog}${actionSheet}${dialogs}${options.consent
          ? ConsentBanner(options.consent)
          : ""}<script src="${view
          .runtimePath}"
          defer></script>${options.history ? html`<script src="${HISTORY_PATH}" defer></script>` : ""}${options.live
            ? html`<script src="${LIVE_PATH}" defer></script>`
            : ""}${js}${extraJs.map((s) =>
              typeof s === "string" ? html`<script src="${href(s, view)}" defer></script>` : html`
                <script src="${href(s.src, view)}" ${renderAttrs({
                  integrity: s.integrity,
                  crossorigin: s.integrity ? "anonymous" : undefined,
                })} defer></script>
              `
            )}${slot(options.bodyEnd, data, view)}${data.bodyEnd ?? ""}
      `,
    });
  }, "core");
}

/** The zero-config shell: assets from the versioned CDN. */
export const CoreTemplate: RapidTemplate<RapidCoreData> = createCoreTemplate();
