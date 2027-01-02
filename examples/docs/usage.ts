/**
 * Usage examples for every component and layout, rendered into the
 * generated reference (`deno task docs` → docs/reference/*.md). Each
 * example is real code: the reference shows the `render` function's own
 * source as the TypeScript snippet and what it returns as the HTML, so the
 * two can never drift. The generator fails when a module has no entry.
 *
 * Keys are `components/<dir>` and `layouts/<dir>`. Keep examples the size
 * of a real call site — a sign-in field, an invoice row — not a demo of
 * every prop (the catalogue does that).
 */
import { type Html, html } from "@tundralibs/rapid/ui";
import { Alert, FormErrorAlert } from "../../components/alert/alert.ts";
import { Avatar, AvatarGroup } from "../../components/avatar/avatar.ts";
import { Badge, Chip, Count } from "../../components/badge/badge.ts";
import { Breadcrumb } from "../../components/breadcrumb/breadcrumb.ts";
import { Button, ButtonGroup, CopyButton } from "../../components/button/button.ts";
import { Card, CardEdit } from "../../components/card/card.ts";
import { flags, sampleCountries } from "../shared/flags.ts";
import { CardFields } from "../../components/card-fields/card-fields.ts";
import { Chart, ChartScript } from "../../components/chart/chart.ts";
import { Checkbox, ChoiceGroup, Radio } from "../../components/choice/choice.ts";
import { Accordion, Collapsible } from "../../components/collapsible/collapsible.ts";
import { Combobox, ComboboxCreated, ComboboxList } from "../../components/combobox/combobox.ts";
import { ConsentBanner } from "../../components/consent/consent.ts";
import { Command, CommandList } from "../../components/command/command.ts";
import { DataTable, DataTableCellEditor, DataTableRows, RowActions } from "../../components/data-table/data-table.ts";
import { DatePicker } from "../../components/datepicker/datepicker.ts";
import { DateTimePicker, dateTimePresets } from "../../components/datetimepicker/datetimepicker.ts";
import { Dropdown } from "../../components/dropdown/dropdown.ts";
import { Dropzone } from "../../components/dropzone/dropzone.ts";
import { Editor } from "../../components/editor/editor.ts";
import { Empty } from "../../components/empty/empty.ts";
import { Form } from "../../components/form/form.ts";
import { FormActions, FormField, FormFieldset, FormGrid } from "../../components/form-field/form-field.ts";
import { Grid, GridCol } from "../../components/grid/grid.ts";
import { FloatingInput, Input, InputGroup, InputIcon } from "../../components/input/input.ts";
import { Menu } from "../../components/menu/menu.ts";
import { ConfirmModal, Modal } from "../../components/modal/modal.ts";
import { Navbar } from "../../components/navbar/navbar.ts";
import { Otp } from "../../components/otp/otp.ts";
import { PageHeader } from "../../components/page-header/page-header.ts";
import { Pagination } from "../../components/pagination/pagination.ts";
import { Popover, PopoverTrigger } from "../../components/popover/popover.ts";
import { Meter, Progress, ProgressRing, Spinner } from "../../components/progress/progress.ts";
import { Segmented } from "../../components/segmented/segmented.ts";
import { Select } from "../../components/select/select.ts";
import { Sidebar, SidebarToggle } from "../../components/sidebar/sidebar.ts";
import { SkeletonCard, SkeletonTable } from "../../components/skeleton/skeleton.ts";
import { Slider } from "../../components/slider/slider.ts";
import { Stat } from "../../components/stat/stat.ts";
import { Switch } from "../../components/switch/switch.ts";
import { TabLinks, Tabs } from "../../components/tabs/tabs.ts";
import { Textarea } from "../../components/textarea/textarea.ts";
import { Timeline } from "../../components/timeline/timeline.ts";
import { TimePicker } from "../../components/timepicker/timepicker.ts";
import { Toast, ToastRegion, undoAttrs, UndoToast } from "../../components/toast/toast.ts";
import { Toolbar } from "../../components/toolbar/toolbar.ts";
import { InfoTip, tipAttrs } from "../../components/tooltip/tooltip.ts";
import { Wizard } from "../../components/wizard/wizard.ts";
import { ArticleLayout } from "../../layouts/article/article.ts";
import { AuthLayout } from "../../layouts/auth/auth.ts";
import { DocsLayout } from "../../layouts/docs/docs.ts";
import { FocusLayout } from "../../layouts/focus/focus.ts";
import { RailLayout } from "../../layouts/rail/rail.ts";
import { SidebarLayout } from "../../layouts/sidebar/sidebar.ts";
import { SplitLayout } from "../../layouts/split/split.ts";
import { StackedLayout } from "../../layouts/stacked/stacked.ts";
import { Icon } from "../../shared/icons.ts";
import { renderAttrs } from "../../shared/attrs.ts";
import { usage as sheetUsage } from "./usage/sheet.ts";
import { usage as bannerUsage } from "./usage/banner.ts";
import { usage as descriptionListUsage } from "./usage/description-list.ts";
import { usage as calendarUsage } from "./usage/calendar.ts";
import { usage as numberInputUsage } from "./usage/number-input.ts";
import { usage as monthpickerUsage } from "./usage/monthpicker.ts";
import { usage as proseUsage } from "./usage/prose.ts";
import { usage as treeUsage } from "./usage/tree.ts";
import { usage as carouselUsage } from "./usage/carousel.ts";
import { usage as lightboxUsage } from "./usage/lightbox.ts";
import { usage as heroUsage } from "./usage/hero.ts";
import { usage as featureGridUsage } from "./usage/feature-grid.ts";
import { usage as pricingUsage } from "./usage/pricing.ts";
import { usage as testimonialUsage } from "./usage/testimonial.ts";
import { usage as siteFooterUsage } from "./usage/site-footer.ts";
import { usage as revealUsage } from "./usage/reveal.ts";
import { usage as listGroupUsage } from "./usage/list-group.ts";
import { usage as toggleUsage } from "./usage/toggle.ts";
import { usage as effectsUsage } from "./usage/effects.ts";
import { usage as rollingNumberUsage } from "./usage/rolling-number.ts";
import { usage as resendUsage } from "./usage/resend.ts";
import { usage as uptimeBarUsage } from "./usage/uptime-bar.ts";
import { usage as unlockUsage } from "./usage/unlock.ts";
import { usage as lockScreenUsage } from "./usage/lock-screen.ts";
import { usage as kanbanUsage } from "./usage/kanban.ts";
import { usage as pullRefreshUsage } from "./usage/pull-refresh.ts";
import { usage as cardStackUsage } from "./usage/card-stack.ts";
import { usage as activityHeatmapUsage } from "./usage/activity-heatmap.ts";
import { usage as beforeAfterUsage } from "./usage/before-after.ts";
import { usage as shortcutsUsage } from "./usage/shortcuts.ts";
import { usage as notificationBellUsage } from "./usage/notification-bell.ts";
import { usage as inboxUsage } from "./usage/inbox.ts";
import { usage as statusIslandUsage } from "./usage/status-island.ts";
import { usage as statusMarkUsage } from "./usage/status-mark.ts";
import { usage as streamingTextUsage } from "./usage/streaming-text.ts";
import { usage as likeButtonUsage } from "./usage/like-button.ts";
import { usage as actionStripUsage } from "./usage/action-strip.ts";
import { usage as cardGridUsage } from "./usage/card-grid.ts";
import { usage as liquidGaugeUsage } from "./usage/liquid-gauge.ts";
import { usage as ratingUsage } from "./usage/rating.ts";
import { usage as separatorUsage } from "./usage/separator.ts";
import { usage as ratioUsage } from "./usage/ratio.ts";
import { usage as figureUsage } from "./usage/figure.ts";
import { usage as scrollspyUsage } from "./usage/scrollspy.ts";
import { usage as backToTopUsage } from "./usage/back-to-top.ts";
import { usage as themeToggleUsage } from "./usage/theme-toggle.ts";
import { usage as contextMenuUsage } from "./usage/context-menu.ts";
import { usage as menubarUsage } from "./usage/menubar.ts";
import { usage as splitPaneUsage } from "./usage/split-pane.ts";
import { usage as explorerUsage } from "./usage/explorer.ts";
import { usage as scrollAreaUsage } from "./usage/scroll-area.ts";
import { usage as transferUsage } from "./usage/transfer.ts";
import { usage as colorPickerUsage } from "./usage/color-picker.ts";
import { usage as tourUsage } from "./usage/tour.ts";
import { usage as fabUsage } from "./usage/fab.ts";
import { usage as codeUsage } from "./usage/code.ts";
import { usage as diffUsage } from "./usage/diff.ts";
import { usage as repeaterUsage } from "./usage/repeater.ts";
import { usage as fileInputUsage } from "./usage/file-input.ts";
import { usage as choiceCardUsage } from "./usage/choice-card.ts";
import { usage as sortableUsage } from "./usage/sortable.ts";
import { usage as inlineEditUsage } from "./usage/inline-edit.ts";
import { usage as sectionUsage } from "./usage/section.ts";
import { usage as compareTableUsage } from "./usage/compare-table.ts";
import { usage as logoCloudUsage } from "./usage/logo-cloud.ts";
import { usage as chatUsage } from "./usage/chat.ts";
import { usage as liveStatusUsage } from "./usage/live-status.ts";
import { usage as liveFeedUsage } from "./usage/live-feed.ts";
import { usage as presenceUsage } from "./usage/presence.ts";
import { usage as loadingBarUsage } from "./usage/loading-bar.ts";
import { usage as loadMoreUsage } from "./usage/load-more.ts";
import { usage as editorLiveUsage } from "./usage/editor-live.ts";
import { usage as editorToolsUsage } from "./usage/editor-tools.ts";

export type UsageExample = {
  title: string;
  /** One sentence of context, shown above the snippet. */
  note?: string;
  render: () => Html;
};

/**
 * Examples kept in files of their own (`./usage/<name>.ts`, one per
 * component, each exporting a `usage` map with the same keys): merged
 * below; scripts/build-docs.ts cuts their snippets from those files too.
 */
const splitUsage: Record<string, UsageExample[]>[] = [
  sheetUsage,
  bannerUsage,
  descriptionListUsage,
  calendarUsage,
  numberInputUsage,
  monthpickerUsage,
  proseUsage,
  treeUsage,
  carouselUsage,
  lightboxUsage,
  heroUsage,
  featureGridUsage,
  pricingUsage,
  testimonialUsage,
  siteFooterUsage,
  revealUsage,
  listGroupUsage,
  toggleUsage,
  effectsUsage,
  rollingNumberUsage,
  resendUsage,
  uptimeBarUsage,
  unlockUsage,
  lockScreenUsage,
  kanbanUsage,
  pullRefreshUsage,
  cardStackUsage,
  activityHeatmapUsage,
  beforeAfterUsage,
  shortcutsUsage,
  notificationBellUsage,
  inboxUsage,
  statusIslandUsage,
  statusMarkUsage,
  streamingTextUsage,
  likeButtonUsage,
  actionStripUsage,
  cardGridUsage,
  liquidGaugeUsage,
  ratingUsage,
  separatorUsage,
  ratioUsage,
  figureUsage,
  scrollspyUsage,
  backToTopUsage,
  themeToggleUsage,
  contextMenuUsage,
  menubarUsage,
  splitPaneUsage,
  explorerUsage,
  scrollAreaUsage,
  transferUsage,
  colorPickerUsage,
  tourUsage,
  fabUsage,
  codeUsage,
  diffUsage,
  repeaterUsage,
  fileInputUsage,
  choiceCardUsage,
  sortableUsage,
  inlineEditUsage,
  sectionUsage,
  compareTableUsage,
  logoCloudUsage,
  chatUsage,
  liveStatusUsage,
  liveFeedUsage,
  presenceUsage,
  loadingBarUsage,
  loadMoreUsage,
  editorLiveUsage,
  editorToolsUsage,
];

type Invoice = { id: string; client: string; status: string; total: string };
const invoices: Invoice[] = [
  { id: "INV-2048", client: "Northwind Traders", status: "Paid", total: "$12,400.00" },
  { id: "INV-2047", client: "Contoso Ltd", status: "Open", total: "$3,120.00" },
];

