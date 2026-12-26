import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { Icon } from "../../shared/icons.ts";
import { labelAttrs, resolveLabels } from "../../shared/labels.ts";
import { Button, type ButtonSize, type ButtonVariant } from "../button/button.ts";

/** The text `PullRefresh` prints of its own. */
export type PullRefreshLabels = {
  /** The cue while the pull is short of the line. @default "Pull to refresh" */
  pull: string;
  /** The cue past the line: letting go refreshes. @default "Release to refresh" */
  release: string;
  /** The cue while the request runs, and what is announced. @default "Refreshing…" */
  refreshing: string;
  /** Shown and announced when the fresh content has landed. @default "Updated" */
  updated: string;
  /** Shown and announced when the request failed or timed out. @default "Could not refresh. Try again." */
  failed: string;
  /** The Refresh button's text. @default "Refresh" */
  button: string;
  /** The scroll box's accessible name when no `title` or `ariaLabel` names it. @default "Refreshable content" */
  region: string;
};

/** English defaults of `PullRefreshLabels`. */
export const PULL_REFRESH_LABELS: PullRefreshLabels = {
  pull: "Pull to refresh",
  release: "Release to refresh",
  refreshing: "Refreshing…",
  updated: "Updated",
  failed: "Could not refresh. Try again.",
  button: "Refresh",
  region: "Refreshable content",
};

/**
 * What scrolls: `"self"` is a scroll box of its own (a list inside a
 * card, a phone panel), capped at `--pull-refresh-height`; `"page"` is the
 * document — the region is part of the page and the pull starts when the
 * page is at its top.
 */
export type PullRefreshScroll = "self" | "page";

/** The scroll box's height step (`"self"` only), the `--pull-refresh-height` it sets. */
export type PullRefreshSize = "sm" | "md" | "lg";

export type PullRefreshProps = {
  /**
   * Root id; the content region becomes `<id>-content`, which is what a
   * Refresh button elsewhere (`PullRefreshButton({ for })`) and the
   * default target name.
   */
  id?: string;
  /** What refreshes: the list, the feed. Rendered in `.pull-refresh__content`. */
  content: Html;
  /**
   * CSS selector of the region the refresh replaces (the root's
   * `data-target`). @default the content region
   */
  target?: string;
  /**
   * A GET route that renders the target fresh. With rAPId's runtime the
   * refresh is `rapid.swap(action, target, { swap })`; without an action it
   * is `rapid.refresh(target)`, which re-fetches only a region the runtime
   * swapped in itself (a `data-load` region, say). Without the runtime the
   * Refresh button is a plain link to it.
   */
  action?: string;
  /** How the reply replaces the target (rAPId's `data-swap`). @default replaces its content */
  swap?: "outer";
  /** What scrolls; see {@link PullRefreshScroll}. @default "self" */
  scroll?: PullRefreshScroll;
  /**
   * The most the scroll box grows before it scrolls (`scroll: "self"` only):
   * `sm` 16rem, `md` 24rem, `lg` 36rem.
   * @default "md"
   */
  size?: PullRefreshSize;
  /** A heading beside the Refresh button. */
  title?: string | Html;
  /**
   * Render the Refresh button in the head row. `false` when the page has
   * one elsewhere (`PullRefreshButton`) — a refresh must stay reachable
   * from the keyboard and by a screen reader, so never drop it outright.
   * @default true
   */
  button?: boolean;
  /** The pull, in px, past which letting go refreshes. @default 64 */
  threshold?: number;
  /** Accessible name of the scroll box (`"self"`). @default `title` when it is text, else `labels.region` */
  ariaLabel?: string;
  /** Built-in text; see `PullRefreshLabels`. */
  labels?: Partial<PullRefreshLabels>;
  /** Extra attributes on the root; a `class` merges, and the component's own attributes win. */
  attrs?: Attrs;
};

/** The Refresh control: a link to `action` without JS, the same refresh as the pull with it. */
function refreshControl(
  l: PullRefreshLabels,
  opts: { href?: string; forId?: string; variant?: ButtonVariant; size?: ButtonSize; attrs?: Attrs },
): Html {
  const own: Attrs = {
    "data-pull-refresh-button": opts.forId ? undefined : "",
    "data-pull-refresh-for": opts.forId ? `#${opts.forId}` : undefined,
    class: cx("pull-refresh__button", !opts.href && "js-only", opts.attrs?.class as string | undefined),
  };
  return Button({
    label: l.button,
    iconStart: Icon("refresh"),
    href: opts.href,
    variant: opts.variant ?? "ghost",
    size: opts.size ?? "sm",
    attrs: mergeAttrs(opts.attrs, own),
  });
}

