import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { Icon, iconOf } from "../../shared/icons.ts";
import { resolveLabels } from "../../shared/labels.ts";
import type { IconSlot, Tone } from "../../shared/vocabulary.ts";

export type BannerTone = Tone;

/** The words a `Banner` prints of its own. */
export type BannerLabels = {
  /** Accessible name of the close button. @default "Dismiss" */
  dismiss: string;
};

/** English defaults of {@link BannerLabels}. */
export const BANNER_LABELS: BannerLabels = { dismiss: "Dismiss" };

/**
 * Whether a `Banner({ storageKey })` was dismissed in the browser that sent
 * this `Cookie` header (shared/js/dismiss.js sets `ui-banner-<key>=1` on dismiss):
 * render nothing when it was, and the page never jumps.
 */
export function bannerDismissed(cookieHeader: string | null | undefined, storageKey: string): boolean {
  const want = encodeURIComponent(`ui-banner-${storageKey}`);
  return (cookieHeader ?? "").split(";").some((part) => {
    const [k, v] = part.trim().split("=");
    return k === want && v === "1";
  });
}

export type BannerProps = {
  /** The strip's `id`, on its root. */
  id?: string;
  /** Colour. `accent` is the brand strip — a launch, a promotion. @default "neutral" */
  tone?: BannerTone;
  /** The one line (two at most) the strip says. */
  body: string | Html;
  /**
   * The inline action beside the text — a link when `href` is set, else
   * a button that needs its own `attrs` (`data-action`, `data-modal-open`…).
   */
  action?: { label: string; href?: string; attrs?: Attrs };
  /** A close button at the end; shared/js/dismiss.js removes the strip. @default false */
  dismissible?: boolean;
  /**
   * Remember a dismissal in this browser under this key: localStorage
   * (shared/js/dismiss.js removes the strip on later visits) and a cookie
   * `ui-banner-<key>=1` that a server reads with {@link bannerDismissed} to
   * leave it out — which also spares the jump of a removal after load. The
   * strip renders visible either way, so a page without the script shows
   * it. Change the key to show a new notice to people who dismissed the
   * last one.
   */
  storageKey?: string;
  /** Leading icon: an icon name or markup; status tones get one by default. Pass `false` to suppress. */
  icon?: IconSlot | false;
  /** Stays at the top of the viewport while the page scrolls. */
  sticky?: boolean;
  /**
   * How a screen reader announces it: `alert` interrupts (an outage
   * notice swapped in), `status` waits its turn, `none` renders no live
   * role (a static strip that was on the page from the start). Defaults by
   * tone, as `Alert` does: `alert` for warning and danger, `status` for
   * the rest.
   */
  role?: "status" | "alert" | "none";
  /** Built-in text, any subset replaced (see {@link BannerLabels}). */
  labels?: Partial<BannerLabels>;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

const TONE_CLASS: Record<BannerTone, string> = {
  neutral: "",
  info: "banner--info",
  success: "banner--success",
  warning: "banner--warning",
  danger: "banner--danger",
  accent: "banner--accent",
};

function defaultIcon(tone: BannerTone): Html | undefined {
  switch (tone) {
    case "success":
      return Icon("check", { size: 15 });
    case "warning":
      return Icon("warning", { size: 15 });
    case "danger":
      return Icon("xCircle", { size: 15 });
    case "info":
      return Icon("info", { size: 15 });
    default:
      return undefined;
  }
}

/**
 * A page-level strip — an announcement, a maintenance window, a plan
 * nudge — for the top of a page, above or under the navbar (`Alert` is
 * the in-content notice). One line of centred text, an inline action and
 * a close button; `storageKey` keeps it dismissed across visits.
 *
 * Which to use: a Banner is a page-level notice the server decides on; an
 * `Alert` sits in the content it is about (a form's error, a card's
 * warning); `LiveStatus` only says the realtime connection is lost.
 */
export function Banner(props: BannerProps): Html {
  const l = resolveLabels(BANNER_LABELS, props.labels);
  const tone = props.tone ?? "neutral";
  const icon = props.icon === false ? undefined : props.icon ? iconOf(props.icon, 15) : defaultIcon(tone);
  const role = props.role ?? (tone === "warning" || tone === "danger" ? "alert" : "status");
  const attrs: Attrs = mergeAttrs(props.attrs, {
    id: props.id,
    role: role === "none" ? undefined : role,
    "data-banner": "",
    "data-banner-key": props.storageKey,
    "data-dismissible": props.dismissible ? "" : undefined,
  });
  const action = props.action;
  return html`
    <div ${classAttrs(cx("banner", TONE_CLASS[tone], props.sticky && "banner--sticky"), attrs)}>
      <div class="banner__inner">${icon && html`
        <span class="banner__icon" aria-hidden="true">${icon}</span>
      `}<span class="banner__body">${props.body}</span>${action
        ? action.href
          ? html`
            <a ${classAttrs("banner__action", action.attrs)} href="${action.href}">${action.label}</a>
          `
          : html`
            <button type="button" ${classAttrs("banner__action", action.attrs)}>${action.label}</button>
          `
        : ""}</div>${props.dismissible
        ? html`
          <button type="button" class="banner__close" data-dismiss aria-label="${l.dismiss}">${Icon("x", {
            size: 16,
          })}</button>
        `
        : ""}
    </div>
  `;
}
