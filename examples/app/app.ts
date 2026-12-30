/**
 * End-to-end example: a real rAPId `Application` wearing this library —
 * `ui.core` from `createCoreTemplate()`, `ui.errorTemplates` from
 * `templates/errors.ts`, every layout on its own page, every component
 * on the gallery pages, and the server-driven pieces (combobox, command
 * palette, date picker, sortable/paginated tables, a lazy region, a
 * validated form, toasts, load-more lists) backed by actual swap routes,
 * and the realtime ones (LiveFeed, Presence, LiveStatus) on rAPId's live
 * bridge: `ui.live` is on and their channels are declared here.
 *
 * Assets: `UI_ASSETS=/ui` (default) mounts the package's own dist/ under
 * /ui with rAPId fingerprinting; `UI_ASSETS=cdn` loads the versioned
 * jsDelivr bundle with SRI instead — the zero-setup path a downstream app
 * gets by default, exercised here once the package is published.
 *
 * Run: `deno task app` (Node: `npm run app`, Bun: `bun run bun:app`).
 */
import { Application } from "@tundralibs/rapid";
import { csrf } from "@tundralibs/rapid/middlewares";
import { type Html, html, type RapidFormError, raw, template } from "@tundralibs/rapid/ui";
import { type CoreAssets, createCoreTemplate } from "../../templates/core.ts";
import { asRapidLayout, PageCrumbs } from "../../templates/layout.ts";
import { parts } from "./parts.ts";
import { errorTemplates } from "../../templates/errors.ts";
import { uiAssetsDir } from "../../assets.ts";
import { VERSION } from "../../version.ts";
import { StackedLayout } from "../../layouts/stacked/stacked.ts";
import { Navbar } from "../../components/navbar/navbar.ts";
import { Button } from "../../components/button/button.ts";
import { Card } from "../../components/card/card.ts";
import { DataTable, DataTableCellEditor } from "../../components/data-table/data-table.ts";
import { Kanban, type KanbanColumnData, kanbanMove } from "../../components/kanban/kanban.ts";
import { Grid, GridCol } from "../../components/grid/grid.ts";
import { PageHeader } from "../../components/page-header/page-header.ts";
import { Stat } from "../../components/stat/stat.ts";
import { Badge } from "../../components/badge/badge.ts";
import { Alert } from "../../components/alert/alert.ts";
import { Toast } from "../../components/toast/toast.ts";
import { SkeletonCard } from "../../components/skeleton/skeleton.ts";
import { Timeline } from "../../components/timeline/timeline.ts";
import { Form } from "../../components/form/form.ts";
import { FormActions, FormField, FormGrid } from "../../components/form-field/form-field.ts";
import { Input } from "../../components/input/input.ts";
import { Select } from "../../components/select/select.ts";
import { Otp } from "../../components/otp/otp.ts";
import { ComboboxCreated, ComboboxList } from "../../components/combobox/combobox.ts";
import { CommandList } from "../../components/command/command.ts";
import { DatePicker } from "../../components/datepicker/datepicker.ts";
import { Dropzone, type DropzoneFile } from "../../components/dropzone/dropzone.ts";
import { effectAttrs } from "../../components/effects/effects.ts";
import { renderAttrs } from "../../shared/attrs.ts";
import { emailFrom, telFrom, urlFrom } from "../../shared/compose.ts";
import { Icon } from "../../shared/icons.ts";
import { APEXCHARTS } from "../../components/chart/chart.ts";
import { layoutIndex, type LayoutName, layoutNames, layoutSamples } from "../shared/layout-samples.ts";
import { addressReply } from "../shared/catalogue/form.ts";
import { catalogue, catalogueCss, type CatalogueGroup, catalogueGroups, catalogueHtml } from "../shared/catalogue.ts";
import { feedChannels, feedItemFragment } from "../shared/catalogue/live-feed.ts";
import { inboxChannels, inboxPushedItem, inboxReadItem, inboxReadRows } from "../shared/catalogue/inbox.ts";
import {
  gridChannels,
  gridEditProps,
  gridLinks,
  gridLogFragment,
  gridRowFragment,
} from "../shared/catalogue/data-grid.ts";
import { slowFragment } from "../shared/catalogue/loading-bar.ts";
import { applyKanbanMove, releaseColumns, serverBoard } from "../shared/catalogue/kanban.ts";
import { acmeCard, acmeForm } from "../shared/catalogue/card.ts";
import { moreList, moreLists, morePage } from "../shared/catalogue/load-more.ts";
import { presenceChannels } from "../shared/catalogue/presence.ts";
import { mentionFragment } from "../shared/catalogue/editor-suggest.ts";
import { demoHarnessJs } from "../pages/site/assets.ts";
import { AuthLayout } from "../../layouts/auth/auth.ts";
import { type UnlockEffect, UnlockOpen } from "../../components/unlock/unlock.ts";
import {
  UNLOCK_PASSWORD,
  UNLOCK_REFUSAL,
  unlockDemoCard,
  unlockDemoForm,
  unlockDemoFrame,
} from "../shared/unlock-demo.ts";
import {
  commandItems,
  consentSampleScript,
  type DemoRoutes,
  type Dir,
  inviteForm,
  type Invoice,
  type InvoiceEdits,
  invoices,
  invoicesTable,
  matches,
  orderDetail,
  orders,
  type OrdersState,
  ordersTable,
  periodPicker,
  type PeriodState,
  type ProjectsState,
  projectsTable,
  reviewerOptions,
  statusVariant,
  storedDropzone,
  storedFileNames,
  tagCreateFields,
  tagKindChip,
  tagKinds,
  tagOptions,
  uploadedImageSvg,
} from "../shared/data.ts";

export type AppOptions = {
  port?: number;
  hostname?: string;
  /** `"cdn"` or a URL prefix to self-host dist/ under. @default "/ui" */
  assets?: CoreAssets;
  /** Silence the application log (tests). */
  quiet?: boolean;
  /**
   * rAPId's `secret`: the key that signs the CSRF token, at least 32
   * characters. `serve.ts` passes `APP_SECRET` from the environment.
   * @default a random key made at boot, for development only
   */
  secret?: string;
};

/**
 * DEVELOPMENT ONLY: a key for this process, never written down. Every
 * restart makes a new one, so a page left open across a restart has its
 * next post refused once. A deployed app sets `APP_SECRET`.
 */
const developmentSecret = (): string => `${crypto.randomUUID()}${crypto.randomUUID()}`;

const dir = (v: string | null): Dir => v === "desc" ? "desc" : "asc";
const int = (v: string | null, fallback: number): number => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : fallback;
};

/* ----------------------------------------------------------------- shell */

const nav = (active: string) =>
  Navbar({
    id: "app-navbar",
    brand: html`<span class="sidebar__brand-mark">U</span> @tundralibs/ui`,
    links: [
      { href: "/", label: "Home", active: active === "home" },
      { href: "/layouts", label: "Layouts", active: active === "layouts" },
      { href: "/components", label: "Components", active: active === "components" },
      { href: "/forms", label: "Forms", active: active === "forms" },
      { href: "/records", label: "Records", active: active === "records" },
      { href: "/errors", label: "Errors", active: active === "errors" },
    ],
    actions: Button({
      label: "Dark",
      variant: "outline",
      size: "sm",
      iconStart: Icon("moon", { size: 14 }),
      attrs: { "data-theme-toggle": "" },
    }),
  });

const footer =
  html`<p>@tundralibs/ui ${VERSION} &middot; example app &middot; <a href="https://jsr.io/@tundralibs/rapid">rAPId</a></p>`;

const shell = (active: string) =>
  asRapidLayout((body, data) =>
    StackedLayout({
      header: nav(active),
      width: "boxed",
      // A route's `layoutData: { crumbs }` (rAPId ≥ 0.9) reaches the frame as `data.page`.
      content: html`${PageCrumbs(data.page)}${body}`,
      footer,
    })
  );

/* ----------------------------------------------------------------- pages */

