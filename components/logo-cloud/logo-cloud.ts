import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { Icon } from "../../shared/icons.ts";
import { resolveLabels } from "../../shared/labels.ts";
import type { HeadingLevel } from "../../shared/vocabulary.ts";

/** The text `LogoCloud` prints of its own. */
export type LogoCloudLabels = {
  /** Accessible name of the marquee's pause control (a checkbox: checked is paused). Default "Pause the moving logos". */
  pause: string;
};

/** English defaults of `LogoCloudLabels`. */
export const LOGO_CLOUD_LABELS: LogoCloudLabels = { pause: "Pause the moving logos" };

/** Logos per row from 992px up (two below 576, three between). */
export type LogoCloudColumns = "3" | "4" | "5" | "6";
/**
 * As supplied; `muted`, one flat grey until a logo is hovered or focused;
 * `grayscale`, the logo's own shapes and shading without colour, a little
 * faded, until hovered or focused.
 */
export type LogoCloudTone = "default" | "muted" | "grayscale";
/** The values of an image's `referrerpolicy`. */
export type LogoCloudReferrerPolicy =
  | "no-referrer"
  | "no-referrer-when-downgrade"
  | "origin"
  | "origin-when-cross-origin"
  | "same-origin"
  | "strict-origin"
  | "strict-origin-when-cross-origin"
  | "unsafe-url";
/** Where the title sits (and a short last row of the grid). */
export type LogoCloudAlign = "start" | "center";

export type LogoCloudLogo = {
  /** Whose logo it is — the image's `alt`, and its link's name. */
  alt: string;
  /** The image file. Use one with a transparent ground. */
  src?: string;
  /**
   * Inline SVG in place of `src`: already-rendered markup with a
   * `viewBox`. Draw it in `currentColor` and it follows the text colour
   * in both palettes. A marquee renders it three times, so it must declare no ids.
   */
  svg?: Html;
  /** The artwork's own width, in px: with `height` it reserves the logo's box before it loads. */
  width: number;
  /** The artwork's own height, in px. */
  height: number;
  /** Makes the logo a link — a customer story, the customer's site. */
  href?: string;
  /**
   * The link's `rel` (with `href`): `"nofollow"`, `"sponsored"`,
   * `"noopener"`… Wins over the cloud's `rel`.
   */
  rel?: string;
  /**
   * The image's `referrerpolicy` (with `src`): `"no-referrer"` keeps the
   * page's address from the host serving a third-party logo. Wins over
   * the cloud's `referrerPolicy`.
   */
  referrerPolicy?: LogoCloudReferrerPolicy;
};

export type LogoCloudProps = {
  /**
   * With a `title`, the title's id is `<id>-title` and the list is
   * labelled by it; a marquee's pause control is `<id>-pause`.
   */
  id?: string;
  /** The line over the logos — "Trusted by 4,000 teams". */
  title?: string | Html;
  /**
   * Makes the title a heading of this level (it looks the same). Without
   * it the title is a paragraph: right under a hero, where the line is not
   * a section of its own.
   */
  headingLevel?: HeadingLevel;
  /** The list's accessible name when there is no `title` (or no `id` to tie it to one). */
  ariaLabel?: string;
  logos: LogoCloudLogo[];
  /** The grid's columns from 992px up. Not used by a marquee. @default "5" */
  columns?: LogoCloudColumns;
  /**
   * One row that scrolls sideways without end, in CSS alone. The list is
   * rendered with a copy either side of it (each hidden from assistive
   * technology, its images without `alt`, its links out of the tab
   * order); the edges fade; it holds still while the pointer is over it
   * or focus is inside it, and the browser brings a focused logo into
   * view. A pause control (first in the tab order, drawn after the row)
   * stops it for good — by keyboard, touch or pointer, with no script
   * (WCAG 2.2.2). Under reduced motion it is a static wrapped row, with
   * no control. The speed is `--logo-cloud-duration`, one pass.
   */
  marquee?: boolean;
  /**
   * `muted` paints every logo one mid grey (`--logo-cloud-muted-filter`),
   * legible on the light and the dark ground alike, until it is hovered
   * or focused. It flattens everything, so a logo drawn as a filled badge
   * (a word knocked out of a shape) becomes a grey block: use
   * `grayscale` for those, which drops the colour but keeps the light and
   * dark parts apart (`--logo-cloud-grayscale-filter`,
   * `--logo-cloud-grayscale-opacity`). @default "default"
   */
  tone?: LogoCloudTone;
  /** `rel` for every linked logo that does not set its own. */
  rel?: string;
  /** `referrerpolicy` for every image logo that does not set its own. */
  referrerPolicy?: LogoCloudReferrerPolicy;
  /** @default "center" */
  align?: LogoCloudAlign;
  /** `eager` for a cloud in the first screen. @default "lazy" */
  loading?: "lazy" | "eager";
  /** Built-in text; see `LogoCloudLabels`. */
  labels?: Partial<LogoCloudLabels>;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

function titleOf(level: HeadingLevel | undefined, title: string | Html, id?: string): Html {
  const attrs = renderAttrs({ class: "logo-cloud__title", id });
  if (level === 2) return html`<h2${attrs}>${title}</h2>`;
  if (level === 3) return html`<h3${attrs}>${title}</h3>`;
  if (level === 4) return html`<h4${attrs}>${title}</h4>`;
  if (level === 5) return html`<h5${attrs}>${title}</h5>`;
  if (level === 6) return html`<h6${attrs}>${title}</h6>`;
  return html`<p${attrs}>${title}</p>`;
}

/** A deterministic id for a cloud without one: its logos' names. */
const slug = (text: string): string =>
  text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48) || "logos";

