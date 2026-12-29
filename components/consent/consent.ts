import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs } from "../../shared/attrs.ts";
import { Button, type ButtonVariant } from "../button/button.ts";
import { Switch } from "../switch/switch.ts";
import { labelAttrs, resolveLabels } from "../../shared/labels.ts";

/** A script to load once the visitor accepts — a tracker's loader. */
export type ConsentLoader = {
  /** The script URL. Under a strict CSP its origin must be in `script-src`. */
  src: string;
  /** Load without blocking the next loader (`gtag/js`). @default false — loaders run in order */
  async?: boolean;
  /**
   * Attributes the loader reads (`data-id`, `data-path`) and
   * `integrity` / `crossorigin`. Event-handler attributes (`on*`) are
   * refused.
   */
  attrs?: Readonly<Record<string, string>>;
};

/** One thing the visitor is asked about, answered on its own. */
export type ConsentPurpose = {
  /**
   * Names the purpose: its answer is stored under `<storageKey>:<key>`, and
   * `consent:change` and `uiConsent.get(key)` name it. Letters, digits and hyphens.
   */
  key: string;
  /** The switch's label: "Analytics". */
  title: string | Html;
  /** What it does and who gets the data, under the title. */
  text: string | Html;
  /**
   * Loaded, in order, once this purpose is allowed, and on every later visit
   * while it is. Without loaders the answer is only stored, for the app to
   * read (`uiConsent.allowed(key)`).
   */
  loaders?: readonly ConsentLoader[];
  /**
   * Cookies expired when this purpose is refused, on the host and every
   * parent domain; a trailing `*` matches a prefix. One that another allowed
   * purpose also names is kept. @default none
   */
  cookies?: readonly string[];
  /**
   * The Google consent types this answer sets (`"analytics_storage"`,
   * `"ad_storage"`, `"ad_user_data"`, `"ad_personalization"`). A type that
   * two purposes name stays granted while either is allowed.
   * `"analytics_storage"` also answers Microsoft Clarity. @default none
   */
  signals?: readonly string[];
};

/**
 * What a visitor who has not answered counts as: `"ask"` — refused, nothing
 * runs before a yes; `"until-refused"` — allowed until they say no.
 */
export type ConsentMode = "ask" | "until-refused";

/** The words a `ConsentBanner` prints of its own. */
export type ConsentBannerLabels = {
  /** The Accept button's text; with `mode: "until-refused"`, once the visitor has refused. @default "Accept" */
  accept: string;
  /** The Reject button's text. @default "Reject" */
  reject: string;
  /** With `purposes`: the button that allows every one. @default "Accept all" */
  acceptAll: string;
  /** With `purposes`: the button that refuses every one. @default "Reject all" */
  rejectAll: string;
  /** With `purposes`: the quiet button that shows a switch for each. @default "Choose" */
  choose: string;
  /** With `purposes`: stores the switches as they stand. @default "Save my choices" */
  save: string;
  /** `mode: "until-refused"`: the button that leaves things on. @default "Got it" */
  gotIt: string;
  /** `mode: "until-refused"`: the button that refuses. @default "Turn off" */
  turnOff: string;
};

/** English defaults of {@link ConsentBannerLabels}. */
export const CONSENT_BANNER_LABELS: ConsentBannerLabels = {
  accept: "Accept",
  reject: "Reject",
  acceptAll: "Accept all",
  rejectAll: "Reject all",
  choose: "Choose",
  save: "Save my choices",
  gotIt: "Got it",
  turnOff: "Turn off",
};