const Home = template<{ assets: CoreAssets }>((data) =>
  html`
    ${PageHeader({
      attrs: { class: "app-page-header" },
      title: "Every layout and component, served by rAPId",
      subtitle: html`Assets: ${
        data.assets === "cdn"
          ? Badge({ label: "CDN + SRI", tone: "success", dot: true })
          : Badge({ label: `self-hosted at ${data.assets}`, tone: "info", dot: true })
      } &middot; swaps via <code class="text-mono">/__rapid/ui.js</code>, history on.`,
    })}<div
      class="stack stack--lg">${Grid({
        items: [
          ["Layouts", "/layouts", "Eight device-compatible frames, one page each."],
          [
            "Components",
            "/components",
            "Every component in every variant, grouped — tables, combobox, palette and date picker wired to real routes.",
          ],
          ["Forms", "/forms", "A validated form: RapidFormError → FormErrorAlert, no page reload."],
        ].map(([title, href, body]) =>
          GridCol({ span: 3, content: Card({ title, href, body: html`<p>${body}</p>` }) })
        ),
      })}<section class="stack" aria-labelledby="stats-title"><h2 id="stats-title">Lazy region <span class="text-mono text-2xs">data-load</span></h2><div id="stats" data-action="/fragments/stats" data-load>${Grid(
        { items: [1, 2, 3, 4].map(() => GridCol({ span: 3, content: SkeletonCard() })) },
      )}</div></section><section class="stack" aria-labelledby="toast-title"><h2 id="toast-title">Toast from the server <span class="text-mono text-2xs">data-swap="append"</span></h2><p>${Button(
        {
          label: "Show toast",
          attrs: { "data-action": "/fragments/toast", "data-target": "#toast-region", "data-swap": "append" },
        },
      )} ${Button({
        label: "Save with a notice",
        variant: "outline",
        attrs: { "data-action": "/fragments/notice", "data-target": "#home-notice" },
      })} <span id="home-notice"></span></p></section></div>
  `, "Home");

const Static = (name: string, body: Html) => template<Record<never, never>>(() => body, name);

/* Component pages — the catalogue, one group per route, with its
 * server-driven cases wired to real routes. A pushable region's URL is
 * the page route itself: the projects table's sort/page links and the
 * invoices table's sort links point back at /components/data, the period
 * picker's month/day/preset links at /components/forms, and the handler
 * returns `fragment` naming the region a swap should get; a plain
 * navigation renders the whole page. That is what makes `data-push`
 * safe — a reload or deep link of a pushed URL renders the full page in
 * the right state. Regions on one page use distinct query keys
 * (`psort/pdir/page` → projects, `sort/dir` → invoices, `o…` → orders)
 * and build their links from a fixed base, so one region's state never
 * leaks into another's URLs. */
type GroupData = {
  group: CatalogueGroup;
  projects: ProjectsState;
  invoices: { key: string; dir: Dir };
  invoiceEdits: InvoiceEdits;
  orders: OrdersState;
  period: PeriodState;
  /** The names the links grid's editable cells saved (per process). */
  gridNames?: Record<string, string>;
  /** The server Kanban board's columns after the moves posted so far (per process). */
  kanban?: KanbanColumnData[];
  fragment: "projects" | "invoices" | "orders" | "period" | false;
};
/** The orders table's state as its query string — what its sort links carry besides the sort. */
const ordersQuery = (state: OrdersState, sort?: { key: string; dir: Dir }): string => {
  const q = new URLSearchParams();
  const by = sort ?? state.sort;
  if (by) {
    q.set("osort", by.key);
    q.set("odir", by.dir);
  }
  q.set("ocustomer", state.customer ?? "");
  q.set("ostatus", state.status ?? "");
  for (const col of state.cols ?? []) q.append("ocols", col);
  for (const id of state.open ?? []) q.append("oopen", id);
  return q.toString();
};
/** Where the catalogue's server Kanban board posts its moves. */
const KANBAN_MOVE = "/fragments/kanban/move";
/** The catalogue's routes for one request: `csrfToken` is that request's `view.csrfToken`. */
const appRoutes = (period: PeriodState, csrfToken?: string): DemoRoutes => {
  const range = `&start=${period.start ?? ""}&end=${period.end ?? ""}`;
  return {
    csrfToken,
    toast: "/fragments/toast",
    reviewers: "/fragments/reviewers",
    commands: "/fragments/commands",
    projectsSort: (key, d) => `/components/data?psort=${key}&pdir=${d}&page=1`,
    projectsPage: (p) => `/components/data?page=${p}`,
    invoiceSort: (key, d) => `/components/data?sort=${key}&dir=${d}`,
    invoiceBulk: (sort) => `/components/data/invoices?sort=${sort.key}&dir=${sort.dir}`,
    // The orders region is the page route too: the filter form and the
    // Columns form GET it, the sort links carry the filters along.
    ordersFilter: "/components/data",
    ordersSort: (key, d, state) => `/components/data?${ordersQuery(state, { key, dir: d })}`,
    orderDetail: (id) => `/fragments/order?id=${encodeURIComponent(id)}`,
    preview: "/fragments/preview",
    mentions: (editorId) => `/fragments/mentions?editor=${encodeURIComponent(editorId)}`,
    sanitize: "/fragments/sanitize",
    createTag: "/fragments/tags/create",
    upload: "/fragments/upload",
    autosave: "/fragments/autosave",
    removeUpload: (name) => `/fragments/stored?remove=${encodeURIComponent(name)}`,
    checkHandle: "/fragments/check-handle",
    address: "/fragments/address?kind=page",
    invite: "/forms/invite",
    unlock: "/fragments/unlock",
    lock: "/fragments/lock",
    month: (y, m) => `/components/forms?month=${y}-${String(m + 1).padStart(2, "0")}${range}`,
    day: (iso) => `/components/forms?day=${iso}${range}`,
    preset: (name) => `/components/forms?preset=${name}`,
    consentLoader: "/consent-sample.js",
    more: (list, page) => `/fragments/more?list=${list}&page=${page}`,
    feedItem: "/fragments/feed-item?n={n}",
    slow: "/fragments/slow",
    cardEdit: (mode) => `/fragments/card/${mode}`,
    gridCell: (id) => `/fragments/grid-cell?id=${encodeURIComponent(id)}`,
    gridRow: "/fragments/grid-row?key={key}",
    // A route that throws on purpose: the request fails with a 500.
    fail: "/errors/boom",
    deleteFile: (id) => `/fragments/files/delete?id=${encodeURIComponent(id)}`,
    dismissNote: (id) => `/fragments/notes/dismiss?id=${encodeURIComponent(id)}`,
    dismissAlert: "/fragments/alerts/dismiss",
    kanbanMove: KANBAN_MOVE,
    inboxItem: (inbox) => `/fragments/inbox/item?inbox=${encodeURIComponent(inbox)}&id={id}`,
    inboxRead: (inbox) => `/fragments/inbox/read?inbox=${encodeURIComponent(inbox)}&id={id}`,
    inboxReadAll: (inbox) => `/fragments/inbox/read-all?inbox=${encodeURIComponent(inbox)}`,
  };
};
const GroupPage = template<GroupData>((data, view) => {
  const routes = appRoutes(data.period, view.csrfToken);
  if (data.fragment === "projects") return projectsTable(routes, data.projects);
  if (data.fragment === "invoices") return invoicesTable(routes, data.invoices, data.invoiceEdits);
  if (data.fragment === "orders") return ordersTable(routes, data.orders);
  if (data.fragment === "period") return DatePicker(periodPicker(routes, data.period));
  const group = catalogueGroups.find((g) => g.id === data.group)!;
  const entries = catalogue(routes, {
    projects: data.projects,
    invoices: data.invoices,
    invoiceEdits: data.invoiceEdits,
    period: data.period,
    orders: data.orders,
    gridNames: data.gridNames,
    kanban: data.kanban,
  })
    .filter((e) => e.group === data.group);
  return html`${PageHeader({ attrs: { class: "app-page-header" }, title: group.title, subtitle: group.blurb })}${
    catalogueHtml(entries)
  }`;
}, "GroupPage");

const ComponentsIndex = Static(
  "ComponentsIndex",
  html`${
    PageHeader({
      attrs: { class: "app-page-header" },
      title: "Components",
      subtitle:
        "Every component in every variant, one page per group. The server-driven cases (tables, combobox, palette, date picker, toasts) are wired to real routes here.",
    })
  }${
    Grid({
      items: catalogueGroups.map((g) =>
        GridCol({
          span: 4,
          content: Card({ title: g.title, href: `/components/${g.id}`, body: html`<p>${g.blurb}</p>` }),
        })
      ),
    })
  }`,
);

