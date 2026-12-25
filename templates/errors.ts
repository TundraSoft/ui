import { html, type RapidTemplate, template } from "@tundralibs/rapid/ui";
import { Button } from "../components/button/button.ts";
import { Empty } from "../components/empty/empty.ts";
import { fillLabel, resolveLabels } from "../shared/labels.ts";

/** The text the error page prints of its own. */
export type ErrorLabels = {
  /** Heading of a 404. Default "Not found". */
  notFound: string;
  /** Heading of a 5xx. Default "Something went wrong". */
  serverError: string;
  /** Heading of any other status. Default "That request didn't work". */
  clientError: string;
  /** The link to the start of the site (`homeHref`). Default "Go to the home page". */
  back: string;
  /** The request-id line under the page; `{id}` is filled. Default "request {id}". */
  requestId: string;
};

/** English defaults of `ErrorLabels`. */
export const ERROR_LABELS: ErrorLabels = {
  notFound: "Not found",
  serverError: "Something went wrong",
  clientError: "That request didn't work",
  back: "Go to the home page",
  requestId: "request {id}",
};

export type ErrorTemplateOptions = {
  /** Built-in text; see `ErrorLabels`. */
  labels?: Partial<ErrorLabels>;
  /** Where the page's one link goes. @default "/" */
  homeHref?: string;
};

/** Mirrors rAPId's own internal `ErrorData` shape (ui/errorPage.ts) — not
 * exported by the package, so re-declared here structurally. */
type ErrorData = Record<string, unknown> & {
  status?: number;
  code?: string;
  message?: string;
  requestId?: string;
  mode?: string;
  details?: Record<string, unknown>;
  debug?: Record<string, unknown>;
  /** The composed part this error stands in for, when rAPId names it (a denied or failed tile). */
  part?: string;
};

function heading(status: number, l: ErrorLabels): string {
  if (status === 404) return l.notFound;
  if (status >= 500) return l.serverError;
  return l.clientError;
}

function detailRows(record: Record<string, unknown>) {
  return Object.entries(record).map(([key, value]) =>
    html`
      <tr>
        <th scope="row">${key}</th>
        <td>${typeof value === "string" ? value : JSON.stringify(value)}</td>
      </tr>
    `
  );
}

/**
 * The error page with its own wording replaced — an app in another
 * language passes `labels` once and hands the result to
 * `ui.errorTemplates` (`createErrorTemplates` builds the whole set).
 * `message`, `code` and `details` come from the error itself and are
 * printed as given.
 */
export function createErrorTemplate(options: ErrorTemplateOptions = {}): RapidTemplate<Record<string, unknown>> {
  const l = resolveLabels(ERROR_LABELS, options.labels);
  return template<ErrorData>((e) => errorPage(e, l, options.homeHref ?? "/"), "error");
}

/** `{ default, "4xx", "5xx" }` for `ui.errorTemplates`, all one `createErrorTemplate`. */
export function createErrorTemplates(
  options: ErrorTemplateOptions = {},
): Record<"default" | "4xx" | "5xx", RapidTemplate<Record<string, unknown>>> {
  const page = createErrorTemplate(options);
  return { default: page, "4xx": page, "5xx": page };
}

function errorPage(e: ErrorData, l: ErrorLabels, homeHref: string) {
  const status = typeof e.status === "number" ? e.status : 500;

  // A composed part: a compact notice inside its tile — no <main>, no
  // second <h1>, no link home (the page is still there).
  if (typeof e.part === "string") {
    return Empty({
      variant: "inline",
      tone: "danger",
      icon: "warning",
      title: heading(status, l),
      text: e.message,
      code: [String(status), e.requestId].filter(Boolean).join(" · "),
    });
  }

  return html`
    <main
      class="error-page container"><p class="error-page__meta">${String(status)}${e.code && html`
        &middot; ${e.code}
      `}</p><h1>${heading(status, l)}</h1>${e.message && html`<p>${e.message}</p>`}${e.details &&
        html`
          <table class="error-page__details">
            <tbody>${detailRows(e.details)}</tbody>
          </table>
        `}${e.debug &&
        html`<pre class="error-page__debug">${
          JSON.stringify(e.debug, null, 2)
        }</pre>`}<div class="error-page__actions">${Button({
          label: l.back,
          href: homeHref,
          variant: "outline",
        })}</div>${e.requestId &&
        html`<p class="error-page__request-id">${fillLabel(l.requestId, { id: e.requestId })}</p>`}</main>
  `;
}

/** Drop-in CSP-clean replacement for rAPId's `DefaultErrorPage` (§9) —
 * same `ErrorData` payload, this library's tokens/components instead of
 * inline `style=`. Renders inside the core, same as the original. In
 * English; `createErrorTemplate` takes other wording. */
export const ErrorTemplate: RapidTemplate<Record<string, unknown>> = createErrorTemplate();

export const errorTemplates = {
  default: ErrorTemplate,
  "4xx": ErrorTemplate,
  "5xx": ErrorTemplate,
};