export type ConsentBannerProps = {
  /** The banner's id — what `[data-consent-open="#consent"]` targets. @default "consent" */
  id?: string;
  /** The question, e.g. "Cookies for analytics?" */
  title: string | Html;
  /** What is collected, by whom, and where to read more. */
  body: string | Html;
  /** Built-in text, any subset replaced (see {@link ConsentBannerLabels}). */
  labels?: Partial<ConsentBannerLabels>;
  /**
   * Both buttons wear the same variant: refusing is as easy and as
   * prominent as accepting, and nothing is pre-ticked. @default "primary"
   */
  variant?: ButtonVariant;
  /**
   * Ask about several things, each answered on its own. The banner first
   * shows its title, body and one answer for all; "Choose" opens a switch
   * per purpose. The purposes carry their own `loaders` and `cookies`: the
   * banner's are not used.
   */
  purposes?: readonly ConsentPurpose[];
  /**
   * What counts before the visitor answers. `"until-refused"` runs the
   * loaders at once, starts the switches on, and its buttons read "Got it"
   * and "Turn off"; a browser that sends Global Privacy Control counts as a
   * refusal and is shown no banner. Only for places whose law allows it:
   * your app decides where, for each request. @default "ask"
   */
  mode?: ConsentMode;
  /** Loaded, in order, after Accept — and on every later visit while the choice stands. */
  loaders?: readonly ConsentLoader[];
  /**
   * Where the choice is kept (`granted` | `denied`) in localStorage — in
   * the browser, so every visitor gets the same cached page. Each of the
   * `purposes` has its own, `<storageKey>:<key>`. @default "ui-consent"
   */
  storageKey?: string;
  /**
   * Cookies expired on Reject, on the host and every parent domain; a
   * trailing `*` matches a prefix. @default Google Analytics and Microsoft
   * Clarity's: `_ga*`, `_gid`, `_gat*`, `_clck`, `_clsk`
   */
  cookies?: readonly string[];
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/**
 * Asks once whether analytics may run, and runs them only after a yes.
 *
 * Rendered `hidden`: consent.js shows it to a visitor who has not chosen
 * (a screen reader hears its title and the first sentence of `body`; focus
 * stays where it is),
 * loads `loaders` on Accept (and on later visits while the choice stands),
 * and on Reject withdraws — `gtag('consent', 'update', …denied)` and
 * `clarity('consent', false)` when present, the trackers' cookies
 * expired. `[data-consent-open]` anywhere (a "Cookie settings" link)
 * shows it again with focus on its first button; `consent:change`
 * (`detail: { state, key }`) bubbles from it on every choice. Without a
 * script nothing loads and nothing is asked. CSP-clean: the loaders are
 * data attributes, never inline script.
 *
 * With `purposes` each is stored, loaded and withdrawn on its own, one that
 * is added later brings the banner back with the other answers kept, and
 * `consent:change` fires once per answer with its `purpose`. A script reads
 * them from `window.uiConsent`: `get(key)` is the visitor's own answer,
 * `"granted"`, `"denied"`, or `undefined` while they have not given one;
 * `allowed(key)` is whether the purpose may run now, which in
 * `mode: "until-refused"` is `true` before any answer.
 */
export function ConsentBanner(props: ConsentBannerProps): Html {
  const id = props.id ?? "consent";
  const variant = props.variant ?? "primary";
  const l = resolveLabels(CONSENT_BANNER_LABELS, props.labels);
  const { purposes } = props;
  const untilRefused = props.mode === "until-refused";
  const attrs = mergeAttrs(props.attrs, {
    id,
    role: "region",
    "aria-labelledby": `${id}-title`,
    "data-consent": "",
    "data-consent-key": props.storageKey,
    "data-consent-loaders": !purposes && props.loaders?.length ? JSON.stringify(props.loaders) : undefined,
    "data-consent-cookies": !purposes && props.cookies ? JSON.stringify(props.cookies) : undefined,
    "data-consent-mode": untilRefused ? "until-refused" : undefined,
    ...(untilRefused && !purposes ? labelAttrs({ accept: l.accept, gotIt: l.gotIt }) : {}),
    "data-consent-purposes": purposes &&
      JSON.stringify(purposes.map(({ key, loaders, cookies, signals }) => ({ key, loaders, cookies, signals }))),
    hidden: "",
  });
  const choices = purposes && html`<div class="consent__choices" hidden>${
    purposes.map((purpose) =>
      Switch({
        id: `${id}-${purpose.key}`,
        label: purpose.title,
        hint: purpose.text,
        checked: untilRefused,
        attrs: { "data-consent-purpose": purpose.key },
      })
    )
  }</div>`;
  const more = purposes &&
    html`${
      Button({ label: l.choose, variant: "ghost", attrs: { class: "consent__choose", "data-consent-choose": "" } })
    }${Button({ label: l.save, variant, attrs: { "data-consent-save": "", hidden: "" } })}`;
  return html`
    <div${classAttrs("consent", attrs, purposes && "consent--purposes")}>
      <div class="consent__card">
        <div class="consent__text">
          <p class="consent__title" id="${id}-title">${props
            .title}</p>
          <div class="consent__body">${props.body}</div>
        </div>${choices}
        <div class="consent__actions">${Button({
          label: untilRefused ? l.gotIt : purposes ? l.acceptAll : l.accept,
          variant,
          attrs: { "data-consent-accept": "" },
        })}${Button({
          label: untilRefused ? l.turnOff : purposes ? l.rejectAll : l.reject,
          variant,
          attrs: { "data-consent-reject": "" },
        })}${more}</div>
      </div>
      </div>
  `;
}