/** Parse the server-driven state (and which region a swap wants) from the URL. */
function groupData(group: CatalogueGroup, url: string, isSwap: boolean, invoiceEdits: InvoiceEdits = {}): GroupData {
  const q = new URL(url).searchParams;
  const projects: ProjectsState = {
    page: int(q.get("page"), 2),
    sort: q.has("psort") ? { key: q.get("psort")!, dir: dir(q.get("pdir")) } : undefined,
  };
  const invoices = { key: q.get("sort") ?? "id", dir: q.has("sort") ? dir(q.get("dir")) : "desc" as Dir };
  const period: PeriodState = q.has("start") || q.has("end")
    ? { start: q.get("start") || undefined, end: q.get("end") || undefined }
    : { start: "2026-09-14", end: "2026-09-22" };
  if (q.has("month")) {
    const [y, m] = q.get("month")!.split("-").map(Number);
    if (y && m) {
      period.year = y;
      period.month = m - 1;
    }
  }
  const day = q.get("day");
  if (day) {
    // First pick starts a range; a later pick closes it (or restarts).
    if (period.start && !period.end && day >= period.start) period.end = day;
    else {
      period.start = day;
      period.end = undefined;
    }
    period.year = Number(day.slice(0, 4));
    period.month = Number(day.slice(5, 7)) - 1;
  }
  const preset = q.get("preset");
  if (preset) {
    period.start = preset === "7d" ? "2026-09-08" : preset === "30d" ? "2026-08-16" : "2026-07-01";
    period.end = "2026-09-14";
    period.year = 2026;
    period.month = 8;
  }
  // The orders table: its filter form sends `ocustomer` / `ostatus` (empty
  // when unset), its sort links add `osort` / `odir`, its Columns form
  // `ocols` (one per visible column, plus the empty entry that marks a
  // choice), and `oopen` names the details a no-script visitor opened.
  const orders: OrdersState = {
    sort: q.has("osort") ? { key: q.get("osort")!, dir: dir(q.get("odir")) } : undefined,
    customer: q.get("ocustomer") || undefined,
    status: q.get("ostatus") || undefined,
    cols: q.has("ocols") ? q.getAll("ocols") : undefined,
    open: q.getAll("oopen"),
    load: q.getAll("oload"),
  };
  let fragment: GroupData["fragment"] = false;
  if (isSwap) {
    if (q.has("month") || q.has("day") || q.has("preset")) fragment = "period";
    else if (q.has("psort") || q.has("page")) fragment = "projects";
    else if (q.has("sort")) fragment = "invoices";
    else if (["osort", "ocustomer", "ostatus", "ocols", "oopen", "oload"].some((key) => q.has(key))) {
      fragment = "orders";
    }
  }
  return { group, projects, invoices, invoiceEdits, orders, period, fragment };
}

/* Forms — the union rAPId's formState() produces, rendered straight. */
type SignupState = RapidFormError | { state: "clean" } | { state: "added"; values: Record<string, string> };
const signupForm = (state: SignupState, csrfToken?: string) => {
  const values = state.state === "error" ? state.values : {};
  const fields = state.state === "error" ? state.fields : {};
  return Form({
    id: "signup",
    action: "/forms/signup",
    csrfToken,
    error: state.state === "error" ? state : undefined,
    attrs: { "data-action": "/forms/signup", "data-target": "#signup", "data-swap": "outer" },
    content: html`${
      FormGrid({
        fields: [
          FormField({
            id: "name",
            label: "Full name",
            required: true,
            span: 6,
            error: fields.name,
            control: (a11y) =>
              Input({
                id: "name",
                name: "name",
                value: values.name,
                required: true,
                invalid: a11y.invalid,
                attrs: { "aria-describedby": a11y.describedBy },
              }),
          }),
          FormField({
            id: "email",
            label: "Email",
            required: true,
            span: 6,
            error: fields.email,
            control: (a11y) =>
              Input({
                id: "email",
                name: "email",
                type: "email",
                value: values.email,
                required: true,
                invalid: a11y.invalid,
                attrs: { "aria-describedby": a11y.describedBy },
              }),
          }),
          FormField({
            id: "plan",
            label: "Plan",
            span: 6,
            error: fields.plan,
            control: Select({
              id: "plan",
              name: "plan",
              value: values.plan,
              options: [{ value: "free", label: "Free" }, { value: "team", label: "Team" }, {
                value: "enterprise",
                label: "Enterprise",
              }],
            }),
          }),
          FormField({
            id: "invite",
            label: "Invite code",
            help: "Any 6 digits — 000000 is rejected, to show a field error.",
            span: 6,
            control: Otp({
              id: "invite",
              name: "invite",
              length: 6,
              groups: 2,
              value: values.invite,
              error: fields.invite,
            }),
          }),
        ],
      })
    }${
      FormActions({
        content: html`${Button({ label: "Reset", variant: "ghost", type: "reset" })}${
          Button({ label: "Create account", type: "submit" })
        }`,
      })
    }`,
  });
};
const SignupView = template<SignupState>(
  (state, view) =>
    state.state === "added"
      ? html`<div id="signup" class="stack">${
        Alert({
          tone: "success",
          title: `Welcome, ${state.values.name}!`,
          body: `We sent a confirmation to ${state.values.email}.`,
        })
      }${
        Timeline({
          items: [{ title: "Account created", status: "done" }, { title: "Confirm your email", status: "current" }, {
            title: "Invite your team",
            status: "pending",
          }],
        })
      }<p>${Button({ label: "Start over", variant: "outline", href: "/forms" })}</p></div>`
      : signupForm(state, view.csrfToken),
  "SignupView",
);
const FormsPage = template<SignupState>(
  (state, view) =>
    html`${
      PageHeader({
        attrs: { class: "app-page-header" },
        title: "Forms",
        subtitle:
          "Submit with mistakes to see RapidFormError rendered by FormErrorAlert and per-field errors — swapped in place. Without JavaScript the same route redirects (PRG).",
      })
    }${Card({ body: SignupView.render(state, view) })}`,
  "FormsPage",
);

const validateSignup = (body: Record<string, string>): SignupState => {
  const values = {
    name: (body.name ?? "").trim(),
    email: (body.email ?? "").trim(),
    plan: body.plan ?? "free",
    invite: (body.invite ?? "").trim(),
  };
  const fields: Record<string, string> = {};
  if (values.name.length < 2) fields.name = "Tell us your name.";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(values.email)) fields.email = "Enter a valid email address.";
  if (!["free", "team", "enterprise"].includes(values.plan)) fields.plan = "Pick a plan.";
  if (values.invite && !/^\d{6}$/.test(values.invite)) fields.invite = "Invite codes are 6 digits.";
  if (values.invite === "000000") fields.invite = "That invite code has been used.";
  if (Object.keys(fields).length) {
    return { state: "error", message: "Please fix the highlighted fields.", fields, values };
  }
  return { state: "added", values };
};

/* A list whose row grows into the page it opens: two pages, no swap. */
const RecordsPage = Static(
  "RecordsPage",
  html`
    <div class="stack stack--lg">
      ${PageHeader({ title: "Records", subtitle: "Open one: its row grows into the page." })}${DataTable<Invoice>({
        id: "records",
        responsive: "cards",
        rowKey: (r) => r.id,
        rowHref: (r) => `/records/open?id=${r.id}`,
        rowGrow: true,
        columns: [
          { key: "id", label: "Invoice" },
          { key: "client", label: "Client" },
          {
            key: "status",
            label: "Status",
            render: (r) =>
              Badge({ label: r.status, tone: statusVariant(r.status), attrs: effectAttrs({ grow: "status" }) }),
          },
          { key: "total", label: "Total", numeric: true },
        ],
        rows: invoices,
      })}
    </div>
  `,
);

const RecordPage = template<Invoice>((r) =>
  html`
    <div class="stack">
      <p><a href="/records">All records</a></p>
      ${Card({
        attrs: { id: "record", ...effectAttrs({ grow: "record" }) },
        body: html`
          <div class="stack">
            <div class="cluster">
              <h1 ${renderAttrs(effectAttrs({ grow: "title" }))}>${r.id}</h1>
              ${Badge({ label: r.status, tone: statusVariant(r.status), attrs: effectAttrs({ grow: "status" }) })}
            </div>
            ${Grid({
              items: [
                GridCol({ span: 4, content: Stat({ label: "Client", value: r.client }) }),
                GridCol({ span: 4, content: Stat({ label: "Total", value: r.total }) }),
              ],
            })}
            <p>Consulting, January. Sent by email to the billing contact, with payment due in 30 days.</p>
          </div>
        `,
      })}
    </div>
  `
);

