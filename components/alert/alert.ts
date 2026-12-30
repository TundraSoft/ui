import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { Icon, iconOf } from "../../shared/icons.ts";
import { resolveLabels } from "../../shared/labels.ts";
import type { IconSlot, Tone } from "../../shared/vocabulary.ts";
import { CsrfField } from "../form/form.ts";

export type AlertTone = Tone;

/** The words an `Alert` prints of its own. */
export type AlertLabels = {
  /** Accessible name of the dismiss button. @default "Dismiss" */
  dismiss: string;
};

/** English defaults of {@link AlertLabels}. */
export const ALERT_LABELS: AlertLabels = { dismiss: "Dismiss" };

/**
 * Whether an `Alert({ storageKey })` was dismissed in the browser that sent
 * this `Cookie` header — render nothing when it was.
 */
export function alertDismissed(cookieHeader: string | null | undefined, storageKey: string): boolean {
  return dismissedCookie(cookieHeader, `ui-alert-${storageKey}`);
}

/** Whether a `name=1` cookie is in a `Cookie` header (the name as the kit's scripts encode it). */
function dismissedCookie(cookieHeader: string | null | undefined, name: string): boolean {
  const want = encodeURIComponent(name);
  return (cookieHeader ?? "").split(";").some((part) => {
    const [k, v] = part.trim().split("=");
    return k === want && v === "1";
  });
}