const ownUsage: Record<string, UsageExample[]> = {
  /* ------------------------------------------------------- components */
  "components/alert": [
    {
      title: "A status message",
      render: () => Alert({ tone: "success", title: "Invoice sent", body: "Contoso Ltd will get it within a minute." }),
    },
    {
      title: "The banner a failed form shows",
      note: "`FormErrorAlert` takes rAPId's `RapidFormError` directly; `Form({ error })` renders it for you.",
      render: () =>
        FormErrorAlert({
          message: "Check the highlighted fields.",
          fields: { email: "Enter a valid address.", password: "At least 12 characters." },
        }),
    },
  ],
  "components/avatar": [
    {
      title: "A person, by photo or initials",
      render: () => Avatar({ src: "/photos/ada.jpg", alt: "Ada Lovelace", size: "md" }),
    },
    {
      title: "Presence",
      note: 'The dot carries sr-only text ("Online" by default); `labels` words it.',
      render: () => Avatar({ initials: "AL", status: "online", labels: { online: "Active now" } }),
    },
    {
      title: "Who is on the project",
      render: () =>
        AvatarGroup({ avatars: [Avatar({ initials: "AL" }), Avatar({ initials: "GH" }), Avatar({ initials: "+3" })] }),
    },
    {
      title: "A stack that fans out and names its people",
      note:
        "`fanout` spreads the avatars one after another on hover, keyboard focus or a tap, with each `names` entry under its face; the group is named for assistive technology by `ariaLabel` or the names joined.",
      render: () =>
        AvatarGroup({
          fanout: true,
          names: ["Ada Lovelace", "Grace Hopper"],
          avatars: [Avatar({ initials: "AL" }), Avatar({ initials: "GH" }), Avatar({ initials: "+3" })],
          ariaLabel: "Editing now: Ada, Grace and 3 more",
        }),
    },
  ],
  "components/badge": [
    { title: "A status with a dot", render: () => Badge({ label: "Overdue", tone: "danger", dot: true }) },
    { title: "A removable filter chip", render: () => Chip({ label: "Status: Open", removable: true }) },
    {
      title: "A count beside a label",
      note: "The one count pill every component uses: grouped, with the exact figure as a title behind a compact one.",
      render: () => html`Inbox ${Count({ value: "1.2K", title: "1,204 unread", alert: true })}`,
    },
  ],
  "components/breadcrumb": [
    {
      title: "Where the page sits",
      render: () => Breadcrumb({ items: [{ label: "Invoices", href: "/invoices" }, { label: "INV-2048" }] }),
    },
  ],
  "components/button": [
    {
      title: "A destructive action held to confirm",
      render: () => Button({ label: "Delete project", variant: "danger", hold: true }),
    },
    {
      title: "A submit that fills with its upload",
      note:
        "Inside a `form[data-action]`: the bar fills from `rapid:progress`, then the button reads Done (or Failed) for a moment.",
      render: () => Button({ label: "Upload", type: "submit", progress: true }),
    },
    {
      title: "A progress button in another language",
      render: () =>
        Button({
          label: "Synchroniser",
          progress: true,
          labels: { done: "Terminé", failed: "Échec" },
          attrs: { "data-action": "/sync", "data-target": "#sync-status" },
        }),
    },
    {
      title: "Copy a short link",
      render: () => CopyButton({ value: "https://go.acme.com/spring", ariaLabel: "Copy short link" }),
    },
    { title: "The primary action", render: () => Button({ label: "Save changes", type: "submit" }) },
    {
      title: "An icon button with an accessible name",
      render: () =>
        Button({
          iconOnly: true,
          variant: "ghost",
          iconStart: Icon("x", { size: 16 }),
          label: "Close",
        }),
    },
    {
      title: "A split button",
      render: () =>
        ButtonGroup({
          buttons: [
            Button({ label: "Export", variant: "outline" }),
            Dropdown({
              id: "export-more",
              align: "end",
              trigger: html`
                ${Icon("chevronDown", { size: 14 })}<span class="sr-only">More export options</span>
              `,
              triggerClass: "btn btn--outline btn--icon",
              content: Menu({ items: [{ label: "CSV", href: "/export.csv" }, { label: "PDF", href: "/export.pdf" }] }),
            }),
          ],
        }),
    },
  ],
  "components/card": [
    {
      title: "A linked summary card",
      note: "`href` makes the title a stretched link, so the whole card is clickable without wrapping it in an `<a>`.",
      render: () =>
        Card({
          title: "Northwind Traders",
          subtitle: "12 open invoices",
          href: "/clients/northwind",
          body: html`
            <p>Last payment received 2 days ago.</p>
          `,
          footer: Badge({ label: "Active", tone: "success", dot: true }),
        }),
    },
    {
      title: "A card with a status edge and a ⋮ menu that a right-click opens too",
      note:
        "The menu is `RowActions`: Delete is a POST form that asks first. A right-click on the card, or Shift+F10 inside it, opens the same menu.",
      render: () =>
        Card({
          id: "domain-promo",
          title: "promo.acme.com",
          subtitle: "Certificate expired 2 days ago",
          status: { tone: "danger", label: "Failing" },
          menu: {
            csrfToken: "token-from-view",
            items: [
              { label: "Open settings", href: "/domains/promo" },
              { label: "Renew certificate", post: "/domains/promo/renew", target: "#domain-promo" },
              {
                label: "Remove",
                danger: true,
                post: "/domains/promo/delete",
                confirm: "Links on this domain stop working.",
                confirmTitle: "Remove promo.acme.com?",
              },
            ],
          },
        }),
    },
    {
      title: "Edit in place: the card and the form it morphs into",
      note:
        "Edit swaps the card for `CardEdit` (outer, into `#org-acme`); Save answers with the card again. Both carry `data-morph`, so the swap's View Transition grows one into the other.",
      render: () =>
        html`${
          Card({
            id: "org-acme",
            title: "Acme Inc.",
            subtitle: "Business · 12 seats",
            edit: { href: "/orgs/acme/edit" },
            body: html`<p>Domain: go.acme.com</p>`,
          })
        }${
          CardEdit({
            id: "org-acme-form",
            title: "Edit organisation",
            action: "/orgs/acme",
            cancelHref: "/orgs/acme/card",
            csrfToken: "token-from-view",
            fields: html`${
              FormField({
                id: "org-name",
                label: "Name",
                control: Input({ id: "org-name", name: "name", value: "Acme Inc." }),
              })
            }`,
          })
        }`,
    },
  ],
  "components/chart": [
    {
      title: "A revenue area chart",
      note:
        "Add `ChartScript()` once per page (or pass `APEXCHARTS` to `createCoreTemplate({ scripts })`); the engine draws on the library's tokens and follows dark mode. The box is already the chart's height (`height`, default 240) before the engine draws, so nothing below it jumps.",
      render: () =>
        html`
          ${ChartScript()}${Chart({
            id: "revenue",
            type: "area",
            series: [{ name: "Revenue", data: [12, 19, 14, 22, 28] }],
            categories: ["May", "Jun", "Jul", "Aug", "Sep"],
          })}
        `,
    },
    {
      title: "Money on the value axis",
      note:
        "Options travel to the page as JSON, so a formatter function cannot: `format` names the number format instead.",
      render: () =>
        Chart({
          id: "equity",
          type: "line",
          format: "currency:USD",
          series: [{ name: "Equity", data: [12000, 12450.5, 12210, 12890] }],
          categories: ["Q1", "Q2", "Q3", "Q4"],
        }),
    },
    {
      title: "Counts on whole-number ticks",
      note:
        '`format: "integer"` also puts the value axis on whole steps (1, 2, 5…) from 0, so a count of 1 sits on its own gridline.',
      render: () =>
        Chart({
          id: "flags",
          type: "bar",
          format: "integer",
          series: [{ name: "Flags", data: [0, 1, 0, 1] }],
          categories: ["20 Nov", "21 Nov", "22 Nov", "23 Nov"],
        }),
    },
  ],
  "components/choice": [
    {
      title: "Checkboxes in a row",
      render: () =>
        ChoiceGroup({
          inline: true,
          items: [
            Checkbox({ name: "notify", value: "email", label: "Email", checked: true }),
            Checkbox({ name: "notify", value: "sms", label: "SMS" }),
          ],
        }),
    },
    {
      title: "A radio set",
      render: () =>
        ChoiceGroup({
          items: [
            Radio({ name: "plan", value: "monthly", label: "Monthly", checked: true }),
            Radio({ name: "plan", value: "yearly", label: "Yearly — two months free" }),
          ],
        }),
    },
    {
      title: "A hint, and the error a failed submit brings back",
      note:
        "`hint` and `error` sit under the label and describe the input (`aria-describedby`); they need the `id`. `error` also marks it `aria-invalid`.",
      render: () =>
        Checkbox({
          id: "terms",
          name: "terms",
          value: "yes",
          label: "I accept the terms",
          hint: "You can read them first.",
          error: "Accept the terms to continue.",
          required: true,
        }),
    },
    {
      title: "Select all",
      note:
        "`selectAll` names the boxes this one stands for. choice.js checks or clears them with it and shows it checked, unchecked or indeterminate as they change; without the script it is a plain checkbox, so do not rely on it server-side.",
      render: () =>
        ChoiceGroup({
          items: [
            Checkbox({ id: "notify-all", label: "All channels", selectAll: "notify" }),
            Checkbox({ name: "notify", value: "email", label: "Email", checked: true }),
            Checkbox({ name: "notify", value: "sms", label: "SMS" }),
          ],
        }),
    },
  ],
  "components/collapsible": [
    {
      title: "A details section",
      render: () =>
        Collapsible({
          id: "terms",
          title: "Terms and conditions",
          content: html`
            <p>Net 30, 2% late fee.</p>
          `,
        }),
    },
    {
      title: "An FAQ accordion — /faq#plans opens the second row",
      render: () =>
        Accordion({
          id: "faq",
          items: [
            {
              id: "refunds",
              title: "How do refunds work?",
              content: html`
                <p>Within 14 days, in full.</p>
              `,
              open: true,
            },
            {
              id: "plans",
              title: "Can I change plans?",
              content: html`
                <p>Any time; the difference is prorated.</p>
              `,
            },
          ],
        }),
    },
  ],
  "components/combobox": [
    {
      title: "An optional filter that can be emptied",
      note: "`clearable` puts a × in a single field while it holds a pick; it fires `combobox:change` with no value.",
      render: () =>
        Combobox({
          id: "city",
          name: "city",
          label: "City",
          placeholder: "Any city",
          clearable: true,
          value: "accra",
          options: [{ value: "accra", label: "Accra" }, { value: "lagos", label: "Lagos" }],
        }),
    },
    {
      title: "Tags with a category: a create form, saved by a route",
      render: () =>
        html`${
          Combobox({
            id: "tags",
            name: "tags",
            label: "Tags",
            multi: true,
            tokenLead: true,
            createButton: true,
            createAction: "/tags/create",
            options: [{ value: "person:maya", label: "Maya Chen", lead: html`<span class="badge">Person</span>` }],
            createForm: html`${
              FormField({
                id: "tag-name",
                label: "Name",
                control: Input({
                  id: "tag-name",
                  name: "name",
                  required: true,
                  attrs: { "data-combobox-create-text": "" },
                }),
              })
            }${
              FormField({
                id: "tag-kind",
                label: "Category",
                control: Select({
                  id: "tag-kind",
                  name: "kind",
                  searchable: false,
                  options: [{ value: "person", label: "Person" }, { value: "company", label: "Company" }],
                }),
              })
            }`,
          })
        }`,
    },
    {
      title: "What /tags/create answers when the tag is made",
      render: () =>
        ComboboxCreated({
          value: "company:newsroom",
          label: "Newsroom",
          lead: html`<span class="badge">Company</span>`,
        }),
    },
    {
      title: "Pick a reviewer, filtered by the server",
      note:
        "Each keystroke fetches `action?q=…` and swaps the reply into `#reviewer-list`; without `action` the rendered options are filtered on the client.",
      render: () =>
        Combobox({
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
        }),
    },
    {
      title: "A toolbar filter with no visible label",
      note: "`ariaLabel` names the input and its list; `labelledBy` points at a caption already on the page instead.",
      render: () =>
        Combobox({
          id: "org-scope",
          name: "org",
          ariaLabel: "Organisation",
          placeholder: "All organisations",
          hints: false,
          options: [{ value: "acme", label: "Acme" }, { value: "globex", label: "Globex" }],
        }),
    },
    {
      title: "The fragment the route returns",
      render: () =>
        ComboboxList({
          id: "reviewer",
          query: "gr",
          options: [{ value: "grace", label: "Grace Hopper", meta: "Ops" }],
        }),
    },
    {
      title: "Many picks from a large directory",
      note:
        'Nothing loads until two characters are typed; the route answers with one page (`ComboboxList({ total })` ends it with "Showing 50 of 9,812"). Picks leave the list on the next open, and `selectedOptions` labels the ones the page does not hold.',
      render: () =>
        Combobox({
          id: "watchers",
          name: "watchers",
          label: "Watchers",
          multi: true,
          openOn: "type",
          minChars: 2,
          action: "/fragments/people",
          options: [],
          value: ["u_8812"],
          selectedOptions: [{ value: "u_8812", label: "Grace Hopper" }],
        }),
    },
    {
      title: "Pick a client, or type a new one",
      note:
        'Text that is no option ends the list with a "Create …" row; taking it makes the text the value and fires `combobox:create`. The form posts `client=<value>`, and `client-new=<text>` as well when it was typed in — `picksFrom(body, "client")` tells the two apart.',
      render: () =>
        Combobox({
          id: "client",
          name: "client",
          label: "Client",
          creatable: true,
          labels: { create: 'Add "{value}" as a new client' },
          required: true,
          options: [{ value: "c_101", label: "Northwind Traders" }, { value: "c_102", label: "Contoso Ltd" }],
        }),
    },
    {
      title: "The fragment for text nothing matches",
      note:
        "With `action` the route decides whether the text exists: it passes the query as `create` when it does not, and the list ends with the row.",
      render: () =>
        ComboboxList({
          id: "client",
          query: "Fabrikam",
          options: [],
          create: "Fabrikam",
          labels: { create: 'Add "{value}" as a new client' },
        }),
    },
    {
      title: "Free-text tags",
      note:
        "`multi` + `creatable` + `tags`: Enter, a comma or a pasted list makes tokens. The markup is one text box holding `design, ops` (what a page without the script posts); with the script every token is a hidden `tags` input. `tagsFrom(body)` reads either.",
      render: () =>
        Combobox({
          id: "tags",
          name: "tags",
          label: "Tags",
          multi: true,
          creatable: true,
          tags: { max: 5, maxLength: 24, pattern: "[a-z0-9-]+" },
          options: [],
          value: ["design", "ops"],
          hint: "Lowercase letters, digits and dashes; five at most.",
        }),
    },
    {
      title: "Tags with suggestions",
      note:
        "With `options` the tag field has a list: it opens as you type, leaves out what is already added and ends with a row that adds the text as typed.",
      render: () =>
        Combobox({
          id: "skills",
          name: "skills",
          label: "Skills",
          multi: true,
          creatable: true,
          tags: true,
          options: ["TypeScript", "Deno", "PostCSS"].map((tag) => ({ value: tag, label: tag })),
          value: ["TypeScript"],
          required: true,
        }),
    },
  ],
  "components/consent": [
    {
      title: "Analytics only after Accept",
      note:
        "Rendered hidden: consent.js shows it to a visitor who has not chosen and loads the scripts only after Accept. A `[data-consent-open]` link anywhere reopens it.",
      render: () =>
        html`
          ${ConsentBanner({
            title: "Cookies for analytics?",
            body: html`
              We would use Google Analytics to see which pages help. <a href="/privacy">Privacy notice</a>
            `,
            loaders: [
              { src: "https://www.googletagmanager.com/gtag/js?id=G-XXXX", async: true },
              { src: "/public/ga.js", attrs: { "data-id": "G-XXXX" } },
            ],
            storageKey: "acme-consent",
          })}<a href="#" data-consent-open>Cookie settings</a>
        `,
    },
    {
      title: "Two purposes, answered apart",
      note:
        'Each purpose has its own scripts, cookies and Google consent types, and its answer is stored on its own. Choose shows one switch for each. In a script, `uiConsent.allowed("ads")` says whether that purpose may run now, and `consent:change` fires once per answer.',
      render: () =>
        ConsentBanner({
          title: "Cookies on Acme",
          body: "We would like to count visits and measure our ads. Neither runs unless you say yes.",
          storageKey: "acme-consent",
          purposes: [
            {
              key: "analytics",
              title: "Analytics",
              text: "Counts visits and shows which pages help. Shared with Google Analytics.",
              loaders: [
                { src: "https://www.googletagmanager.com/gtag/js?id=G-XXXX", async: true },
                { src: "/public/ga.js", attrs: { "data-id": "G-XXXX" } },
              ],
              cookies: ["_ga*", "_gid"],
              signals: ["analytics_storage"],
            },
            {
              key: "ads",
              title: "Ads",
              text: "Tells us which ad brought you here. Shared with Google Ads.",
              cookies: ["_gcl_*"],
              signals: ["ad_storage", "ad_user_data", "ad_personalization"],
            },
          ],
        }),
    },
  ],
  "components/command": [
    {
      title: "A ⌘K palette",
      note: '`⌘K` or any `[data-command-open="#palette"]` opens it; `action` makes the results server-side.',
      render: () =>
        html`
          ${Button({
            label: "Search",
            variant: "outline",
            size: "sm",
            attrs: { "data-command-open": "#palette" },
          })}${Command({
            id: "palette",
            action: "/fragments/commands",
            labels: { placeholder: "Jump to…" },
            items: [
              { label: "New invoice", group: "Actions", icon: "plus", shortcut: "N" },
              { label: "Contoso Ltd", group: "Clients", mark: "CL", href: "/clients/contoso" },
            ],
          })}
        `,
    },
    {
      title: "The fragment the route returns",
      render: () =>
        CommandList({
          id: "palette",
          query: "con",
          items: [{ label: "Contoso Ltd", mark: "CL", href: "/clients/contoso" }],
        }),
    },
  ],
  "components/data-table": [
    {
      title: "Members: per-row selection, select all, POST row actions, cells a phone layout can read",
      note:
        '`rowSelectable` leaves the owner without a checkbox; `selectAll` offers every match the server found (it posts `all=1` with the filter); a `post` item is its own CSRF-carrying form, `confirm` asks first; `responsive: "cards"` lays every row out as a labelled card below 768px.',
      render: () =>
        DataTable<Invoice>({
          id: "members",
          responsive: "cards",
          selectable: true,
          rowSelectable: (r) => r.client !== "Northwind",
          selectAll: { total: 312, fields: { q: "north" } },
          labels: { countOne: "1 member selected", countOther: "{n} members selected" },
          bulkAction: "/members/bulk",
          bulkActions: Button({ label: "Remove", size: "sm", type: "submit", attrs: { name: "op", value: "remove" } }),
          columns: [
            { key: "client", label: "Name", cellAttrs: { "data-card": "primary" } },
            { key: "total", label: "Seats", numeric: true, cellAttrs: { "data-card": "meta" } },
          ],
          rows: invoices,
          rowKey: (r) => r.id,
          rowActions: (r) =>
            RowActions({
              id: `members-${r.id}`,
              ariaLabel: `Actions for ${r.client}`,
              csrfToken: "masked-token",
              items: [
                { label: "Resend invite", post: `/members/${r.id}/resend`, target: "#members" },
                { label: "Remove", post: `/members/${r.id}/remove`, danger: true, confirm: `Remove ${r.client}?` },
              ],
            }),
        }),
    },
    {
      title: "Row actions pinned while the table scrolls sideways",
      note:
        "`pinEnd` pins the actions, or the last column without them, from 768px. The box is a tab stop while it overflows.",
      render: () =>
        DataTable<Invoice>({
          id: "ledger",
          title: "Ledger",
          pinEnd: true,
          columns: [
            { key: "id", label: "Invoice", mono: true },
            { key: "client", label: "Client" },
            { key: "total", label: "Total", numeric: true },
          ],
          rows: invoices,
          rowKey: (r) => r.id,
          rowActions: (r) =>
            RowActions({
              id: `ledger-${r.id}`,
              ariaLabel: `Actions for ${r.client}`,
              items: [{ label: "Open", href: `/invoices/${r.id}` }],
            }),
        }),
    },
    {
      title: "Invoices: sortable, selectable, with bulk and row actions",
      note:
        "Sort links swap the table in place and push history; bulk buttons post `op` plus one `selected` per checked row through the table's own form; the kebab opens a row action strip.",
      render: () =>
        DataTable<Invoice>({
          id: "invoices",
          title: "Invoices",
          selectable: true,
          sort: { key: "id", dir: "desc" },
          buildSortHref: (key, dir) => `/invoices?sort=${key}&dir=${dir}`,
          bulkAction: "/invoices/bulk",
          columns: [
            { key: "id", label: "Invoice", pinned: true, mono: true, sortable: true },
            { key: "client", label: "Client", sortable: true },
            { key: "total", label: "Total", numeric: true },
          ],
          rows: invoices,
          rowKey: (r) => r.id,
          bulkActions: html`
            ${Button({
              label: "Archive",
              size: "sm",
              type: "submit",
              attrs: { name: "op", value: "archive" },
            })}${Button({ label: "Clear", size: "sm", attrs: { "data-bulk-clear": "" } })}
          `,
          rowActions: (r) =>
            RowActions({
              id: `inv-${r.id}`,
              ariaLabel: `Actions for ${r.id}`,
              items: [{ label: "View", href: `/invoices/${r.id}` }, {
                label: "Archive",
                danger: true,
                attrs: {
                  "data-action": `/invoices/${r.id}/archive`,
                  "data-method": "post",
                  "data-target": "#invoices",
                  "data-swap": "outer",
                },
              }],
            }),
          footer: Pagination({ page: 1, totalPages: 4, buildHref: (p) => `/invoices?page=${p}`, target: "#invoices" }),
        }),
    },
    {
      title: "Row actions in a dropdown",
      note:
        "`display: \"menu\"` opens the kit's Dropdown at the kebab instead of the in-row strip, so nothing covers the row's other columns.",
      render: () =>
        DataTable<Invoice>({
          id: "invoices",
          columns: [{ key: "id", label: "Invoice" }, { key: "client", label: "Client" }],
          rows: invoices,
          rowKey: (r) => r.id,
          rowActions: (r) =>
            RowActions({
              id: `inv-${r.id}`,
              display: "menu",
              ariaLabel: `Actions for ${r.id}`,
              items: [
                { label: "View", href: `/invoices/${r.id}` },
                { label: "Delete", post: `/invoices/${r.id}/delete`, danger: true, confirm: `Delete ${r.id}?` },
              ],
            }),
        }),
    },
    {
      title: "A detail under each row, fetched when it opens",
      note:
        "`rowDetailAction` is the URL of the row's detail fragment: the runtime swaps it in the first time the chevron opens the row. `rowDetail` instead renders the detail with the table. `rowLabel` names the row in the toggle's accessible name.",
      render: () =>
        DataTable<Invoice>({
          id: "invoices",
          columns: [{ key: "id", label: "Invoice", mono: true }, { key: "client", label: "Client" }, {
            key: "total",
            label: "Total",
            numeric: true,
          }],
          rows: invoices,
          rowKey: (r) => r.id,
          rowLabel: (r) => `${r.id}, ${r.client}`,
          rowDetailAction: (r) => `/invoices/${r.id}/lines`,
        }),
    },
    {
      title: "Filters under the headings and a Columns menu, both the server's",
      note:
        "With `filterAction` the filters are fields of one GET form (`<id>-filters`) that swaps the table and pushes the URL; Enter in a text filter and a pick in a select submit it. `filterFields` and `columnToggle.fields` carry the rest of the state. `columnToggle.visible` is what the request sent for the Columns form (a page without the script); with the script a tick hides the column at once and is remembered.",
      render: () => {
        // What the route read from the URL: ?q=north&status=Open&sort=id&dir=desc&cols=&cols=client&cols=status
        const query = { q: "north", status: "Open", sort: "id", dir: "desc", cols: ["", "client", "status"] };
        return DataTable<Invoice>({
          id: "invoices",
          title: "Invoices",
          sort: { key: "id", dir: "desc" },
          buildSortHref: (key, dir) => `/invoices?sort=${key}&dir=${dir}&q=${query.q}&status=${query.status}`,
          filterAction: "/invoices",
          filterFields: { sort: query.sort, dir: query.dir, cols: query.cols },
          columnToggle: {
            action: "/invoices",
            visible: query.cols,
            fields: { sort: query.sort, dir: query.dir, q: query.q, status: query.status },
          },
          columns: [
            { key: "id", label: "Invoice", mono: true, sortable: true },
            {
              key: "client",
              label: "Client",
              sortable: true,
              filter: { type: "text", name: "q", value: query.q, placeholder: "Any client" },
            },
            {
              key: "status",
              label: "Status",
              filter: {
                type: "select",
                value: query.status,
                options: [{ value: "Open" }, { value: "Paid" }, { value: "Overdue" }],
              },
            },
            { key: "total", label: "Total", numeric: true },
          ],
          rows: invoices,
          rowKey: (r) => r.id,
        });
      },
    },
    {
      title: "The same filters with no server",
      note:
        "Without `filterAction` the table filters its rendered rows in the browser: a text filter matches anywhere in its column, a select value as whole words (`Paid` never keeps `Unpaid`). They combine with each other and with a `[data-table-search]` box in the toolbar.",
      render: () =>
        DataTable<Invoice>({
          id: "invoices",
          columnToggle: true,
          columns: [
            { key: "id", label: "Invoice", mono: true },
            { key: "client", label: "Client", filter: { type: "text", placeholder: "Any client" } },
            {
              key: "status",
              label: "Status",
              filter: { type: "select", options: [{ value: "Open" }, { value: "Paid" }] },
            },
            { key: "total", label: "Total", numeric: true, hidden: true },
          ],
          rows: invoices,
          rowKey: (r) => r.id,
          rowDetail: (r) => html`<p>${r.client} owes ${r.total}.</p>`,
          toolbar: Input({ type: "search", size: "sm", placeholder: "Search", attrs: { "data-table-search": "" } }),
        }),
    },
    {
      title: "Nothing to show",
      render: () =>
        DataTable<Invoice>({
          id: "invoices",
          columns: [{ key: "id", label: "Invoice" }, { key: "client", label: "Client" }],
          rows: [],
          rowKey: (r) => r.id,
          empty: Empty({ variant: "inline", title: "No invoices yet", icon: "invoice" }),
        }),
    },
    {
      title: "Sections that fold, with subtotals and headings that stick",
      note:
        'With `groups`, each `rowGroup` becomes a `<tbody>` of its own: `collapsible` puts a real button in its heading (the folded state survives a sort swap), `count` words the rows, `subtotal` closes each group (a function of its rows, or values per group), `sticky` keeps the heading under the column header while its rows scroll. On a phone (`responsive: "cards"`) heading and subtotal sit above the group\'s cards.',
      render: () => {
        type Link = { id: string; name: string; team: string; clicks: number; week: number[] };
        const links: Link[] = [
          { id: "spring", name: "Spring launch", team: "Marketing", clicks: 4812, week: [3, 5, 4, 8, 9, 7, 10] },
          { id: "n42", name: "Newsletter #42", team: "Marketing", clicks: 1930, week: [9, 7, 6, 4, 3, 3, 2] },
          { id: "docs", name: "Docs home", team: "Product", clicks: 6105, week: [6, 6, 7, 7, 8, 8, 9] },
        ];
        return DataTable<Link>({
          id: "links",
          responsive: "cards",
          maxHeight: "md",
          columns: [
            { key: "name", label: "Link" },
            { key: "week", label: "Last 7 days", chart: { type: "bars" } },
            { key: "clicks", label: "Clicks", numeric: true, chart: { type: "bar" } },
          ],
          rows: links,
          rowKey: (r) => r.id,
          rowGroup: (r) => r.team,
          groups: {
            collapsible: true,
            sticky: true,
            count: true,
            subtotal: (rows) => ({ clicks: rows.reduce((n, r) => n + r.clicks, 0) }),
          },
        });
      },
    },
    {
      title: "Cells edited in place, rows the server pushes",
      note:
        "`edit` makes a column's cells InlineEdits: each is a small form of its own posting to `action(row)` and swapping the reply in (Enter or F2 edits, Escape cancels); the route answers with `DataTableCellEditor` — saved, or open with the error. `live` listens on a rAPId channel and fetches `action` for each push: the route answers with `DataTableRows`, a known key replaces its row, a new one lands on top, and both glow for a moment.",
      render: () => {
        type Link = { id: string; name: string; clicks: number };
        const props = {
          id: "live-links",
          columns: [
            { key: "name", label: "Name", edit: { action: (r: Link) => `/links/${r.id}/name`, required: true } },
            { key: "clicks", label: "Clicks", numeric: true },
          ],
          rows: [{ id: "spring", name: "Spring launch", clicks: 4812 }],
          rowKey: (r: Link) => r.id,
          csrfToken: "tok",
          live: { channel: "links", action: "/links/row?key={key}", max: 50 },
        };
        // The page, and what its two routes answer with.
        return html`
          ${DataTable<Link>(props)}${DataTableCellEditor<Link>(props, "name", props.rows[0], {
            error: "A link needs a name.",
            value: "",
          })}<table>
            <tbody>${DataTableRows<Link>(props, [{ id: "n1", name: "New link", clicks: 40 }])}</tbody>
          </table>
        `;
      },
    },
  ],
  "components/datepicker": [
    {
      title: "A due date",
      note:
        'Without `buildMonthHref`/`buildDayHref` the picker runs on the client: the date is typed or picked, and posts as ISO under `name`. `Input({ type: "date" })` renders this.',
      render: () => DatePicker({ id: "due", name: "due", value: "2026-10-15", min: "2026-09-18", today: "2026-09-18" }),
    },
    {
      title: "Month first, and a birth date",
      note:
        '`format` is how the date is written; what posts stays `yyyy-mm-dd`. Set it once for an app with `withLabels(DatePicker, { format: "mm/dd/yyyy" })`. `calendar: false` leaves the calendar out where typing is quicker.',
      render: () =>
        html`${DatePicker({ id: "ships", name: "ships", format: "mm/dd/yyyy", today: "2026-09-18" })}${
          DatePicker({ id: "born", name: "born", calendar: false, max: "2026-09-18", today: "2026-09-18" })
        }`,
    },
    {
      title: "A reporting range with presets",
      render: () =>
        DatePicker({
          id: "period",
          name: "period",
          range: true,
          value: "2026-09-01",
          valueEnd: "2026-09-30",
          today: "2026-09-18",
          align: "end",
          presets: [{ label: "Last 7 days", href: "/reports?preset=7d" }, {
            label: "This quarter",
            href: "/reports?preset=q",
          }],
        }),
    },
    {
      title: "A timesheet week",
      note:
        '`week` picks a whole ISO week and posts `YYYY-Www` — the week-numbering year, so 1 January 2027 is in `2026-W53`. `weekDates("2026-W49")` gives its Monday and Sunday in the handler; `Input({ type: "week" })` renders this.',
      render: () =>
        DatePicker({ id: "timesheet", name: "timesheet", week: true, value: "2026-W49", today: "2026-12-02" }),
    },
  ],
  "components/datetimepicker": [
    {
      title: "A link's go-live time, with presets",
      note:
        'Posts `go_live` as one UTC instant (`2026-10-01T09:00:00Z`); read it with `dateTimeFrom(body, "go_live")`, which also joins the `-date`/`-time` parts a no-JS page sends. Build the presets from the request\'s clock.',
      render: () =>
        DateTimePicker({
          id: "go-live",
          name: "go_live",
          value: "2026-10-01T09:00:00Z",
          min: "2026-09-30T12:00:00Z",
          today: "2026-09-30",
          presets: dateTimePresets(new Date("2026-09-30T12:00:00Z")),
        }),
    },
    {
      title: "An audit-log bound in the viewer's zone",
      note: "`local` shows and edits the viewer's wall time and names their zone; the posted value is still UTC.",
      render: () => DateTimePicker({ id: "log-from", name: "from", local: true, step: 60, today: "2026-09-30" }),
    },
  ],
  "components/dropdown": [
    {
      title: "A long menu, searchable",
      note:
        "Every Dropdown has a search box (`searchable: false` drops it); the panel caps at `--dropdown-max-height` and scrolls.",
      render: () =>
        Dropdown({
          id: "jump",
          trigger: "Jump to project",
          labels: { searchPlaceholder: "Filter projects…", empty: "No project matches." },
          content: Menu({
            items: ["Atlas", "Borealis", "Cirrus", "Dynamo", "Ember", "Fjord"].map((label) => ({
              label,
              href: `/projects/${label.toLowerCase()}`,
            })),
          }),
        }),
    },
    {
      title: "A user menu",
      render: () =>
        Dropdown({
          id: "user-menu",
          align: "end",
          trigger: "Ada",
          content: Menu({
            items: [{ label: "Profile", href: "/me" }, { label: "Settings", href: "/settings" }, {
              label: "Sign out",
              href: "/signout",
            }],
          }),
        }),
    },
  ],
  "components/dropzone": [
    {
      title: "Attachments, with one already stored",
      note:
        'Put it in a `Form` with `data-action`/`data-target="#attachments"`/`data-swap="outer"`: the upload is a swap, pending rows show progress, and the reply is this again with your rows.',
      render: () =>
        Dropzone({
          id: "attachments",
          name: "files",
          multiple: true,
          accept: ".pdf,.png",
          hint: "PDF or PNG, up to 10 MB",
          files: [{
            name: "contract.pdf",
            kind: "pdf",
            size: "2.4 MB",
            removeHref: "/invoices/INV-2048/attachments/1/delete",
          }],
        }),
    },
  ],
  "components/editor": [
    {
      title: "Release notes in Markdown, previewed by the server",
      note: "`previewAction` receives `text` (urlencoded POST) and answers with the rendered HTML fragment.",
      render: () =>
        Editor({
          id: "notes",
          name: "notes",
          mode: "markdown",
          previewAction: "/fragments/preview",
          placeholder: "Write in Markdown…",
        }),
    },
    {
      title: "Slash commands, mentions and emoji",
      note:
        '`/` at a line start lists blocks, `@` lists people (the route answers `?q=` with `EditorMentionList`), `:` and two letters list emoji. A mention is written `[@Name](mention:<id>)` in Markdown and as an `<a class="mention" data-mention-id>` chip in html mode.',
      render: () =>
        Editor({
          id: "update",
          name: "update",
          slash: true,
          mentions: [{ id: "maya", name: "Maya Patel", hint: "maya@acme.test" }],
          mentionAction: "/people/mentions",
          emoji: true,
          placeholder: "Type / for blocks, @ for people, : for emoji…",
        }),
    },
    {
      title: "A comment box: the basic toolbar, a limit, and image uploads",
      note:
        '`toolbar: "basic"` keeps text, headings, lists, quote, code and link; `maxLength` counts down in the status bar; `uploadAction` receives a dropped or pasted image as multipart `file` and answers with its URL.',
      render: () =>
        Editor({
          id: "comment",
          name: "comment",
          toolbar: "basic",
          maxLength: 2000,
          uploadAction: "/fragments/upload",
          rows: 5,
          placeholder: "Leave a comment…",
        }),
    },
    {
      title: "A WYSIWYG profile bio",
      note:
        '`mode: "html"` edits a contenteditable surface whose HTML is mirrored into the textarea that submits; `value` is HTML the server already sanitised.',
      render: () =>
        Editor({
          id: "bio",
          name: "bio",
          mode: "html",
          value: "<p>Hello <strong>world</strong></p>",
          toolbar: "minimal",
          statusBar: false,
          rows: 4,
        }),
    },
  ],
  "components/empty": [
    {
      title: "An empty list with a way forward",
      render: () =>
        Empty({
          title: "No invoices yet",
          text: "Create the first one and it will show up here.",
          icon: "invoice",
          actions: Button({ label: "New invoice", href: "/invoices/new" }),
        }),
    },
    {
      title: "A failed load, with the request id",
      render: () =>
        Empty({ variant: "inline", tone: "danger", title: "Could not load invoices", code: "req_01J8ZK3Q" }),
    },
  ],
  "components/form": [
    {
      title: "A filter bar that submits itself, and a POST with its CSRF field",
      note:
        "`autosubmit` submits on a pick or a radio, never on typing (Enter does that); with `data-action` the list swaps in place. `layout: false` drops the kit's column so the bar is the row its own class makes it, and a one-button form keeps its button's width. `csrfToken` (`view.csrfToken`) renders the `_csrf` field a no-JS POST needs; `CsrfField` does the same inside a `<form>` you write by hand.",
      render: () =>
        html`
          ${Form({
            id: "filters",
            action: "/links",
            method: "get",
            autosubmit: true,
            layout: false,
            attrs: {
              class: "cluster",
              "data-action": "/links",
              "data-target": "#links",
              "data-swap": "outer",
              "data-push": "",
            },
            content: html`
              ${Input({ type: "search", name: "q", ariaLabel: "Search links" })}${Select({
                name: "status",
                options: [{ value: "", label: "Any status" }, { value: "active", label: "Active" }],
                ariaLabel: "Status",
              })}
            `,
          })}${Form({
            action: "/keys/revoke",
            csrfToken: "masked-token",
            layout: false,
            content: Button({
              label: "Revoke",
              variant: "danger",
              type: "submit",
              attrs: { "data-confirm": "Revoke this key?" },
            }),
          })}
        `,
    },
    {
      title: "A settings form with a save bar",
      note:
        "`saveBar` pins Unsaved changes · Discard · Save to the bottom of the screen once a field changes. Discard is a reset (every kit control goes back to its rendered value), Save submits and shows its loading state while the swap runs. It turns `guard` on, and its room is kept at the form's end, so showing it moves nothing.",
      render: () =>
        Form({
          id: "workspace",
          action: "/settings/workspace",
          saveBar: true,
          csrfToken: "masked-token",
          attrs: { "data-action": "/settings/workspace", "data-target": "#workspace", "data-swap": "outer" },
          content: FormField({
            id: "workspace-name",
            label: "Workspace name",
            control: Input({ id: "workspace-name", name: "name", value: "Acme" }),
          }),
        }),
    },
    {
      title: "Client-side validation, inline",
      note:
        "`validate: true` shows each field's constraint failure in its error slot on blur and on submit (the browser bubble is replaced), blocks the submit and focuses the first invalid field. The constraints are the native attributes, so a page without JS still validates, and the server validates regardless.",
      render: () =>
        Form({
          id: "invite",
          action: "/team/invite",
          validate: true,
          guard: true,
          attrs: { "data-action": "/team/invite", "data-target": "#invite", "data-swap": "outer" },
          content: html`
            ${FormGrid({
              fields: [
                FormField({
                  id: "invite-email",
                  label: "Email",
                  required: true,
                  control: (a) =>
                    Input({
                      id: a.id,
                      name: "email",
                      type: "email",
                      required: true,
                      requiredMessage: "An email address is required.",
                      messages: {
                        type: "That does not look like an email address.",
                      },
                    }),
                }),
                FormField({
                  id: "invite-handle",
                  label: "Handle",
                  help: "3–20 letters, digits or dashes.",
                  control: (a) =>
                    Input({
                      id: a.id,
                      name: "handle",
                      minLength: 3,
                      maxLength: 20,
                      pattern: "[a-z0-9\\-]+",
                      validateAction: "/fragments/check-handle",
                      messages: { pattern: "Lowercase letters, digits and dashes only." },
                      attrs: { "aria-describedby": a.describedBy },
                    }),
                }),
              ],
            })}${FormActions({ content: Button({ label: "Send invite", type: "submit" }) })}
          `,
        }),
    },
    {
      title: "A form that swaps itself on submit",
      note:
        "The `id` is the swap target; `error` (rAPId's `RapidFormError`) renders the banner. Field errors go on each `FormField`.",
      render: () =>
        Form({
          id: "profile",
          action: "/profile",
          attrs: { "data-action": "/profile", "data-target": "#profile", "data-swap": "outer" },
          content: html`
            ${FormGrid({
              fields: [
                FormField({
                  id: "name",
                  label: "Name",
                  required: true,
                  control: (a) => Input({ id: a.id, name: "name", value: "Ada Lovelace" }),
                }),
              ],
            })}${FormActions({ content: Button({ label: "Save", type: "submit" }) })}
          `,
        }),
    },
  ],
  "components/card-fields": [
    {
      title: "Card details, all four parts",
      note:
        "Format checks only; `luhn: true` adds the offline checksum. The number reaches your server unless the form posts to the payment processor — PCI scope is yours to decide.",
      render: () =>
        CardFields({
          name: "card",
          luhn: true,
          labels: { luhn: "Check the card number.", expired: "This card has expired." },
        }),
    },
    {
      title: "Only the parts a flow needs",
      note: "A stored card's renewal wants the number and a new expiry; a merchant-initiated charge has no CVC.",
      render: () => CardFields({ name: "stored", fields: ["number", "expiry"] }),
    },
  ],
  "components/form-field": [
    {
      title: "A field with help text",
      note:
        "Pass `control` as a function to receive `{ id, describedBy, invalid, required }` — the one field contract every control takes — and spread it.",
      render: () =>
        FormField({
          id: "email",
          label: "Email",
          required: true,
          help: "We only use it to send receipts.",
          control: (a) => Input({ name: "email", type: "email", ...a }),
        }),
    },
    {
      title: "The same field after a validation error",
      render: () =>
        FormField({
          id: "email",
          label: "Email",
          required: true,
          error: "Enter a valid address.",
          control: (a) => Input({ name: "email", type: "email", value: "ada@", ...a }),
        }),
    },
    {
      title: "Optional instead of required, label beside the control",
      note:
        '`optional` prints “(optional)” (`labels.optional`); `layout: "horizontal"` puts the label beside the control from 768px.',
      render: () =>
        FormField({
          id: "company",
          label: "Company",
          optional: true,
          layout: "horizontal",
          control: (a) => Input({ name: "company", ...a }),
        }),
    },
    {
      title: "A fieldset for a group one label cannot name",
      render: () =>
        FormFieldset({
          id: "address",
          legend: "Billing address",
          description: "As it appears on your card statement.",
          required: true,
          content: FormGrid({
            fields: [
              FormField({ id: "street", label: "Street", span: 12, control: (a) => Input({ name: "street", ...a }) }),
              FormField({ id: "city", label: "City", span: 6, control: (a) => Input({ name: "city", ...a }) }),
              FormField({ id: "zip", label: "Postcode", span: 6, control: (a) => Input({ name: "zip", ...a }) }),
            ],
          }),
        }),
    },
    {
      title: "Two fields side by side, then the actions",
      render: () =>
        html`
          ${FormGrid({
            fields: [
              FormField({
                id: "first",
                label: "First name",
                span: 6,
                control: (a) => Input({ id: a.id, name: "first" }),
              }),
              FormField({
                id: "last",
                label: "Last name",
                span: 6,
                control: (a) => Input({ id: a.id, name: "last" }),
              }),
            ],
          })}${FormActions({
            content: html`
              ${Button({ label: "Cancel", variant: "ghost" })}${Button({ label: "Save", type: "submit" })}
            `,
          })}
        `,
    },
  ],
  "components/grid": [
    {
      title: "Three stat tiles in a row",
      note:
        '12 columns; every column collapses to full width below `md` — `phoneColumns: "2"` keeps tiles two-up on a phone.',
      render: () =>
        Grid({
          phoneColumns: "2",
          items: [
            GridCol({ span: 4, content: Stat({ label: "Revenue", value: "$48,200" }) }),
            GridCol({ span: 4, content: Stat({ label: "Open", value: "12" }) }),
            GridCol({ span: 4, content: Stat({ label: "Overdue", value: "3", tone: "danger" }) }),
          ],
        }),
    },
    {
      title: "A span per breakpoint",
      note:
        "An object span is mobile first: `{ xs: 6, md: 4, xl: 3 }` is two-up on a phone, three across from 768px and four from 1200px (`col-xs-6 col-md-4 col-xl-3`). A main column and an aside: `{ sm: 6, lg: 8 }` beside `{ sm: 6, lg: 4 }`.",
      render: () =>
        Grid({
          gap: "sm",
          items: ["Revenue", "Open", "Overdue", "Paid"].map((label) =>
            GridCol({ span: { xs: 6, md: 4, xl: 3 }, content: Stat({ label, value: "12" }) })
          ),
        }),
    },
  ],
  "components/input": [
    {
      title: "A search in the header that / opens",
      note:
        "It rests as a button; `/` pressed outside a field opens and focuses it, and it folds back when left empty.",
      render: () =>
        Input({ id: "site-search", name: "q", type: "search", expand: { key: "/" }, placeholder: "Search…" }),
    },
    {
      title: "A code typed as text, with the number pad",
      note:
        '`inputmode` picks the phone keyboard without making the field `type="number"` (which drops leading zeros and adds a spinner).',
      render: () => Input({ name: "order", inputmode: "numeric", autocomplete: "off", placeholder: "Order number" }),
    },
    {
      title: "A work email: only these domains",
      note:
        "The local part is the field (`name`), the domain a select named `<name>-domain` (fixed text with one domain). Join the two on the server with `emailFrom()` from `@tundralibs/ui/shared/compose`.",
      render: () =>
        Input({
          id: "work-email",
          name: "email",
          type: "email",
          required: true,
          domains: ["acme.com", "acme.io"],
          value: "ada@acme.io",
        }),
    },
    {
      title: "A phone with its country code",
      note: "`<name>-country` + `<name>`; `telFrom()` joins them.",
      render: () =>
        Input({
          id: "phone",
          name: "phone",
          type: "tel",
          countries: [{ code: "+1", label: "US" }, { code: "+44", label: "UK" }],
        }),
    },
    {
      title: "The same, with flags",
      note:
        "The library ships no flag artwork. `flag` takes any `Html`, so wrap a licensed set in `raw()` once. These five are drawn by hand in `examples/shared/flags.ts`.",
      render: () => Input({ id: "phone-flags", name: "phone", type: "tel", countries: sampleCountries }),
    },
    {
      title: "A website with the scheme fixed",
      note: "The scheme is submitted as a hidden `<name>-scheme`; `urlFrom()` joins it.",
      render: () => Input({ id: "site", name: "website", type: "url", scheme: "https://", placeholder: "acme.com" }),
    },
    {
      title: "An amount with a prefix and a suffix",
      render: () =>
        Input({ id: "price", name: "price", type: "number", prefix: "$", suffix: "per seat", min: 0, step: "any" }),
    },
    {
      title: "A title with a character counter",
      render: () => Input({ id: "title", name: "title", maxLength: 60, counter: true, value: "Quarterly invoice run" }),
    },
    {
      title: "A search box with its clear button",
      note:
        'On by default for `type: "search"`; clearing fires `input`, so a `filter.js` scope resets. `clearable: false` drops it.',
      render: () =>
        Input({
          id: "q",
          name: "q",
          type: "search",
          placeholder: "Search invoices",
          attrs: { "data-table-search": "" },
        }),
    },
    {
      title: "A required email field",
      render: () => Input({ id: "email", name: "email", type: "email", placeholder: "you@acme.com", required: true }),
    },
    {
      title: "Constraints the browser enforces",
      note:
        "Typed props for the native attributes; with `Form({ validate: true })` the failures show inline, `messages` replaces the browser's wording per rule.",
      render: () =>
        Input({
          id: "seats",
          name: "seats",
          type: "number",
          min: 1,
          max: 500,
          step: 1,
          required: true,
          messages: { min: "At least one seat.", max: "Contact sales above 500 seats." },
        }),
    },
    {
      title: "A search box with an icon",
      render: () =>
        InputIcon({
          icon: Icon("search", { size: 16 }),
          control: Input({ type: "search", placeholder: "Search invoices" }),
        }),
    },
    {
      title: "An amount with a currency prefix",
      render: () =>
        InputGroup({
          start: "$",
          control: Input({ name: "amount", extraClass: "input-group__control", placeholder: "0.00" }),
        }),
    },
    { title: "A floating label", render: () => FloatingInput({ id: "company", name: "company", label: "Company" }) },
    {
      title: "Password: the bare control",
      note:
        "`reveal: false` gives the native control alone — for an `InputGroup`, or a page that must not offer to reveal the value.",
      render: () => Input({ id: "pw-bare", name: "password", type: "password", reveal: false }),
    },
    {
      title: 'Sign-in: current password with Show/Hide (what `Input({ type: "password" })` renders)',
      render: () =>
        Input({ id: "current", name: "password", type: "password", required: true, autocomplete: "current-password" }),
    },
    {
      title: "Password: sign-up, with the strength bar and a confirm field",
      note:
        "`strengthMin` makes anything below Good invalid; `match` on the confirm field checks equality. Both need `Form({ validate: true })` to show inline; the server still validates.",
      render: () =>
        html`
          ${FormField({
            id: "new-password",
            label: "Password",
            required: true,
            help: "At least 12 characters, mixed case, a number.",
            control: (a) =>
              Input({
                id: a.id,
                name: "password",
                type: "password",
                required: true,
                minLength: 12,
                autocomplete: "new-password",
                strength: true,
                strengthMin: 3,
                messages: { minLength: "Use at least 12 characters.", strength: "Choose a stronger password." },
              }),
          })}${FormField({
            id: "confirm",
            label: "Confirm password",
            required: true,
            control: (a) =>
              Input({
                id: a.id,
                name: "confirm",
                type: "password",
                required: true,
                autocomplete: "new-password",
                match: "#new-password",
                messages: { match: "The passwords do not match." },
              }),
          })}
        `,
    },
    {
      title: "Masked fields: a card number and a price",
      note:
        "`mask` formats as you type and keeps the caret; `currency` posts the raw number through a hidden input when the script runs, the text as typed without it. `custom` follows `maskPattern` (`#` digit, `A` letter, `*` either).",
      render: () =>
        html`
          <div class="stack stack--sm">${Input({
            id: "card",
            name: "card",
            mask: "card",
            autocomplete: "cc-number",
          })}${Input({
            id: "price",
            name: "price",
            mask: "currency",
            maskCurrency: "EUR",
            maskLocale: "de-DE",
          })}${Input({
            id: "ref",
            name: "ref",
            mask: "custom",
            maskPattern: "AA-####",
          })}</div>
        `,
    },
  ],
  "components/menu": [
    {
      title: "A navigation menu with a section",
      note: "Give it an `id` when a page has more than one menu with submenus — sublist ids derive from it.",
      render: () =>
        Menu({
          id: "settings-nav",
          items: [
            { label: "General", href: "/settings", active: true },
            { label: "Billing", href: "/settings/billing" },
            {
              label: "Team",
              expanded: true,
              children: [{ label: "Members", href: "/settings/team" }, { label: "Roles", href: "/settings/roles" }],
            },
          ],
        }),
    },
    {
      title: "Counts beside the entries",
      note:
        "`badge` sits after the label, outside `.menu__link-label`, so a collapsed sidebar's tooltips and flyout titles read the label alone. A folded parent can carry its children's sum. On the rail the badge hides; a `danger` one (or `alert: true`) leaves a dot on the icon.",
      render: () =>
        Menu({
          id: "console-nav",
          items: [
            { label: "Tickets", href: "/tickets", badge: 6 },
            { label: "Abuse reports", href: "/abuse", badge: 2, badgeTone: "danger" },
            {
              label: "Link setup",
              badge: 2,
              children: [{ label: "Domains", href: "/domains", badge: 2 }, { label: "Tags", href: "/tags" }],
            },
          ],
        }),
    },
  ],
  "components/modal": [
    {
      title: "Ask before a destructive action",
      note:
        "Render `ConfirmModal` once per page (the core template does); then any link, button or submit button with `data-confirm` asks there first, and Confirm carries on with the same click — the same submitter, the same swap.",
      render: () =>
        html`
          ${Button({
            label: "Delete project",
            variant: "danger",
            type: "submit",
            attrs: { "data-confirm": "Delete the project and its 42 links?", "data-confirm-label": "Delete" },
          })}${ConfirmModal()}
        `,
    },
    {
      title: "Reopen a modal after a failed submit",
      note: "`open` shows it as soon as it is on the page, on load or when the form's swap brings it back.",
      render: () =>
        Modal({
          id: "new-key",
          title: "New API key",
          open: true,
          body: html`
            <p>Name the key so you can tell it apart later.</p>
          `,
        }),
    },
    {
      title: "A confirmation dialog",
      note: 'A native `<dialog>`; any `[data-modal-open="#id"]` opens it, Escape and the backdrop close it.',
      render: () =>
        html`
          ${Button({
            label: "Delete invoice",
            variant: "danger",
            attrs: { "data-modal-open": "#confirm-delete" },
          })}${Modal({
            id: "confirm-delete",
            title: "Delete INV-2048?",
            body: html`
              <p>This cannot be undone.</p>
            `,
            footer: html`
              ${Button({ label: "Cancel", variant: "ghost", attrs: { "data-dismiss": "" } })}${Button({
                label: "Delete",
                variant: "danger",
                attrs: {
                  "data-action": "/invoices/INV-2048/delete",
                  "data-method": "post",
                  "data-target": "#invoices",
                  "data-swap": "outer",
                },
              })}
            `,
          })}
        `,
    },
  ],
  "components/navbar": [
    {
      title: "The top bar of a marketing or docs site",
      render: () =>
        Navbar({
          brand: "Acme",
          links: [{ href: "/", label: "Home", active: true }, { href: "/docs", label: "Docs" }, {
            href: "/pricing",
            label: "Pricing",
          }],
          actions: Button({ label: "Sign in", size: "sm", href: "/signin" }),
        }),
    },
    {
      title: "Dropdowns and a mega panel",
      note:
        "A link with `items` opens a dropdown, one with `mega` a panel as wide as the bar. A parent with an `href` stays a link and gets a small button beside it for the panel. An `active` link inside a panel marks its parent as the current section.",
      render: () =>
        Navbar({
          id: "site",
          brand: "Acme",
          links: [
            {
              label: "Product",
              mega: [
                {
                  title: "Build",
                  items: [
                    { href: "/links", label: "Short links", description: "Branded, editable, expiring." },
                    { href: "/qr", label: "QR codes", description: "A code for every link." },
                  ],
                },
                {
                  title: "Measure",
                  items: [{ href: "/analytics", label: "Analytics", icon: Icon("trendUp", { size: 16 }) }],
                },
              ],
              featured: html`
                <p class="text-semibold">New: link pages</p>
              `,
            },
            {
              href: "/docs",
              label: "Docs",
              children: [{ href: "/docs/start", label: "Getting started" }, {
                href: "/docs/api",
                label: "API reference",
                active: true,
              }],
            },
            { href: "/pricing", label: "Pricing" },
          ],
        }),
    },
    {
      title: "Panels that also open on hover",
      note:
        "`hover` adds a resting mouse to the ways in; a click, a tap and the keyboard work the same with or without it.",
      render: () =>
        Navbar({
          id: "top",
          brand: "Acme",
          hover: true,
          links: [{
            label: "Company",
            children: [{ href: "/about", label: "About" }, { href: "/careers", label: "Careers" }],
          }],
        }),
    },
    {
      title: "A bar that lifts on scroll, marks the current link and folds what does not fit",
      note:
        '`scroll: "shadow"` adds a shadow once the page has moved (`"hide"` slides the bar away on the way down). `indicator` draws a bar under the current link that glides after the pointer. `overflow: "more"` folds the links that do not fit into a trailing More panel from 768px.',
      render: () =>
        Navbar({
          id: "docs-bar",
          brand: "Acme",
          scroll: "shadow",
          indicator: true,
          overflow: "more",
          links: [
            { href: "/", label: "Overview" },
            { href: "/features", label: "Features" },
            { href: "/integrations", label: "Integrations" },
            { href: "/customers", label: "Customers" },
            { href: "/pricing", label: "Pricing", active: true },
            { href: "/changelog", label: "Changelog" },
          ],
        }),
    },
  ],
  "components/otp": [
    {
      title: "A six-digit SMS code",
      note:
        'One `autocomplete="one-time-code"` input submits under `name`; the cells are an enhancement. `autosubmit` submits the form when the last cell fills.',
      render: () =>
        Otp({ id: "sms-code", name: "code", label: "Enter the code we texted you", groups: 3, autosubmit: true }),
    },
    {
      title: "The reply after a wrong code",
      note:
        'Inside a `form[data-action]` the cells already show `checking` while the request runs. A reply that swaps the Otp back in with `state: "bad"` shakes it once, clears the cells and focuses the first. `ok` shows a tick. An app can also dispatch `otp:ok` / `otp:bad` on the root.',
      render: () =>
        Otp({
          id: "sms-code",
          name: "code",
          label: "Enter the code we texted you",
          state: "bad",
          error: "That code did not work. Try again.",
          autosubmit: true,
        }),
    },
  ],
  "components/page-header": [
    {
      title: "A page title with breadcrumb and actions",
      render: () =>
        PageHeader({
          title: "INV-2048",
          subtitle: "Northwind Traders · due 15 Oct",
          breadcrumb: Breadcrumb({ items: [{ label: "Invoices", href: "/invoices" }, { label: "INV-2048" }] }),
          actions: html`
            ${Button({ label: "Send reminder", variant: "outline" })}${Button({ label: "Record payment" })}
          `,
        }),
    },
  ],
  "components/pagination": [
    {
      title: "Pages of a table, swapped in place",
      note:
        '`target` makes every link a rAPId swap of that region with history push; leave it out for plain links. Below 576px the row folds to prev · "Page 3 of 12" · next.',
      render: () =>
        Pagination({ page: 3, totalPages: 12, buildHref: (p) => `/invoices?page=${p}`, target: "#invoices" }),
    },
  ],
  "components/popover": [
    {
      title: "A profile card on a name",
      render: () =>
        Popover({
          id: "ada-card",
          trigger: PopoverTrigger({ controls: "ada-card", label: "Ada Lovelace" }),
          content: html`
            <div class="popover__header"><span class="popover__title">Ada Lovelace</span></div>
            <p>Finance · joined 2024</p>
          `,
        }),
    },
    {
      title: "Loaded on first open",
      render: () =>
        Popover({
          id: "ada-card",
          trigger: PopoverTrigger({ controls: "ada-card", label: "Ada Lovelace" }),
          loadFrom: "/fragments/people/ada",
        }),
    },
  ],
  "components/progress": [
    {
      title: "Storage used",
      render: () => Progress({ value: 7.2, max: 10, ariaLabel: "Storage used, 7.2 of 10 GB" }),
    },
    {
      title: "An import with its label and percentage",
      note:
        "A `label` or `showValue` wraps the bar in a `.progress-field`; `tone` colours the fill. The text is rendered here: re-render it (a swap) as the work moves on.",
      render: () =>
        Progress({ id: "import", value: 640, max: 1000, label: "Importing rows", showValue: true, tone: "accent" }),
    },
    {
      title: "Work of unknown length",
      note: "No `value`: the fill travels the track, and keeps moving slowly under reduced motion.",
      render: () => Progress({ indeterminate: true, label: "Connecting to the registry" }),
    },
    {
      title: "A ring with the value in its centre",
      note: "`format` writes the centre text and the ring's `aria-valuetext`.",
      render: () =>
        ProgressRing({
          value: 3,
          max: 5,
          size: "lg",
          tone: "success",
          showValue: true,
          format: (value, max) => `${value}/${max}`,
          label: "Setup steps",
        }),
    },
    {
      title: "Disk used, as a measurement",
      note:
        "A `Meter` is a reading within a range, not the progress of a task. With `optimum: 0` low is good: past `high` the fill turns to the danger colour. Colour is for the eye only, so `format` says it in words.",
      render: () =>
        Meter({
          value: 91,
          max: 100,
          low: 60,
          high: 85,
          optimum: 0,
          label: "Disk",
          showValue: true,
          format: (value, _min, max) => `${value} of ${max} GB, nearly full`,
        }),
    },
    { title: "Something is loading", render: () => Spinner({ ariaLabel: "Loading invoices" }) },
  ],
  "components/segmented": [
    {
      title: "A status filter",
      note:
        'A real radio group that submits under `name`; `inputAttrs: { "data-table-filter": "" }` wires it to the client-side filter.',
      render: () =>
        Segmented({
          id: "status",
          name: "status",
          ariaLabel: "Status",
          value: "",
          options: [{ value: "", label: "All" }, { value: "open", label: "Open" }, { value: "paid", label: "Paid" }],
          inputAttrs: { "data-table-filter": "" },
        }),
    },
    {
      title: "A period switch whose text turns at the thumb's edge",
      note:
        '`indicator: "clip"` paints a copy of the labels in the checked style, clipped to the thumb: it slides with a click and jumps with the arrow keys.',
      render: () =>
        Segmented({
          id: "period",
          name: "period",
          ariaLabel: "Period",
          value: "week",
          indicator: "clip",
          options: [{ value: "day", label: "Day" }, { value: "week", label: "Week" }, {
            value: "month",
            label: "Month",
          }],
        }),
    },
  ],
  "components/select": [
    {
      title: "A small select beside a small input",
      note: "`size` takes the same `sm` / `md` / `lg` as `Input`, so a filter row lines up.",
      render: () =>
        html`
          <div class="cluster">${Input({ name: "q", type: "search", size: "sm", placeholder: "Filter" })}${Select({
            name: "status",
            size: "sm",
            ariaLabel: "Status",
            options: [{ value: "", label: "Any status" }, { value: "active", label: "Active" }],
          })}</div>
        `,
    },
    {
      title: "A long list, searchable",
      note:
        "Search is on by default: typing filters the options and Enter takes the first match. `searchable: false` keeps a plain type-ahead.",
      render: () =>
        Select({
          id: "timezone",
          name: "timezone",
          value: "Europe/Berlin",
          labels: { searchPlaceholder: "Search time zones…" },
          options: ["America/New_York", "Asia/Kolkata", "Asia/Tokyo", "Europe/Berlin", "Europe/London", "UTC"].map((
            zone,
          ) => ({ value: zone, label: zone.replace("_", " ") })),
        }),
    },
    {
      title: "Options with a lead",
      note:
        "`lead` is any `Html` before the label in the list, and beside the value in the closed field — a flag, an avatar, a colour swatch.",
      render: () =>
        Select({
          id: "market",
          name: "market",
          value: "de",
          options: [{ value: "fr", label: "France", lead: flags.fr }, {
            value: "de",
            label: "Germany",
            lead: flags.de,
          }],
        }),
    },
    {
      title: "A plan picker",
      note: "Looks like the combobox; a native `<select>` carries `name` and is what submits.",
      render: () =>
        Select({
          id: "plan",
          name: "plan",
          value: "team",
          options: [{ value: "free", label: "Free" }, { value: "team", label: "Team" }, {
            value: "enterprise",
            label: "Enterprise",
          }],
        }),
    },
  ],
  "components/sidebar": [
    {
      title: "App navigation, collapsible to icons",
      render: () =>
        Sidebar({
          id: "nav",
          brand: "Acme",
          collapsible: true,
          items: [
            { label: "Dashboard", href: "/", icon: Icon("dashboard", { size: 18 }), active: true },
            { label: "Invoices", href: "/invoices", icon: Icon("invoice", { size: 18 }) },
          ],
        }),
    },
    {
      title: "An app console: an action and a switcher on top, groups, a usage card, the toggle on the edge",
      note:
        "Text in `.sidebar__label` folds to its icon on the collapsed rail; `foot` hides there; `labels.nav` names the nav.",
      render: () =>
        Sidebar({
          id: "console-nav",
          brand: "Acme",
          head: html`${
            Button({
              label: html`<span class="sidebar__label">Create link</span>`,
              iconStart: Icon("plus", { size: 16 }),
            })
          }${
            Dropdown({
              id: "org",
              trigger: html`${Icon("home", { size: 16 })}<span class="sidebar__label">Acme Inc.</span>`,
              triggerClass: "btn btn--outline btn--block",
              searchable: false,
              content: html`
                <ul class="menu__list">
                  <li><a class="menu__link" href="/orgs/globex">Globex</a></li>
                </ul>
              `,
            })
          }`,
          items: [{ label: "Links", href: "/links", icon: Icon("link", { size: 18 }), active: true }],
          sections: [{
            label: "Workspace",
            items: [{ label: "Domains", href: "/domains", icon: Icon("globe", { size: 18 }) }],
          }],
          foot: html`
            <div class="card">
              <div
                class="card__body stack stack--sm"><p class="text-sm">1,240 of 2,000 links</p>${Progress({
                  value: 62,
                  ariaLabel: "Links used",
                })}<a class="text-sm" href="/billing">Upgrade</a></div>
            </div>
          `,
          labels: { nav: "Console" },
          collapsible: { position: "edge" },
        }),
    },
    {
      title: "The drawer toggle for a header",
      note: "`SidebarLayout` renders one for you; use this when the header carries its own.",
      render: () => SidebarToggle({ targetId: "nav", label: "Menu" }),
    },
    {
      title: "Collapsed state from a cookie, a shortcut and a resizable edge",
      note:
        "`collapsed` renders the rail (or the full sidebar) on the server, so nothing snaps in after the first paint; it wins over the choice the script stored. Keep it in a cookie from `sidebar:collapse` (`detail.collapsed`) and pass it back on the next render. `shortcut` makes a key toggle it; `resizable` adds a drag handle on the end edge (`sidebar:resize`, `detail.width`).",
      render: () =>
        Sidebar({
          id: "app-nav",
          brand: "Acme",
          collapsed: true,
          collapsible: { shortcut: "[" },
          resizable: true,
          items: [
            { label: "Dashboard", href: "/", icon: Icon("dashboard", { size: 18 }), active: true },
            { label: "Invoices", href: "/invoices", icon: Icon("invoice", { size: 18 }) },
          ],
        }),
    },
  ],
  "components/skeleton": [
    {
      title: "A table region while it loads",
      note: "Render it as the initial content of a `data-load` region; the server's fragment replaces it.",
      render: () =>
        html`
          <div id="orders" data-load data-action="/fragments/orders">${SkeletonTable({
            rows: 3,
            columns: [["lg", "sm", "xs"], ["lg", "sm", "xs"]],
          })}</div>
        `,
    },
    { title: "A card placeholder", render: () => SkeletonCard() },
  ],
  "components/slider": [
    {
      title: "Worker count with a live value",
      render: () =>
        Slider({
          id: "workers",
          name: "workers",
          label: "Concurrency",
          min: 1,
          max: 32,
          value: 8,
          unit: "workers",
          unitOne: "worker",
        }),
    },
    {
      title: "In a FormField, value without a second label",
      render: () =>
        FormField({
          label: "Position size",
          id: "size",
          control: Slider({ id: "size", name: "size", showValue: true, min: 0, max: 500, step: 50, value: 150 }),
        }),
    },
    {
      title: "A price range",
      note:
        "`range: true` renders two native range inputs over one track. They post as `price` and `price_end`, stop `minGap` apart, and `labels` names each thumb.",
      render: () =>
        Slider({
          id: "price",
          name: "price",
          label: "Price",
          range: true,
          min: 0,
          max: 500,
          step: 10,
          value: 120,
          valueEnd: 380,
          minGap: 20,
          unit: "USD",
          labels: { from: "Lowest price", to: "Highest price" },
        }),
    },
  ],
  "components/stat": [
    {
      title: "A KPI with its trend",
      render: () => Stat({ label: "Revenue (30d)", value: "$48,200", trend: { label: "+12.4%", direction: "up" } }),
    },
    {
      title: "With a sparkline",
      note: "The line is an inline SVG the server draws from the numbers — no chart engine on the page.",
      render: () =>
        Stat({
          label: "Signups (30d)",
          value: "1,284",
          tone: "accent",
          trend: { label: "+8.2%", direction: "up" },
          sparkline: [12, 18, 14, 22, 26, 24, 31, 29, 36, 40],
          sparklineLabel: "Daily signups over the last 30 days, rising",
          sparklineLabels: [
            "1 Sep",
            "4 Sep",
            "7 Sep",
            "10 Sep",
            "13 Sep",
            "16 Sep",
            "19 Sep",
            "22 Sep",
            "25 Sep",
            "28 Sep",
          ],
        }),
    },
    {
      title: "A figure that opens the list behind it",
      note:
        "`href` makes the label a link stretched over the tile — over the whole card when the stat is a card's body; `note` is the line under the value.",
      render: () =>
        Card({
          body: Stat({
            label: "Suspended",
            value: "12",
            tone: "warning",
            note: "+3 this month",
            href: "/organisations?status=suspended",
          }),
        }),
    },
    {
      title: "How much of a limit is used",
      note: "`meter` takes a `Meter` or a `Progress` and sets it under the note. Give the gauge a name of its own.",
      render: () =>
        Stat({
          label: "Storage",
          value: "62 GB",
          note: "of 100 GB",
          meter: Meter({ value: 62, size: "sm", ariaLabel: "Storage used" }),
        }),
    },
  ],
  "components/switch": [
    {
      title: "A setting with its consequence",
      render: () =>
        Switch({
          name: "two_factor",
          label: "Two-factor authentication",
          hint: "Required for admins from 1 Oct.",
          checked: true,
        }),
    },
    {
      title: "A word that follows the state",
      note:
        "Both words are rendered (`labels` replaces On and Off); CSS shows the one matching the checkbox, so no script swaps the text.",
      render: () => Switch({ name: "analytics", checked: true, showState: true }),
    },
  ],
  "components/tabs": [
    {
      title: "Pills whose text changes colour at the pill's edge",
      note:
        '`indicator: "clip"`: a copy of the strip in the selected style is clipped to the selected tab and the clip slides on a click (the arrow keys jump). `TabLinks` takes it too.',
      render: () =>
        Tabs({
          id: "range",
          variant: "pills",
          indicator: "clip",
          ariaLabel: "Range",
          items: [
            {
              id: "range-7d",
              label: "7 days",
              content: html`
                <p>Last week.</p>
              `,
            },
            {
              id: "range-30d",
              label: "30 days",
              content: html`
                <p>Last month.</p>
              `,
            },
          ],
        }),
    },
    {
      title: "Tabs that are pages",
      note:
        'Each tab is a link to its own URL; the page below is that URL\'s. The current one is `aria-current="page"`.',
      render: () =>
        TabLinks({
          ariaLabel: "Analytics",
          items: [
            { label: "Clicks", href: "/analytics", active: true },
            { label: "Conversions", href: "/conversions", count: 12 },
          ],
        }),
    },
    {
      title: "Settings sections",
      note: "A `#tab-<id>` link deep-links to a tab, so a sidebar can point at `settings#tab-billing`.",
      render: () =>
        Tabs({
          id: "settings",
          items: [
            {
              id: "general",
              label: "General",
              content: html`
                <p>Company name, timezone.</p>
              `,
            },
            {
              id: "billing",
              label: "Billing",
              content: html`
                <p>Plan and invoices.</p>
              `,
            },
          ],
        }),
    },
    {
      title: "A vertical list of pills, one of them unavailable",
      note:
        '`orientation: "vertical"` puts the list beside the panels from 768px (Up / Down move between tabs); `variant: "pills"` fills the selected tab instead of underlining it. A `disabled` tab is shown but cannot be chosen.',
      render: () =>
        Tabs({
          id: "account",
          orientation: "vertical",
          variant: "pills",
          ariaLabel: "Account",
          items: [
            {
              id: "profile",
              label: "Profile",
              content: html`
                <p>Name and photo.</p>
              `,
            },
            {
              id: "security",
              label: "Security",
              content: html`
                <p>Password and two-step sign-in.</p>
              `,
            },
            {
              id: "sso",
              label: "Single sign-on",
              disabled: true,
              content: html`
                <p>On the Business plan.</p>
              `,
            },
          ],
        }),
    },
    {
      title: "A section nav beside the page",
      note: "`TabLinks` takes the same `orientation` and `variant`.",
      render: () =>
        TabLinks({
          ariaLabel: "Account",
          orientation: "vertical",
          items: [{ label: "Profile", href: "/account", active: true }, {
            label: "Security",
            href: "/account/security",
          }],
        }),
    },
  ],
  "components/textarea": [
    {
      title: "A note that grows, with a counter",
      render: () =>
        Textarea({
          id: "memo",
          name: "memo",
          rows: 2,
          maxLength: 280,
          counter: true,
          autosize: true,
          placeholder: "Anything the customer should know…",
        }),
    },
    {
      title: "A note",
      render: () => Textarea({ id: "note", name: "note", rows: 4, placeholder: "Anything the customer should know…" }),
    },
  ],
  "components/timepicker": [
    {
      title: "A time in a form field",
      note:
        'Posts `HH:MM` under `name`; without JS it is a native `<input type="time">`. `Input({ type: "time" })` renders this too.',
      render: () =>
        FormField({
          id: "pickup",
          label: "Pickup",
          help: "Between 08:00 and 18:00.",
          control: (a) =>
            TimePicker({
              id: a.id,
              name: "pickup",
              value: "09:30",
              min: "08:00",
              max: "18:00",
              step: 30,
              required: true,
            }),
        }),
    },
    {
      title: "A scheduled send, in UTC",
      render: () => TimePicker({ id: "send-at", name: "send_at", value: "14:00", zone: "UTC", ariaLabel: "Send at" }),
    },
  ],
  "components/timeline": [
    {
      title: "An invoice's history",
      render: () =>
        Timeline({
          items: [
            { title: "Sent", meta: "1 Sep", status: "done" },
            { title: "Reminder sent", meta: "15 Sep", status: "done" },
            { title: "Payment due", meta: "1 Oct", status: "current" },
          ],
        }),
    },
  ],
  "components/toast": [
    {
      title: "A delete that can be undone",
      note:
        "The form posts the delete; with the runtime the row folds away and the post waits for the ring to run out, so Undo needs no server route.",
      render: () =>
        html`
          ${UndoToast({ id: "undo-file", ms: 12000 })}<ul class="list-group">
            <li id="file-42" data-undo-row><span>brand-guide.pdf</span><form method="post" ${renderAttrs({
              action: "/files/42/delete",
              "data-action": "/files/42/delete",
              "data-target": "#file-42",
              "data-swap": "outer",
              ...undoAttrs({ toast: "#undo-file", message: "“brand-guide.pdf” deleted" }),
            })}>${Button({ label: "Delete", type: "submit", variant: "ghost", size: "sm" })}</form></li>
          </ul>
        `,
    },
    {
      title: "A stacked region, and an undo toast that counts down",
      render: () =>
        ToastRegion({
          stack: true,
          toasts: [
            Toast({
              variant: "ink",
              body: "Project archived",
              action: { label: "Undo" },
              countdown: "ring",
              autoDismissMs: 8000,
            }),
          ],
        }),
    },
    {
      title: "A success toast with an action",
      note:
        'Return this from a route the trigger appends into `#toast-region` (`data-target="#toast-region" data-swap="append"`).',
      render: () =>
        Toast({
          tone: "success",
          body: "Reminder sent to Contoso Ltd",
          action: {
            label: "Undo",
            attrs: {
              "data-action": "/invoices/INV-2047/remind/undo",
              "data-method": "post",
              "data-target": "#toast-region",
              "data-swap": "append",
            },
          },
          dismissible: true,
          autoDismissMs: 6000,
        }),
    },
    { title: "The region the shell renders once", render: () => ToastRegion() },
    {
      title: "Toasts at the top, centred",
      note: "`createCoreTemplate({ toastRegion: { position } })` sets the same on the shared region.",
      render: () => ToastRegion({ position: "top-center", max: 3 }),
    },
  ],
  "components/toolbar": [
    {
      title: "Search and filters, with the primary action at the end",
      render: () =>
        Toolbar({
          start: html`
            ${Input({
              type: "search",
              size: "sm",
              placeholder: "Search invoices",
              attrs: { "data-table-search": "" },
            })}${Select({
              placeholder: "All statuses",
              options: [{ value: "open", label: "Open" }, { value: "paid", label: "Paid" }],
            })}
          `,
          end: Button({ label: "New invoice", size: "sm" }),
        }),
    },
  ],
  "components/tooltip": [
    {
      title: "An icon button's name on hover",
      note:
        "`tipAttrs` shows the name the button already has in the shared bubble, on hover and keyboard focus. tooltip.js keeps it on screen; the pointer can move onto it and Escape hides it.",
      render: () =>
        Button({
          iconOnly: true,
          variant: "ghost",
          iconStart: Icon("folder", { size: 16 }),
          label: "Archive",
          attrs: tipAttrs("Archive"),
        }),
    },
    {
      title: "Why a control is disabled",
      note:
        "An `InfoTip` beside it explains, in a bubble that describes its (i) button. `side` picks the edge; it flips when there is no room. A longer sentence wraps.",
      render: () =>
        html`<span class="cluster">${Button({ label: "Delete", variant: "danger", disabled: true })}${
          InfoTip({
            id: "delete-tip",
            side: "bottom",
            ariaLabel: "Why delete is off",
            content: "Sent invoices cannot be deleted — void it and the client gets a credit note.",
          })
        }</span>`,
    },
  ],
  "components/wizard": [
    {
      title: "A three-step checkout",
      render: () =>
        Wizard({
          id: "checkout",
          steps: [{ label: "Cart", status: "done" }, { label: "Payment", status: "active" }, { label: "Review" }],
          content: html`
            <p>Card details go here.</p>
          `,
        }),
    },
  ],

  /* ---------------------------------------------------------- layouts */
  "layouts/article": [
    {
      title: "A blog post with a table of contents",
      render: () =>
        ArticleLayout({
          header: Navbar({ brand: "Acme", links: [{ href: "/blog", label: "Blog", active: true }] }),
          content: html`
            <article>
              <h1>Why we moved to invoices-as-code</h1>
              <p>…</p>
            </article>
          `,
          aside: Menu({ items: [{ label: "Background", href: "#background" }, { label: "The move", href: "#move" }] }),
        }),
    },
  ],
  "layouts/auth": [
    {
      title: "A sign-in page",
      render: () =>
        AuthLayout({
          brand: "Acme",
          split: true,
          narrative: html`
            <h2>Welcome back</h2>
            <p>Invoices, payments and reports in one place.</p>
          `,
          content: Form({
            id: "signin",
            action: "/signin",
            content: html`
              ${FormField({
                id: "email",
                label: "Email",
                control: (a) => Input({ id: a.id, name: "email", type: "email" }),
              })}${FormActions({ content: Button({ label: "Sign in", type: "submit", block: true }) })}
            `,
          }),
        }),
    },
  ],
  "layouts/docs": [
    {
      title: "Documentation with side navigation and an on-this-page list",
      render: () =>
        DocsLayout({
          header: Navbar({ brand: "Acme Docs" }),
          navId: "docs-nav",
          nav: Sidebar({
            id: "docs-nav",
            items: [{ label: "Getting started", href: "/docs", active: true }, { label: "API", href: "/docs/api" }],
          }),
          content: html`
            <h1>Getting started</h1>
            <p>…</p>
          `,
          toc: Menu({ items: [{ label: "Install", href: "#install" }, { label: "First page", href: "#first-page" }] }),
        }),
    },
  ],
  "layouts/focus": [
    {
      title: "A checkout with no distractions",
      render: () =>
        FocusLayout({
          header: html`
            <a class="navbar__brand" href="/">Acme</a>
          `,
          content: Wizard({
            id: "checkout",
            steps: [{ label: "Cart", status: "done" }, { label: "Payment", status: "active" }],
            content: html`
              <p>…</p>
            `,
          }),
        }),
    },
  ],
  "layouts/rail": [
    {
      title: "An icon rail that becomes a tab bar on phones",
      render: () =>
        RailLayout({
          brand: "A",
          items: [
            { href: "/", label: "Home", icon: Icon("dashboard", { size: 20 }), active: true },
            { href: "/invoices", label: "Invoices", icon: Icon("invoice", { size: 20 }) },
            { href: "/settings", label: "Settings", icon: Icon("settings", { size: 20 }) },
          ],
          end: Avatar({ initials: "AL", size: "sm" }),
          content: html`
            <h1>Home</h1>
          `,
        }),
    },
    {
      title: "Labelled tabs on a phone, the rest behind More",
      note:
        "`tabBar.showLabels` puts each item's `label` under its icon on the phone tab bar (the desktop rail stays icon-only). With more items than `max` (5), the first four stay on the bar and the rest open from a More tab in a bottom `Sheet`. The bar sits above the home indicator once the viewport meta has `viewport-fit=cover`, and `--layout-tabbar-height` tells anything else pinned to the bottom how high it is.",
      render: () =>
        RailLayout({
          items: [
            { href: "/", label: "Home", icon: Icon("home", { size: 20 }), active: true },
            { href: "/links", label: "Links", icon: Icon("link", { size: 20 }) },
            { href: "/stats", label: "Stats", icon: Icon("trendUp", { size: 20 }) },
            { href: "/domains", label: "Domains", icon: Icon("globe", { size: 20 }) },
            { href: "/team", label: "Team", icon: Icon("users", { size: 20 }) },
            { href: "/settings", label: "Settings", icon: Icon("settings", { size: 20 }) },
          ],
          tabBar: { showLabels: true },
          content: html`
            <h1>Home</h1>
          `,
        }),
    },
  ],
  "layouts/sidebar": [
    {
      title: "The admin frame",
      note: "The layout renders the drawer toggle for phones; the sidebar's `id` must equal `sidebarId`.",
      render: () =>
        SidebarLayout({
          sidebarId: "nav",
          header: Navbar({
            brand: "Acme",
            actions: Button({ label: "Dark", size: "sm", variant: "outline", attrs: { "data-theme-toggle": "" } }),
          }),
          sidebar: Sidebar({
            id: "nav",
            collapsible: true,
            items: [{ label: "Dashboard", href: "/", active: true }, { label: "Invoices", href: "/invoices" }],
          }),
          content: html`
            <div class="stack stack--lg">${PageHeader({ title: "Dashboard" })}<p>…</p></div>
          `,
        }),
    },
    {
      title: "A tab bar on a phone",
      note:
        "Below 768px `tabBar` puts the pages at the foot of the window instead of behind the drawer button, so list every page: what does not fit `max` (5) waits behind More. An item without an `href` is a button that does what its `attrs` say. `moreStart` and `moreEnd` go above and under the list in the More sheet.",
      render: () =>
        SidebarLayout({
          sidebarId: "nav",
          header: Navbar({ brand: "Acme" }),
          sidebar: Sidebar({
            id: "nav",
            items: [
              { label: "Home", href: "/", icon: "home", active: true },
              { label: "Links", href: "/links", icon: "link" },
              { label: "Alerts", href: "/alerts", icon: "bell", badge: 3, badgeTone: "danger" },
              { label: "Billing", href: "/billing", icon: "creditCard" },
              { label: "Settings", href: "/settings", icon: "settings" },
            ],
          }),
          tabBar: {
            items: [
              { label: "Home", href: "/", icon: "home", active: true },
              { label: "Links", href: "/links", icon: "link" },
              { label: "Search", icon: "search", attrs: { "data-command-open": "#palette" } },
              { label: "Alerts", href: "/alerts", icon: "bell", badge: 3, badgeTone: "danger" },
              { label: "Billing", href: "/billing", icon: "creditCard" },
              { label: "Settings", href: "/settings", icon: "settings" },
            ],
            moreEnd: html`
              <a href="/help">Help</a>
            `,
          },
          content: html`
            <h1>Home</h1>
          `,
        }),
    },
  ],
  "layouts/split": [
    {
      title: "An inbox: list beside detail",
      note:
        "`mobileView` decides which pane a phone shows — make it a route decision (`/inbox` → pane, `/inbox/:id:` → detail).",
      render: () =>
        SplitLayout({
          header: Navbar({ brand: "Acme" }),
          pane: Menu({
            items: [{ label: "Contoso Ltd — INV-2047", href: "/inbox/INV-2047", active: true }, {
              label: "Northwind — INV-2048",
              href: "/inbox/INV-2048",
            }],
          }),
          content: html`
            <h1>INV-2047</h1>
            <p>…</p>
          `,
          mobileView: "detail",
        }),
    },
  ],
  "layouts/stacked": [
    {
      title: "A boxed marketing page",
      render: () =>
        StackedLayout({
          width: "boxed",
          header: Navbar({
            brand: "Acme",
            links: [{ href: "/", label: "Home", active: true }, { href: "/pricing", label: "Pricing" }],
          }),
          content: html`
            <h1>Invoices your customers pay on time</h1>
          `,
          footer: html`
            <p>© Acme</p>
          `,
        }),
    },
    {
      title: "Full-width bands under an announcement strip",
      note:
        "`bleed` drops the column's padding so each section spans the page; `subheader` is a row of its own under the navbar.",
      render: () =>
        StackedLayout({
          width: "bleed",
          header: Navbar({ brand: "Acme", links: [{ href: "/how", label: "How it works" }] }),
          subheader: html`
            <p class="text-sm">Markets close early on Friday.</p>
          `,
          content: html`
            <section class="hero">
              <div class="container">
                <h1>Trade the open</h1>
              </div>
            </section>
          `,
        }),
    },
  ],
};

/** A key in more than one place (a component with a file of extra examples) keeps them all, in that order. */
export const usage: Record<string, UsageExample[]> = [ownUsage, ...splitUsage].reduce(
  (all: Record<string, UsageExample[]>, part) => {
    for (const [key, examples] of Object.entries(part)) all[key] = [...(all[key] ?? []), ...examples];
    return all;
  },
  {},
);