const ErrorsPage = Static(
  "ErrorsPage",
  html`${
    PageHeader({
      attrs: { class: "app-page-header" },
      title: "Error pages",
      subtitle:
        "templates/errors.ts replaces rAPId's inline-styled DefaultErrorPage — CSP-clean, on the library's tokens.",
    })
  }${
    Grid({
      items: [
        GridCol({
          span: 6,
          content: Card({
            title: "404 — not found",
            href: "/this-page-does-not-exist",
            body: html`<p>An unmatched URL, rendered inside the core.</p>`,
          }),
        }),
        GridCol({
          span: 6,
          content: Card({
            title: "500 — handler threw",
            href: "/errors/boom",
            body: html`<p>A route that throws; PRODUCTION collapses the details.</p>`,
          }),
        }),
      ],
    })
  }`,
);

/* ------------------------------------------------------------- fragments */

const StatsFragment = Static(
  "StatsFragment",
  Grid({
    items: [
      ["Revenue", "$48.2k", "coin", { label: "+12.4%", up: true }],
      ["Active users", "1,284", "users", { label: "+3.1%", up: true }],
      ["p95 latency", "212 ms", "clock", { label: "-8 ms", up: true }],
      ["Errors", "0.4%", "warning", { label: "+0.1%", up: false }],
    ].map(([label, value, icon, trend]) =>
      GridCol({
        span: 3,
        content: Card({
          body: Stat({
            label: label as string,
            value: value as string,
            icon: Icon(icon as "coin", { size: 20 }),
            tone: "accent",
            trend: trend as { label: string; up: boolean },
          }),
        }),
      })
    ),
  }),
);

let toasts = 0;
const ToastFragment = template<{ n: number }>(
  (d) =>
    Toast({
      tone: "success",
      body: `Toast #${d.n} from the server`,
      meta: new Date().toLocaleTimeString("en-GB"),
      autoDismissMs: 4000,
    }),
  "ToastFragment",
);

const ProfileFragment = Static(
  "ProfileFragment",
  html`
    <div
      class="popover__header"><span><span class="popover__title">Grace Hopper</span><br><span class="popover__subtitle">grace@tundra.dev</span></span></div>
    <div
      class="popover__stats"><span class="popover__stat"><span class="popover__stat-value">148</span><span class="popover__stat-label">Reviews</span></span><span class="popover__stat"><span class="popover__stat-value">2.1h</span><span class="popover__stat-label">Median</span></span></div>
  `,
);

/* A deliberately small Markdown renderer for the editor's Preview:
 * headings, lists, quotes, fenced code, bold/italic/code/links. Every
 * piece of user text goes through `html` (escaped); links only keep
 * http(s)/relative targets. A real app would use a proper parser — the
 * point here is that rendering user text is the server's job. */
