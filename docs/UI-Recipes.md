# Recipes

Real pages built from the library, each shown twice: as a rAPId route with its template, and as the plain HTML that
template renders, for a page served by anything else. The rAPId code is `examples/docs/recipes.ts` in the repository,
type-checked against the library on every change. The HTML blocks are printed from what that code renders, whole except
for the SVG icon bodies (`…`). They keep their `data-action` / `data-target` / `data-swap` attributes: those are
rAPId's, and do nothing on a page without its runtime, so leave them out or let them be.

---

## TL;DR

- Every recipe is one page or one region a product actually has: an app shell, sign-in, a dashboard, an invoices table
  with bulk actions, attachments with upload progress, search, notifications, an international contact form.
- **rAPId**: the template is a function of typed data; a route returns that data (the whole page on a navigation, one
  region on a swap). Nothing is hand-wired on the client.
- **CSRF**: with rAPId's `csrf()` middleware on, every form that posts takes `csrfToken: view.csrfToken`; the recipes
  pass it on. See [CSRF](./UI-Rapid.md#csrf).
- **Plain HTML**: the same markup, served by your framework of choice. The behaviour script in `ui.js` keys off `data-*`
  attributes and ARIA roles, so selection, menus, filters, toasts and the palette work; what needs a server round trip
  (sort, pagination, uploads, live search) is an ordinary link or form.
- Skim the [Components](./UI-Components.md) pages for the props, the [Reference](./Reference.md) for every one.

Imports used throughout (rAPId):

```ts
import { html, template } from "@tundralibs/rapid/ui";
import { Application } from "@tundralibs/rapid";
```

---

## 1. App shell

A sidebar frame with a navbar, a collapsible menu and a dark-mode toggle. Every page renders inside it.

### rAPId

```ts
import { SidebarLayout } from "@tundralibs/ui/layouts";
import { asRapidLayout } from "@tundralibs/ui/templates/layout";
import { createCoreTemplate } from "@tundralibs/ui/templates/core";
import { errorTemplates } from "@tundralibs/ui/templates/errors";
import { Navbar } from "@tundralibs/ui/navbar";
import { Sidebar } from "@tundralibs/ui/sidebar";
import { ThemeToggle } from "@tundralibs/ui/theme-toggle";
import { Icon } from "@tundralibs/ui/shared/icons";

const frame = (body: Html) =>
  SidebarLayout({
    sidebarId: "nav",
    header: Navbar({
      brand: "Acme",
      actions: ThemeToggle(),
    }),
    sidebar: Sidebar({
      id: "nav",
      collapsible: true,
      items: [
        { label: "Dashboard", href: "/", icon: Icon("dashboard", { size: 18 }), active: true },
        { label: "Invoices", href: "/invoices", icon: Icon("invoice", { size: 18 }) },
        { label: "Settings", href: "/settings", icon: Icon("settings", { size: 18 }) },
      ],
    }),
    content: body,
  });

const app = await Application.initialize({
  name: "acme",
  ui: {
    core: createCoreTemplate({ history: true }),
    layout: asRapidLayout((body) => frame(body)),
    errorTemplates,
    prefer: "html",
    history: true,
  },
});
```

The frame is a closure fixed at start-up; only `body` flows through per request. Mark the current item `active` from the
route (the example app's `withActive()` helper does that by path). The content region is `#main-content`, which is what
history push needs.

### Plain HTML

<!-- deno-fmt-ignore-start -->
<!-- recipe-html: shell -->

```html
<div class="layout layout--sidebar" data-layout-drawer="#nav">
  <header class="layout__header">
    <button type="button" class="navbar__toggle navbar__toggle--sidebar js-only layout__drawer-toggle" data-toggle="#nav" data-toggle-class="" aria-expanded="false" aria-controls="nav" aria-label="Open navigation" data-label-open="Open navigation" data-label-close="Close navigation">
      <span class="navbar__toggle-icon" aria-hidden="true">
        <svg width="20" height="20" …>…</svg>
        <svg width="20" height="20" …>…</svg>
      </span>
    </button>
    <nav class="navbar" aria-label="Site">
      <div class="navbar__brand">Acme</div>
      <div class="navbar__spacer"></div>
      <div class="navbar__actions">
        <button class="theme-toggle btn btn--ghost js-only btn--icon" type="button" data-theme-toggle="" aria-label="Dark mode" aria-pressed="false" data-tip="Dark mode">
          <span class="theme-toggle__face" data-theme-when="light">
            <svg width="18" height="18" …>…</svg>
          </span>
          <span class="theme-toggle__face" data-theme-when="dark">
            <svg width="18" height="18" …>…</svg>
          </span>
        </button>
      </div>
    </nav>
  </header>
  <div class="layout__body">
    <aside class="sidebar sidebar--has-close" id="nav" data-label-drawer="Navigation">
      <button type="button" class="sidebar__close btn btn--ghost btn--sm btn--icon sidebar__close--flow" data-toggle-close="#nav" aria-label="Close navigation">
        <svg width="16" height="16" …>…</svg>
      </button>
      <nav class="sidebar__nav" aria-label="Main">
        <ul class="menu__list">
          <li>
            <a class="menu__link menu__link--active" href="/" aria-current="page">
              <span class="menu__icon">
                <svg width="18" height="18" …>…</svg>
              </span>
              <span class="menu__link-label">Dashboard</span>
            </a>
          </li>
          <li>
            <a class="menu__link" href="/invoices">
              <span class="menu__icon">
                <svg width="18" height="18" …>…</svg>
              </span>
              <span class="menu__link-label">Invoices</span>
            </a>
          </li>
          <li>
            <a class="menu__link" href="/settings">
              <span class="menu__icon">
                <svg width="18" height="18" …>…</svg>
              </span>
              <span class="menu__link-label">Settings</span>
            </a>
          </li>
        </ul>
      </nav>
      <button type="button" class="sidebar__collapse-toggle js-only" data-collapse="#nav" aria-expanded="true" aria-controls="nav" aria-label="Collapse sidebar" data-label-collapse="Collapse sidebar" data-label-expand="Expand sidebar">
        <span class="sidebar__collapse-icon" aria-hidden="true">
          <svg width="16" height="16" …>…</svg>
        </span>
        <span class="sidebar__collapse-label">Collapse</span>
      </button>
      <template data-sidebar-flyout-title>
        <li class="menu__flyout-title"></li>
      </template>
    </aside>
    <div class="layout__backdrop" data-toggle-close="#nav"></div>
    <main class="layout__content" id="main-content">
      <div class="stack stack--lg">
        <div class="page-header">
          <div class="page-header__heading">
            <h1 class="page-header__title">Dashboard</h1>
          </div>
        </div>
        <p>Page content goes here.</p>
      </div>
    </main>
  </div>
</div>
```

<!-- deno-fmt-ignore-end -->

Below 992px the sidebar is an off-canvas drawer: the `navbar__toggle` opens it, the backdrop and Escape close it. The
collapse toggle and the theme toggle are wired by `ui.js`; `.js-only` hides them on a page without it.

---

## 2. Sign-in page

A centred card beside a narrative panel, a form that re-renders with field errors, and a route that serves both the swap
(JavaScript) and the redirect (no JavaScript).

### rAPId

```ts
import type { RapidFormError } from "@tundralibs/rapid/ui";
import { AuthLayout } from "@tundralibs/ui/layouts";
import { Form } from "@tundralibs/ui/form";
import { FormActions, FormField, FormGrid } from "@tundralibs/ui/form-field";
import { Input } from "@tundralibs/ui/input";
import { Switch } from "@tundralibs/ui/switch";

type SignIn = { state: "clean" } | RapidFormError;

const signInForm = (s: SignIn, csrfToken?: string) =>
  Form({
    id: "signin",
    action: "/signin",
    error: s.state === "error" ? s : undefined,
    fieldLabels: { email: "Email", password: "Password" },
    csrfToken,
    attrs: { "data-action": "/signin", "data-target": "#signin", "data-swap": "outer" },
    content: html`${
      FormGrid({
        fields: [
          FormField({
            id: "email",
            label: "Email",
            required: true,
            error: s.state === "error" ? s.fields.email : undefined,
            control: (a) =>
              Input({
                ...a,
                name: "email",
                type: "email",
                value: s.state === "error" ? s.values.email : undefined,
                autocomplete: "email",
              }),
          }),
          FormField({
            id: "password",
            label: "Password",
            required: true,
            error: s.state === "error" ? s.fields.password : undefined,
            control: (a) => Input({ ...a, name: "password", type: "password", autocomplete: "current-password" }),
          }),
          Switch({ label: "Keep me signed in", name: "remember" }),
        ],
      })
    }${FormActions({ content: Button({ label: "Sign in", type: "submit", block: true }) })}`,
  });

const SignInPage = template<{ form: SignIn; fragment?: boolean }>((d, view) => {
  const form = signInForm(d.form, view.csrfToken);
  return d.fragment ? form : AuthLayout({
    brand: "Acme",
    split: true,
    narrative: html`
      <h2>Welcome back</h2>
      <p>Invoices, payments and reports in one place.</p>
    `,
    content: form,
  });
}, "SignInPage");

app.get("/signin", { template: SignInPage, layout: false }, () => ({ content: { form: { state: "clean" } } }));
app.post("/signin", { template: { render: SignInPage, prefer: "html" }, layout: false }, async (ctx) => {
  const body = ((await ctx.payload) ?? {}) as Record<string, string>;
  const user = await users.verify(body.email, body.password);
  if (!user) {
    const form: RapidFormError = {
      state: "error",
      message: "Check the highlighted fields.",
      fields: { password: "Wrong password." },
      values: { email: body.email ?? "" }, // never the password
    };
    return { content: { form, fragment: ctx.isSwap } }; // a swap gets the form alone, not the page around it
  }
  await session.start(ctx, user);
  // Without JS a 302 (Post/Redirect/Get); on a swap the runtime follows the redirect header.
  return { content: { form: { state: "clean" } }, redirect: "/" };
});
```

`Input({ type: "password" })` renders the password field with its eye button (`.js-only`, so it is hidden without JS).
The form's `id` is the swap target, and the route answers a swap with the form alone (`fragment`), so a refusal
re-renders just the form in place, with the values the server chose to keep. Pass the error's `fields[name]` to each
`FormField`, and spread what the `control` callback receives on the control: the id, `required`, and the error's
`aria-describedby` and `aria-invalid` come with it. `layout: false` because `AuthLayout` is a complete frame.

### Plain HTML

The clean form, and (second block) the same form as the server re-renders it after a failed attempt:

<!-- deno-fmt-ignore-start -->
<!-- recipe-html: signin -->

```html
<form class="form" data-action="/signin" data-target="#signin" data-swap="outer" id="signin" action="/signin" method="post">
  <div class="form-grid">
    <div class="form-field">
      <label class="form-field__label" for="email" id="email-label">
        Email
        <span class="form-field__required" aria-hidden="true">*</span>
      </label>
      <input type="email" class="input" id="email" name="email" required="" autocomplete="email" aria-labelledby="email-label">
    </div>
    <div class="form-field">
      <label class="form-field__label" for="password" id="password-label">
        Password
        <span class="form-field__required" aria-hidden="true">*</span>
      </label>
      <div class="password" data-password data-strength-level="0">
        <div class="password__field">
          <input type="password" class="input password__input" autocapitalize="none" spellcheck="false" id="password" name="password" required="" autocomplete="current-password" aria-labelledby="password-label">
          <button type="button" class="password__reveal js-only" data-password-reveal aria-controls="password" data-label-show="Show password" data-label-hide="Hide password">
            <span class="password__reveal-icon" data-icon-show>
              <svg width="16" height="16" …>…</svg>
            </span>
            <span class="password__reveal-icon" data-icon-hide hidden>
              <svg width="16" height="16" …>…</svg>
            </span>
            <span class="sr-only" data-password-reveal-label>Show password</span>
          </button>
        </div>
        <p class="password__caps js-only" data-password-caps role="status" hidden>Caps Lock is on</p>
      </div>
    </div>
    <label class="switch">
      <input type="checkbox" class="switch__input" role="switch" name="remember">
      <span class="switch__track">
        <span class="switch__thumb"></span>
      </span>
      <span class="switch__label">Keep me signed in</span>
    </label>
  </div>
  <div class="form-actions">
    <button type="submit" class="btn btn--block">Sign in</button>
  </div>
</form>
```

<!-- deno-fmt-ignore-end -->

<!-- deno-fmt-ignore-start -->
<!-- recipe-html: signinError -->

```html
<form class="form" data-action="/signin" data-target="#signin" data-swap="outer" id="signin" action="/signin" method="post">
  <div class="alert alert--danger" tabindex="-1" data-form-errors="" role="alert">
    <span class="alert__icon">
      <svg width="17" height="17" …>…</svg>
    </span>
    <div class="alert__body">
      <div class="alert__title">Check the highlighted fields.</div>
      <div class="alert__text">
        <ul class="alert__list form-errors__list">
          <li class="alert__field form-errors__item" data-field="password">
            <a class="form-errors__link" href="#password">
              <span class="alert__field-name form-errors__name">Password</span>
              <span class="form-errors__message">Wrong password.</span>
            </a>
          </li>
        </ul>
      </div>
    </div>
  </div>
  <div class="form-grid">
    <div class="form-field">
      <label class="form-field__label" for="email" id="email-label">
        Email
        <span class="form-field__required" aria-hidden="true">*</span>
      </label>
      <input type="email" class="input" id="email" name="email" value="ada@acme.com" required="" autocomplete="email" aria-labelledby="email-label">
    </div>
    <div class="form-field">
      <label class="form-field__label" for="password" id="password-label">
        Password
        <span class="form-field__required" aria-hidden="true">*</span>
      </label>
      <div class="password" data-password data-strength-level="0">
        <div class="password__field">
          <input type="password" class="input input--invalid password__input" autocapitalize="none" spellcheck="false" id="password" name="password" required="" autocomplete="current-password" aria-invalid="true" aria-describedby="password-error" aria-labelledby="password-label">
          <button type="button" class="password__reveal js-only" data-password-reveal aria-controls="password" data-label-show="Show password" data-label-hide="Hide password">
            <span class="password__reveal-icon" data-icon-show>
              <svg width="16" height="16" …>…</svg>
            </span>
            <span class="password__reveal-icon" data-icon-hide hidden>
              <svg width="16" height="16" …>…</svg>
            </span>
            <span class="sr-only" data-password-reveal-label>Show password</span>
          </button>
        </div>
        <p class="password__caps js-only" data-password-caps role="status" hidden>Caps Lock is on</p>
      </div>
      <p class="form-field__error" id="password-error" role="alert">Wrong password.</p>
    </div>
    <label class="switch">
      <input type="checkbox" class="switch__input" role="switch" name="remember">
      <span class="switch__track">
        <span class="switch__thumb"></span>
      </span>
      <span class="switch__label">Keep me signed in</span>
    </label>
  </div>
  <div class="form-actions">
    <button type="submit" class="btn btn--block">Sign in</button>
  </div>
</form>
```

<!-- deno-fmt-ignore-end -->

For the full page wrap it as `AuthLayout` renders: `<div class="layout layout--auth layout--auth-split">` holding a
`<section class="layout__auth-narrative">` and a `<main class="layout__auth-form" id="main-content">` whose
`.layout__auth-panel` contains the brand and the form (see [Layouts](./UI-Layouts.md)). Without rAPId the post is a
normal navigation.

---

## 3. Dashboard

Stat tiles that load lazily, a chart on the library's tokens, and an activity timeline.

### rAPId

```ts
import { Grid, GridCol } from "@tundralibs/ui/grid";
import { PageHeader } from "@tundralibs/ui/page-header";
import { Stat } from "@tundralibs/ui/stat";
import { Card } from "@tundralibs/ui/card";
import { APEXCHARTS, Chart } from "@tundralibs/ui/chart";
import { SkeletonTable } from "@tundralibs/ui/skeleton";
import { Timeline } from "@tundralibs/ui/timeline";

type Stats = { revenue: string; open: number; overdue: number };
const statsRow = (s: Stats) =>
  Grid({
    items: [
      GridCol({
        span: 4,
        content: Stat({ label: "Revenue (30d)", value: s.revenue, trend: { label: "+12.4%", direction: "up" } }),
      }),
      GridCol({ span: 4, content: Stat({ label: "Open invoices", value: String(s.open) }) }),
      GridCol({ span: 4, content: Stat({ label: "Overdue", value: String(s.overdue), tone: "danger" }) }),
    ],
  });
const StatsFragment = template<Stats>(statsRow, "StatsFragment");

const Dashboard = template<Record<never, never>>(
  () =>
    html`
      <div
        class="stack stack--lg">${PageHeader({
          title: "Dashboard",
          subtitle: "The last 30 days.",
        })}<div><div id="stats" data-load data-action="/fragments/stats">${SkeletonTable({
          rows: 1,
          columns: [["lg", "sm"], ["lg", "sm"], ["lg", "sm"]],
        })}</div>${Grid({
          items: [
            GridCol({
              span: 8,
              content: Card({
                title: "Revenue",
                body: Chart({
                  id: "revenue",
                  type: "area",
                  series: [{ name: "Revenue", data: [12, 19, 14, 22, 28, 25, 31] }],
                  categories: ["Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep"],
                }),
              }),
            }),
            GridCol({
              span: 4,
              content: Card({
                title: "Activity",
                body: Timeline({
                  items: [
                    { title: "INV-2048 paid", meta: "2 hours ago", status: "done" },
                    { title: "Reminder sent to Contoso", meta: "Yesterday", status: "done" },
                    { title: "Quarter close", meta: "30 Sep", status: "pending" },
                  ],
                }),
              }),
            }),
          ],
        })}</div></div>
    `,
  "Dashboard",
);

app.get("/", { template: Dashboard }, () => ({ content: {} }));
app.get("/fragments/stats", { template: StatsFragment }, async () => ({ content: await reports.last30Days() }));
```

Pass `APEXCHARTS` in `createCoreTemplate({ scripts: [APEXCHARTS] })` (pinned, with its integrity hash). The `data-load`
region fetches `/fragments/stats` on mount and swaps the reply in; the skeleton is what the page shows until then.
Charts follow the theme and the dark toggle automatically.

### Plain HTML

<!-- deno-fmt-ignore-start -->
<!-- recipe-html: dashboard -->

```html
<div class="stack stack--lg">
  <div class="page-header">
    <div class="page-header__heading">
      <h1 class="page-header__title">Dashboard</h1>
      <p class="page-header__subtitle">The last 30 days.</p>
    </div>
  </div>
  <div>
    <div id="stats" data-load data-action="/fragments/stats">
      <div class="skeleton-table" role="status" aria-busy="true">
        <span class="sr-only">Loading…</span>
        <div class="skeleton-table__head">
          <span class="skeleton skeleton--text skeleton--w-sm" aria-hidden="true"></span>
          <span class="skeleton skeleton--text skeleton--w-xs" aria-hidden="true"></span>
        </div>
        <div class="skeleton-table__row">
          <span class="skeleton skeleton--text skeleton--w-lg" aria-hidden="true"></span>
          <span class="skeleton skeleton--text skeleton--w-sm" aria-hidden="true"></span>
        </div>
      </div>
    </div>
    <div class="grid">
      <div class="col-8">
        <div class="card">
          <div class="card__content">
            <div class="card__header">
              <div class="card__heading">
                <h3 class="card__title">Revenue</h3>
              </div>
            </div>
            <div class="card__body">
              <div class="chart" id="revenue" data-label-legend-visible="{name} — visible. Press Enter or Space to toggle." data-label-legend-hidden="{name} — hidden. Press Enter or Space to toggle." aria-describedby="revenue-data" data-chart="{&quot;chart&quot;:{&quot;type&quot;:&quot;area&quot;,&quot;height&quot;:240,&quot;stacked&quot;:false,&quot;toolbar&quot;:{&quot;show&quot;:false},&quot;sparkline&quot;:{&quot;enabled&quot;:false}},&quot;series&quot;:[{&quot;name&quot;:&quot;Revenue&quot;,&quot;data&quot;:[12,19,14,22,28,25,31]}],&quot;xaxis&quot;:{&quot;categories&quot;:[&quot;Mar&quot;,&quot;Apr&quot;,&quot;May&quot;,&quot;Jun&quot;,&quot;Jul&quot;,&quot;Aug&quot;,&quot;Sep&quot;]}}" data-chart-type="area">
                <svg width="0" height="255" …>…</svg>
                <div class="chart__data" id="revenue-data">
                  <table>
                    <caption>Chart data</caption>
                    <thead>
                      <tr>
                        <td></td>
                        <th scope="col">Revenue</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <th scope="row">Mar</th>
                        <td>12</td>
                      </tr>
                      <tr>
                        <th scope="row">Apr</th>
                        <td>19</td>
                      </tr>
                      <tr>
                        <th scope="row">May</th>
                        <td>14</td>
                      </tr>
                      <tr>
                        <th scope="row">Jun</th>
                        <td>22</td>
                      </tr>
                      <tr>
                        <th scope="row">Jul</th>
                        <td>28</td>
                      </tr>
                      <tr>
                        <th scope="row">Aug</th>
                        <td>25</td>
                      </tr>
                      <tr>
                        <th scope="row">Sep</th>
                        <td>31</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div class="col-4">
        <div class="card">
          <div class="card__content">
            <div class="card__header">
              <div class="card__heading">
                <h3 class="card__title">Activity</h3>
              </div>
            </div>
            <div class="card__body">
              <ol class="timeline">
                <li class="timeline__item timeline__item--done">
                  <span class="timeline__rail">
                    <span class="timeline__marker">
                      <svg width="12" height="12" …>…</svg>
                    </span>
                    <span class="timeline__line"></span>
                  </span>
                  <span class="timeline__body">
                    <span class="timeline__title">
                      <span class="sr-only">Done:</span>
                      INV-2048 paid
                    </span>
                    <span class="timeline__meta">2 hours ago</span>
                  </span>
                </li>
                <li class="timeline__item timeline__item--done">
                  <span class="timeline__rail">
                    <span class="timeline__marker">
                      <svg width="12" height="12" …>…</svg>
                    </span>
                    <span class="timeline__line"></span>
                  </span>
                  <span class="timeline__body">
                    <span class="timeline__title">
                      <span class="sr-only">Done:</span>
                      Reminder sent to Contoso
                    </span>
                    <span class="timeline__meta">Yesterday</span>
                  </span>
                </li>
                <li class="timeline__item timeline__item--pending">
                  <span class="timeline__rail">
                    <span class="timeline__marker"></span>
                    <span class="timeline__line"></span>
                  </span>
                  <span class="timeline__body">
                    <span class="timeline__title">
                      <span class="sr-only">Upcoming:</span>
                      Quarter close
                    </span>
                    <span class="timeline__meta">30 Sep</span>
                  </span>
                </li>
              </ol>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</div>
```

<!-- deno-fmt-ignore-end -->

Without a runtime there is no lazy region: render the stats inline (as above). The chart needs the ApexCharts script tag
on the page (`ChartScript()` renders the pinned one); `ui.js` reads `data-chart` and draws it.

---

## 4. Invoices

The page most products have: a sortable, selectable table with bulk actions that post the selection, a per-row action
strip, a client-side filter, and pagination — all on one URL that back/forward and reloads understand.

### rAPId

```ts
import { DataTable, RowActions } from "@tundralibs/ui/data-table";
import { Pagination } from "@tundralibs/ui/pagination";
import { Badge } from "@tundralibs/ui/badge";
import { Empty } from "@tundralibs/ui/empty";

type Invoice = { id: string; client: string; status: string; total: string };
type Sort = { key: string; dir: "asc" | "desc" };
type InvoicesData = { rows: Invoice[]; sort: Sort; page: number; totalPages: number; fragment: boolean };

const invoicesTable = (d: Omit<InvoicesData, "fragment">, csrfToken?: string) =>
  DataTable<Invoice>({
    id: "invoices",
    title: "Invoices",
    selectable: true,
    csrfToken,
    sort: d.sort,
    buildSortHref: (key, dir) => `/invoices?sort=${key}&dir=${dir}`,
    bulkAction: `/invoices/bulk?sort=${d.sort.key}&dir=${d.sort.dir}`,
    columns: [
      { key: "id", label: "Invoice", pinned: true, mono: true, sortable: true },
      { key: "client", label: "Client", sortable: true },
      {
        key: "status",
        label: "Status",
        render: (r) =>
          Badge({
            label: r.status,
            tone: r.status === "Paid" ? "success" : r.status === "Overdue" ? "danger" : "info",
            dot: true,
          }),
      },
      { key: "total", label: "Total", numeric: true, sortable: true },
    ],
    rows: d.rows,
    rowKey: (r) => r.id,
    bulkActions: html`${
      Button({ label: "Send reminders", size: "sm", type: "submit", attrs: { name: "op", value: "remind" } })
    }${
      Button({
        label: "Archive",
        size: "sm",
        variant: "danger",
        type: "submit",
        attrs: { name: "op", value: "archive" },
      })
    }${Button({ label: "Clear", size: "sm", attrs: { "data-bulk-clear": "" } })}`,
    rowActions: (r) =>
      RowActions({
        id: `inv-${r.id}`,
        ariaLabel: `Actions for ${r.id}`,
        csrfToken,
        items: [
          { label: "View", href: `/invoices/${r.id}` },
          { label: "Duplicate", post: `/invoices/${r.id}/duplicate`, target: "#invoices" },
          {
            label: "Archive",
            danger: true,
            post: `/invoices/${r.id}/archive`,
            target: "#invoices",
            confirm: `${r.id} leaves the list. You can restore it from the archive.`,
            confirmTitle: "Archive this invoice?",
          },
        ],
      }),
    toolbar: Input({
      type: "search",
      size: "sm",
      placeholder: "Filter this page",
      ariaLabel: "Filter invoices",
      attrs: { "data-table-search": "" },
    }),
    footer: Pagination({
      page: d.page,
      totalPages: d.totalPages,
      buildHref: (p) => `/invoices?page=${p}&sort=${d.sort.key}&dir=${d.sort.dir}`,
      target: "#invoices",
    }),
    empty: Empty({ variant: "inline", title: "No invoices yet", icon: "invoice" }),
    attrs: { "data-filter-scope": "" },
  });

const InvoicesPage = template<InvoicesData>(
  (d, view) =>
    d.fragment ? invoicesTable(d, view.csrfToken) : html`<div class="stack stack--lg">${
      PageHeader({
        title: "Invoices",
        actions: Button({ label: "New invoice", href: "/invoices/new" }),
      })
    }${invoicesTable(d, view.csrfToken)}</div>`,
  "InvoicesPage",
);

const query = (url: string) => {
  const q = new URL(url).searchParams;
  return {
    sort: { key: q.get("sort") ?? "id", dir: q.get("dir") === "asc" ? "asc" as const : "desc" as const },
    page: Math.max(1, Number(q.get("page") ?? 1)),
  };
};

app.get("/invoices", { template: InvoicesPage }, async (ctx) => {
  const { sort, page } = query(ctx.url);
  const { rows, totalPages } = await invoices.list({ sort, page });
  // A swap gets just the table; a navigation, a reload or a deep link gets the page.
  return { content: { rows, sort, page, totalPages, fragment: ctx.isSwap } };
});

app.post("/invoices/bulk", { template: { render: InvoicesPage, prefer: "html" } }, async (ctx) => {
  const body = ((await ctx.payload) ?? {}) as Record<string, string | string[]>;
  const ids = ([] as string[]).concat(body.selected ?? []);
  if (body.op === "archive") await invoices.archive(ids);
  if (body.op === "remind") await invoices.remind(ids);
  const { sort, page } = query(ctx.url);
  const { rows, totalPages } = await invoices.list({ sort, page });
  if (!ctx.isSwap) {
    return {
      content: { rows, sort, page, totalPages, fragment: false },
      redirect: `/invoices${new URL(ctx.url).search}`,
    };
  }
  return { content: { rows, sort, page, totalPages, fragment: true } };
});
```

What you get without writing any client code: sort and page links swap only the table and push history (back and forward
re-fetch the right state, a reload of the pushed URL renders the whole page); ticking rows shows the bulk bar over the
header row; each bulk button posts `op` plus one `selected` per checked row through the table's own form, and the reply
replaces the table; a selection survives a sort; the search box filters the rows on the page; a row's kebab opens its
action strip inside the row. The table wears a busy veil while any of it is in flight.

### Plain HTML

Sort and page links are ordinary links your server answers with the whole page; the bulk form is an ordinary post.
Selection, the bulk bar, the row strip and the filter still work from `ui.js`:

<!-- deno-fmt-ignore-start -->
<!-- recipe-html: invoices -->

```html
<div class="data-table data-table--selectable" data-filter-scope="" id="invoices">
  <div class="data-table__toolbar">
    <span class="data-table__title" id="invoices-title">Invoices</span>
    <span class="input-clear" data-input-clear>
      <input type="search" class="input input--sm" data-table-search="" placeholder="Filter this page" aria-label="Filter invoices">
      <button type="button" class="input-clear__button js-only" aria-label="Clear" data-input-clear-button="" hidden="">
        <svg width="14" height="14" …>…</svg>
      </button>
    </span>
  </div>
  <template data-table-error-template>
    <div class="data-table__error" role="alert" data-table-error>
      <span class="data-table__error-text">Could not update the table. Try again.</span>
      <button type="button" class="btn btn--sm data-table__retry" data-table-retry>Try again</button>
    </div>
  </template>
  <div class="data-table__scroll">
    <form class="data-table__form" id="invoices-bulk" method="post" action="/invoices/bulk?sort=id&amp;dir=desc" data-action="/invoices/bulk?sort=id&amp;dir=desc" data-target="#invoices" data-swap="outer">
      <div class="data-table__bulk" hidden data-bulk-bar>
        <span class="data-table__bulk-count" data-bulk-count>0 rows selected</span>
        <span class="data-table__bulk-sep"></span>
        <button type="submit" class="btn btn--sm" name="op" value="remind">Send reminders</button>
        <button type="submit" class="btn btn--danger btn--sm" name="op" value="archive">Archive</button>
        <button type="button" class="btn btn--sm" data-bulk-clear="">Clear</button>
      </div>
    </form>
    <table class="data-table__table" aria-labelledby="invoices-title">
      <thead>
        <tr>
          <th class="data-table__select" scope="col">
            <label class="data-table__select-hit">
              <input type="checkbox" id="invoices-select-all" aria-label="Select all rows" data-select-all>
              <span class="data-table__select-all-text" aria-hidden="true">Select all rows</span>
            </label>
          </th>
          <th class="data-table__cell--pinned" scope="col" aria-sort="descending">
            <a class="data-table__sort" id="invoices-sort-id" href="/invoices?sort=id&amp;dir=asc" data-action="/invoices?sort=id&amp;dir=asc" data-target="#invoices" data-swap="outer" data-push>
              <span class="data-table__sort-name">Invoice</span>
              <svg width="11" height="11" …>…</svg>
            </a>
          </th>
          <th class="" scope="col">
            <a class="data-table__sort" id="invoices-sort-client" href="/invoices?sort=client&amp;dir=asc" data-action="/invoices?sort=client&amp;dir=asc" data-target="#invoices" data-swap="outer" data-push>
              <span class="data-table__sort-name">Client</span>
              <svg width="11" height="11" …>…</svg>
            </a>
          </th>
          <th class="" scope="col">Status</th>
          <th class="data-table__num" scope="col">
            <a class="data-table__sort" id="invoices-sort-total" href="/invoices?sort=total&amp;dir=asc" data-action="/invoices?sort=total&amp;dir=asc" data-target="#invoices" data-swap="outer" data-push>
              <span class="data-table__sort-name">Total</span>
              <svg width="11" height="11" …>…</svg>
            </a>
          </th>
          <th class="data-table__actions" scope="col">
            <span class="sr-only">Actions</span>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr class="data-table__row" data-row-key="INV-2048">
          <td class="data-table__select">
            <label class="data-table__select-hit">
              <input type="checkbox" name="selected" aria-label="Select row INV-2048" form="invoices-bulk" data-select-row value="INV-2048">
            </label>
          </td>
          <td class="data-table__cell--pinned data-table__mono">INV-2048</td>
          <td class="">Northwind Traders</td>
          <td class="">
            <span class="badge badge--success">
              <span class="badge__dot" aria-hidden="true"></span>
              Paid
            </span>
          </td>
          <td class="data-table__num">$12,400.00</td>
          <td class="data-table__actions">
            <button type="button" class="btn btn--ghost btn--sm btn--icon" data-row-actions="#inv-INV-2048-strip" aria-expanded="false" aria-controls="inv-INV-2048-strip">
              <svg width="16" height="16" …>…</svg>
              <span class="sr-only">Actions for INV-2048</span>
            </button>
            <div class="data-table__row-actions" id="inv-INV-2048-strip" role="group" aria-label="Actions for INV-2048" hidden>
              <div class="data-table__row-actions-view">
                <div class="data-table__row-actions-items">
                  <a class="btn btn--sm" href="/invoices/INV-2048">View</a>
                  <form class="data-table__row-action-form" method="post" action="/invoices/INV-2048/duplicate" data-action="/invoices/INV-2048/duplicate" data-target="#invoices" data-swap="outer">
                    <button type="submit" class="btn btn--sm">Duplicate</button>
                  </form>
                  <span class="data-table__row-actions-sep"></span>
                  <form class="data-table__row-action-form" method="post" action="/invoices/INV-2048/archive" data-action="/invoices/INV-2048/archive" data-target="#invoices" data-swap="outer">
                    <button type="submit" class="btn btn--sm btn--danger" data-confirm="INV-2048 leaves the list. You can restore it from the archive." data-confirm-title="Archive this invoice?">Archive</button>
                  </form>
                </div>
                <span class="data-table__row-actions-more" data-row-actions-more="start" aria-hidden="true">
                  <svg width="14" height="14" …>…</svg>
                </span>
                <span class="data-table__row-actions-more" data-row-actions-more="end" aria-hidden="true">
                  <svg width="14" height="14" …>…</svg>
                </span>
              </div>
              <span class="data-table__row-actions-sep"></span>
              <button type="button" class="btn btn--ghost btn--sm btn--icon" data-row-actions-close aria-label="Close actions">
                <svg width="14" height="14" …>…</svg>
              </button>
            </div>
          </td>
        </tr>
        <tr class="data-table__row" data-row-key="INV-2047">
          <td class="data-table__select">
            <label class="data-table__select-hit">
              <input type="checkbox" name="selected" aria-label="Select row INV-2047" form="invoices-bulk" data-select-row value="INV-2047">
            </label>
          </td>
          <td class="data-table__cell--pinned data-table__mono">INV-2047</td>
          <td class="">Contoso Ltd</td>
          <td class="">
            <span class="badge badge--info">
              <span class="badge__dot" aria-hidden="true"></span>
              Open
            </span>
          </td>
          <td class="data-table__num">$3,120.00</td>
          <td class="data-table__actions">
            <button type="button" class="btn btn--ghost btn--sm btn--icon" data-row-actions="#inv-INV-2047-strip" aria-expanded="false" aria-controls="inv-INV-2047-strip">
              <svg width="16" height="16" …>…</svg>
              <span class="sr-only">Actions for INV-2047</span>
            </button>
            <div class="data-table__row-actions" id="inv-INV-2047-strip" role="group" aria-label="Actions for INV-2047" hidden>
              <div class="data-table__row-actions-view">
                <div class="data-table__row-actions-items">
                  <a class="btn btn--sm" href="/invoices/INV-2047">View</a>
                  <form class="data-table__row-action-form" method="post" action="/invoices/INV-2047/duplicate" data-action="/invoices/INV-2047/duplicate" data-target="#invoices" data-swap="outer">
                    <button type="submit" class="btn btn--sm">Duplicate</button>
                  </form>
                  <span class="data-table__row-actions-sep"></span>
                  <form class="data-table__row-action-form" method="post" action="/invoices/INV-2047/archive" data-action="/invoices/INV-2047/archive" data-target="#invoices" data-swap="outer">
                    <button type="submit" class="btn btn--sm btn--danger" data-confirm="INV-2047 leaves the list. You can restore it from the archive." data-confirm-title="Archive this invoice?">Archive</button>
                  </form>
                </div>
                <span class="data-table__row-actions-more" data-row-actions-more="start" aria-hidden="true">
                  <svg width="14" height="14" …>…</svg>
                </span>
                <span class="data-table__row-actions-more" data-row-actions-more="end" aria-hidden="true">
                  <svg width="14" height="14" …>…</svg>
                </span>
              </div>
              <span class="data-table__row-actions-sep"></span>
              <button type="button" class="btn btn--ghost btn--sm btn--icon" data-row-actions-close aria-label="Close actions">
                <svg width="14" height="14" …>…</svg>
              </button>
            </div>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
  <div class="data-table__footer">
    <nav aria-label="Pagination">
      <ul class="pagination">
        <li class="pagination__item pagination__item--nav">
          <span class="pagination__link pagination__link--disabled" role="link" aria-disabled="true">
            <svg width="16" height="16" …>…</svg>
            <span class="sr-only">Previous page</span>
          </span>
        </li>
        <li class="pagination__item pagination__item--page pagination__item--current">
          <a href="/invoices?page=1&amp;sort=id&amp;dir=desc" class="pagination__link" id="invoices-pagination-page-1" aria-current="page" aria-label="Page 1" data-action="/invoices?page=1&amp;sort=id&amp;dir=desc" data-target="#invoices" data-swap="outer" data-push="">1</a>
        </li>
        <li class="pagination__item pagination__item--page">
          <a href="/invoices?page=2&amp;sort=id&amp;dir=desc" class="pagination__link" id="invoices-pagination-page-2" aria-label="Page 2" data-action="/invoices?page=2&amp;sort=id&amp;dir=desc" data-target="#invoices" data-swap="outer" data-push="">2</a>
        </li>
        <li class="pagination__item pagination__item--ellipsis">
          <span class="pagination__ellipsis" aria-hidden="true">&hellip;</span>
        </li>
        <li class="pagination__item pagination__item--page">
          <a href="/invoices?page=4&amp;sort=id&amp;dir=desc" class="pagination__link" id="invoices-pagination-page-4" aria-label="Page 4" data-action="/invoices?page=4&amp;sort=id&amp;dir=desc" data-target="#invoices" data-swap="outer" data-push="">4</a>
        </li>
        <li class="pagination__status">Page 1 of 4</li>
        <li class="pagination__item pagination__item--nav">
          <a href="/invoices?page=2&amp;sort=id&amp;dir=desc" class="pagination__link" id="invoices-pagination-next" rel="next" data-action="/invoices?page=2&amp;sort=id&amp;dir=desc" data-target="#invoices" data-swap="outer" data-push="">
            <svg width="16" height="16" …>…</svg>
            <span class="sr-only">Next page</span>
          </a>
        </li>
      </ul>
    </nav>
  </div>
</div>
```

<!-- deno-fmt-ignore-end -->

The bulk form holds only its bar: each row checkbox joins it through `form="invoices-bulk"`, so the rows sit in no form
and a row's Duplicate and Archive are small POST forms of their own (HTML has no form inside a form, and a state change
must never be a GET link). `data-confirm` asks in the page's `ConfirmModal`, or in the browser's own dialog on a page
that has none.

---

## 5. Attachments with upload progress

A dropzone inside a form. The upload is a real multipart post; while it streams, each picked file shows a row with a
progress bar; when the server answers, its own rows replace them.

### rAPId

```ts
import { Dropzone, type DropzoneFile } from "@tundralibs/ui/dropzone";

const attachments = (files: DropzoneFile[]) =>
  Dropzone({
    id: "attachments",
    name: "files",
    multiple: true,
    accept: ".pdf,.png",
    hint: "PDF or PNG, up to 10 MB",
    files,
  });

const uploadForm = (files: DropzoneFile[], csrfToken?: string) =>
  Form({
    id: "attach",
    action: "/invoices/INV-2048/attachments",
    csrfToken,
    attrs: {
      enctype: "multipart/form-data",
      "data-action": "/invoices/INV-2048/attachments",
      "data-target": "#attachments",
      "data-swap": "outer",
    },
    content: html`${attachments(files)}${FormActions({ content: Button({ label: "Upload", type: "submit" }) })}`,
  });

const AttachmentsFragment = template<{ files: DropzoneFile[] }>((d) => attachments(d.files), "AttachmentsFragment");

const app = await Application.initialize({
  name: "acme",
  uploads: { allowedExtensions: [".pdf", ".png"] }, // rAPId refuses every upload until you declare these
  ui: {/* … */},
});

app.post("/invoices/:id:/attachments", { template: AttachmentsFragment }, async (ctx) => {
  const body = ((await ctx.payload) ?? {}) as Record<string, unknown>;
  const picked = ([] as { name: string; path: string; size: number }[]).concat((body.files as never) ?? []);
  const stored = await attachmentsStore.add(ctx.params.id, picked); // move the temp files somewhere permanent
  return {
    content: {
      files: stored.map((f: { id: string; name: string; sizeLabel: string }) => ({
        name: f.name,
        kind: f.name.split(".").pop(),
        size: f.sizeLabel,
        removeHref: `/invoices/${ctx.params.id}/attachments/${f.id}/delete`,
      })),
    },
  };
});
```

On submit, `ui.js` renders a pending row per picked file (indeterminate bar). rAPId streams the body over
`XMLHttpRequest` and emits `rapid:progress` on the target as bytes leave; the bars fill. The rows stay pending until the
reply lands, because 100% uploaded is not yet stored. The reply is the dropzone with your rows — a file input is never
echoed back, so `files` always comes from your own store — and each row's remove button is a submit button that posts to
its own route and swaps the dropzone again (a button, not a form: the dropzone is already inside the upload form).
`rapid:error` marks the pending rows "Upload failed".

### Plain HTML

<!-- deno-fmt-ignore-start -->
<!-- recipe-html: upload -->

```html
<form class="form" enctype="multipart/form-data" data-action="/invoices/INV-2048/attachments" data-target="#attachments" data-swap="outer" id="attach" action="/invoices/INV-2048/attachments" method="post">
  <div class="dropzone" id="attachments" data-dropzone data-label-remove="Remove {name}" data-label-uploading="Uploading {name}" data-label-failed="Upload failed" data-label-size-bytes="{n} B" data-label-size-kb="{n} KB" data-label-size-mb="{n} MB">
    <div class="dropzone__area">
      <input class="dropzone__input" id="attachments-input" type="file" name="files" aria-labelledby="attachments-prompt" data-field-control="" accept=".pdf,.png" multiple="" aria-describedby="attachments-hint" data-msg-accept="{name} is not an accepted file type.">
      <span class="dropzone__icon">
        <svg width="19" height="19" …>…</svg>
      </span>
      <span class="dropzone__label" id="attachments-prompt">
        Drop files, or
        <span class="dropzone__browse">browse</span>
      </span>
      <span class="dropzone__hint" id="attachments-hint">PDF or PNG, up to 10 MB</span>
    </div>
    <div class="dropzone__files">
      <div class="dropzone__file dropzone__file--done">
        <span class="dropzone__file-icon">
          <svg width="15" height="15" …>…</svg>
        </span>
        <span class="dropzone__file-body">
          <span class="dropzone__file-row">
            <span class="dropzone__file-name">contract.pdf</span>
            <span class="dropzone__file-size">2.4 MB</span>
          </span>
        </span>
        <button type="submit" class="dropzone__remove" aria-label="Remove contract.pdf" data-action="/invoices/INV-2048/attachments/contract.pdf/delete" data-method="post" data-target="#attachments" data-swap="outer" formaction="/invoices/INV-2048/attachments/contract.pdf/delete" formmethod="post" formenctype="application/x-www-form-urlencoded" formnovalidate="">
          <svg width="15" height="15" …>…</svg>
        </button>
      </div>
    </div>
    <template data-dropzone-row>
      <div class="dropzone__file dropzone__file--pending">
        <span class="dropzone__file-icon"></span>
        <span class="dropzone__file-body">
          <span class="dropzone__file-row">
            <span class="dropzone__file-name"></span>
            <span class="dropzone__file-size"></span>
          </span>
          <progress class="dropzone__bar" max="100"></progress>
        </span>
        <button type="button" class="dropzone__remove" aria-label="Remove " data-dropzone-remove>
          <svg width="15" height="15" …>…</svg>
        </button>
      </div>
    </template>
  </div>
  <div class="form-actions">
    <button type="submit" class="btn">Upload</button>
  </div>
</form>
```

<!-- deno-fmt-ignore-end -->

The native file input covers the drop area, so click, keyboard and drag-and-drop all work without a script; the
drag-over highlight comes from `ui.js`. The `enctype` is for a post without JavaScript (rAPId's runtime posts `FormData`
either way). Progress needs the runtime; a plain post shows the browser's own progress.

---

## 6. Search: a server-filtered combobox and a command palette

### rAPId

```ts
import { Combobox, ComboboxList } from "@tundralibs/ui/combobox";
import { Command, CommandList } from "@tundralibs/ui/command";

const reviewer = Combobox({
  id: "reviewer",
  name: "reviewer",
  label: "Reviewer",
  placeholder: "Type a name…",
  action: "/fragments/reviewers",
  options: [{ value: "ada", label: "Ada Lovelace", meta: "Finance" }, {
    value: "grace",
    label: "Grace Hopper",
    meta: "Ops",
  }],
});
const ReviewersFragment = template<{ q: string; options: { value: string; label: string; meta?: string }[] }>(
  (d) => ComboboxList({ id: "reviewer", query: d.q, options: d.options }),
  "ReviewersFragment",
);

const palette = Command({
  id: "palette",
  action: "/fragments/commands",
  labels: { placeholder: "Jump to…" },
  items: [
    { label: "New invoice", group: "Actions", icon: "plus", shortcut: "N" },
    { label: "Contoso Ltd", group: "Clients", mark: "CL", href: "/clients/contoso" },
  ],
});
const CommandsFragment = template<{ q: string; items: { label: string; href?: string; group?: string }[] }>(
  (d) => CommandList({ id: "palette", query: d.q, items: d.items }),
  "CommandsFragment",
);

const openPalette = Button({
  label: "Search",
  size: "sm",
  variant: "outline",
  attrs: { "data-command-open": "#palette" },
});

app.get("/fragments/reviewers", { template: ReviewersFragment }, async (ctx) => {
  const q = new URL(ctx.url).searchParams.get("q") ?? "";
  return { content: { q, options: await people.search(q) } };
});
app.get("/fragments/commands", { template: CommandsFragment }, async (ctx) => {
  const q = new URL(ctx.url).searchParams.get("q") ?? "";
  return { content: { q, items: await search.everything(q) } };
});
```

Each keystroke (debounced) fetches `action?q=…` and swaps the reply into the list; the input keeps focus, arrow keys and
Enter pick, the hidden input carries the picked value under `name`. `⌘K` (or the button) opens the palette; Escape
closes it and returns focus.

### Plain HTML

Leave `action` out (`data-combobox-action` / `data-command-action` below) and the same markup filters the rendered
options on the client; for a few hundred options that is all you need:

<!-- deno-fmt-ignore-start -->
<!-- recipe-html: search -->

```html
<div class="combobox" data-combobox>
  <label class="form-field__label" id="reviewer-label" for="reviewer">Reviewer</label>
  <div class="combobox__anchor">
    <div class="combobox__field">
      <input type="hidden" name="reviewer" value="" data-combobox-value>
      <input class="combobox__input" id="reviewer" type="text" role="combobox" autocomplete="off" value="" placeholder="Type a name…" aria-expanded="false" aria-controls="reviewer-list" aria-autocomplete="list" data-combobox-action="/fragments/reviewers" data-combobox-target="#reviewer-list">
      <span class="combobox__caret">
        <svg width="15" height="15" …>…</svg>
      </span>
    </div>
    <div class="combobox__list" id="reviewer-list" role="listbox" aria-labelledby="reviewer-label" hidden>
      <div class="combobox__option" role="option" id="reviewer-opt-0" aria-selected="false" data-value="ada">
        <span class="combobox__option-label">Ada Lovelace</span>
        <span class="combobox__option-meta">Finance</span>
        <span class="combobox__check" aria-hidden="true"></span>
      </div>
      <div class="combobox__option" role="option" id="reviewer-opt-1" aria-selected="false" data-value="grace">
        <span class="combobox__option-label">Grace Hopper</span>
        <span class="combobox__option-meta">Ops</span>
        <span class="combobox__check" aria-hidden="true"></span>
      </div>
      <div class="combobox__hints">
        <span>&uarr;&darr; navigate</span>
        <span>&crarr; select</span>
        <span class="combobox__count">2 matches</span>
      </div>
    </div>
  </div>
</div>
<button type="button" class="btn btn--outline btn--sm" data-command-open="#palette">
  <svg width="14" height="14" …>…</svg>
  Search
</button>
<div class="command" id="palette" data-command="" data-label-results-one="{n} result" data-label-results-other="{n} results" hidden="">
  <div class="command__sheet" role="dialog" aria-modal="true" aria-label="Command palette">
    <div class="command__search">
      <span class="command__search-icon">
        <svg width="17" height="17" …>…</svg>
      </span>
      <input class="command__input" type="text" role="combobox" autocomplete="off" aria-label="Run a command" aria-controls="palette-list" aria-expanded="true" value="" placeholder="Jump to…" data-command-action="/fragments/commands" data-command-target="#palette-list">
      <button type="button" class="command__esc" data-command-dismiss aria-label="Close">
        <span class="command__esc-key" aria-hidden="true">
          <span class="kbd shortcut-keys kbd--sm">
            <kbd class="kbd__key">esc</kbd>
          </span>
        </span>
        <span class="command__esc-icon" aria-hidden="true">
          <svg width="16" height="16" …>…</svg>
        </span>
      </button>
    </div>
    <span hidden data-shortcut="mod+K" data-shortcut-label="Open the command palette"></span>
    <div class="command__list" id="palette-list" role="listbox">
      <div class="command__group" role="presentation">Actions</div>
      <button class="command__item" id="palette-item-0" role="option" tabindex="-1" type="button" data-shortcut="N" data-shortcut-group="Actions" data-shortcut-label="New invoice" data-shortcut-activate="hidden" aria-keyshortcuts="N">
        <span class="command__item-icon">
          <svg width="16" height="16" …>…</svg>
        </span>
        <span class="command__item-label">New invoice</span>
        <span class="command__shortcut">
          <span class="kbd shortcut-keys kbd--sm">
            <kbd class="kbd__key">N</kbd>
          </span>
        </span>
      </button>
      <div class="command__group" role="presentation">Clients</div>
      <a class="command__item" id="palette-item-1" role="option" tabindex="-1" href="/clients/contoso">
        <span class="command__item-mark">CL</span>
        <span class="command__item-label">Contoso Ltd</span>
      </a>
      <div class="command__empty" role="option" aria-disabled="true" hidden="">No matches.</div>
    </div>
    <div class="command__footer">
      <span class="command__hint">&uarr;&darr; move</span>
      <span class="command__hint">&crarr; run</span>
      <span class="command__count" role="status" aria-live="polite" aria-atomic="true">2 results</span>
    </div>
  </div>
</div>
```

<!-- deno-fmt-ignore-end -->

---

## 7. Notifications

A server-sent toast after an action, and a live feed without opening a socket of your own.

### rAPId

```ts
import { Toast } from "@tundralibs/ui/toast";

const ReminderToast = template<{ client: string }>(
  (d) => Toast({ tone: "success", body: `Reminder sent to ${d.client}`, dismissible: true, autoDismissMs: 6000 }),
  "ReminderToast",
);

const remindButton = (id: string) =>
  Button({
    label: "Send reminder",
    size: "sm",
    attrs: {
      "data-action": `/invoices/${id}/remind`,
      "data-method": "post",
      "data-target": "#toast-region",
      "data-swap": "append",
    },
  });

app.post("/invoices/:id:/remind", { template: ReminderToast }, async (ctx) => {
  const invoice = await invoices.remind(ctx.params.id);
  return { content: { client: invoice.client } };
});
```

`createCoreTemplate()` puts `#toast-region` on every page; the button appends the reply there and `ui.js` dismisses it
after six seconds. For live updates (`ui: { live: true }`, `createCoreTemplate({ live: true })`) listen for `rapid:push`
and drop a toast in — the runtime owns the one socket:

```ts
// in your own deferred script
declare global {
  interface Window {
    rapid: { swap(url: string, target: string, opts?: { swap?: string }): Promise<unknown> };
  }
}
document.addEventListener("rapid:push", (e) => {
  const { channel, data } = (e as CustomEvent).detail;
  if (channel === "invoices") {
    window.rapid.swap(`/fragments/toast?event=${data.id}`, "#toast-region", { swap: "append" });
  }
});
```

### Plain HTML

Keep toasts in a `<template>` and play them with a button that carries `data-toast-open`. The page needs the region they
land in, `<div class="toast-region" id="toast-region"></div>` (`ToastRegion()` renders the full one):

<!-- deno-fmt-ignore-start -->
<!-- recipe-html: toast -->

```html
<template id="reminder-toast">
  <div class="toast toast--success" data-dismissible="" data-toast-autodismiss="6000">
    <span class="toast__icon">
      <svg width="13" height="13" …>…</svg>
    </span>
    <div class="toast__body">Reminder sent to Contoso Ltd</div>
    <button type="button" class="toast__close" data-dismiss aria-label="Dismiss">
      <svg width="16" height="16" …>…</svg>
    </button>
  </div>
</template>

<button type="button" class="btn btn--sm" data-toast-open="#reminder-toast">Send reminder</button>
```

<!-- deno-fmt-ignore-end -->

`ui.js` clones the template into the region, dismisses on the close button or after `data-toast-autodismiss`
milliseconds, and stacks several. Server-rendered pages can also just include the toast markup in the region on the next
render.

---

## 8. An international contact form

Four fields that each know something about the world: an email restricted to the company's domains, a phone with its
country code and flag, a website with the scheme fixed, and a market picker with flags in the list. Each composite field
posts **two plain fields**, and the handler joins them.

### Flags first

The library ships no flag artwork, on purpose: flags are multicolour detail next to an icon set of single-colour
primitives, a full set weighs more than the whole bundle, emoji flags render as two letters on Windows, and flags change
and some are disputed. `CountryCode.flag` and `SelectOption.lead` take any `Html`, so bring the set you want with the
same one-line helper the icon docs use:

```ts
import { raw } from "@tundralibs/rapid/ui";
import flagSvg from "some-flag-set"; // any package that gives you SVG strings

/** Constant markup, never user data — that is what makes `raw()` safe here. */
const flag = (code: string) => raw(flagSvg[code]);

const countries = [
  { code: "+49", label: "DE", flag: flag("de") },
  { code: "+33", label: "FR", flag: flag("fr") },
];
```

The repository's demos draw five flags by hand in `examples/shared/flags.ts` through exactly that helper, so the
examples need no dependency.

### rAPId

```ts
import { Alert } from "@tundralibs/ui/alert";
import { Input } from "@tundralibs/ui/input";
import { Select } from "@tundralibs/ui/select";
import { emailFrom, telFrom, urlFrom } from "@tundralibs/ui/shared/compose";

type Contact = { email: string; phone: string; website: string; market: string };

const contactForm = (received?: Contact, csrfToken?: string) =>
  Form({
    id: "contact",
    action: "/contact",
    validate: true, // inline messages
    guard: true, // warn before leaving with unsaved edits
    csrfToken,
    attrs: { "data-action": "/contact", "data-target": "#contact", "data-swap": "outer" },
    content: html`${
      received
        ? Alert({
          id: "contact-received",
          tone: "success",
          title: "Received",
          body: html`<code>${received.email}</code> · <code>${received.phone}</code>`,
        })
        : ""
    }${
      FormGrid({
        fields: [
          FormField({
            id: "c-email",
            label: "Work email",
            required: true,
            help: "Company addresses only.",
            span: 6,
            control: (a) =>
              Input({
                ...a,
                name: "email",
                type: "email",
                domains: ["acme.com", "acme.io"],
                requiredMessage: "Enter the part before the @.",
                messages: { pattern: "Just the part before the @." },
              }),
          }),
          FormField({
            id: "c-phone",
            label: "Phone",
            span: 6,
            control: (a) => Input({ ...a, name: "phone", type: "tel", countries }),
          }),
          FormField({
            id: "c-website",
            label: "Website",
            span: 6,
            control: (a) => Input({ ...a, name: "website", type: "url", scheme: "https://" }),
          }),
          FormField({
            id: "c-market",
            label: "Primary market",
            span: 6,
            control: (a) =>
              Select({
                ...a,
                name: "market",
                value: "de",
                options: [{ value: "fr", label: "France", lead: flag("fr") }, {
                  value: "de",
                  label: "Germany",
                  lead: flag("de"),
                }],
              }),
          }),
        ],
      })
    }${FormActions({ content: Button({ label: "Send", type: "submit" }) })}`,
  });

const ContactPage = template<{ received?: Contact }>(
  (d, view) => contactForm(d.received, view.csrfToken),
  "ContactPage",
);

app.get("/contact", { template: ContactPage }, () => ({ content: {} }));
app.post("/contact", { template: { render: ContactPage, prefer: "html" } }, async (ctx) => {
  const body = ((await ctx.payload) ?? {}) as Record<string, unknown>;
  const received: Contact = {
    email: emailFrom(body, "email") ?? "", // "grace" + "acme.io" → "grace@acme.io"
    phone: telFrom(body, "phone") ?? "", // "+49" + "30 901820" → "+49 30 901820"
    website: urlFrom(body, "website") ?? "", // "https://" + "acme.com" → "https://acme.com"
    market: String(body.market ?? ""),
  };
  await leads.record(received);
  if (!ctx.isSwap) return { content: { received }, redirect: "/contact/thanks" };
  return { content: { received } };
});
```

The parts are named after the field: `email` and `email-domain`, `phone-country` and `phone`, `website-scheme` and
`website`. Each `*From` helper passes a value through untouched when it already carries the other half, so the same
handler accepts a plain `Input` posting one whole value.

### Plain HTML

The same markup, served by anything. The email field:

<!-- deno-fmt-ignore-start -->
<!-- recipe-html: contact-email -->

```html
<div class="input-group input-group--email" data-email-domains>
  <input type="text" class="input input-group__control" data-msg-required="Enter the part before the @." data-msg-pattern="Just the part before the @." autocapitalize="none" spellcheck="false" inputmode="email" data-email-local="" data-label-email-domain-refused="Use an address at one of these domains: {list}." id="c-email" name="email" required="" pattern="[^@\s]+(@[^@\s]+)?" autocomplete="off" aria-describedby="c-email-help" aria-labelledby="c-email-label">
  <span class="input-group__addon input-group__at" aria-hidden="true">@</span>
  <span class="input-group__addon">
    <div class="select" data-select data-validate-group>
      <select class="select__native" aria-label="Email domain" id="c-email-domain-native" name="email-domain" data-validate-proxy="#c-email-domain">
        <option value="acme.com" selected>acme.com</option>
        <option value="acme.io">acme.io</option>
      </select>
      <div class="combobox select__ui" data-combobox data-select-ui>
        <div class="combobox__anchor">
          <div class="combobox__field">
            <input type="hidden" value="acme.com" data-combobox-value>
            <button type="button" class="combobox__input select__button" id="c-email-domain" role="combobox" aria-haspopup="listbox" aria-expanded="false" aria-controls="c-email-domain-listbox" aria-label="Email domain">
              <span class="select__text" data-select-text>acme.com</span>
            </button>
            <span class="combobox__caret">
              <svg width="15" height="15" …>…</svg>
            </span>
          </div>
          <div class="combobox__list combobox__list--popup" id="c-email-domain-list" hidden>
            <div class="combobox__search">
              <svg width="14" height="14" …>…</svg>
              <input type="search" class="combobox__search-input" id="c-email-domain-search" form="c-email-domain-search-scope" placeholder="Search…" aria-label="Search options" aria-controls="c-email-domain-listbox" autocomplete="off" spellcheck="false" data-combobox-search data-validate-skip>
            </div>
            <div class="combobox__options" id="c-email-domain-listbox" role="listbox">
              <div class="combobox__option" role="option" id="c-email-domain-opt-0" aria-selected="true" data-value="acme.com">
                <span class="combobox__option-label">acme.com</span>
                <span class="combobox__check" aria-hidden="true"></span>
              </div>
              <div class="combobox__option" role="option" id="c-email-domain-opt-1" aria-selected="false" data-value="acme.io">
                <span class="combobox__option-label">acme.io</span>
                <span class="combobox__check" aria-hidden="true"></span>
              </div>
              <div class="combobox__hints">
                <span>&uarr;&darr; navigate</span>
                <span>&crarr; select</span>
                <span class="combobox__count">2 matches</span>
              </div>
            </div>
          </div>
        </div>
      </div>
      <template data-select-option>
        <div class="combobox__option" role="option" aria-selected="false" data-value="">
          <span class="combobox__option-label"></span>
          <span class="combobox__check" aria-hidden="true"></span>
        </div>
      </template>
    </div>
  </span>
</div>
```

<!-- deno-fmt-ignore-end -->

The phone and the market picker are the same select markup with a flag in two places: `.select__lead` in the closed
field, and `.combobox__option-lead` on each option. The script clones the one from the other when the value changes. The
phone and the website field:

<!-- deno-fmt-ignore-start -->
<!-- recipe-html: contact-phone -->

```html
<div class="input-group input-group--tel" data-tel-countries>
  <span class="input-group__addon">
    <div class="select" data-select data-validate-group>
      <select class="select__native" aria-label="Country code" autocomplete="tel-country-code" id="c-phone-country-native" name="phone-country" data-validate-proxy="#c-phone-country">
        <option value="+33" selected>+33 FR</option>
        <option value="+49">+49 DE</option>
        <option value="+39">+39 IT</option>
        <option value="+81">+81 JP</option>
        <option value="+46">+46 SE</option>
      </select>
      <div class="combobox select__ui" data-combobox data-select-ui>
        <div class="combobox__anchor">
          <div class="combobox__field">
            <span class="select__lead" data-select-lead aria-hidden="true">
              <svg width="20" height="14" …>…</svg>
            </span>
            <input type="hidden" value="+33" data-combobox-value>
            <button type="button" class="combobox__input select__button" id="c-phone-country" role="combobox" aria-haspopup="listbox" aria-expanded="false" aria-controls="c-phone-country-listbox" aria-label="Country code">
              <span class="select__text" data-select-text>+33 FR</span>
            </button>
            <span class="combobox__caret">
              <svg width="15" height="15" …>…</svg>
            </span>
          </div>
          <div class="combobox__list combobox__list--popup" id="c-phone-country-list" hidden>
            <div class="combobox__search">
              <svg width="14" height="14" …>…</svg>
              <input type="search" class="combobox__search-input" id="c-phone-country-search" form="c-phone-country-search-scope" placeholder="Search…" aria-label="Search options" aria-controls="c-phone-country-listbox" autocomplete="off" spellcheck="false" data-combobox-search data-validate-skip>
            </div>
            <div class="combobox__options" id="c-phone-country-listbox" role="listbox">
              <div class="combobox__option" role="option" id="c-phone-country-opt-0" aria-selected="true" data-value="+33">
                <span class="combobox__option-lead">
                  <svg width="20" height="14" …>…</svg>
                </span>
                <span class="combobox__option-label">+33 FR</span>
                <span class="combobox__check" aria-hidden="true"></span>
              </div>
              <div class="combobox__option" role="option" id="c-phone-country-opt-1" aria-selected="false" data-value="+49">
                <span class="combobox__option-lead">
                  <svg width="20" height="14" …>…</svg>
                </span>
                <span class="combobox__option-label">+49 DE</span>
                <span class="combobox__check" aria-hidden="true"></span>
              </div>
              <div class="combobox__option" role="option" id="c-phone-country-opt-2" aria-selected="false" data-value="+39">
                <span class="combobox__option-lead">
                  <svg width="20" height="14" …>…</svg>
                </span>
                <span class="combobox__option-label">+39 IT</span>
                <span class="combobox__check" aria-hidden="true"></span>
              </div>
              <div class="combobox__option" role="option" id="c-phone-country-opt-3" aria-selected="false" data-value="+81">
                <span class="combobox__option-lead">
                  <svg width="20" height="14" …>…</svg>
                </span>
                <span class="combobox__option-label">+81 JP</span>
                <span class="combobox__check" aria-hidden="true"></span>
              </div>
              <div class="combobox__option" role="option" id="c-phone-country-opt-4" aria-selected="false" data-value="+46">
                <span class="combobox__option-lead">
                  <svg width="20" height="14" …>…</svg>
                </span>
                <span class="combobox__option-label">+46 SE</span>
                <span class="combobox__check" aria-hidden="true"></span>
              </div>
              <div class="combobox__hints">
                <span>&uarr;&darr; navigate</span>
                <span>&crarr; select</span>
                <span class="combobox__count">5 matches</span>
              </div>
            </div>
          </div>
        </div>
      </div>
      <template data-select-option>
        <div class="combobox__option" role="option" aria-selected="false" data-value="">
          <span class="combobox__option-label"></span>
          <span class="combobox__check" aria-hidden="true"></span>
        </div>
      </template>
    </div>
  </span>
  <input type="tel" class="input input-group__control" inputmode="tel" data-tel-national="" data-label-country-code-refused="This country code is not in the list. Enter the number without it." id="c-phone" name="phone" pattern="(\+[0-9 \(\)\-]{1,5})?[0-9 \(\)\-]{4,20}" autocomplete="tel-national" aria-labelledby="c-phone-label">
</div>

<div class="input-group input-group--url" data-url-scheme>
  <span class="input-group__addon">
    https://
    <input type="hidden" name="website-scheme" value="https://">
  </span>
  <input type="text" class="input input-group__control" autocapitalize="none" spellcheck="false" inputmode="url" id="c-website" name="website" placeholder="acme.com" pattern="[^\s\/][^\s]*" autocomplete="url" aria-labelledby="c-website-label">
</div>
```

<!-- deno-fmt-ignore-end -->

Without JavaScript the native `<select>` is what shows and submits, the flags come with it as plain option text, and
every `pattern` is enforced by the browser. Two notes for the patterns you write yourself: browsers compile them with
the `v` flag, so `-`, `(`, `)` and `/` must be escaped inside a character class, and the server still validates
everything.

---

## Where to go next

- The [example app](./UI-Rapid.md#the-example-app) is all of these recipes running: `deno task app`, then read
  `examples/app/app.ts`.
- The demo site (`deno task build:demos`, `demo/index.html`) shows every component in every state on its own page, with
  the TypeScript and the exact markup to copy for a plain page.
- [Theming](./UI-Theming.md) is how the same pages take your palette.