/**
 * Pull to refresh. At the top of the region, a downward drag (finger,
 * mouse or pen) pulls the content down with resistance — a curve that
 * keeps slowing, never a hard stop — and shows a cue whose arrow turns
 * while its words go "Pull to refresh" → "Release to refresh". Letting go
 * past the line refreshes: with rAPId's runtime through `rapid.swap` /
 * `rapid.refresh` on the target, holding a spinner until the reply lands
 * (`rapid:swapped` / `rapid:error`, or a 15 s timeout), then the content
 * settles back. Without the runtime a cancelable `pull-refresh:refresh`
 * event (`detail: { target, done(ok?) }`) asks the page to do it.
 *
 * The gesture is a shortcut: the Refresh button does the same for the
 * keyboard and screen readers, and "Refreshing…" / "Updated" are
 * announced politely (a failure at once, and its words stay for two
 * seconds); the button shows it is busy meanwhile. Without JS the button is a link to `action` and the
 * browser's own refresh does the rest. pull-refresh.js documents the
 * gesture rules.
 */
export function PullRefresh(props: PullRefreshProps): Html {
  const l = resolveLabels(PULL_REFRESH_LABELS, props.labels);
  const page = props.scroll === "page";
  const contentId = props.id ? `${props.id}-content` : undefined;
  const titleText = typeof props.title === "string" ? props.title : undefined;
  const showButton = props.button !== false;
  const root = mergeAttrs(props.attrs, {
    id: props.id,
    "data-pull-refresh": "",
    "data-target": props.target,
    "data-pull-refresh-action": props.action,
    "data-pull-refresh-swap": props.swap,
    "data-pull-refresh-scroll": page ? "page" : undefined,
    "data-pull-refresh-threshold": props.threshold === undefined
      ? undefined
      : String(Math.max(24, Math.round(props.threshold))),
    "data-pull-refresh-state": "idle",
    ...labelAttrs({
      pull: l.pull,
      release: l.release,
      refreshing: l.refreshing,
      updated: l.updated,
      failed: l.failed,
    }),
  });
  const head = props.title !== undefined || showButton
    ? html`<div class="pull-refresh__head">${
      props.title !== undefined ? html`<p class="pull-refresh__title">${props.title}</p>` : ""
    }${showButton ? refreshControl(l, { href: props.action }) : ""}</div>`
    : "";
  const viewport = page ? {} : {
    tabindex: "0",
    role: "region",
    "aria-label": props.ariaLabel ?? titleText ?? l.region,
  };
  return html`
    <div
      ${classAttrs(
        "pull-refresh",
        root,
        page ? "pull-refresh--page" : `pull-refresh--${props.size ?? "md"}`,
      )}>${head}<div ${classAttrs(
        "pull-refresh__viewport",
        viewport,
      )}><div class="pull-refresh__cue" aria-hidden="true"><span class="pull-refresh__arrow">${Icon("arrowDown", {
        size: 18,
      })}</span><span class="pull-refresh__spinner spinner"></span><span class="pull-refresh__text" data-pull-refresh-text>${l
        .pull}</span></div><div ${classAttrs("pull-refresh__content", { id: contentId })}>${props
        .content}</div></div></div>
  `;
}

export type PullRefreshButtonProps = {
  /** The `PullRefresh` root id this button refreshes. */
  for: string;
  /** A link for the no-JS page (usually the same `action`). Without it the button shows only with JS. */
  href?: string;
  /** The button's look. @default "ghost" */
  variant?: ButtonVariant;
  /** The button's size. @default "sm" */
  size?: ButtonSize;
  /** Built-in text; only `button` is used here. */
  labels?: Partial<PullRefreshLabels>;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/**
 * A Refresh button placed away from its region (a navbar action beside a
 * `scroll: "page"` feed): `data-pull-refresh-for="#<for>"` runs the same
 * refresh as the pull, with the same cue and announcements.
 */
export function PullRefreshButton(props: PullRefreshButtonProps): Html {
  const l = resolveLabels(PULL_REFRESH_LABELS, props.labels);
  return refreshControl(l, {
    href: props.href,
    forId: props.for,
    variant: props.variant,
    size: props.size,
    attrs: props.attrs,
  });
}