function inline(text: string): Html[] {
  const out: Html[] = [];
  const re = /(\*\*(.+?)\*\*|_(.+?)_|~~(.+?)~~|`(.+?)`|!\[(.*?)\]\((\S+?)\)|\[(.+?)\]\((\S+?)\))/g;
  const safe = (u: string) => /^(https?:\/\/|\/|#)/.test(u) ? u : "#";
  let last = 0;
  for (const m of text.matchAll(re)) {
    if (m.index! > last) out.push(html`${text.slice(last, m.index)}`);
    if (m[2]) out.push(html`<strong>${m[2]}</strong>`);
    else if (m[3]) out.push(html`<em>${m[3]}</em>`);
    else if (m[4]) out.push(html`<s>${m[4]}</s>`);
    else if (m[5]) out.push(html`<code>${m[5]}</code>`);
    else if (m[7]) out.push(html`<img src="${safe(m[7])}" alt="${m[6]}" loading="lazy">`);
    else if (m[8]) out.push(html`<a href="${safe(m[9])}">${m[8]}</a>`);
    last = m.index! + m[0].length;
  }
  if (last < text.length) out.push(html`${text.slice(last)}`);
  return out;
}
function renderMarkdown(src: string): Html {
  const blocks: Html[] = [];
  const lines = src.replace(/\r/g, "").split("\n");
  const isBlock = (l: string) => /^(#{1,3} |- |\d+\. |> |```|\||-{3,}\s*$)/.test(l);
  const isRow = (l: string) => /^\|.*\|\s*$/.test(l);
  const cells = (l: string) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (line.startsWith("```")) {
      const code: string[] = [];
      const lang = line.slice(3).trim();
      i++;
      while (i < lines.length && !lines[i].startsWith("```")) code.push(lines[i++]);
      i++;
      blocks.push(
        /^[\w-]+$/.test(lang)
          ? html`<pre><code class="language-${lang}">${code.join("\n")}</code></pre>`
          : html`<pre><code>${code.join("\n")}</code></pre>`,
      );
      continue;
    }
    // A table: a header row, a `| --- |` rule, then body rows.
    if (isRow(line) && i + 1 < lines.length && /^\|?\s*:?-{3,}/.test(lines[i + 1])) {
      const head = cells(line);
      i += 2;
      const rows: Html[] = [];
      while (i < lines.length && isRow(lines[i])) {
        rows.push(html`<tr>${cells(lines[i++]).map((c) => html`<td>${inline(c)}</td>`)}</tr>`);
      }
      blocks.push(html`
        <table>
          <thead>
            <tr>${head.map((c) => html`<th>${inline(c)}</th>`)}</tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      `);
      continue;
    }
    const h = line.match(/^(#{1,3}) (.*)/);
    if (h) {
      const level = h[1].length;
      blocks.push(
        level === 1
          ? html`<h1>${inline(h[2])}</h1>`
          : level === 2
          ? html`<h2>${inline(h[2])}</h2>`
          : html`<h3>${inline(h[2])}</h3>`,
      );
      i++;
      continue;
    }
    if (/^(- |\d+\. )/.test(line)) {
      const ordered = /^\d+\. /.test(line);
      const tasks = /^- \[[ xX]\] /.test(line);
      const items: Html[] = [];
      while (i < lines.length && /^(- |\d+\. )/.test(lines[i])) {
        const text = lines[i++].replace(/^(- |\d+\. )/, "");
        const task = text.match(/^\[([ xX])\] (.*)/);
        items.push(
          task
            ? html`<li><input type="checkbox" disabled${
              task[1] === " " ? "" : html`
                checked
              `
            }> ${inline(task[2])}</li>`
            : html`<li>${inline(text)}</li>`,
        );
      }
      blocks.push(
        ordered ? html`<ol>${items}</ol>` : tasks ? html`<ul class="task-list">${items}</ul>` : html`<ul>${items}</ul>`,
      );
      continue;
    }
    if (line.startsWith("> ")) {
      const q: string[] = [];
      while (i < lines.length && lines[i].startsWith("> ")) q.push(lines[i++].slice(2));
      blocks.push(html`
        <blockquote>
          <p>${inline(q.join(" "))}</p>
        </blockquote>
      `);
      continue;
    }
    if (line.trim() === "") {
      i++;
      continue;
    }
    if (/^(-{3,}|\*{3,})\s*$/.test(line)) {
      blocks.push(html`<hr>`);
      i++;
      continue;
    }
    // A single newline inside a paragraph is a line break (as GitHub renders it).
    const para: string[] = [];
    while (i < lines.length && lines[i].trim() !== "" && !isBlock(lines[i])) para.push(lines[i++]);
    blocks.push(html`<p>${para.map((l, n) => n ? html`<br>${inline(l)}` : html`${inline(l)}`)}</p>`);
  }
  return html`${blocks}`;
}
/**
 * The demo's stand-in for an HTML sanitiser (`Editor({ sanitizeAction })`):
 * every character is escaped, then a fixed list of bare tags is let back
 * in. No attribute survives, so nothing can carry a handler or a URL. It
 * shows the contract — source in, clean fragment out — and nothing more:
 * an app puts a real sanitiser here, and runs it again when it saves.
 */
function demoSanitise(source: string): string {
  const escaped = source
    .replace(/&(?!(?:[a-z]+|#\d+|#x[0-9a-f]+);)/gi, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
  return escaped.replace(
    /&lt;(\/?)(p|h2|h3|strong|em|u|s|ul|ol|li|blockquote|code|pre|br|hr)&gt;/gi,
    (_all, close: string, tag: string) => `<${close}${tag.toLowerCase()}>`,
  );
}
// `raw()` on text this function has just escaped and rebuilt, never on the request's own.
const SanitizeFragment = template<{ html: string }>((d) => raw(demoSanitise(d.html)), "SanitizeFragment");

/** The last autosaved draft of a field, as text (what the suite checks the save by). */
const AutosaveDraft = template<{ text: string }>((d) => html`${d.text}`, "AutosaveDraft");
/** Editor autosave drafts by field name; the demo keeps them in memory. */
const drafts = new Map<string, string>();
// How often a LockScreen told the server it locked (LockScreen.lockAction).
const locks = { count: 0 };

/**
 * The tag picker's create route (`Combobox.createAction`): a new tag comes
 * back as `ComboboxCreated`; a missing or taken name re-renders the fields
 * with the message (§6).
 */
/* The card that edits in place: the card, its form, or the form again with the name refused. */
type CardEditData = { mode: "view" | "edit"; name: string; domain: string; error?: string };
const CardEditFragment = template<CardEditData>((d, view) => {
  const routes = appRoutes({}, view.csrfToken);
  return d.mode === "view"
    ? acmeCard(routes, d.name, d.domain)
    : acmeForm(routes, { name: d.name, domain: d.domain }, d.error);
}, "CardEditFragment");
const acme = { name: "Acme Inc.", domain: "go.acme.com" };

/* The unlock sequence and lock screen (catalogue #cat-unlock-*, #cat-lock*). */
type UnlockReply =
  | { kind: "open"; next?: string }
  | { kind: "refused"; form: string; action: string }
  | { kind: "frame"; id: string; effect: UnlockEffect; action: string };
const UnlockFragment = template<UnlockReply>(
  (d, view) =>
    d.kind === "open"
      ? UnlockOpen({ next: d.next })
      : d.kind === "refused"
      ? unlockDemoForm({ id: d.form, action: d.action, error: UNLOCK_REFUSAL, csrfToken: view.csrfToken })
      : unlockDemoFrame({ id: d.id, effect: d.effect, action: "/fragments/unlock", csrfToken: view.csrfToken }),
  "UnlockFragment",
);
const unlockEffects: UnlockEffect[] = ["doors", "vanish", "disintegrate", "fold"];

/** A whole sign-in page in AuthLayout({ sequence }): `/auth/unlock` (test-app.ts drives it). */
const AuthUnlockPage = template<{ error?: boolean; effect: UnlockEffect; swap?: "open" | "refused" }>(
  (d, view) =>
    d.swap === "open" ? UnlockOpen({ next: "/auth/welcome" }) : d.swap === "refused"
      ? unlockDemoForm({
        id: "auth-unlock-form",
        action: `/auth/unlock?effect=${d.effect}`,
        csrfToken: view.csrfToken,
        error: UNLOCK_REFUSAL,
        submit: "Sign in",
      })
      : AuthLayout({
        brand: html`<span class="sidebar__brand-mark">L</span> Layouts`,
        sequence: { id: "auth-unlock", effect: d.effect, arrive: !d.error, state: d.error ? "error" : "locked" },
        content: unlockDemoCard({
          id: "auth-unlock-form",
          action: `/auth/unlock?effect=${d.effect}`,
          csrfToken: view.csrfToken,
          error: d.error ? UNLOCK_REFUSAL : undefined,
          submit: "Sign in",
        }),
      }),
  "AuthUnlockPage",
);

const TagCreateFragment = template<{ name: string; kind: string; error?: string }>(
  (d) =>
    d.error ? tagCreateFields("cat-cb-create-new", { name: d.name, kind: d.kind, error: d.error }) : ComboboxCreated({
      value: `${d.kind}:${d.name.toLowerCase().replace(/\s+/g, "-")}`,
      label: d.name,
      lead: tagKindChip(d.kind),
    }),
  "TagCreateFragment",
);

const PreviewFragment = template<{ text: string }>(
  (d) => d.text.trim() ? renderMarkdown(d.text) : html`<p class="text-muted">Nothing to preview.</p>`,
  "PreviewFragment",
);

const OrderFragment = template<{ id: string }>((d) => {
  const order = orders.find((o) => o.id === d.id);
  return order ? orderDetail(order) : html`<p class="text-muted">No such order.</p>`;
}, "OrderFragment");

const ReviewersFragment = template<{ q: string }>(
  (d) =>
    ComboboxList({
      id: "reviewer",
      query: d.q,
      selected: "gh",
      options: reviewerOptions.filter((o) => matches(o.label, d.q)),
    }),
  "ReviewersFragment",
);

// Editor.mentionAction: the people whose name or address matches `q`, for the editor named by `editor`.
const MentionsFragment = template<{ editor: string; q: string }>(
  (d) => mentionFragment(d.editor, d.q),
  "MentionsFragment",
);

const CommandsFragment = template<{ q: string }>(
  (d) => CommandList({ id: "palette", query: d.q, items: commandItems.filter((i) => matches(i.label, d.q)) }),
  "CommandsFragment",
);

const favicon =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#1c1c1e"/><text x="16" y="22" font-family="system-ui,sans-serif" font-size="17" font-weight="700" fill="#fff" text-anchor="middle">U</text></svg>`;

const css = `/* Example-app chrome — not part of the library. */
.app-page-header { margin-block-end: var(--space-6); }
${catalogueCss}`;

/* ------------------------------------------------------------------- app */

export async function createApp(options: AppOptions = {}): Promise<Application> {
  const assets = options.assets ?? "/ui";
  const distDir = uiAssetsDir();
  if (assets !== "cdn" && !distDir) throw new Error("dist/ is not on disk — run the build, or use assets: 'cdn'");

  const app = await Application.initialize({
    name: "ui-example",
    secret: options.secret ?? developmentSecret(),
    // rAPId refuses every upload until extensions are declared (fail-safe).
    uploads: { allowedExtensions: [".txt", ".png", ".jpg", ".pdf"] },
    server: {
      port: options.port ?? 8010,
      hostname: options.hostname ?? "127.0.0.1",
      static: assets === "cdn" ? {} : { [assets]: { root: distDir!, fingerprint: true } },
    },
    ui: {
      core: createCoreTemplate({
        assets,
        history: true,
        // rAPId's live bridge (LiveFeed, Presence and LiveStatus listen to it)
        // and the bar that shows while a swap is in flight.
        live: true,
        loadingBar: true,
        stylesheets: ["/app.css"],
        // The catalogue's event buttons (`data-demo-event`) need their harness here too.
        scripts: [APEXCHARTS, "/demo-harness.js"],
        head: html`<link rel="icon" href="/favicon.svg">`,
        // Per request (#162): the core decides from the page in view; here a
        // marker on the error pages only, which test-app.ts looks for.
        bodyEnd: (_data, view) =>
          view.path.startsWith("/errors") ? html`<template data-core-end="${view.path}"></template>` : undefined,
        // What rAPId's htmlDocument keeps fixed: a viewport that lets a
        // layout read env(safe-area-inset-*), a theme the server already
        // knows on <html> (no light flash before theme-toggle.js runs —
        // here from ?theme=, in an app from the person's preference), and
        // the runtime's <body data-*> config.
        viewport: "width=device-width, initial-scale=1, viewport-fit=cover",
        htmlAttrs: (_data, view) =>
          view.query["theme"] === "dark" || view.query["theme"] === "light"
            ? { "data-theme": view.query["theme"] }
            : {},
        bodyAttrs: { "data-swap-header": "rapid-swap" },
      }),
      errorTemplates,
      prefer: "html",
      history: true,
      live: true,
    },
    ...(options.quiet ? { logger: { handlers: [] } } : {}),
  });

  // Every POST must carry the token rAPId issued: the runtime echoes its
  // cookie in a header, and a form carries `view.csrfToken` as a hidden
  // field for the post without a script. An app that signs people in adds
  // its session inside: `app.use(csrf(), session())`.
  // `secure: false` only because this example is served over plain http on
  // your own machine, where Safari drops a Secure cookie: over https, leave it out.
  app.use(csrf({ secure: false }));

  // The channels the catalogue's LiveFeed and Presence cases subscribe to. Pushes are
  // one-way: `app.publish(channel, data)` (the suite does exactly that) reaches every
  // page that asked for the channel through `rapid.live.connect`.
  for (const channel of [...feedChannels, ...presenceChannels, ...gridChannels, ...inboxChannels]) {
    app.channel(channel);
  }

  app.get("/app.css", () => ({ content: css, headers: { "content-type": "text/css; charset=utf-8" } }));
  app.get("/demo-harness.js", () => ({
    content: demoHarnessJs,
    headers: { "content-type": "text/javascript; charset=utf-8" },
  }));
  app.get("/consent-sample.js", () => ({
    content: consentSampleScript,
    headers: { "content-type": "text/javascript; charset=utf-8" },
  }));
  app.get("/favicon.svg", () => ({ content: favicon, headers: { "content-type": "image/svg+xml" } }));
  // What the editor's image upload "stores": a placeholder picture (the demo keeps no files).
  app.get(
    "/uploads/placeholder.svg",
    () => ({ content: uploadedImageSvg, headers: { "content-type": "image/svg+xml" } }),
  );

  app.get(
    "/",
    { template: { render: Home, title: "@tundralibs/ui example" }, layout: shell("home") },
    () => ({ content: { assets } }),
  );

  // Both pages load the one line that lets a row grow into its page. Cached:
  // the page being opened has to know it before its first frame, or the
  // browser drops the transition.
  app.get("/grow.css", () => ({
    content: "@view-transition { navigation: auto; types: ui-grow; }",
    headers: { "content-type": "text/css; charset=utf-8", "cache-control": "public, max-age=86400" },
  }));
  const growHead = html`<link rel="stylesheet" href="/grow.css">`;
  app.get("/records", {
    template: { render: RecordsPage, title: "Records", head: growHead },
    layout: shell("records"),
  }, () => ({ content: {} }));
  app.get("/records/open", {
    template: { render: RecordPage, title: "Record", head: growHead },
    layout: shell("records"),
  }, (ctx) => {
    const id = new URL(ctx.url).searchParams.get("id");
    return { content: invoices.find((r) => r.id === id) ?? invoices[0]! };
  });

  // Layouts: each sample is a complete frame of its own, so no shell.
  app.get("/layouts", {
    template: { render: Static("LayoutIndex", layoutIndex(layoutHrefs)), title: "Layouts" },
    layout: false,
  }, () => ({ content: {} }));
  for (const name of layoutNames) {
    app.get(`/layouts/${name}`, {
      template: { render: LayoutSample(name), title: `Layout: ${name}` },
      layout: false,
    }, () => ({ content: {} }));
  }

  app.get(
    "/components",
    { template: { render: ComponentsIndex, title: "Components" }, layout: shell("components") },
    () => ({ content: {} }),
  );
  // What the invoices bulk form has done: per process, so every boot starts clean.
  const invoiceEdits: Required<InvoiceEdits> = { deleted: [], assigned: [] };
  // The links grid's saved names (DataTableColumn.edit): per process too.
  const gridNames: Record<string, string> = {};
  // The server Kanban board's columns: per process, every boot starts from the sample.
  let kanbanColumns = releaseColumns();
  for (const group of catalogueGroups) {
    app.get(`/components/${group.id}`, {
      template: {
        render: GroupPage,
        title: group.title,
        // The function form: worked out from the handler's content.
        layoutData: (d: unknown) => ({
          crumbs: [{ label: "Home", href: "/" }, { label: "Components", href: "/components" }, {
            label: catalogueGroups.find((g) => g.id === (d as GroupData).group)?.title ?? group.title,
          }],
        }),
      },
      layout: shell("components"),
    }, (ctx) => ({
      content: { ...groupData(group.id, ctx.url, ctx.isSwap, invoiceEdits), gridNames, kanban: kanbanColumns },
    }));
  }
  // The invoices bulk form: `op` names the button that submitted, `selected`
  // is one entry per checked row (rAPId's runtime posts the submitter too).
  // A swap gets the re-rendered table back; without JavaScript it is a
  // redirect to the page (PRG), sort carried in the URL.
  app.post(
    "/components/data/invoices",
    { template: { render: GroupPage, prefer: "html" as const }, layout: shell("components") },
    async (ctx) => {
      const body = ((await ctx.payload) ?? {}) as Record<string, string | string[]>;
      const raw = body.selected;
      const keys = Array.isArray(raw) ? raw : typeof raw === "string" && raw ? [raw] : [];
      const list = body.op === "delete" ? invoiceEdits.deleted : body.op === "assign" ? invoiceEdits.assigned : null;
      if (list) { for (const key of keys) if (!list.includes(key)) list.push(key); }
      const data = groupData("data", ctx.url, true, invoiceEdits);
      if (!ctx.isSwap) {
        const q = new URL(ctx.url).search;
        return { content: data, redirect: `/components/data${q}` };
      }
      return { content: { ...data, fragment: "invoices" as const } };
    },
  );

  app.get("/forms", {
    template: {
      render: FormsPage,
      title: "Forms",
      // A fixed trail: the record form of layoutData.
      layoutData: { crumbs: [{ label: "Home", href: "/" }, { label: "Forms" }] },
    },
    layout: shell("forms"),
  }, (ctx) => {
    const q = new URL(ctx.url).searchParams;
    const name = q.get("welcome");
    return { content: name ? { state: "added", values: { name, email: q.get("email") ?? "" } } : { state: "clean" } };
  });
  app.post("/forms/signup", { template: { render: SignupView, prefer: "html" as const } }, async (ctx) => {
    const body = ((await ctx.payload) ?? {}) as Record<string, string>;
    const result = validateSignup(body);
    if (result.state === "added" && !ctx.isSwap) {
      // No JavaScript: Post/Redirect/Get, values carried in the URL.
      return {
        content: result,
        redirect: `/forms?welcome=${encodeURIComponent(result.values.name)}&email=${
          encodeURIComponent(result.values.email)
        }`,
      };
    }
    return { content: result };
  });

  app.get(
    "/errors",
    {
      template: {
        render: ErrorsPage,
        title: "Error pages",
        // A route's own head and bodyEnd (rAPId ≥ 0.20): the core renders
        // them after its own, on a full page only (never on a swap).
        head: html`<template data-route-head="errors"></template>`,
        bodyEnd: (_d: unknown, view: { path: string }) => html`<template data-route-end="${view.path}"></template>`,
      },
      layout: shell("errors"),
    },
    () => ({ content: {} }),
  );
  app.get("/errors/boom", { template: ErrorsPage, layout: shell("errors") }, () => {
    throw new Error("The example route threw on purpose.");
  });

  // An order's detail (DataTable.rowDetailAction): the fragment the runtime
  // swaps into the detail row the first time it opens. A plain GET is the
  // row's no-script link: back to the page with that detail rendered open.
  app.get("/fragments/order", { template: { render: OrderFragment, prefer: "html" as const } }, (ctx) => {
    const id = new URL(ctx.url).searchParams.get("id") ?? "";
    const content = { id };
    return ctx.isSwap ? { content } : { content, redirect: `/components/data?oopen=${encodeURIComponent(id)}#orders` };
  });
  app.get("/fragments/stats", { template: StatsFragment }, () => ({ content: {} }));
  app.get("/fragments/toast", { template: ToastFragment }, () => ({ content: { n: ++toasts } }));
  // The reply's `notice` shows as a toast (toast.js, `rapid:notice`): no toast markup here.
  app.get("/fragments/notice", { template: Static("NoticeFragment", html`Saved.`) }, () => ({
    content: {},
    notice: { text: "Settings saved", kind: "success" },
  }));
  app.get("/fragments/profile", { template: ProfileFragment }, () => ({ content: {} }));
  // LoadMore: a swap gets the page's items followed by the next LoadMore (rAPId's
  // outer swap takes the whole fragment); a plain visit — no script — gets the
  // list from that page on, inside the shell. Slow enough for the loading bar.
  app.get(
    "/fragments/more",
    { template: { render: MoreFragment, title: "More" }, layout: shell("components") },
    async (ctx) => {
      const q = new URL(ctx.url).searchParams;
      const list = q.get("list") ?? "";
      if (!(list in moreLists) || list === "broken") throw new Error("This list has no next page, on purpose.");
      await wait(350);
      return { content: { list, page: int(q.get("page"), 1), swap: ctx.isSwap } };
    },
  );
  // LiveFeed `action`: the push carries `n`, the server renders the item.
  // (A little slow, so that a few of them in a row outlast the loading bar's
  // delay: the bar must still not show for them.)
  app.get("/fragments/feed-item", { template: FeedItemFragment }, async (ctx) => {
    await wait(180);
    return { content: { n: (new URL(ctx.url).searchParams.get("n") ?? "").slice(0, 12) } };
  });
  app.get("/fragments/slow", { template: Static("SlowFragment", slowFragment) }, async () => {
    await wait(900);
    return { content: {} };
  });
  // Inbox: a pushed notification rendered by the server, and the two
  // mark-read posts — a swap gets the row (or every row) read, a post
  // without the runtime comes back to the page. Stateless: a demo.
  const inboxQuery = (ctx: { url: string }) => {
    const q = new URL(ctx.url).searchParams;
    return { inbox: (q.get("inbox") ?? "").slice(0, 40), id: (q.get("id") ?? "").slice(0, 12) };
  };
  app.get("/fragments/inbox/item", { template: InboxPushedFragment }, (ctx) => ({ content: inboxQuery(ctx) }));
  app.post(
    "/fragments/inbox/read",
    { template: { render: InboxReadFragment, prefer: "html" as const } },
    (ctx) => ctx.isSwap ? { content: inboxQuery(ctx) } : { content: inboxQuery(ctx), redirect: "/components/feedback" },
  );
  app.post(
    "/fragments/inbox/read-all",
    { template: { render: InboxReadAllFragment, prefer: "html" as const } },
    (ctx) =>
      ctx.isSwap
        ? { content: { inbox: inboxQuery(ctx).inbox } }
        : { content: { inbox: inboxQuery(ctx).inbox }, redirect: "/components/feedback" },
  );
  // An undoable delete (Toast undoAttrs), a dismissed row (SwipeRow
  // action) and a dismissed alert (Alert dismissAction): the swap's reply
  // is nothing, so the row's outer swap removes it; without the runtime
  // the post comes back to the page.
  for (
    const [path, back] of [
      ["/fragments/files/delete", "feedback"],
      ["/fragments/alerts/dismiss", "feedback"],
      ["/fragments/notes/dismiss", "navigation"],
    ]
  ) {
    app.post(
      path,
      { template: { render: Static("Removed", html``), prefer: "html" as const } },
      (ctx) => ctx.isSwap ? { content: {} } : { content: {}, redirect: `/components/${back}` },
    );
  }
  // The Kanban board's move (kanbanMove reads card / from / column / index):
  // applied to the board, which a swap gets back whole; without the
  // runtime the post comes back to the page (PRG).
  app.post(KANBAN_MOVE, { template: KanbanFragment }, async (ctx) => {
    const move = kanbanMove(((await ctx.payload) ?? {}) as Record<string, unknown>);
    if (move) kanbanColumns = applyKanbanMove(kanbanColumns, move);
    if (!ctx.isSwap) return { content: { columns: kanbanColumns }, redirect: "/components/data#cat-kanban-server" };
    return { content: { columns: kanbanColumns } };
  });
  // The dropzone's upload form: a multipart post the runtime streams over
  // XMLHttpRequest (rapid:progress fills the pending rows); the reply is
  // the re-rendered Dropzone with the server's own rows for what landed.
  app.post("/fragments/upload", { template: UploadFragment }, async (ctx) => {
    const body = ((await ctx.payload) ?? {}) as Record<string, unknown>;
    // The editor posts one image as `file` and expects its URL back as text.
    const single = body.file as { name?: string } | undefined;
    if (single && !body.files) {
      return {
        content: { files: [], url: `/uploads/placeholder.svg?name=${encodeURIComponent(String(single.name ?? ""))}` },
      };
    }
    const raw = body.files;
    const list = (Array.isArray(raw) ? raw : raw ? [raw] : []) as { name?: string; size?: number }[];
    const files: DropzoneFile[] = list.map((f) => ({
      name: String(f.name ?? "file"),
      kind: String(f.name ?? "").split(".").pop()?.slice(0, 4).toLowerCase(),
      size: formatSize(Number(f.size ?? 0)),
    }));
    return { content: { files } };
  });
  // A Dropzone row's Remove: the stored file goes, the Dropzone comes back
  // re-rendered (a swap into #cat-dz-3). Without the runtime the button's
  // `formaction` posts the upload form here instead: redirect back (PRG).
  // The demo keeps no files, so "stored" lasts as long as the process.
  const stored = new Set<string>(storedFileNames);
  app.post("/fragments/stored", { template: StoredFragment }, (ctx) => {
    stored.delete(new URL(ctx.url).searchParams.get("remove") ?? "");
    const content = { names: [...stored] };
    return ctx.isSwap ? { content } : { content, redirect: "/components/forms" };
  });
  // Input.validateAction: a text reply (the message) or an empty body.
  app.post("/fragments/check-handle", { template: CheckHandleFragment }, async (ctx) => {
    const body = ((await ctx.payload) ?? {}) as Record<string, string>;
    const handle = String(body.handle ?? "").toLowerCase();
    return {
      content: { message: ["admin", "root", "ada"].includes(handle) ? `"${handle}" is taken — try another.` : "" },
    };
  });
  // Input.action: asked while someone types, answers a line of text for the
  // target. The kind the field's action carries has to arrive too.
  app.get("/fragments/address", { template: AddressFragment }, (ctx) => {
    const query = new URL(ctx.url).searchParams;
    const slug = query.get("slug") ?? "";
    const taken = query.get("kind") !== "page" || ["admin", "help"].includes(slug.toLowerCase());
    return { content: { slug, state: !slug ? "empty" : taken ? "taken" : "free" } };
  });
  // The invite form: composite fields post their parts; the server joins them.
  app.post("/forms/invite", { template: { render: InviteFragment, prefer: "html" as const } }, async (ctx) => {
    const body = ((await ctx.payload) ?? {}) as Record<string, unknown>;
    const result = {
      email: emailFrom(body, "email") ?? "",
      phone: telFrom(body, "phone") ?? "",
      website: urlFrom(body, "website") ?? "",
    };
    if (!ctx.isSwap) return { content: result, redirect: "/components/forms" };
    return { content: result };
  });
  // The card that edits in place (catalogue #cat-card-edit): GET the card or
  // its form (each outer-swapped over the other), POST a save — the card
  // with what was saved, or the form again (422) when the name is empty;
  // without the runtime, a redirect back to the page (PRG).
  for (const mode of ["view", "edit"] as const) {
    app.get(`/fragments/card/${mode}`, { template: CardEditFragment }, () => ({ content: { mode, ...acme } }));
  }
  app.post("/fragments/card/save", { template: CardEditFragment }, async (ctx) => {
    const body = ((await ctx.payload) ?? {}) as Record<string, string>;
    const name = String(body.name ?? "").trim();
    const domain = String(body.domain ?? "").trim();
    if (!name) {
      return { status: 422, content: { mode: "edit" as const, name, domain, error: "Name the organisation." } };
    }
    acme.name = name;
    acme.domain = domain;
    const content = { mode: "view" as const, ...acme };
    return ctx.isSwap ? { content } : { content, redirect: "/components/cards#cat-card-edit" };
  });
  // Combobox.createAction: the create form's fields come in, a ComboboxCreated (or the form again, 422) goes back.
  app.post("/fragments/tags/create", { template: TagCreateFragment }, async (ctx) => {
    const body = ((await ctx.payload) ?? {}) as Record<string, string>;
    const name = String(body.name ?? "").trim();
    const kind = tagKinds.some((k) => k.value === body.kind) ? String(body.kind) : "custom";
    const taken = tagOptions.some((o) => o.label.toLowerCase() === name.toLowerCase());
    const error = !name ? "Name the tag." : taken ? `“${name}” exists already.` : undefined;
    return { status: error ? 422 : 200, content: { name, kind, error } };
  });
  // The unlock demo: the catalogue's frames and lock screens post here
  // (?f=<frame id>&effect=<effect>); "Start again" GETs the frame anew.
  app.get("/fragments/unlock", { template: UnlockFragment }, (ctx) => {
    const q = new URL(ctx.url).searchParams;
    const effect = unlockEffects.find((e) => e === q.get("effect")) ?? "doors";
    return { content: { kind: "frame" as const, id: q.get("f") ?? "unlock", effect, action: "/fragments/unlock" } };
  });
  app.post("/fragments/unlock", { template: UnlockFragment }, async (ctx) => {
    const body = ((await ctx.payload) ?? {}) as Record<string, string>;
    const url = new URL(ctx.url);
    const password = String(body.password ?? "");
    if (password === "offline") return { status: 503, content: { kind: "open" as const } };
    if (!ctx.isSwap) return { content: { kind: "open" as const }, redirect: "/components/feedback" };
    if (password === UNLOCK_PASSWORD) return { content: { kind: "open" as const } };
    const form = `${url.searchParams.get("f") ?? "unlock"}-form`;
    return { status: 422, content: { kind: "refused" as const, form, action: `${url.pathname}${url.search}` } };
  });
  // LockScreen.lockAction: the browser locked; the demo only counts (test-app.ts reads it).
  app.post("/fragments/lock", { template: Static("LockFragment", html``) }, () => {
    locks.count++;
    return { content: {} };
  });
  app.get("/fragments/lock", () => ({
    content: String(locks.count),
    headers: { "content-type": "text/plain; charset=utf-8" },
  }));
  // A whole sign-in page with the unlock sequence: 200 + UnlockOpen({ next })
  // on a swap, a redirect without JS, the form again (422) on a refusal.
  app.get("/auth/unlock", { template: { render: AuthUnlockPage, title: "Sign in" }, layout: false }, (ctx) => {
    const effect = unlockEffects.find((e) => e === new URL(ctx.url).searchParams.get("effect")) ?? "doors";
    return { content: { effect } };
  });
  app.post("/auth/unlock", { template: { render: AuthUnlockPage, title: "Sign in" }, layout: false }, async (ctx) => {
    const body = ((await ctx.payload) ?? {}) as Record<string, string>;
    const effect = unlockEffects.find((e) => e === new URL(ctx.url).searchParams.get("effect")) ?? "doors";
    const ok = String(body.password ?? "") === UNLOCK_PASSWORD;
    if (!ctx.isSwap) {
      return ok
        ? { content: { effect }, redirect: "/auth/welcome" }
        : { status: 422, content: { effect, error: true } };
    }
    return ok
      ? { content: { effect, swap: "open" as const } }
      : { status: 422, content: { effect, swap: "refused" as const } };
  });
  app.get("/auth/welcome", {
    template: {
      render: Static(
        "AuthWelcome",
        html`
          <main id="main-content" class="layout layout--focus">
            <h1>Welcome back</h1>
          </main>
        `,
      ),
      title: "Welcome",
    },
    layout: false,
  }, () => ({ content: {} }));
  // Editor.sanitizeAction: the HTML source comes in as `html`, the cleaned fragment goes back.
  app.post("/fragments/sanitize", { template: SanitizeFragment }, async (ctx) => {
    const body = ((await ctx.payload) ?? {}) as Record<string, string>;
    return { content: { html: String(body.html ?? "") } };
  });
  // Editor.autosave: the draft comes in under the editor's field name. The demo
  // keeps the last one per field for as long as the process runs (test-app.ts reads it).
  app.post("/fragments/autosave", { template: Static("AutosaveFragment", html``) }, async (ctx) => {
    const body = ((await ctx.payload) ?? {}) as Record<string, unknown>;
    for (const [key, value] of Object.entries(body)) if (typeof value === "string") drafts.set(key, value);
    return { content: {} };
  });
  app.get("/fragments/autosave", { template: AutosaveDraft }, (ctx) => ({
    content: { text: drafts.get(new URL(ctx.url).searchParams.get("field") ?? "") ?? "" },
  }));
  app.post("/fragments/preview", { template: PreviewFragment }, async (ctx) => {
    const body = ((await ctx.payload) ?? {}) as Record<string, string>;
    return { content: { text: String(body.text ?? "") } };
  });
  app.get(
    "/fragments/reviewers",
    { template: ReviewersFragment },
    (ctx) => ({ content: { q: new URL(ctx.url).searchParams.get("q") ?? "" } }),
  );
  app.get("/fragments/mentions", { template: MentionsFragment }, (ctx) => {
    const query = new URL(ctx.url).searchParams;
    return { content: { editor: query.get("editor") ?? "", q: query.get("q") ?? "" } };
  });
  app.get(
    "/fragments/commands",
    { template: CommandsFragment },
    (ctx) => ({ content: { q: new URL(ctx.url).searchParams.get("q") ?? "" } }),
  );

  // An editable cell of the links grid (DataTableColumn.edit): the InlineEdit
  // posts `name`; a swap gets the cell's editor back — saved, or open with
  // the message when the server refuses the value. Without JavaScript the
  // form posts here as a page: back to the table (PRG).
  app.post("/fragments/grid-cell", { template: GridCellFragment }, async (ctx) => {
    const id = new URL(ctx.url).searchParams.get("id") ?? "";
    if (!gridLinks.some((row) => row.id === id)) throw new Error("No such link.");
    const body = ((await ctx.payload) ?? {}) as Record<string, string>;
    const name = String(body.name ?? "").trim().slice(0, 40);
    if (name) gridNames[id] = name;
    if (!ctx.isSwap) return { content: { id, names: gridNames }, redirect: "/components/data#cat-grid-edit" };
    return { content: name ? { id, names: gridNames } : { id, names: gridNames, error: "A link needs a name." } };
  });
  // DataTable.live's `action`: the row a push names, rendered by the server.
  // A known link comes back with more clicks each time it is pushed.
  const gridBumps = new Map<string, number>();
  app.get("/fragments/grid-row", { template: GridRowFragment }, (ctx) => {
    const q = new URL(ctx.url).searchParams;
    const key = (q.get("key") ?? "").slice(0, 16);
    const bump = (gridBumps.get(key) ?? 0) + 1;
    gridBumps.set(key, bump);
    return { content: { key, bump, log: q.has("log") } };
  });

  // A composed page (rAPId compose): each part is a GET route of its own.
  parts(app);

  return app;
}

const LayoutSample = (name: LayoutName) =>
  template<Record<never, never>>((_d, view) => layoutSamples(layoutHrefs, view.csrfToken)[name], `Layout:${name}`);
const layoutHrefs = { index: "/layouts", page: (name: LayoutName) => `/layouts/${name}` };

const formatSize = (bytes: number): string =>
  bytes < 1024
    ? `${bytes} B`
    : bytes < 1024 * 1024
    ? `${Math.round(bytes / 1024)} KB`
    : `${(bytes / 1048576).toFixed(1)} MB`;

const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

const MoreFragment = template<{ list: string; page: number; swap: boolean }>((d) => {
  const routes = appRoutes({ start: "2026-09-14", end: "2026-09-22" });
  return d.swap ? morePage(routes, d.list, d.page) : moreList(routes, d.list, d.page);
}, "MoreFragment");
const FeedItemFragment = template<{ n: string }>((d) => feedItemFragment(d.n), "FeedItemFragment");
const InboxPushedFragment = template<{ inbox: string; id: string }>(
  (d) => inboxPushedItem(d.inbox, d.id),
  "InboxPushedFragment",
);
const InboxReadFragment = template<{ inbox: string; id: string }>(
  (d) => inboxReadItem(d.inbox, d.id),
  "InboxReadFragment",
);
const InboxReadAllFragment = template<{ inbox: string }>((d) => inboxReadRows(d.inbox), "InboxReadAllFragment");
const gridRoutes = (csrfToken?: string) => appRoutes({ start: "2026-09-14", end: "2026-09-22" }, csrfToken);
const KanbanFragment = template<{ columns: KanbanColumnData[] }>(
  (d, view) => Kanban(serverBoard({ kanbanMove: KANBAN_MOVE, csrfToken: view.csrfToken }, d.columns)),
  "KanbanFragment",
);
const GridCellFragment = template<{ id: string; names: Record<string, string>; error?: string }>((d, view) => {
  const props = gridEditProps(gridRoutes(view.csrfToken), d.names);
  const row = props.rows.find((r) => r.id === d.id) ?? gridLinks.find((r) => r.id === d.id)!;
  return DataTableCellEditor(props, "name", row, d.error ? { error: d.error, value: "" } : {});
}, "GridCellFragment");
const GridRowFragment = template<{ key: string; bump: number; log: boolean }>(
  (d, view) => {
    const routes = gridRoutes(view.csrfToken);
    return d.log ? gridLogFragment(routes, d.key) : gridRowFragment(routes, d.key, d.bump);
  },
  "GridRowFragment",
);

const CheckHandleFragment = template<{ message: string }>((d) => html`${d.message}`, "CheckHandleFragment");
const AddressFragment = template<{ slug: string; state: "empty" | "free" | "taken" }>(
  (d) => addressReply(d.slug, d.state),
  "AddressFragment",
);
const InviteFragment = template<{ email: string; phone: string; website: string }>(
  (d, view) => inviteForm(appRoutes({ start: "2026-09-14", end: "2026-09-22" }, view.csrfToken), d),
  "InviteFragment",
);

const StoredFragment = template<{ names: string[] }>(
  (d) => Dropzone(storedDropzone(appRoutes({ start: "2026-09-14", end: "2026-09-22" }), d.names)),
  "StoredFragment",
);

const UploadFragment = template<{ files: DropzoneFile[]; url?: string }>(
  (d) =>
    d.url
      ? html`${d.url}`
      : Dropzone({ id: "cat-dz-1", name: "files", multiple: true, hint: "Anything up to 10 MB", files: d.files }),
  "UploadFragment",
);