export type AlertProps = {
  /** The alert's id. */
  id?: string;
  /** The status it speaks in: colour, default icon and default `role`. `accent` is the theme's hue, for news that is no status. @default "neutral" */
  tone?: AlertTone;
  /** The first line, in bold. */
  title?: string | Html;
  /** The message. */
  body?: string | Html;
  /** Plain list-style messages. */
  items?: string[];
  /** Per-field messages, e.g. `RapidFormError.fields` — rendered name + message. */
  fields?: Readonly<Record<string, string>>;
  /** Leading icon: an icon name or markup; status tones get one by default. Pass `false` to suppress. */
  icon?: IconSlot | false;
  /**
   * How a screen reader announces it. `"alert"` interrupts (an error, a
   * warning); `"status"` waits its turn (a confirmation, a note); `"none"`
   * renders no live role (a static notice that was on the page from the
   * start); `"note"` marks a static aside (a callout, a tip) that is not
   * announced. Defaults by tone: `alert` for warning and danger, `status`
   * for neutral, success and info.
   */
  role?: "alert" | "status" | "note" | "none";
  /** Buttons or links under the text — what to do about it. */
  actions?: Html;
  /**
   * Beside the body, at the alert's end: a badge ("3 days left"), a link
   * ("Write to support"), a control. Sits before the dismiss button.
   */
  aside?: Html;
  /** Attributes on the `.alert__body` element (a class merges) — a layout hook for rich bodies. */
  bodyAttrs?: Attrs;
  /** The element `body` renders in: `"p"` for prose. @default "div" */
  textTag?: "div" | "p";
  /** A × that removes it. @default false, true with `dismissAction` */
  dismissible?: boolean;
  /**
   * Where the dismissal is posted, for an alert closed for good on every
   * device: the × becomes a submit button in a one-button POST form.
   * Without the script the page posts and the route redirects back; with
   * rAPId the alert leaves at once and comes back if the request fails.
   * Answer the swap with an empty HTML reply (it replaces the alert, given
   * an `id`), and leave the alert out of later pages. It renders a
   * `<form>`, so such an alert goes before or after a form, never inside
   * one (HTML has no nested forms).
   */
  dismissAction?: string;
  /** The CSRF token for the `dismissAction` form. */
  csrfToken?: string;
  /** The form field rAPId's `csrf()` middleware reads. @default "_csrf" */
  csrfField?: string;
  /**
   * With `dismissible`: remember the dismissal in this browser under this
   * key, so it stays gone on later visits — localStorage `ui-alert:<key>`,
   * plus a cookie `ui-alert-<key>=1` a server can read to leave it out of
   * the page altogether ({@link alertDismissed}), which also spares the
   * jump when shared/js/dismiss.js removes it after load. Change the key to show a new
   * notice to people who dismissed the last one. With `dismissAction` too,
   * a request that fails forgets it again.
   */
  storageKey?: string;
  /** Built-in text, any subset replaced (see {@link AlertLabels}). */
  labels?: Partial<AlertLabels>;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

const TONE_CLASS: Record<AlertTone, string> = {
  neutral: "",
  accent: "alert--accent",
  success: "alert--success",
  warning: "alert--warning",
  danger: "alert--danger",
  info: "alert--info",
};

function defaultIcon(tone: AlertTone): Html | undefined {
  switch (tone) {
    case "success":
      return Icon("check", { size: 17 });
    case "warning":
      return Icon("warning", { size: 17 });
    case "danger":
      return Icon("xCircle", { size: 17 });
    case "info":
      return Icon("info", { size: 17 });
    default:
      return undefined;
  }
}

/**
 * A message in the page: what happened, or what needs attention, in one of six
 * tones, with an icon, actions and an optional dismiss button. A plain
 * link in the title or the body takes the message's own colour, underlined.
 */
export function Alert(props: AlertProps): Html {
  const l = resolveLabels(ALERT_LABELS, props.labels);
  const tone = props.tone ?? "neutral";
  const className = cx("alert", TONE_CLASS[tone]);
  const icon = props.icon === false ? undefined : props.icon ? iconOf(props.icon, 17) : defaultIcon(tone);
  const role = props.role ?? (tone === "warning" || tone === "danger" ? "alert" : "status");

  const dismissible = props.dismissible ?? props.dismissAction !== undefined;

  const attrs: Attrs = mergeAttrs(props.attrs, {
    id: props.id,
    role: role === "none" ? undefined : role,
    "data-dismissible": dismissible ? "" : undefined,
    "data-alert-key": dismissible ? props.storageKey : undefined,
  });
  const close = (type: "button" | "submit") =>
    html`<button type="${type}" class="alert__close" data-dismiss aria-label="${l.dismiss}">${
      Icon("x", { size: 16 })
    }</button>`;
  const dismiss = props.dismissAction === undefined ? close("button") : html`
    <form method="post" class="alert__dismiss" ${renderAttrs({
      action: props.dismissAction,
      "data-action": props.dismissAction,
      "data-target": props.id ? `#${props.id}` : undefined,
      "data-swap": props.id ? "outer" : undefined,
    })}>${CsrfField({ token: props.csrfToken, name: props.csrfField })}${close("submit")}</form>
  `;

  const items = props.items?.map((item) => html`<li>${item}</li>`) ?? [];
  const fields = Object.entries(props.fields ?? {}).map(([name, message]) =>
    html`<li class="alert__field"><span class="alert__field-name">${name}</span>${message}</li>`
  );
  const list = items.length + fields.length > 0 ? html`<ul class="alert__list">${fields}${items}</ul>` : html``;

  return html`<div${classAttrs(className, attrs)}>${icon && html`<span class="alert__icon">${icon}</span>`}<div${
    classAttrs("alert__body", props.bodyAttrs)
  }>${props.title && html`<div class="alert__title">${props.title}</div>`}${
    props.body &&
    (props.textTag === "p"
      ? html`<p class="alert__text">${props.body}</p>`
      : html`<div class="alert__text">${props.body}</div>`)
  }${list}${props.actions && html`<div class="alert__actions">${props.actions}</div>`}</div>${
    props.aside && html`<div class="alert__aside">${props.aside}</div>`
  }${dismissible && dismiss}</div>`;
}

/** How `FormErrorAlert` names and links each field. */
export type FormErrorAlertOptions = {
  /**
   * The label a person sees for each field name (`{ email: "Email" }`).
   * A field left out takes the label of its control in the form once the
   * script runs (form.js); without either, only the message shows.
   */
  fieldLabels?: Readonly<Record<string, string>>;
  /** The id of each field's control, where it is not the field name itself. @default the name */
  ids?: Readonly<Record<string, string>>;
};

/**
 * Builds an error summary straight from rAPId's `RapidFormError` shape
 * (§6): the message as the title, then one link per field, "Label
 * message", that moves focus to the field. The banner is focusable
 * (`tabindex="-1"`) and form.js focuses it when it arrives in a swapped
 * reply, so a screen reader starts at the list of problems.
 */
export function FormErrorAlert(
  error: { message: string; fields: Readonly<Record<string, string>> },
  options: FormErrorAlertOptions = {},
): Html {
  const items = Object.entries(error.fields).filter(([key]) => key !== "(root)").map(([name, message]) => {
    const id = options.ids?.[name] ?? name;
    return html`
      <li class="alert__field form-errors__item"
        data-field="${name}"><a class="form-errors__link" href="#${id}"><span
            class="alert__field-name form-errors__name">${options.fieldLabels?.[name] ??
              ""}</span><span class="form-errors__message">${message}</span></a></li>
    `;
  });

  return Alert({
    tone: "danger",
    title: error.message,
    body: items.length ? html`<ul class="alert__list form-errors__list">${items}</ul>` : undefined,
    attrs: { tabindex: "-1", "data-form-errors": "" },
  });
}