/**
 * "Trusted by" logos: a titled set of images or inline SVGs as a
 * responsive grid, or one endlessly scrolling row (`marquee`). Every logo
 * is an image with its `alt` — optionally a link — at one height
 * (`--logo-cloud-height`), whatever the artwork's proportions. There is no
 * script: the marquee, its pause control and its reduced-motion fallback
 * are CSS.
 */
export function LogoCloud(props: LogoCloudProps): Html {
  const l = resolveLabels(LOGO_CLOUD_LABELS, props.labels);
  const titleId = props.title && props.id ? `${props.id}-title` : undefined;
  const loading = props.loading ?? "lazy";

  const logo = (l: LogoCloudLogo, copy: boolean) => {
    // The copy is aria-hidden as a whole; its images carry no alt and its
    // links leave the tab order, so nothing in it is reachable twice.
    const picture = l.svg
      ? html`
        <span class="logo-cloud__image logo-cloud__image--svg" ${renderAttrs(
          copy ? {} : { role: "img", "aria-label": l.alt },
        )}>${l.svg}</span>
      `
      : html`
        <img class="logo-cloud__image" src="${l.src ?? ""}" alt="${copy ? "" : l.alt}" width="${String(
          l.width,
        )}" height="${String(l.height)}"
          loading="${loading}" decoding="async" ${renderAttrs({
            referrerpolicy: l.referrerPolicy ?? props.referrerPolicy,
          })}>
      `;
    return html`<li class="logo-cloud__item">${
      l.href
        ? html`
          <a class="logo-cloud__link" href="${l.href}" ${renderAttrs({
            rel: l.rel ?? props.rel,
            tabindex: copy ? "-1" : undefined,
          })}>${picture}</a>
        `
        : picture
    }</li>`;
  };

  const list = (copy: boolean) =>
    html`<ul${
      classAttrs(
        cx("logo-cloud__list", copy && "logo-cloud__list--copy"),
        copy ? { "aria-hidden": "true" } : {
          "aria-labelledby": titleId,
          "aria-label": titleId
            ? undefined
            : props.ariaLabel ?? (typeof props.title === "string" ? props.title : undefined),
        },
      )
    }>${props.logos.map((l) => logo(l, copy))}</ul>`;

  const cls = cx(
    "logo-cloud",
    props.marquee ? "logo-cloud--marquee" : `logo-cloud--${props.columns ?? "5"}`,
    props.tone === "muted" && "logo-cloud--muted",
    props.tone === "grayscale" && "logo-cloud--grayscale",
    props.align === "start" && "logo-cloud--start",
  );
  // A marquee slides by one list's width and starts over. The real list
  // sits between two copies: it is then never left of the viewport's
  // scroll origin, so the browser can scroll any focused logo into view,
  // and wherever that leaves the viewport a copy fills what follows.
  // The pause control is a real checkbox (checked = paused) before the
  // viewport, so `:checked ~` reaches the track with no script; its label
  // is the visible button, drawn after the row.
  const pauseId = `${props.id ?? `logo-cloud-${slug(props.logos.map((x) => x.alt).join(" "))}`}-pause`;
  const body = props.marquee
    ? html`
      <input class="logo-cloud__pause-input" type="checkbox" id="${pauseId}" aria-label="${l.pause}"><label
        class="logo-cloud__pause" for="${pauseId}"><span class="logo-cloud__pause-icon logo-cloud__pause-icon--pause"
                aria-hidden="true">${Icon("pause", { size: 14 })}</span><span
                class="logo-cloud__pause-icon logo-cloud__pause-icon--play" aria-hidden="true">${Icon("play", {
                  size: 14,
                })}</span></label>
            <div class="logo-cloud__viewport">
        <div class="logo-cloud__track">${list(true)}${list(false)}${list(true)}</div>
      </div>
    `
    : list(false);
  return html`
    <div${classAttrs(cls, mergeAttrs(props.attrs, { id: props.id }))}>${props.title &&
      titleOf(props.headingLevel, props.title, titleId)}${body}</div>
  `;
}
