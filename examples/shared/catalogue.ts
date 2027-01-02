/**
 * The catalogue: every exported component template, in every variant,
 * size, tone, status and state it declares — generated, not curated. The
 * hand-composed galleries show components in context; this page is the
 * exhaustive inventory a user builds locally to see what ships.
 * `examples/tests/test-catalogue.ts` fails when a component's exported
 * function or a declared union value is missing from this file, so the
 * catalogue cannot silently fall behind the components.
 */
import { type Html, html } from "@tundralibs/rapid/ui";
import { Alert, FormErrorAlert } from "../../components/alert/alert.ts";
import { Avatar, AvatarGroup } from "../../components/avatar/avatar.ts";
import { Badge, badgeOf, Chip, Count } from "../../components/badge/badge.ts";
import { Breadcrumb } from "../../components/breadcrumb/breadcrumb.ts";
import { Button, ButtonGroup, type ButtonQuietVariant, CopyButton } from "../../components/button/button.ts";
import { Card, CardBody, CardFooter, CardHeader, CardMedia } from "../../components/card/card.ts";
import { Chart, chartTypes } from "../../components/chart/chart.ts";
import { Checkbox, Choice, ChoiceGroup, Radio } from "../../components/choice/choice.ts";
import { Accordion, Collapsible } from "../../components/collapsible/collapsible.ts";
import { Combobox, ComboboxCreated, ComboboxList } from "../../components/combobox/combobox.ts";
import { ConsentBanner } from "../../components/consent/consent.ts";
import { Command, CommandList } from "../../components/command/command.ts";
import { CardFields } from "../../components/card-fields/card-fields.ts";
import { DataTable, type DataTableColumn, type RowAction, RowActions } from "../../components/data-table/data-table.ts";
import { cases as dataTableCases } from "./catalogue/data-table.ts";
import type { KanbanColumnData } from "../../components/kanban/kanban.ts";
import { DatePicker, DatePickerPanel } from "../../components/datepicker/datepicker.ts";
import { ColorPicker } from "../../components/color-picker/color-picker.ts";
import { MonthPicker } from "../../components/monthpicker/monthpicker.ts";
import { DateTimePicker, dateTimePresets } from "../../components/datetimepicker/datetimepicker.ts";
import { Dropdown } from "../../components/dropdown/dropdown.ts";
import { Dropzone } from "../../components/dropzone/dropzone.ts";
import { Editor } from "../../components/editor/editor.ts";
import { editorCases, formCases, inputCases, textareaCases } from "./catalogue/form.ts";
import { fieldControls } from "./catalogue/form-field.ts";
import { cases as editorLiveCases } from "./catalogue/editor-live.ts";
import { Empty } from "../../components/empty/empty.ts";
import { FormActions, FormField, FormFieldset, FormGrid } from "../../components/form-field/form-field.ts";
import { CsrfField, Form } from "../../components/form/form.ts";
import { Grid, GridCol } from "../../components/grid/grid.ts";
import { Counter, FloatingInput, Input, InputGroup, InputIcon } from "../../components/input/input.ts";
import { flags, sampleCountries } from "./flags.ts";
import { Menu, MENU_SEPARATOR, type MenuItem } from "../../components/menu/menu.ts";
import { ConfirmModal, Modal } from "../../components/modal/modal.ts";
import { Navbar } from "../../components/navbar/navbar.ts";
import { cases as navbarCases } from "./catalogue/navbar.ts";
import { Otp } from "../../components/otp/otp.ts";
import { PageHeader } from "../../components/page-header/page-header.ts";
import { Pagination } from "../../components/pagination/pagination.ts";
import { Popover, PopoverTrigger } from "../../components/popover/popover.ts";
import { Meter, Progress } from "../../components/progress/progress.ts";
import { Section } from "../../components/section/section.ts";
import { Segmented } from "../../components/segmented/segmented.ts";
import { Select } from "../../components/select/select.ts";
import { Sidebar, SidebarToggle } from "../../components/sidebar/sidebar.ts";
import { Skeleton, SkeletonCard, SkeletonTable } from "../../components/skeleton/skeleton.ts";
import { Stat } from "../../components/stat/stat.ts";
import { Switch } from "../../components/switch/switch.ts";
import { TabLinks, Tabs } from "../../components/tabs/tabs.ts";
import { cases as tabsCases } from "./catalogue/tabs.ts";
import { Textarea } from "../../components/textarea/textarea.ts";
import { Timeline } from "../../components/timeline/timeline.ts";
import { TimePicker } from "../../components/timepicker/timepicker.ts";
import { Toast, ToastRegion, ToastTemplate, undoAttrs, UndoToast } from "../../components/toast/toast.ts";
import { ListGroup } from "../../components/list-group/list-group.ts";
import { renderAttrs } from "../../shared/attrs.ts";
import { Toolbar } from "../../components/toolbar/toolbar.ts";
import { InfoTip, tipAttrs } from "../../components/tooltip/tooltip.ts";
import { Wizard } from "../../components/wizard/wizard.ts";
import { Icon, type IconName } from "../../shared/icons.ts";
import type { Tone } from "../../shared/vocabulary.ts";
import { chartSamples } from "./charts.ts";
import { entry as sheetEntry } from "./catalogue/sheet.ts";
import { entry as bannerEntry } from "./catalogue/banner.ts";
import { entry as descriptionListEntry } from "./catalogue/description-list.ts";
import { entry as calendarEntry } from "./catalogue/calendar.ts";
import { entry as numberInputEntry } from "./catalogue/number-input.ts";
import { entry as monthpickerEntry } from "./catalogue/monthpicker.ts";
import { entry as proseEntry } from "./catalogue/prose.ts";
import { entry as treeEntry } from "./catalogue/tree.ts";
import { entry as explorerEntry } from "./catalogue/explorer.ts";
import { entry as carouselEntry } from "./catalogue/carousel.ts";
import { entry as lightboxEntry } from "./catalogue/lightbox.ts";
import { entry as heroEntry } from "./catalogue/hero.ts";
import { entry as featureGridEntry } from "./catalogue/feature-grid.ts";
import { entry as pricingEntry } from "./catalogue/pricing.ts";
import { entry as testimonialEntry } from "./catalogue/testimonial.ts";
import { entry as siteFooterEntry } from "./catalogue/site-footer.ts";
import { entry as revealEntry } from "./catalogue/reveal.ts";
import { entry as listGroupEntry } from "./catalogue/list-group.ts";
import { entry as toggleEntry } from "./catalogue/toggle.ts";
import { entry as effectsEntry } from "./catalogue/effects.ts";
import { entry as rollingNumberEntry } from "./catalogue/rolling-number.ts";
import { entry as resendEntry } from "./catalogue/resend.ts";
import { entry as uptimeBarEntry } from "./catalogue/uptime-bar.ts";
import { entry as unlockEntry } from "./catalogue/unlock.ts";
import { entry as lockScreenEntry } from "./catalogue/lock-screen.ts";
import { entry as kanbanEntry } from "./catalogue/kanban.ts";
import { entry as pullRefreshEntry } from "./catalogue/pull-refresh.ts";
import { entry as cardStackEntry } from "./catalogue/card-stack.ts";
import { entry as activityHeatmapEntry } from "./catalogue/activity-heatmap.ts";
import { entry as beforeAfterEntry } from "./catalogue/before-after.ts";
import { entry as shortcutsEntry } from "./catalogue/shortcuts.ts";
import { entry as notificationBellEntry } from "./catalogue/notification-bell.ts";
import { entry as inboxEntry } from "./catalogue/inbox.ts";
import { entry as statusIslandEntry } from "./catalogue/status-island.ts";
import { entry as statusMarkEntry } from "./catalogue/status-mark.ts";
import { entry as streamingTextEntry } from "./catalogue/streaming-text.ts";
import { entry as likeButtonEntry } from "./catalogue/like-button.ts";
import { entry as actionStripEntry } from "./catalogue/action-strip.ts";
import { entry as liquidGaugeEntry } from "./catalogue/liquid-gauge.ts";
import { entry as ratingEntry } from "./catalogue/rating.ts";
import { entry as separatorEntry } from "./catalogue/separator.ts";
import { entry as ratioEntry } from "./catalogue/ratio.ts";
import { entry as figureEntry } from "./catalogue/figure.ts";
import { entry as scrollspyEntry } from "./catalogue/scrollspy.ts";
import { entry as backToTopEntry } from "./catalogue/back-to-top.ts";
import { entry as themeToggleEntry } from "./catalogue/theme-toggle.ts";
import { entry as contextMenuEntry } from "./catalogue/context-menu.ts";
import { entry as menubarEntry } from "./catalogue/menubar.ts";
import { entry as splitPaneEntry } from "./catalogue/split-pane.ts";
import { entry as scrollAreaEntry } from "./catalogue/scroll-area.ts";
import { entry as transferEntry } from "./catalogue/transfer.ts";
import { entry as colorPickerEntry } from "./catalogue/color-picker.ts";
import { entry as tourEntry } from "./catalogue/tour.ts";
import { entry as fabEntry } from "./catalogue/fab.ts";
import { entry as codeEntry } from "./catalogue/code.ts";
import { entry as diffEntry } from "./catalogue/diff.ts";
import { editorSuggestCases } from "./catalogue/editor-suggest.ts";
import { editorToolsCases } from "./catalogue/editor-tools.ts";
import { entry as repeaterEntry } from "./catalogue/repeater.ts";
import { entry as fileInputEntry } from "./catalogue/file-input.ts";
import { entry as choiceCardEntry } from "./catalogue/choice-card.ts";
import { entry as sortableEntry } from "./catalogue/sortable.ts";
import { entry as inlineEditEntry } from "./catalogue/inline-edit.ts";
import { entry as sliderEntry } from "./catalogue/slider.ts";
import { entry as progressEntry } from "./catalogue/progress.ts";
import { entry as sectionEntry } from "./catalogue/section.ts";
import { entry as compareTableEntry } from "./catalogue/compare-table.ts";
import { entry as logoCloudEntry } from "./catalogue/logo-cloud.ts";
import { entry as chatEntry } from "./catalogue/chat.ts";
import { entry as liveStatusEntry } from "./catalogue/live-status.ts";
import { entry as liveFeedEntry } from "./catalogue/live-feed.ts";
import { entry as presenceEntry } from "./catalogue/presence.ts";
import { entry as loadingBarEntry, slowFragment } from "./catalogue/loading-bar.ts";
import { entry as loadMoreEntry } from "./catalogue/load-more.ts";
import { cardCases } from "./catalogue/card.ts";
import { entry as cardGridEntry } from "./catalogue/card-grid.ts";
import {
  commandItems,
  type DemoRoutes,
  type Dir,
  inviteForm,
  type InvoiceEdits,
  invoicesTable,
  matches,
  type OrdersState,
  periodPicker,
  type PeriodState,
  type ProjectsState,
  projectsTable,
  reviewerOptions,
  staticRoutes,
  storedDropzone,
  tagCreateFields,
  tagKindChip,
  tagKinds,
  tagOptions,
} from "./data.ts";
import { picture, portrait } from "./pictures.ts";

/** Server-side state of the server-driven cases (the app threads the URL's through). */
export type CatalogueState = {
  projects?: ProjectsState;
  invoices?: { key: string; dir: Dir };
  /** What the app's bulk form has done to the invoices so far. */
  invoiceEdits?: InvoiceEdits;
  period?: PeriodState;
  /** The orders table's sort, filters, columns and open details. */
  orders?: OrdersState;
  /** The links grid: the names its editable cells saved, by row id. */
  gridNames?: Readonly<Record<string, string>>;
  /** The server Kanban board's columns after the moves the app has applied. */
  kanban?: KanbanColumnData[];
};

export type CatalogueCase = { label: string; html: Html };
export type CatalogueGroup =
  | "forms"
  | "data"
  | "charts"
  | "cards"
  | "navigation"
  | "actions"
  | "feedback"
  | "marketing";
export type CatalogueEntry = {
  /** Component directory name under components/. */
  name: string;
  /** The page it is catalogued on. */
  group: CatalogueGroup;
  cases: CatalogueCase[];
};
/** An entry before its group is looked up — what a split entry file (`./catalogue/<name>.ts`) returns. */
export type CatalogueEntryInput = Omit<CatalogueEntry, "group">;
/** One case. */
export const caseOf = (label: string, html: Html): CatalogueCase => ({ label, html });
/** Several cases side by side (wraps). */
export const caseRow = (...items: Html[]): Html =>
  html`
    <div class="cat-row">${items}</div>
  `;
/**
 * A visually hidden `<label for>` — an accessible name for a control shown
 * bare, where the component has no prop that reaches the control itself
 * (an Editor's markdown textarea, a NumberInput's field).
 */
export const srLabel = (forId: string, text: string): Html =>
  html`<label class="sr-only" for="${forId}">${text}</label>`;
/** A paragraph of body copy for a case. */
export const caseCopy: Html = html`
  <p>Body copy for the case, long enough to wrap onto a second line inside a card-sized box.</p>
`;

/** One page per group — the "basis types" a user browses. */
export const catalogueGroups: readonly { id: CatalogueGroup; title: string; blurb: string }[] = [
  {
    id: "forms",
    title: "Forms",
    blurb: "Inputs, selects, combobox, date picker, OTP, switches, sliders, upload, field layout.",
  },
  {
    id: "data",
    title: "Data",
    blurb:
      "Data tables (sorted and paged by the server), pagination, badges, avatars, stats, timelines, empty and loading states.",
  },
  { id: "charts", title: "Charts", blurb: "Every chart type ApexCharts renders, on the library's tokens." },
  {
    id: "cards",
    title: "Cards & structure",
    blurb: "Cards, the grid, page headers, toolbars, tabs, collapsibles, wizards.",
  },
  { id: "navigation", title: "Navigation", blurb: "Navbar, sidebar, menus, breadcrumbs, the command palette." },
  { id: "actions", title: "Actions", blurb: "Buttons, dropdowns, popovers, tooltips." },
  {
    id: "feedback",
    title: "Feedback",
    blurb: "Alerts, toasts (including one from the server), modals, sheets, banners.",
  },
  {
    id: "marketing",
    title: "Marketing & media",
    blurb: "Hero, feature grid, pricing, testimonials, site footer, carousel, lightbox, scroll effects.",
  },
];

const GROUP_OF: Record<string, CatalogueGroup> = {
  input: "forms",
  textarea: "forms",
  select: "forms",
  choice: "forms",
  switch: "forms",
  slider: "forms",
  segmented: "forms",
  combobox: "forms",
  datepicker: "forms",
  timepicker: "forms",
  datetimepicker: "forms",
  monthpicker: "forms",
  otp: "forms",
  "card-fields": "forms",
  dropzone: "forms",
  "form-field": "forms",
  form: "forms",
  editor: "forms",
  "data-table": "data",
  explorer: "data",
  pagination: "data",
  badge: "data",
  avatar: "data",
  stat: "data",
  timeline: "data",
  empty: "data",
  skeleton: "data",
  progress: "data",
  chart: "charts",
  card: "cards",
  "card-grid": "cards",
  grid: "cards",
  "page-header": "cards",
  toolbar: "cards",
  collapsible: "cards",
  tabs: "cards",
  wizard: "cards",
  navbar: "navigation",
  sidebar: "navigation",
  menu: "navigation",
  breadcrumb: "navigation",
  command: "navigation",
  button: "actions",
  dropdown: "actions",
  popover: "actions",
  tooltip: "actions",
  alert: "feedback",
  toast: "feedback",
  modal: "feedback",
  consent: "feedback",
  sheet: "feedback",
  banner: "feedback",
  "description-list": "data",
  calendar: "data",
  "number-input": "forms",
  prose: "cards",
  tree: "navigation",
  carousel: "marketing",
  lightbox: "marketing",
  hero: "marketing",
  "feature-grid": "marketing",
  pricing: "marketing",
  testimonial: "marketing",
  "site-footer": "marketing",
  reveal: "marketing",
  "list-group": "navigation",
  "toggle": "actions",
  "rating": "forms",
  "separator": "cards",
  "ratio": "cards",
  "figure": "cards",
  "scrollspy": "navigation",
  "back-to-top": "navigation",
  "theme-toggle": "navigation",
  "context-menu": "actions",
  "menubar": "navigation",
  "split-pane": "cards",
  "scroll-area": "cards",
  "transfer": "forms",
  "color-picker": "forms",
  "tour": "feedback",
  "fab": "actions",
  "code": "cards",
  "diff": "cards",
  "repeater": "forms",
  "file-input": "forms",
  "choice-card": "forms",
  "sortable": "data",
  "inline-edit": "data",
  "section": "marketing",
  "compare-table": "marketing",
  "logo-cloud": "marketing",
  "chat": "data",
  "live-status": "feedback",
  "live-feed": "data",
  "presence": "data",
  "loading-bar": "feedback",
  "load-more": "navigation",
  "effects": "actions",
  "rolling-number": "data",
  "notification-bell": "feedback",
  "inbox": "feedback",
  "status-island": "feedback",
  "status-mark": "feedback",
  "streaming-text": "feedback",
  "like-button": "actions",
  "action-strip": "actions",
  "liquid-gauge": "data",
  "resend": "actions",
  "uptime-bar": "data",
  unlock: "feedback",
  "lock-screen": "feedback",
  kanban: "data",
  "pull-refresh": "data",
  "card-stack": "data",
  "activity-heatmap": "data",
  "before-after": "marketing",
  "shortcuts": "navigation",
};

/**
 * Entries kept in files of their own (`./catalogue/<name>.ts`, one per
 * component, each exporting `entry(routes, state)`): a new component adds
 * a file here instead of growing this one. `test-catalogue.ts` reads them
 * for its coverage check alongside this file.
 */
const splitEntries: ((routes: DemoRoutes, state: CatalogueState) => CatalogueEntryInput)[] = [
  sheetEntry,
  bannerEntry,
  descriptionListEntry,
  calendarEntry,
  numberInputEntry,
  monthpickerEntry,
  proseEntry,
  treeEntry,
  explorerEntry,
  carouselEntry,
  lightboxEntry,
  heroEntry,
  featureGridEntry,
  pricingEntry,
  testimonialEntry,
  siteFooterEntry,
  revealEntry,
  listGroupEntry,
  toggleEntry,
  effectsEntry,
  rollingNumberEntry,
  resendEntry,
  uptimeBarEntry,
  unlockEntry,
  lockScreenEntry,
  kanbanEntry,
  inboxEntry,
  pullRefreshEntry,
  cardStackEntry,
  activityHeatmapEntry,
  beforeAfterEntry,
  shortcutsEntry,
  notificationBellEntry,
  statusIslandEntry,
  statusMarkEntry,
  streamingTextEntry,
  likeButtonEntry,
  actionStripEntry,
  liquidGaugeEntry,
  ratingEntry,
  separatorEntry,
  ratioEntry,
  figureEntry,
  scrollspyEntry,
  backToTopEntry,
  themeToggleEntry,
  contextMenuEntry,
  menubarEntry,
  splitPaneEntry,
  scrollAreaEntry,
  transferEntry,
  colorPickerEntry,
  tourEntry,
  fabEntry,
  codeEntry,
  diffEntry,
  repeaterEntry,
  fileInputEntry,
  choiceCardEntry,
  sortableEntry,
  inlineEditEntry,
  sliderEntry,
  progressEntry,
  sectionEntry,
  compareTableEntry,
  logoCloudEntry,
  chatEntry,
  liveStatusEntry,
  liveFeedEntry,
  presenceEntry,
  loadingBarEntry,
  loadMoreEntry,
  cardGridEntry,
];

const c = (label: string, html: Html): CatalogueCase => ({ label, html });
const menuModelItems: MenuItem[] = [
  { label: "Duplicate", icon: Icon("copy", { size: 16 }), shortcut: "d u", attrs: { "data-cat-noop": "" } },
  { label: "Export", icon: Icon("download", { size: 16 }), post: "?export=1" },
  { label: "Share (owner only)", href: "#share", disabled: true },
  MENU_SEPARATOR,
  { label: "Show archived", type: "checkbox", checked: true, name: "archived" },
  { label: "List", type: "radio", name: "view", value: "list", checked: true },
  { label: "Grid", type: "radio", name: "view", value: "grid" },
  MENU_SEPARATOR,
  { label: "Delete", icon: Icon("trash", { size: 16 }), danger: true, attrs: { "data-confirm": "Delete it?" } },
];

const dropdownModelItems: MenuItem[] = [
  { label: "New file", shortcut: "n f" },
  { label: "Open recent", children: [{ label: "notes.txt", href: "#notes" }, { label: "plan.md", href: "#plan" }] },
  { label: "Word wrap", type: "checkbox", checked: false, name: "wrap" },
  MENU_SEPARATOR,
  { label: "Close all", post: "?close=all", danger: true },
];

const row = (...items: Html[]) =>
  html`
    <div class="cat-row">${items}</div>
  `;

/** A list long enough to need the search box and the height cap. */
const cities = [
  "Accra",
  "Addis Ababa",
  "Amsterdam",
  "Anchorage",
  "Athens",
  "Auckland",
  "Baghdad",
  "Bangkok",
  "Barcelona",
  "Beijing",
  "Berlin",
  "Bogotá",
  "Boston",
  "Brussels",
  "Budapest",
  "Buenos Aires",
  "Cairo",
  "Cape Town",
  "Caracas",
  "Casablanca",
  "Chicago",
  "Copenhagen",
  "Dakar",
  "Delhi",
  "Denver",
  "Dhaka",
  "Dubai",
  "Dublin",
  "Edinburgh",
  "Helsinki",
  "Ho Chi Minh City",
  "Hong Kong",
  "Honolulu",
  "Istanbul",
  "Jakarta",
  "Johannesburg",
  "Karachi",
  "Kathmandu",
  "Kyiv",
  "Lagos",
  "Lima",
  "Lisbon",
  "London",
  "Los Angeles",
  "Madrid",
  "Manila",
  "Melbourne",
  "Mexico City",
  "Montréal",
  "Moscow",
  "Mumbai",
  "Nairobi",
  "New York",
  "Oslo",
  "Paris",
  "Perth",
  "Prague",
  "Reykjavík",
  "Riyadh",
  "Rome",
  "San Francisco",
  "Santiago",
  "São Paulo",
  "Seoul",
  "Singapore",
  "Stockholm",
  "Sydney",
  "Taipei",
  "Tehran",
  "Tokyo",
  "Toronto",
  "Vancouver",
  "Vienna",
  "Warsaw",
  "Zürich",
];
/** One option per `Tone`: a status filter's choices. */
const statusTones: { value: string; label: string; tone: Tone }[] = [
  { value: "draft", label: "Draft", tone: "neutral" },
  { value: "review", label: "In review", tone: "accent" },
  { value: "live", label: "Live", tone: "success" },
  { value: "paused", label: "Paused", tone: "warning" },
  { value: "failed", label: "Failed", tone: "danger" },
  { value: "scheduled", label: "Scheduled", tone: "info" },
];
const cityOptions = cities.map((label) => ({ value: label.toLowerCase().replace(/[^a-z]+/g, "-"), label }));

/** One required-field form: plain (the browser checks) or Form({ validate }). */
const requiredForm = (routes: DemoRoutes, id: string, validate: boolean, fields: Html) =>
  Form({
    id,
    csrfToken: routes.csrfToken,
    action: "?required",
    validate,
    content: html`
      ${fields}${Button({ label: "Save", type: "submit", attrs: { id: `${id}-go` } })}
    `,
  });
/** A form around token fields, with Save and Reset: plain (the browser checks) or Form({ validate }). */
const tokenForm = (routes: DemoRoutes, id: string, validate: boolean, fields: Html) =>
  Form({
    id,
    csrfToken: routes.csrfToken,
    action: "?tokens",
    validate,
    content: html`
      ${fields}${FormActions({
        content: html`${Button({ label: "Save", type: "submit", attrs: { id: `${id}-go` } })}${
          Button({ label: "Reset", type: "reset", variant: "subtle", attrs: { id: `${id}-reset` } })
        }`,
      })}
    `,
  });
const lorem = html`
  <p>Body copy for the case, long enough to wrap onto a second line inside a card-sized box.</p>
`;
const img = (seed: number, w = 600, h = 338) => w === h ? portrait(seed, w) : picture(seed, w, h);

const alertTones = ["neutral", "accent", "success", "warning", "danger", "info"] as const;
const avatarSizes = ["sm", "md", "lg"] as const;
const badgeTones = ["neutral", "accent", "success", "warning", "danger", "info"] as const;
const badgeSizes = ["sm", "md", "lg"] as const;
const buttonQuiet: ButtonQuietVariant[] = ["ghost", "outline", "subtle"];
const iconTones: [Tone, IconName][] = [
  ["neutral", "clock"],
  ["accent", "star"],
  ["success", "checkCircle"],
  ["warning", "warning"],
  ["danger", "xCircle"],
  ["info", "info"],
];
const buttonVariants = ["primary", "secondary", "outline", "subtle", "ghost", "accent", "danger"] as const;
const buttonSizes = ["sm", "md", "lg"] as const;
const cardVariants = ["outlined", "elevated", "flat", "danger"] as const;
const cardOrientations = ["vertical", "horizontal"] as const;
const cardTags = ["div", "a", "button"] as const;
const cardMediaRatios = ["16x9", "4x3", "1x1", "21x9", "3x4", "9x16"] as const;
const choiceTypes = ["checkbox", "radio"] as const;
const emptyVariants = ["card", "inline", "page"] as const;
const emptyTones = ["neutral", "danger"] as const;
const inputSizes = ["sm", "md", "lg"] as const;
const skeletonVariants = ["text", "title", "block", "avatar", "circle"] as const;
const skeletonWidths = ["xs", "sm", "md", "lg", "xl", "half", "full"] as const;
const statTones = ["neutral", "accent", "success", "warning", "danger", "info"] as const;
const toastTones = ["neutral", "success", "warning", "danger", "info"] as const;
const timelineStatuses = ["done", "current", "pending"] as const;
const timelineTones = ["neutral", "success", "warning", "danger", "info", "accent"] as const;
const wizardStatuses = ["pending", "active", "done", "error"] as const;
const popoverAligns = ["center", "start", "end"] as const;
const tooltipSides = ["top", "bottom", "start", "end"] as const;
const dropdownAligns = ["start", "end"] as const;
const segmentedSizes = ["sm", "md", "lg"] as const;
const otpModes = ["numeric", "alphanumeric"] as const;
const gridSpans = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;

type Row = Record<string, unknown> & { id: string; name: string; status: string; amount: string };
/** Enough columns to overflow any catalogue width; the name is a link, for the keyboard checks. */
const wideColumns: DataTableColumn<Row>[] = [
  { key: "id", label: "ID", mono: true },
  {
    key: "name",
    label: "Name",
    render: (r) =>
      html`
        <a href="#${r.id}">${r.name}</a>
      `,
  },
  ...["Region", "Plan", "Owner", "Renewal", "Billing contact", "Usage this month", "Notes"].map((label) => ({
    key: label,
    label,
    render: () => `${label}: a value long enough to need room`,
  })),
];
const panelOptions = ["One", "Two", "Three", "Four"].map((label) => ({ value: label, label }));
function panelInCell(kind: string): Html {
  const id = `cat-dt-panel-${kind}`;
  switch (kind) {
    case "select":
      return Select({ id, name: id, options: panelOptions, attrs: { "aria-label": "A select in a cell" } });
    case "combobox":
      return Combobox({ id, name: id, options: panelOptions, ariaLabel: "A combobox in a cell" });
    case "datepicker":
      return DatePicker({ id, name: id, today: "2026-10-31" });
    case "timepicker":
      return TimePicker({ id, name: id, ariaLabel: "A time in a cell" });
    default:
      return Popover({
        id,
        ariaLabel: "A popover in a cell",
        trigger: PopoverTrigger({ controls: id, label: "Details" }),
        content: html`
          <p>This panel leaves the table's scroll box while it is open.</p>
        `,
      });
  }
}
const longStripActions: RowAction[] = [
  "Open",
  "Details",
  "QR code",
  "Edit destination",
  "Change expiry",
  "Duplicate",
  "Move",
  "Disable",
]
  .map((label): RowAction => ({ label, href: "#" })).concat({
    label: "Delete",
    post: "?delete",
    danger: true,
    confirm: "Delete this link?",
  });
/** Icon row actions for the collapsed-strip cases. */
const foldItems = (name: string): RowAction[] => [
  { label: "Open", icon: "externalLink", href: "#" },
  { label: "Edit", icon: "edit", href: "#" },
  { label: "Copy link", icon: "copy", attrs: { "data-copy": `https://lnk.test/${name.toLowerCase()}` } },
  { label: "Delete", icon: "trash", danger: true, post: "?delete", confirm: `Delete ${name}?` },
];
const rows: Row[] = [
  { id: "1", name: "Northwind", status: "Active", amount: "$1,200" },
  { id: "2", name: "Contoso", status: "Paused", amount: "$840" },
  { id: "3", name: "Fabrikam", status: "Active", amount: "$3,050" },
];
const menuItems = [
  { label: "Overview", href: "#", icon: Icon("dashboard", { size: 16 }), active: true },
  { label: "Projects", href: "#", icon: Icon("folder", { size: 16 }) },
  {
    label: "Settings",
    icon: Icon("settings", { size: 16 }),
    expanded: true,
    children: [{ label: "General", href: "#" }, { label: "Billing", href: "#" }, {
      label: "Deep",
      children: [{ label: "Nested", href: "#" }],
    }],
  },
];
const badgeItems = [
  { label: "Inbox", href: "#", icon: Icon("send", { size: 16 }), badge: 6 },
  {
    label: "Incidents",
    href: "#",
    icon: Icon("shield", { size: 16 }),
    badge: "2 open",
    badgeTone: "danger" as const,
  },
  {
    label: "Link setup",
    icon: Icon("tag", { size: 16 }),
    badge: 3,
    children: [{ label: "Domains", href: "#", badge: 2 }, { label: "Tags", href: "#", badge: 1 }],
  },
  { label: "Settings", href: "#", icon: Icon("settings", { size: 16 }) },
];
const formError = {
  message: "Please fix the highlighted fields.",
  fields: { email: "Enter a valid email address", name: "Required" },
};

function entries(routes: DemoRoutes, state: CatalogueState): Omit<CatalogueEntry, "group">[] {
  return [
    {
      name: "alert",
      cases: [
        ...alertTones.map((tone) =>
          c(`tone ${tone}`, Alert({ tone, title: `${tone} alert`, body: "With a body line." }))
        ),
        c("items list", Alert({ tone: "warning", title: "Three things", items: ["First", "Second", "Third"] })),
        c(
          "--alert-edge-width: 0 — a theme dropping the coloured side edge (#cat-alert-edgeless)",
          Alert({
            tone: "info",
            title: "No edge",
            body: "Set on any ancestor.",
            attrs: { id: "cat-alert-edgeless", class: "cat-alert-edgeless" },
          }),
        ),
        c(
          "fields + dismissible",
          Alert({ tone: "danger", title: "Validation failed", fields: formError.fields, dismissible: true }),
        ),
        c(
          "custom icon / no icon",
          row(
            Alert({ tone: "info", icon: Icon("bell", { size: 17 }), body: "Custom icon" }),
            Alert({ tone: "info", icon: false, body: "No icon" }),
          ),
        ),
        c(
          "dismissible + storageKey — dismissed once, gone on later visits in this browser (#cat-alert-stored)",
          Alert({
            id: "cat-alert-stored",
            tone: "info",
            title: "Exports now include tags",
            body: "Dismiss it and reload: it stays dismissed.",
            dismissible: true,
            storageKey: "cat-alert-exports",
          }),
        ),
        c(
          "dismissAction — the × posts, so the alert is closed for good on every device; it leaves at once and comes back if the request fails (#cat-alert-post)",
          html`<div data-demo-runtime>${
            Alert({
              id: "cat-alert-post",
              tone: "accent",
              title: "Exports have a new home",
              body: "Find them under Reports.",
              dismissAction: routes.dismissAlert,
              csrfToken: routes.csrfToken,
            })
          }<template data-demo-fragment="${routes.dismissAlert}" data-demo-delay="300"></template></div>`,
        ),
        c(
          "a text link in the title or the body — the message's own colour, underlined, on every tone (#cat-alert-links)",
          html`
            <div class="stack stack--sm" id="cat-alert-links">${alertTones.map((tone) =>
              Alert({
                tone,
                role: "note",
                body: html`
                  Two domains need a new record. <a href="#cat-alert-links">Open the DNS guide</a>
                `,
              })
            )}</div>
          `,
        ),
        c("FormErrorAlert (RapidFormError)", FormErrorAlert(formError)),
        c(
          "role — status by default for neutral/success/info, alert for warning/danger; override or none (#cat-alert-roles)",
          html`
            <div class="stack stack--sm" id="cat-alert-roles">${Alert({ tone: "success", body: "Saved." })}${Alert({
              tone: "danger",
              body: "Could not save.",
            })}${Alert({ tone: "info", role: "alert", body: "Your session ends in 1 minute." })}${Alert({
              tone: "neutral",
              role: "none",
              body: "A static note.",
            })}${Alert({ tone: "info", role: "note", body: "A callout beside the form." })}</div>
          `,
        ),
        c(
          "aside, bodyAttrs, textTag — a badge or link beside the body, a class on the body, prose text (#cat-alert-slots)",
          html`
            <div class="stack stack--sm" id="cat-alert-slots">${Alert({
              tone: "warning",
              title: "Choose which domains stay",
              body: "Your plan includes 3 domains; you have 5.",
              aside: Badge({ label: "3 days left", tone: "warning" }),
            })}${Alert({
              tone: "info",
              role: "note",
              body:
                "Payments are not set up yet. Until they are, moving to a paid plan, changing it or cancelling goes through support; extras are paid in credits and work as usual.",
              aside: html`
                <a href="#">Write to support</a>
              `,
              bodyAttrs: { class: "cat-alert-body", "data-kind": "billing" },
            })}${Alert({
              tone: "neutral",
              role: "note",
              textTag: "p",
              body: "Every request carries a key.",
            })}${Alert({
              tone: "info",
              icon: false,
              role: "note",
              body:
                "A theme that draws the icon as a ::before sets --alert-aside-indent on its variants; the action then lines up with the text on a phone.",
              aside: html`
                <a href="#">Open settings</a>
              `,
              attrs: { class: "cat-alert-before-icon" },
            })}</div>
          `,
        ),
        c(
          "actions",
          Alert({
            tone: "warning",
            title: "This link is flagged",
            body: "Visitors see a warning instead of the destination.",
            actions: html`
              ${Button({ label: "Change destination", size: "sm" })}${Button({
                label: "Ask for a review",
                size: "sm",
                variant: "outline",
              })}
            `,
          }),
        ),
      ],
    },
    {
      name: "avatar",
      cases: [
        c(
          "initials as markup, attrs.class merges (#cat-avatar-icon)",
          row(
            Avatar({
              initials: Icon("mail", { size: 14 }),
              size: "sm",
              attrs: { id: "cat-avatar-icon", class: "cat-av" },
            }),
            AvatarGroup({ avatars: [Avatar({ initials: "AB" })], attrs: { class: "cat-avg" } }),
          ),
        ),
        c(
          "a picture that does not load gives way to the initials beside it (#cat-avatar-broken)",
          Avatar({
            src: "data:image/png;base64,AAAA",
            alt: "Ada Lovelace",
            initials: "AL",
            attrs: { id: "cat-avatar-broken" },
          }),
        ),
        ...avatarSizes.map((size) =>
          c(`size ${size}`, row(Avatar({ initials: "AB", size }), Avatar({ src: img(7, 96, 96), alt: "Photo", size })))
        ),
        c(
          "status online / away / busy / offline — a presence dot with sr-only text, at every size (#cat-avatar-online)",
          row(
            ...(["online", "away", "busy", "offline"] as const).map((status) =>
              Avatar({
                initials: status.slice(0, 2).toUpperCase(),
                status,
                attrs: status === "online" ? { id: "cat-avatar-online" } : {},
              })
            ),
            ...avatarSizes.map((size) =>
              Avatar({ src: img(7, 96, 96), alt: "Photo", size, status: "online", labels: { online: "Active now" } })
            ),
          ),
        ),
        c(
          "AvatarGroup",
          AvatarGroup({
            avatars: [
              Avatar({ initials: "AB", status: "online" }),
              Avatar({ initials: "CD" }),
              Avatar({ initials: "EF", status: "busy" }),
              Avatar({ initials: "+3" }),
            ],
          }),
        ),
        c(
          "AvatarGroup fanout — hover, focus (Tab) or tap: the avatars spread one after another and show their names (#cat-avatar-fan)",
          AvatarGroup({
            fanout: true,
            names: ["Ada Lovelace", "Grace Hopper", "Linus Torvalds", "Margaret Hamilton"],
            ariaLabel: "Editing now: Ada, Grace, Linus, Margaret and 3 more",
            avatars: [
              Avatar({ initials: "AL", status: "online" }),
              Avatar({ initials: "GH" }),
              Avatar({ initials: "LT", status: "busy" }),
              Avatar({ initials: "MH" }),
              Avatar({ initials: "+3" }),
            ],
            attrs: { id: "cat-avatar-fan" },
          }),
        ),
      ],
    },
    {
      name: "badge",
      cases: [
        c("Badge tones", row(...badgeTones.map((tone) => Badge({ label: tone, tone })))),
        c("Badge dot", row(...badgeTones.map((tone) => Badge({ label: tone, tone, dot: true })))),
        c("Badge sizes", row(...badgeSizes.map((size) => Badge({ label: size, size, tone: "info" })))),
        c("Badge mono", row(Badge({ label: "v0.39.0", mono: true }), Badge({ label: "req_01J8ZK", mono: true }))),
        c(
          "badgeOf — an item's badge slot: text, a number (0 too) or markup",
          html`<div class="cat-row">${
            ["New", 0, Badge({ label: "Beta", tone: "info" })].map((b) => badgeOf(b, "accent"))
          }</div>`,
        ),
        c(
          "Count — the one count pill (#cat-count)",
          html`<div class="cluster" id="cat-count">${[
            Count({ value: 12 }),
            Count({ value: 1204 }),
            Count({ value: "1.2K", title: "1,204" }),
            ...badgeTones.slice(1).map((tone) => Count({ value: 3, tone })),
            Count({ value: 7, alert: true }),
          ]}</div>`,
        ),
        c(
          "Chip",
          row(
            Chip({ label: "Plain" }),
            Chip({ label: "Removable", removable: true }),
            Chip({ label: html`${Icon("tag", { size: 12 })} Billing`, ariaLabel: "Billing", removable: true }),
          ),
        ),
      ],
    },
    {
      name: "breadcrumb",
      cases: [
        c(
          "three levels",
          Breadcrumb({ items: [{ label: "Home", href: "#" }, { label: "Settings", href: "#" }, { label: "Profile" }] }),
        ),
        c("single", Breadcrumb({ items: [{ label: "Home" }] })),
        c(
          "a crumb's attrs — a rAPId swap on the link (data-action, data-target, data-push); the separators are not read",
          Breadcrumb({
            items: [
              {
                label: "Home",
                href: "#",
                attrs: { "data-action": "#", "data-target": "#main-content", "data-push": "" },
              },
              { label: "Projects", href: "#" },
              { label: "Atlas" },
            ],
          }),
        ),
        c(
          "collapse — the middle folds into … when the trail does not fit (#cat-bc-fold)",
          html`
            <div class="cat-narrow" id="cat-bc-fold">${Breadcrumb({
              collapse: true,
              items: [
                { label: "Northwind Traders", href: "#" },
                { label: "Settings", href: "#" },
                { label: "Groups & permissions", href: "#" },
                { label: "Billing administrators" },
              ],
            })}</div>
          `,
        ),
      ],
    },
    {
      name: "button",
      cases: [
        c("Button variants", row(...buttonVariants.map((variant) => Button({ label: variant, variant })))),
        c(
          "tone: danger — a quiet variant for one destructive action among several (#cat-btn-tone-*)",
          row(
            ...buttonQuiet.map((variant) =>
              Button({
                id: `cat-btn-tone-${variant}`,
                label: `Remove, ${variant}`,
                variant,
                tone: "danger",
                iconStart: "trash",
              })
            ),
            Button({
              id: "cat-btn-tone-hold",
              label: "Hold to remove",
              variant: "outline",
              tone: "danger",
              hold: true,
            }),
            Button({ label: "Removing", variant: "ghost", tone: "danger", loading: true }),
            Button({ label: "Locked", variant: "outline", tone: "danger", disabled: true }),
          ),
        ),
        c(
          "tone: danger on an inverse ground (#cat-btn-tone-inverse)",
          Section({
            id: "cat-btn-tone-inverse",
            ground: "inverse",
            content: row(
              ...buttonQuiet.map((variant) => Button({ label: `Remove, ${variant}`, variant, tone: "danger" })),
            ),
          }),
        ),
        c(
          "Icon({ tone }) — an icon coloured by what it says",
          row(
            ...iconTones.map(([tone, icon]) =>
              html`<span class="cat-icon-tone">${Icon(icon, { tone, size: 18 })} ${tone}</span>`
            ),
          ),
        ),
        c("Button sizes", row(...buttonSizes.map((size) => Button({ label: size, size })))),
        c(
          "disabled — every variant; ghost and subtle stay transparent, outline keeps a frame (#cat-btn-off-*)",
          row(
            ...buttonVariants.map((variant) =>
              Button({ id: `cat-btn-off-${variant}`, label: variant, variant, disabled: true })
            ),
          ),
        ),
        c(
          "data-print-page — opens the browser's print dialog; js-only, and left off paper (#cat-btn-print)",
          row(
            Button({
              id: "cat-btn-print",
              label: "Print invoice",
              variant: "outline",
              iconStart: Icon("file", { size: 16 }),
              attrs: { "data-print-page": "", class: "js-only" },
            }),
          ),
        ),
        c(
          "loading — aria-disabled + aria-busy, read as “…, loading”; a click or key press does nothing (#cat-btn-loading)",
          row(
            Button({ id: "cat-btn-loading", label: "Save", loading: true }),
            Button({ label: "Delete", variant: "danger", loading: true }),
            Button({ label: "Export", variant: "outline", loading: true, href: "#export" }),
          ),
        ),
        c(
          "states",
          row(
            Button({ label: "Disabled", disabled: true }),
            Button({ label: "Loading", loading: true }),
            Button({ label: "Link", href: "#" }),
            Button({ label: "Submit", type: "submit" }),
            Button({ label: "Reset", type: "reset" }),
          ),
        ),
        c(
          "icons",
          row(
            Button({ label: "Start", iconStart: Icon("plus", { size: 15 }) }),
            Button({ label: "End", iconEnd: Icon("chevronDown", { size: 15 }) }),
            Button({ iconOnly: true, iconStart: Icon("search", { size: 16 }), label: "Search" }),
            Button({
              id: "cat-btn-icon-name",
              iconOnly: true,
              variant: "ghost",
              iconStart: Icon("trash", { size: 16 }),
              label: "Delete",
              ariaLabel: "Delete invoice INV-2048",
            }),
          ),
        ),
        c("block", Button({ label: "Block", block: true })),
        c(
          "hold — press and hold to confirm; a quick click does nothing, a full hold shows a toast (#cat-btn-hold, #cat-btn-hold-outline)",
          html`
            ${row(
              Button({
                id: "cat-btn-hold",
                label: "Delete project",
                variant: "danger",
                hold: true,
                attrs: { "data-toast-open": "#cat-btn-hold-toast" },
              }),
              Button({
                id: "cat-btn-hold-outline",
                label: "Discard draft",
                variant: "outline",
                hold: 2000,
                attrs: { "data-toast-open": "#cat-btn-hold-outline-toast" },
              }),
            )}<template id="cat-btn-hold-toast">${Toast({
              tone: "success",
              body: "Project deleted.",
              meta: "just now",
              dismissible: true,
            })}</template><template
              id="cat-btn-hold-outline-toast">${Toast({
                tone: "success",
                body: "Draft discarded.",
                meta: "just now",
                dismissible: true,
              })}</template>
          `,
        ),
        c(
          "progress — the button fills along its bottom edge while its request runs, then says Done with a tick (or Failed) for a moment; the width never moves (#cat-btn-progress, #cat-btn-progress-fail)",
          html`
            <div data-demo-runtime
              class="stack stack--sm">${row(
                Button({
                  id: "cat-btn-progress",
                  label: "Upload report",
                  progress: true,
                  attrs: { "data-action": routes.slow, "data-target": "#cat-btn-progress-out" },
                }),
                Button({
                  id: "cat-btn-progress-fail",
                  label: "Sync now",
                  variant: "outline",
                  progress: true,
                  attrs: { "data-action": routes.fail, "data-target": "#cat-btn-progress-out" },
                }),
                Button({ label: "Save", variant: "ghost", progress: true, size: "lg" }),
              )}<div id="cat-btn-progress-out" class="text-muted"></div><template data-demo-fragment="${routes
                .slow}" data-demo-delay="1500" data-demo-progress>${slowFragment}</template></div>
          `,
        ),
        c(
          "CopyButton — the copy icon turns into a tick that draws itself, the label says Copied, then both ease back (#cat-copy)",
          row(
            CopyButton({ id: "cat-copy", value: "https://go.acme.com/spring" }),
            CopyButton({ value: "acme_ak_7f2c", label: "Copy key", icon: false, variant: "ghost" }),
            CopyButton({ id: "cat-copy-icon", value: "acme_ak_7f2c", iconOnly: true, label: "Copy key id" }),
          ),
        ),
        c(
          'ButtonGroup — a named role="group" (see dropdown for the split-button caret) (#cat-btn-group)',
          ButtonGroup({
            ariaLabel: "Range",
            orientation: "horizontal",
            attrs: { id: "cat-btn-group" },
            buttons: [
              Button({ label: "Day", variant: "outline" }),
              Button({ label: "Week", variant: "outline" }),
              Button({ label: "Month", variant: "outline" }),
            ],
          }),
        ),
        c(
          "ButtonGroup sizes sm / lg — every button follows the group (#cat-btn-group-sm, #cat-btn-group-lg)",
          row(
            ...(["sm", "lg"] as const).map((size) =>
              ButtonGroup({
                ariaLabel: `Alignment, ${size}`,
                size,
                attrs: { id: `cat-btn-group-${size}` },
                buttons: [
                  Button({
                    iconOnly: true,
                    iconStart: Icon("chevronLeft", { size: 15 }),
                    label: "Previous",
                    variant: "outline",
                  }),
                  Button({ label: "Today", variant: "outline" }),
                  Button({
                    iconOnly: true,
                    iconStart: Icon("chevronRight", { size: 15 }),
                    label: "Next",
                    variant: "outline",
                  }),
                ],
              })
            ),
          ),
        ),
        c(
          "ButtonGroup vertical (#cat-btn-group-v)",
          ButtonGroup({
            ariaLabel: "Move",
            orientation: "vertical",
            attrs: { id: "cat-btn-group-v" },
            buttons: [
              Button({ label: "Move up", variant: "outline" }),
              Button({ label: "Move down", variant: "outline" }),
              Button({ label: "Remove", variant: "outline" }),
            ],
          }),
        ),
      ],
    },
    {
      name: "card",
      cases: [
        ...cardVariants.map((variant) =>
          c(
            `variant ${variant}`,
            Card({
              variant,
              title: `${variant} card`,
              subtitle: "Subtitle",
              body: lorem,
              footer: Button({ label: "Action", size: "sm" }),
            }),
          )
        ),
        ...cardOrientations.map((orientation) =>
          c(
            `orientation ${orientation}`,
            Card({ orientation, media: { src: img(11), alt: "" }, title: orientation, body: lorem }),
          )
        ),
        ...cardTags.map((tag) =>
          c(
            `tag ${tag}`,
            Card({ tag, href: tag === "a" ? "#" : undefined, interactive: true, title: `<${tag}> card`, body: lorem }),
          )
        ),
        c(
          "variant danger on an inverse ground — its frame takes the tone meant for that ground (#cat-card-danger-inverse)",
          html`<div id="cat-card-danger-inverse" data-ground="inverse">${
            Card({ variant: "danger", title: "Delete workspace", body: lorem })
          }</div>`,
        ),
        ...cardMediaRatios.map((ratio) =>
          c(
            `CardMedia ratio ${ratio}`,
            Card({
              media: {
                src: img(20 + cardMediaRatios.indexOf(ratio)),
                alt: "",
                ratio,
                loading: "eager",
                overlay: ratio,
              },
              title: ratio,
            }),
          )
        ),
        c(
          "title as a real heading: h3 by default, headingLevel 2 here; a button-like card (as button, or interactive) keeps a plain title (#cat-card-heading, #cat-card-press)",
          caseRow(
            Card({ id: "cat-card-heading", headingLevel: 2, title: "Monthly report", subtitle: "An h2", body: lorem }),
            Card({
              id: "cat-card-press",
              interactive: true,
              title: "Press me",
              subtitle: "Enter or Space activates it, like a button",
              body: lorem,
              attrs: { "data-demo-pressed": "0" },
            }),
          ),
        ),
        c(
          "selected + footerSplit + avatar + actions (not interactive: a card holding its own controls is never one control)",
          Card({
            selected: true,
            avatar: Avatar({ initials: "GH", size: "sm" }),
            title: "Grace Hopper",
            subtitle: "Admin",
            actions: Button({ label: "Edit", size: "sm", variant: "ghost" }),
            body: lorem,
            footer: html`
              <span>Left</span><span>Right</span>
            `,
            footerSplit: true,
          }),
        ),
        c(
          "header actions on a narrow card: they drop to a line of their own instead of squeezing the title (#cat-card-wrap)",
          html`<div class="cat-narrow">${
            Card({
              id: "cat-card-wrap",
              avatar: Avatar({ initials: "SL", size: "sm" }),
              title: "Spring launch campaign links",
              subtitle: "campaigns.acme-international.example",
              actions: html`${Button({ label: "Share", size: "sm", variant: "outline" })}${
                Button({ label: "Edit", size: "sm" })
              }`,
              body: lorem,
            })
          }</div>`,
        ),
        c(
          "parts: CardHeader / CardBody / CardFooter / CardMedia",
          html`
            <div class="card">${CardMedia({ src: img(30), alt: "" })}${CardHeader({
              title: "Assembled",
              subtitle: "from parts",
            }, { titleHref: "#" })}${CardBody(lorem)}${CardFooter({
              content: Button({ label: "Done", size: "sm" }),
              split: true,
            })}</div>
          `,
        ),
        ...cardCases(routes),
      ],
    },
    {
      name: "chart",
      cases: chartTypes.map((type) =>
        c(`type ${type}`, Chart({ type, id: `cat-chart-${type}`, height: 200, ...chartSamples[type] }))
      ).concat([
        c(
          "attrs.class merges; formats reach the data table (#cat-chart-attrs)",
          Chart({
            id: "cat-chart-attrs",
            type: "bar",
            height: 200,
            format: "compact",
            toolbar: true,
            series: [{ name: "Visits", data: [12400, 9800, 15250] }],
            categories: ["Mon", "Tue", "Wed"],
            attrs: { class: "cat-chart-own" },
          }),
        ),
        c(
          "the box reserves the chart's height before the engine draws — no jump when it mounts (#cat-chart-reserve: 300px + the engine's 15px parentHeightOffset)",
          Chart({
            id: "cat-chart-reserve",
            type: "line",
            height: 300,
            series: [{ name: "Clicks", data: [4, 6, 5, 9, 7, 11] }],
          }),
        ),
        c(
          "summary + the series as a table — read by a screen reader, shown when the engine never loads (#cat-chart-summary)",
          Chart({
            id: "cat-chart-summary",
            type: "line",
            height: 200,
            title: "Revenue and costs",
            summary: "Revenue rose from 12 to 19 over six months; costs stayed near 8.",
            series: [{ name: "Revenue", data: [12, 13, 15, 14, 17, 19] }, { name: "Costs", data: [8, 8, 9, 8, 8, 9] }],
            categories: ["Jan", "Feb", "Mar", "Apr", "May", "Jun"],
            format: "integer",
          }),
        ),
        c(
          "sparkline + title + stacked + toolbar",
          row(
            Chart({ type: "area", sparkline: true, height: 60, series: [{ data: [3, 5, 4, 8, 6, 9] }] }),
            Chart({
              type: "bar",
              stacked: true,
              toolbar: true,
              title: "Stacked",
              height: 200,
              series: [{ name: "A", data: [1, 2, 3] }, { name: "B", data: [2, 1, 2] }],
              categories: ["x", "y", "z"],
            }),
          ),
        ),
        c(
          "format / xFormat — number formats as data (functions cannot cross JSON); a long category axis thins (#cat-chart-format, #cat-chart-hformat, #cat-chart-xformat, #cat-chart-pformat)",
          html`
            <div class="stack">${Chart({
              id: "cat-chart-format",
              type: "line",
              height: 200,
              format: "currency:USD",
              series: [{ name: "Equity", data: Array.from({ length: 30 }, (_, i) => 12000 + i * 137.000001) }],
              categories: Array.from({ length: 30 }, (_, i) => `Oct ${String(i + 1).padStart(2, "0")}`),
            })}${row(
              Chart({
                id: "cat-chart-hformat",
                type: "bar",
                horizontal: true,
                height: 200,
                format: "unit:millisecond",
                series: [{ name: "p95", data: [120.4, 86.25, 240.125] }],
                categories: ["Auth", "Search", "Upload"],
              }),
              Chart({
                id: "cat-chart-xformat",
                type: "scatter",
                height: 200,
                xFormat: "compact",
                format: { intl: { maximumFractionDigits: 0 }, suffix: " sh" },
                series: [{ name: "Fills", data: [[1200, 50], [15500, 120], [240000, 250]] }],
              }),
              Chart({
                id: "cat-chart-pformat",
                type: "donut",
                height: 200,
                format: "percent",
                series: [0.42, 0.33, 0.25],
                labels: ["Stocks", "Bonds", "Cash"],
              }),
              Chart({
                id: "cat-chart-iformat",
                type: "area",
                height: 200,
                format: "integer",
                series: [{ name: "Visits", data: [1200.4, 1350.6, 1290.2] }],
                categories: ["Mon", "Tue", "Wed"],
              }),
              Chart({
                id: "cat-chart-counts",
                type: "bar",
                height: 200,
                format: "integer",
                title: "Counts: whole-number ticks from 0",
                series: [
                  { name: "Flags", data: [0, 1, 0, 1, 1] },
                  { name: "Reports", data: [1, 0, 0, 1, 0] },
                ],
                categories: ["19 Nov", "20 Nov", "21 Nov", "22 Nov", "23 Nov"],
              }),
              Chart({
                id: "cat-chart-cformat",
                type: "bar",
                height: 200,
                format: "compact",
                xFormat: "number",
                series: [{ name: "Revenue", data: [1250000, 2300000, 1800000] }],
                categories: ["Q1", "Q2", "Q3"],
              }),
            )}</div>
          `,
        ),
      ]),
    },
    {
      name: "choice",
      cases: [
        ...choiceTypes.map((type) =>
          c(
            `Choice ${type}`,
            row(
              Choice({ type, label: "Unchecked", name: `cat-${type}` }),
              Choice({ type, label: "Checked", checked: true, name: `cat-${type}` }),
              Choice({ type, label: "Disabled", disabled: true, name: `cat-${type}-d` }),
            ),
          )
        ),
        c("Checkbox / Radio", row(Checkbox({ label: "Checkbox" }), Radio({ label: "Radio", name: "cat-r" }))),
        c(
          "ChoiceGroup inline / stacked",
          row(
            ChoiceGroup({ inline: true, items: [Checkbox({ label: "A" }), Checkbox({ label: "B" })] }),
            ChoiceGroup({
              id: "cat-ch-group",
              label: "Pick one",
              items: [Radio({ name: "cat-g", label: "One" }), Radio({ name: "cat-g", label: "Two" })],
            }),
          ),
        ),
        c(
          "hint / error / invalid — text under the label, wired with aria-describedby (#cat-ch-hint, #cat-ch-error)",
          row(
            Checkbox({ id: "cat-ch-hint", name: "news", label: "Product news", hint: "One email a month, no more." }),
            Checkbox({
              id: "cat-ch-error",
              name: "terms",
              label: "I accept the terms",
              hint: "You can read them first.",
              error: "Accept the terms to continue.",
            }),
            Radio({ id: "cat-ch-radio-hint", name: "cat-ch-plan", label: "Yearly", hint: "Two months free." }),
            Checkbox({ id: "cat-ch-invalid", name: "age", label: "Invalid, no message", invalid: true }),
          ),
        ),
        c(
          "indeterminate — set by choice.js from data-indeterminate; gone once the box changes (#cat-ch-mixed)",
          row(
            Checkbox({ id: "cat-ch-mixed", name: "mixed", label: "Some of them", indeterminate: true }),
            Checkbox({ name: "mixed-off", label: "Disabled", indeterminate: true, disabled: true }),
          ),
        ),
        c(
          "selectAll — a parent box that checks and reflects the boxes of one name (#cat-ch-all → cat-ch-notify)",
          ChoiceGroup({
            items: [
              Checkbox({ id: "cat-ch-all", label: "All channels", selectAll: "cat-ch-notify" }),
              Checkbox({ id: "cat-ch-n1", name: "cat-ch-notify", value: "email", label: "Email", checked: true }),
              Checkbox({ id: "cat-ch-n2", name: "cat-ch-notify", value: "sms", label: "SMS" }),
              Checkbox({ id: "cat-ch-n3", name: "cat-ch-notify", value: "push", label: "Push" }),
            ],
          }),
        ),
        c(
          "required, in a validated form — the message lands under the label (#cat-ch-form)",
          Form({
            id: "cat-ch-form",
            action: "?choice",
            method: "get",
            validate: true,
            content: html`
              ${Checkbox({
                id: "cat-ch-agree",
                name: "agree",
                value: "yes",
                label: "I agree to the processing terms",
                hint: "Needed before we can create the workspace.",
                required: true,
                requiredMessage: "Tick the box to go on.",
              })}${FormActions({ content: Button({ label: "Create", type: "submit" }) })}
            `,
          }),
        ),
        c(
          "ChoiceGroup min / minMessage — at least so many, one message under the group; a disabled box does not count (#cat-ch-min)",
          Form({
            id: "cat-ch-min",
            action: "?days",
            method: "get",
            validate: true,
            content: html`
              ${FormField({
                id: "cat-ch-min-days",
                label: "Delivery days",
                required: true,
                help: "Two or more, so a missed parcel has a second chance.",
                control: ({ id, labelledBy }) =>
                  ChoiceGroup({
                    id,
                    labelledBy,
                    inline: true,
                    min: 2,
                    items: ["Monday", "Wednesday", "Friday"].map((day) =>
                      Checkbox({ id: `cat-ch-min-${day}`, name: "days", value: day, label: day })
                    ).concat(Checkbox({ name: "days", value: "Sunday", label: "Sunday", disabled: true })),
                  }),
              })}${FormFieldset({
                id: "cat-ch-min-contact",
                legend: "Tell me by",
                content: ChoiceGroup({
                  min: 1,
                  minMessage: "Pick a way to reach you.",
                  items: [
                    Checkbox({ name: "by", value: "email", label: "Email" }),
                    Checkbox({ name: "by", value: "sms", label: "Text message" }),
                  ],
                }),
              })}${FormActions({
                content: html`${Button({ label: "Save", type: "submit" })}${
                  Button({ label: "Reset", type: "reset", variant: "ghost" })
                }`,
              })}
            `,
          }),
        ),
        c(
          "ChoiceGroup max — at most so many: a box past it can be ticked, and the message says what to do; min = max asks for exactly that many (#cat-ch-max)",
          Form({
            id: "cat-ch-max",
            action: "?topics",
            method: "get",
            validate: true,
            content: html`
              ${FormField({
                id: "cat-ch-max-topics",
                label: "Topics",
                required: true,
                help: "One or two, so the list stays short.",
                control: ({ id, labelledBy }) =>
                  ChoiceGroup({
                    id,
                    labelledBy,
                    inline: true,
                    min: 1,
                    max: 2,
                    items: ["Design", "Research", "Hiring", "Finance"].map((topic) =>
                      Checkbox({ id: `cat-ch-max-${topic}`, name: "topics", value: topic, label: topic })
                    ),
                  }),
              })}${FormFieldset({
                id: "cat-ch-max-days",
                legend: "Office days",
                content: ChoiceGroup({
                  min: 2,
                  max: 2,
                  minMessage: "Pick two days.",
                  maxMessage: "Pick only two days.",
                  inline: true,
                  items: ["Tuesday", "Wednesday", "Thursday"].map((day) =>
                    Checkbox({ name: "office", value: day, label: day })
                  ),
                }),
              })}${FormActions({ content: Button({ label: "Save", type: "submit" }) })}
            `,
          }),
        ),
        c(
          "sizes sm / md / lg — the box is half a control height (#cat-ch-sm, #cat-ch-lg)",
          row(
            Checkbox({ id: "cat-ch-sm", label: "Small", size: "sm", checked: true }),
            Checkbox({ id: "cat-ch-md", label: "Medium", checked: true }),
            Radio({ id: "cat-ch-lg", name: "cat-ch-size", label: "Large", size: "lg", checked: true }),
          ),
        ),
        c(
          "disabled with a hint — disabled text at the disabled token, not half opacity (#cat-ch-off)",
          Checkbox({ id: "cat-ch-off", label: "Archived projects", hint: "Turned off by your admin.", disabled: true }),
        ),
      ],
    },
    {
      name: "collapsible",
      cases: [
        c(
          "Collapsible closed / open",
          html`
            <div class="stack stack--sm">${Collapsible({
              id: "cat-col-1",
              title: "Closed",
              content: lorem,
            })}${Collapsible({ id: "cat-col-2", title: "Open", content: lorem, open: true })}</div>
          `,
        ),
        c(
          "Accordion",
          Accordion({
            id: "cat-acc",
            items: [{ title: "First", content: lorem, open: true }, { title: "Second", content: lorem }, {
              title: "Third",
              content: lorem,
            }],
          }),
        ),
        c(
          "Collapsible meta (a count beside the title) and headingLevel 4 (#cat-col-meta)",
          Collapsible({
            id: "cat-col-meta",
            title: "Filters",
            meta: html`${Badge({ label: "3", tone: "accent" })}`,
            headingLevel: 4,
            content: lorem,
          }),
        ),
        c(
          "Accordion multiple — rows open independently, headingLevel 2 (#cat-acc-multi)",
          Accordion({
            id: "cat-acc-multi",
            multiple: true,
            headingLevel: 2,
            items: [
              { title: "Notifications", meta: "2 on", content: lorem, open: true },
              { title: "Privacy", content: lorem, open: true },
              { title: "Billing", content: lorem },
            ],
          }),
        ),
        c(
          "deep links — a row's id is on its root; #cat-faq-plans (or #cat-faq-cancel-note, inside a row) opens it on arrival and on hashchange (#cat-faq)",
          html`
            <p><a href="#cat-faq-plans">Can I change plans?</a> · <a href="#cat-faq-cancel-note"
              >The cancellation note</a></p>${Accordion({
                id: "cat-faq",
                items: [
                  { id: "cat-faq-refunds", title: "How do refunds work?", content: lorem, open: true },
                  { id: "cat-faq-plans", title: "Can I change plans?", content: lorem },
                  {
                    id: "cat-faq-cancel",
                    title: "How do I cancel?",
                    content: html`
                      ${lorem}<p id="cat-faq-cancel-note">Cancelling keeps your links until the period ends.</p>
                    `,
                  },
                ],
              })}
          `,
        ),
      ],
    },
    {
      name: "combobox",
      cases: [
        c(
          "no visible label — ariaLabel names a toolbar filter (#cat-cb-scope), labelledBy points at a caption (#cat-cb-caption)",
          Toolbar({
            start: html`${
              Combobox({
                id: "cat-cb-scope",
                name: "org",
                ariaLabel: "Organisation",
                placeholder: "All organisations",
                hints: false,
                options: cityOptions.slice(0, 5),
              })
            }<span class="text-muted" id="cat-cb-caption-text">Region</span>${
              Combobox({
                id: "cat-cb-caption",
                name: "region",
                labelledBy: "cat-cb-caption-text",
                placeholder: "Any",
                hints: false,
                options: cityOptions.slice(0, 5),
              })
            }`,
          }),
        ),
        c(
          "required — single needs a pick (typed text alone does not count), multi at least one token; in Form({ validate }) (#cat-req-cb) and a plain form (#cat-req-cb-plain)",
          row(
            requiredForm(
              routes,
              "cat-req-cb",
              true,
              html`
                ${Combobox({
                  id: "cat-req-cb-one",
                  name: "owner",
                  label: "Owner",
                  required: true,
                  options: cityOptions.slice(0, 6),
                })}${Combobox({
                  id: "cat-req-cb-many",
                  name: "regions",
                  label: "Regions",
                  multi: true,
                  required: true,
                  requiredMessage: "Add at least one region.",
                  options: cityOptions.slice(0, 6),
                })}
              `,
            ),
            requiredForm(
              routes,
              "cat-req-cb-plain",
              false,
              Combobox({
                id: "cat-req-cb-plain-many",
                name: "regions",
                label: "Regions (plain form)",
                multi: true,
                required: true,
                options: cityOptions.slice(0, 6),
              }),
            ),
          ),
        ),
        c(
          "clearable — a × while the field holds a pick (#cat-cb-clear)",
          Combobox({
            id: "cat-cb-clear",
            name: "city",
            label: "City",
            placeholder: "Any city",
            clearable: true,
            value: "accra",
            options: cityOptions.slice(0, 6),
          }),
        ),
        c(
          "loadOnFocus — with an action, the first focus fetches the list once (#cat-cb-focus)",
          Combobox({
            id: "cat-cb-focus",
            name: "tag",
            placeholder: "Tags",
            action: routes.reviewers,
            loadOnFocus: true,
            options: [{ value: "spring", label: "spring-sale" }, { value: "q4", label: "q4-launch" }],
          }),
        ),
        c(
          "multi, hideSelected (the default) — picks leave the list on the next open or search; a search that finds only picks says so (#cat-cb-hide)",
          Combobox({
            id: "cat-cb-hide",
            name: "regions",
            label: "Regions",
            multi: true,
            value: ["accra"],
            options: cityOptions.slice(0, 6),
          }),
        ),
        c(
          'openOn: "type" + minChars: 2 — shut on focus, opens (and, with an action, loads) from two characters; no caret by default (#cat-cb-type)',
          Combobox({
            id: "cat-cb-type",
            name: "city",
            label: "City",
            placeholder: "Type two letters…",
            multi: true,
            openOn: "type",
            minChars: 2,
            options: cityOptions,
          }),
        ),
        c(
          'openOn: "focus" (the default) with caret: false (#cat-cb-nocaret)',
          Combobox({
            id: "cat-cb-nocaret",
            name: "owner",
            placeholder: "Owner",
            openOn: "focus",
            caret: false,
            options: cityOptions.slice(0, 4),
          }),
        ),
        c(
          "total — one page of a larger result set ends with a note (#cat-cb-total)",
          html`
            <div class="cat-room cat-room--lg">${Combobox({
              id: "cat-cb-total",
              name: "office",
              label: "Office",
              open: true,
              total: 9812,
              options: cityOptions.slice(0, 5),
            })}</div>
          `,
        ),
        c(
          "selectedOptions — a pick the page of options does not hold keeps its label (#cat-cb-selopts)",
          Combobox({
            id: "cat-cb-selopts",
            name: "watchers",
            label: "Watchers",
            multi: true,
            value: ["u_8812", "accra"],
            selectedOptions: [{ value: "u_8812", label: "Grace Hopper" }],
            options: cityOptions.slice(0, 3),
          }),
        ),
        c(
          "hints: false — reads as a dropdown (#cat-cb-nohints)",
          Combobox({
            id: "cat-cb-nohints",
            name: "owner",
            placeholder: "Owner",
            hints: false,
            options: [{ value: "ada", label: "Ada Lovelace" }, { value: "alan", label: "Alan Turing" }],
          }),
        ),
        c(
          "server-driven — action answers ?q= with a ComboboxList (#reviewer)",
          Combobox({
            id: "reviewer",
            name: "reviewer",
            label: "Assign reviewer",
            query: "gra",
            open: true,
            action: routes.reviewers,
            options: reviewerOptions.filter((o) => matches(o.label, "gra")),
            value: "gh",
          }),
        ),
        c(
          "single, closed",
          Combobox({
            id: "cat-cb-1",
            name: "one",
            label: "Reviewer",
            placeholder: "Search…",
            options: [{ value: "a", label: "Ada" }, { value: "g", label: "Grace", meta: "Admin" }],
            hint: "Type to filter",
          }),
        ),
        c(
          "single, open with query + groups + lead",
          Combobox({
            id: "cat-cb-2",
            name: "two",
            label: "Open",
            query: "a",
            open: true,
            value: "a",
            options: [{ value: "a", label: "Ada", group: "Team", lead: Avatar({ initials: "A", size: "sm" }) }, {
              value: "g",
              label: "Grace",
              group: "Elsewhere",
            }],
          }),
        ),
        c(
          "multi with tokens",
          Combobox({
            id: "cat-cb-3",
            name: "three",
            label: "Multi",
            multi: true,
            value: ["a", "g"],
            options: [{ value: "a", label: "Ada" }, { value: "g", label: "Grace" }, { value: "k", label: "Katherine" }],
          }),
        ),
        c(
          "empty state",
          html`
            <div class="cat-room">${Combobox({
              id: "cat-cb-4",
              name: "four",
              label: "Empty",
              open: true,
              query: "zzz",
              options: [],
              labels: { empty: "Nobody matches." },
            })}</div>
          `,
        ),
        c(
          "ComboboxList fragment — what a route returns for a swap of the listbox (shown inside a bare listbox here)",
          html`
            <div class="cat-listbox" role="listbox" aria-label="Fragment sample">${ComboboxList(
              {
                id: "cat-cb-5",
                query: "gr",
                options: [{ value: "g", label: "Grace" }, { value: "gb", label: "Graham" }],
              },
            )}</div>
          `,
        ),
        c(
          "creatable — single: text that matches no option is offered as a Create row and becomes the value (#cat-cb-new)",
          Combobox({
            id: "cat-cb-new",
            name: "city",
            label: "City",
            placeholder: "Pick a city, or type a new one",
            creatable: true,
            options: cityOptions.slice(0, 6),
            hint: "Posts city=<value>, and city-new=<text> as well for one that was typed in.",
          }),
        ),
        c(
          "creatable — multi: a created value is a token; one the server rendered (Zanzibar) is shown as it was typed (#cat-cb-new-many)",
          Combobox({
            id: "cat-cb-new-many",
            name: "stops",
            label: "Stops",
            multi: true,
            creatable: true,
            value: ["accra", "Zanzibar"],
            options: cityOptions.slice(0, 6),
          }),
        ),
        c(
          "createForm — Create (or the + button) opens fields for a category before the tag exists; it joins the list and its token shows the kind (tokenLead). Static: the page's own combobox:creating callback answers (done()); the app saves through createAction (#cat-cb-create)",
          html`
            <div class="cat-room cat-room--lg">${Combobox({
              id: "cat-cb-create",
              name: "tags",
              label: "Tags",
              multi: true,
              placeholder: "Add a tag…",
              options: tagOptions,
              value: ["person:maya-chen"],
              tokenLead: true,
              createButton: true,
              createForm: tagCreateFields("cat-cb-create-new"),
              createAction: routes.createTag || undefined,
              labels: { createTitle: "New tag", createSave: "Create tag", createOpen: "New tag" },
              attrs: { "data-demo-create": "kind" },
            })}${tagKinds.map((k) =>
              html`<template data-demo-lead="${k.value}">${tagKindChip(k.value)}</template>`
            )}</div>
          `,
        ),
        c(
          "ComboboxCreated — what a createAction answers with when the tag is made: hidden, read by the script (#cat-cb-created)",
          html`
            <div
              id="cat-cb-created">${ComboboxCreated({
                value: "company:newsroom",
                label: "Newsroom",
                lead: tagKindChip("company"),
              })}<p class="text-muted text-sm">A hidden <code>[data-combobox-created]</code> carrying the value, the label and the
                      lead the new token shows.</p></div>
          `,
        ),
        c(
          "creatable, rendered open on a search nothing matches — the Create row alone, worded by createLabel (#cat-cb-new-open)",
          html`
            <div class="cat-room">${Combobox({
              id: "cat-cb-new-open",
              name: "label",
              label: "Label",
              creatable: true,
              open: true,
              query: "Zanz",
              labels: { create: 'Add "{value}" as a new label' },
              options: cityOptions.slice(0, 6).filter((o) => matches(o.label, "Zanz")),
            })}</div>
          `,
        ),
        c(
          'creatable + required, single and multi (openOn: "type"), in Form({ validate }) with Reset (#cat-cb-new-form)',
          tokenForm(
            routes,
            "cat-cb-new-form",
            true,
            html`
              ${Combobox({
                id: "cat-cb-new-owner",
                name: "owner",
                label: "Owner",
                creatable: true,
                required: true,
                value: "accra",
                options: cityOptions.slice(0, 6),
              })}${Combobox({
                id: "cat-cb-new-teams",
                name: "teams",
                label: "Teams",
                multi: true,
                creatable: true,
                required: true,
                requiredMessage: "Add at least one team.",
                openOn: "type",
                options: cityOptions.slice(0, 6),
              })}
            `,
          ),
        ),
        c(
          "disabled — nothing can be typed, removed or submitted (#cat-cb-new-off); error — a server-rendered message that goes when the field is edited (#cat-cb-new-err)",
          html`
            <div class="stack">${Combobox({
              id: "cat-cb-new-off",
              name: "stops",
              label: "Stops (locked)",
              multi: true,
              creatable: true,
              disabled: true,
              value: ["accra", "Zanzibar"],
              options: cityOptions.slice(0, 6),
            })}${Combobox({
              id: "cat-cb-new-err",
              name: "city",
              label: "City",
              creatable: true,
              value: "Atlantis",
              error: "We do not deliver to Atlantis.",
              hint: "Pick a city, or type a new one.",
              options: cityOptions.slice(0, 6),
            })}</div>
          `,
        ),
        c(
          "ComboboxList({ create }) fragment — the route found no option for the text and offers to create it",
          html`
            <div class="cat-listbox" role="listbox" aria-label="Create fragment sample">${ComboboxList(
              {
                id: "cat-cb-6",
                query: "Zanz",
                options: [],
                create: "Zanz",
              },
            )}</div>
          `,
        ),
        c(
          "Combobox({ tags }) — Enter, a comma or a pasted list makes tokens; Backspace in the empty box selects the last one, then removes it (#cat-tags)",
          Combobox({
            multi: true,
            creatable: true,
            tags: true,
            options: [],

            id: "cat-tags",
            name: "tags",
            label: "Tags",
            value: ["design", "ops"],
            placeholder: "Add a tag…",
            hint: "Press Enter or type a comma. Paste a list to add several.",
          }),
        ),
        c(
          "Combobox({ tags }) — required, max: 4, maxLength: 12, pattern — in Form({ validate }) (#cat-tags-form) and in a plain form (#cat-tags-plain); a refused tag stays in the box with the reason",
          html`
            <div class="stack">${tokenForm(
              routes,
              "cat-tags-form",
              true,
              Combobox({
                multi: true,
                creatable: true,
                tags: { max: 4, maxLength: 12, pattern: "[a-z0-9-]+" },
                options: [],

                id: "cat-tags-rules",
                name: "labels",
                label: "Labels",
                value: ["bug"],
                required: true,
                hint: "Lowercase letters, digits and dashes; four at most.",
              }),
            )}${tokenForm(
              routes,
              "cat-tags-plain",
              false,
              Combobox({
                multi: true,
                creatable: true,
                tags: { pattern: "[a-z0-9-]+" },
                options: [],

                id: "cat-tags-plain-rules",
                name: "labels",
                label: "Labels (plain form)",
                required: true,
              }),
            )}</div>
          `,
        ),
        c(
          "Combobox({ tags }) — suggestions: a creatable multi Combobox; the list opens as you type and ends with a row that adds the text (#cat-tags-suggest)",
          html`
            <div class="cat-room">${Combobox({
              multi: true,
              creatable: true,
              tags: true,

              id: "cat-tags-suggest",
              name: "skills",
              label: "Skills",
              value: ["TypeScript"],
              options: ["TypeScript", "Deno", "PostCSS", "Puppeteer", "Accessibility", "Design systems"].map((tag) => ({
                value: tag,
                label: tag,
              })),
            })}</div>
          `,
        ),
        c(
          'Combobox({ tags }) — separators: [";", " "], suggestions that open on focus, addOnBlur: false, no visible label (ariaLabel), labels reworded (#cat-tags-sep)',
          html`
            <div class="cat-room">${Combobox({
              multi: true,
              creatable: true,
              tags: { separators: [";", " "], addOnBlur: false },

              id: "cat-tags-sep",
              name: "to",
              ariaLabel: "Recipients",
              placeholder: "name@example.com",
              value: ["ada@acme.io"],
              openOn: "focus",
              options: ["ada@acme.io", "grace@acme.io", "alan@acme.io"].map((tag) => ({ value: tag, label: tag })),
              labels: {
                remove: "Drop {label}",
                added: "{label} is in.",
                removed: "{label} is out.",
                selected: "{count} recipients: {list}.",
                create: 'Send to "{value}"',
              },
            })}</div>
          `,
        ),
        c(
          "Combobox({ tags }) — disabled (#cat-tags-off); a server-rendered error on the list it was sent (#cat-tags-err)",
          html`
            <div class="stack">${Combobox({
              multi: true,
              creatable: true,
              tags: true,
              options: [],

              id: "cat-tags-off",
              name: "tags",
              label: "Tags (locked)",
              value: ["archived", "2024"],
              disabled: true,
            })}${Combobox({
              multi: true,
              creatable: true,
              tags: true,
              options: [],

              id: "cat-tags-err",
              name: "tags",
              label: "Tags",
              value: ["ok", "Not Valid!"],
              error: "“Not Valid!” is not a valid tag.",
              hint: "Lowercase letters, digits and dashes.",
            })}</div>
          `,
        ),
        c(
          "Combobox({ tags }) — right to left (#cat-tags-rtl)",
          html`
            <div dir="rtl">${Combobox({
              multi: true,
              creatable: true,
              tags: true,
              options: [],

              id: "cat-tags-rtl",
              name: "tags",
              label: "Tags, right to left",
              value: ["design", "ops", "urgent"],
              placeholder: "Add a tag…",
            })}</div>
          `,
        ),
        c(
          "Combobox({ tags }) — tokens wrap in a narrow column, and one with no place to break still stays inside the field (#cat-tags-narrow)",
          html`
            <div class="cat-narrow">${Combobox({
              multi: true,
              creatable: true,
              tags: true,
              options: [],

              id: "cat-tags-narrow",
              name: "tags",
              label: "Narrow",
              value: [
                "internationalisation_localisation_accessibility_performance",
                "short",
                "medium-length",
                "another",
              ],
            })}</div>
          `,
        ),
        c(
          "option tones — dot and data-tone on options and tokens (#cat-cb-tone)",
          Combobox({
            id: "cat-cb-tone",
            name: "states",
            label: "States",
            multi: true,
            value: ["live", "failed"],
            options: statusTones,
          }),
        ),
        c(
          "sizes sm / lg (#cat-cb-sm, #cat-cb-lg)",
          caseRow(
            Combobox({
              id: "cat-cb-sm",
              name: "csm",
              size: "sm",
              ariaLabel: "Small",
              options: cityOptions.slice(0, 4),
            }),
            Combobox({
              id: "cat-cb-lg",
              name: "clg",
              size: "lg",
              ariaLabel: "Large",
              options: cityOptions.slice(0, 4),
            }),
          ),
        ),
      ],
    },
    {
      name: "command",
      cases: [
        c(
          "inline, server-driven — action answers ?q= with a CommandList (#palette)",
          Command({
            id: "palette",
            inline: true,
            query: "inv",
            action: routes.commands,
            items: commandItems.filter((i) => matches(i.label, "inv")),
          }),
        ),
        c(
          "inline with groups, icons, badges, shortcuts",
          Command({
            id: "cat-cmd-1",
            inline: true,
            items: [{ label: "New invoice", group: "Actions", icon: "invoice", shortcut: "mod+N" }, {
              label: "Open table",
              group: "Actions",
              icon: "table",
              href: "#",
            }, { label: "INV-1", group: "Recent", mark: "IN", meta: "$1" }],
          }),
        ),
        c(
          'commands that act — attrs (the theme toggle, a toast), keywords (type "night" or "theme"), value, an Html icon; command:run fires first and can take over (#cat-cmd-run)',
          html`${
            Command({
              id: "cat-cmd-run",
              inline: true,
              items: [
                {
                  label: "Toggle dark mode",
                  group: "Actions",
                  icon: "moon",
                  keywords: ["theme", "night", "light"],
                  attrs: { "data-theme-toggle": "" },
                },
                {
                  label: "Say hello",
                  group: "Actions",
                  icon: Icon("send", { size: 16 }),
                  value: "hello",
                  attrs: { "data-toast-open": "#cat-cmd-toast" },
                },
                {
                  label: "Browse invoices",
                  group: "Pages",
                  icon: "invoice",
                  href: "#cat-cmd-run",
                  keywords: ["bills"],
                },
              ],
            })
          }<template id="cat-cmd-toast">${
            Toast({ body: "Hello from the palette.", tone: "info", dismissible: true })
          }</template>`,
        ),
        c(
          "inline empty + placeholder + label",
          Command({
            id: "cat-cmd-2",
            inline: true,
            query: "zzz",
            items: [],
            labels: { empty: "Nothing.", placeholder: "Type a command" },
            ariaLabel: "Commands",
          }),
        ),
        c("floating (closed; ⌘K opens)", Command({ id: "cat-cmd-3", items: [{ label: "Only in the palette" }] })),
        c(
          "CommandList fragment — what a route returns for a swap of the list (shown inside a bare listbox here)",
          html`
            <div class="cat-listbox" role="listbox" aria-label="Fragment sample">${CommandList({
              id: "cat-cmd-4",
              query: "in",
              items: [{ label: "Invite", icon: "users" }],
            })}</div>
          `,
        ),
      ],
    },
    {
      name: "data-table",
      cases: [
        c("projects — sorted and paged by the server (#projects)", projectsTable(routes, state.projects)),
        c(
          "invoices — selectable, bulk bar, row action strips (RowActions), sticky header, sorted by the server (#invoices)",
          invoicesTable(routes, state.invoices, state.invoiceEdits),
        ),
        c(
          "density compact in a flush card — no frame of its own, pagination in the card's footer, icon row actions (#cat-dt-card)",
          html`<div class="cat-room">${
            Card({
              title: "Recent accounts",
              subtitle: "Last 7 days",
              flush: true,
              body: DataTable<Row>({
                id: "cat-dt-card",
                density: "compact",
                columns: [
                  { key: "name", label: "Name" },
                  { key: "status", label: "Status" },
                  { key: "amount", label: "Amount", numeric: true },
                ],
                rows,
                rowKey: (r) => r.id,
                rowActions: (r) =>
                  RowActions({
                    id: `cat-dt-card-${r.id}`,
                    csrfToken: routes.csrfToken,
                    display: "icons",
                    ariaLabel: `Actions for ${r.name}`,
                    items: [
                      { label: "Open", icon: "externalLink", href: "#" },
                      { label: "Delete", icon: "trash", danger: true, post: "?delete", confirm: `Delete ${r.name}?` },
                    ],
                  }),
              }),
              footerSplit: true,
              footer: html`<span class="text-sm text-muted">3 of 52</span>${
                Pagination({ page: 1, totalPages: 13, buildHref: (p) => `?page=${p}`, siblingCount: 0 })
              }`,
            })
          }</div>`,
        ),
        c(
          'row icons collapsed (RowActions display "icons", collapse: true) — from 768px each row shows one ⋮; it slides the icons out over the row\'s cells (#cat-dt-fold)',
          DataTable<Row>({
            id: "cat-dt-fold",
            columns: [
              { key: "name", label: "Name" },
              { key: "status", label: "Status" },
              { key: "amount", label: "Amount", numeric: true },
            ],
            rows,
            rowKey: (r) => r.id,
            rowActions: (r) =>
              RowActions({
                id: `cat-dt-fold-${r.id}`,
                csrfToken: routes.csrfToken,
                display: "icons",
                collapse: true,
                ariaLabel: `Actions for ${r.name}`,
                items: foldItems(r.name),
              }),
          }),
        ),
        c(
          'row icons collapsed in a pinEnd, compact table, opening on hover too (collapse: { open: "hover" }) — the strip stays above the cells under it, inside a 28px row (#cat-dt-fold-pin)',
          DataTable<Row>({
            id: "cat-dt-fold-pin",
            pinEnd: true,
            density: "compact",
            selectable: true,
            columns: wideColumns,
            rows,
            rowKey: (r) => r.id,
            rowActions: (r) =>
              RowActions({
                id: `cat-dt-fold-pin-${r.id}`,
                csrfToken: routes.csrfToken,
                display: "icons",
                collapse: { open: "hover" },
                ariaLabel: `Actions for ${r.name}`,
                items: foldItems(r.name),
              }),
          }),
        ),
        c(
          'row icons starting expanded (collapse: { start: "expanded" }) — the icons show in their own room, the ⋮ folds them in place and nothing moves (#cat-dt-fold-open)',
          DataTable<Row>({
            id: "cat-dt-fold-open",
            columns: [{ key: "name", label: "Name" }, { key: "amount", label: "Amount", numeric: true }],
            rows,
            rowKey: (r) => r.id,
            rowActions: (r) =>
              RowActions({
                id: `cat-dt-fold-open-${r.id}`,
                csrfToken: routes.csrfToken,
                display: "icons",
                collapse: { start: "expanded" },
                ariaLabel: `Actions for ${r.name}`,
                items: foldItems(r.name),
              }),
          }),
        ),
        c(
          "selectable, sortable, pinned/mono/numeric, bulk bar, row actions, footer",
          DataTable<Row>({
            id: "cat-dt-1",
            csrfToken: routes.csrfToken,
            title: "Accounts",
            selectable: true,
            selected: ["2"],
            sort: { key: "name", dir: "asc" },
            buildSortHref: (k, d) => `?sort=${k}&dir=${d}`,
            bulkAction: "?bulk",
            columns: [{ key: "id", label: "ID", pinned: true, mono: true, sortable: true }, {
              key: "name",
              label: "Name",
              sortable: true,
            }, {
              key: "status",
              label: "Status",
              render: (r) => Badge({ label: r.status, tone: r.status === "Active" ? "success" : "neutral", dot: true }),
            }, { key: "amount", label: "Amount", numeric: true }],
            rows,
            rowKey: (r) => r.id,
            bulkActions: Button({
              label: "Archive",
              size: "sm",
              type: "submit",
              attrs: { name: "op", value: "archive" },
            }),
            rowActions: (r) =>
              RowActions({
                id: `cat-dt-row-${r.id}`,
                csrfToken: routes.csrfToken,
                ariaLabel: `Actions for ${r.name}`,
                items: [{ label: "Edit", href: "#" }, { label: "Duplicate", href: "#" }, {
                  label: "Remove",
                  post: "?remove",
                  danger: true,
                  confirm: `Remove ${r.name}?`,
                }],
              }),
            toolbar: Input({
              type: "search",
              placeholder: "Filter",
              size: "sm",
              attrs: { "data-table-search": "", "aria-label": "Filter accounts" },
            }),
            footer: html`
              <span>3 rows</span>
            `,
            attrs: { "data-filter-scope": "" },
          }),
        ),
        ...(["sm", "md", "lg"] as const).map((maxHeight) =>
          c(
            `maxHeight ${maxHeight}`,
            DataTable<Row>({
              id: `cat-dt-${maxHeight}`,
              maxHeight,
              columns: [{ key: "name", label: "Name" }],
              rows,
              rowKey: (r) => r.id,
            }),
          )
        ),
        c(
          "pinEnd — row actions pinned, the rest scrolls inside the box; selectable, sortable (#cat-dt-pin)",
          DataTable<Row>({
            id: "cat-dt-pin",
            title: "Pinned actions",
            pinEnd: true,
            selectable: true,
            selected: ["2"],
            bulkActions: Button({ label: "Archive", size: "sm" }),
            columns: wideColumns,
            rows,
            rowKey: (r) => r.id,
            rowActions: (r) =>
              RowActions({
                id: `cat-dt-pin-row-${r.id}`,
                csrfToken: routes.csrfToken,
                ariaLabel: `Actions for ${r.name}`,
                items: [{ label: "Edit", href: "#" }, {
                  label: "Remove",
                  post: "?remove",
                  danger: true,
                  confirm: `Remove ${r.name}?`,
                }],
              }),
          }),
        ),
        c(
          "RowActions with more actions than fit: edge fades + chevrons, Close stays in view (#cat-dt-strip)",
          DataTable<Row>({
            id: "cat-dt-strip",
            pinEnd: true,
            selectable: true,
            columns: [{ key: "name", label: "Name", pinned: true }, ...wideColumns.slice(2, 5)],
            rows,
            rowKey: (r) => r.id,
            rowActions: (r) =>
              RowActions({
                id: `cat-dt-strip-row-${r.id}`,
                csrfToken: routes.csrfToken,
                ariaLabel: `Actions for ${r.name}`,
                items: longStripActions,
              }),
          }),
        ),
        c(
          'RowActions display: "menu" — a Dropdown anchored at the kebab instead of the in-row strip; a POST item, a confirm, danger last (#cat-dt-menu)',
          DataTable<Row>({
            id: "cat-dt-menu",
            columns: [{ key: "name", label: "Name" }, { key: "status", label: "Status" }, {
              key: "amount",
              label: "Amount",
              numeric: true,
            }],
            rows: rows.slice(0, 3),
            rowKey: (r) => r.id,
            rowActions: (r) =>
              RowActions({
                id: `cat-dt-menu-${r.id}`,
                csrfToken: routes.csrfToken,
                display: "menu",
                ariaLabel: `Actions for ${r.name}`,
                items: [
                  { label: "Edit", href: "#" },
                  { label: "Duplicate", attrs: { "data-cat-dt-menu-dup": r.id } },
                  { label: "Pause", post: "?pause", fields: { id: r.id } },
                  { label: "Delete", post: "?delete", danger: true, confirm: `Delete ${r.name}?` },
                ],
              }),
          }),
        ),
        c(
          "RowActions with more actions than fit, as a card below 768 (#cat-dt-strip-cards)",
          DataTable<Row>({
            id: "cat-dt-strip-cards",
            responsive: "cards",
            columns: [{ key: "name", label: "Name" }, { key: "status", label: "Status" }],
            rows: rows.slice(0, 1),
            rowKey: (r) => r.id,
            rowActions: (r) =>
              RowActions({
                id: `cat-dt-strip-card-${r.id}`,
                csrfToken: routes.csrfToken,
                ariaLabel: `Actions for ${r.name}`,
                items: longStripActions,
              }),
          }),
        ),
        c(
          "A tipAttrs tooltip and a Dropdown in the pinned cell: both paint above the sticky header and the next rows (#cat-dt-float)",
          DataTable<Row>({
            id: "cat-dt-float",
            pinEnd: true,
            columns: [{ key: "name", label: "Name", pinned: true }, ...wideColumns.slice(2, 5)],
            rows,
            rowKey: (r) => r.id,
            rowActions: (r) =>
              html`
                ${Button({
                  label: "Pause",
                  size: "sm",
                  variant: "ghost",
                  attrs: tipAttrs("Pause this row"),
                })}${Dropdown({
                  id: `cat-dt-float-menu-${r.id}`,
                  trigger: "More",
                  searchable: false,
                  content: html`
                    <ul class="stack">
                      <li><a href="#${r.id}">First</a></li>
                      <li><a href="#${r.id}">Second</a></li>
                      <li><a href="#${r.id}">Third</a></li>
                      <li><a href="#${r.id}">Fourth</a></li>
                    </ul>
                  `,
                })}
              `,
          }),
        ),
        c(
          "A Select, Combobox, DatePicker, TimePicker and Popover in a table cell: each panel leaves the scroll box while open (#cat-dt-panels)",
          DataTable<Row>({
            id: "cat-dt-panels",
            pinEnd: true,
            columns: [{ key: "kind", label: "Panel", pinned: true }, ...wideColumns.slice(2, 5)],
            rows: ["select", "combobox", "datepicker", "timepicker", "popover"].map((kind) => ({
              id: kind,
              kind,
              name: kind,
              status: "",
              amount: "",
            })),
            rowKey: (r) => r.id,
            rowActions: (r) => panelInCell(r.id),
          }),
        ),
        c(
          "pinEnd — no rowActions, so the last column is pinned (#cat-dt-pin-last)",
          DataTable<Row>({
            id: "cat-dt-pin-last",
            ariaLabel: "Accounts, last column pinned",
            pinEnd: true,
            columns: [...wideColumns, { key: "status", label: "Status" }],
            rows,
            rowKey: (r) => r.id,
          }),
        ),
        c(
          "pinEnd — a table that fits holds no tab stop (#cat-dt-pin-fits)",
          DataTable<Row>({
            id: "cat-dt-pin-fits",
            pinEnd: true,
            columns: [{ key: "name", label: "Name" }, { key: "status", label: "Status" }],
            rows,
            rowKey: (r) => r.id,
          }),
        ),
        ...[true, false].map((pinEnd) =>
          c(
            `pinEnd ${pinEnd} with responsive: cards — the same cards below 768 (#cat-dt-pin-cards-${pinEnd})`,
            DataTable<Row>({
              id: `cat-dt-pin-cards-${pinEnd}`,
              responsive: "cards",
              pinEnd,
              columns: [{ key: "name", label: "Name" }, { key: "status", label: "Status" }, {
                key: "amount",
                label: "Amount",
                numeric: true,
              }],
              rows,
              rowKey: (r) => r.id,
            }),
          )
        ),
        c(
          "responsive: cards — card per row below 768 (#cat-dt-cards)",
          DataTable<Row>({
            id: "cat-dt-cards",
            responsive: "cards",
            selectable: true,
            selected: ["2"],
            columns: [
              { key: "name", label: "Name", pinned: true },
              { key: "status", label: "Status", render: (r) => Badge({ label: r.status }) },
              { key: "amount", label: "Amount", numeric: true },
            ],
            rows,
            rowKey: (r) => r.id,
            rowActions: (r) =>
              RowActions({
                id: `cat-dt-cards-${r.id}`,
                ariaLabel: `Actions for ${r.name}`,
                items: [{ label: "Edit", href: "#" }, { label: "Archive", danger: true }],
              }),
            footer: Pagination({ page: 2, totalPages: 8, buildHref: (p) => `?p=${p}` }),
          }),
        ),
        c(
          "sortable + toolbar + pagination footer (no selection)",
          DataTable<Row>({
            id: "cat-dt-plain",
            sort: { key: "name", dir: "desc" },
            buildSortHref: (k, d) => `?sort=${k}&dir=${d}`,
            columns: [
              { key: "name", label: "Name", sortable: true },
              { key: "status", label: "Status", render: (r) => Badge({ label: r.status }) },
              { key: "amount", label: "Amount", numeric: true, sortable: true },
            ],
            rows,
            rowKey: (r) => r.id,
            toolbar: Input({
              type: "search",
              placeholder: "Search",
              size: "sm",
              attrs: { "data-table-search": "", "aria-label": "Search rows" },
            }),
            footer: Pagination({ page: 1, totalPages: 2, buildHref: (p) => `?p=${p}` }),
            attrs: { "data-filter-scope": "" },
          }),
        ),
        c(
          "cellAttrs / headAttrs, rowSelectable, selectAll, countLabels, POST row actions with confirm (#cat-dt-adv)",
          DataTable<Row>({
            id: "cat-dt-adv",
            csrfToken: routes.csrfToken,
            selectable: true,
            rowSelectable: (r) => r.status !== "Paused",
            selectAll: { total: 240, fields: { status: "active" } },
            labels: { countOne: "1 account selected", countOther: "{n} accounts selected" },
            bulkAction: "?bulk",
            bulkActions: Button({
              label: "Archive",
              size: "sm",
              type: "submit",
              attrs: { name: "op", value: "archive", "data-confirm": "Archive the selected accounts?" },
            }),
            columns: [
              {
                key: "name",
                label: "Name",
                headAttrs: { "data-col": "name" },
                cellAttrs: (r) => ({ "data-card": "primary", title: `Account ${r.name}` }),
              },
              { key: "status", label: "Status", cellAttrs: { class: "cat-dt-status", "data-card": "badge" } },
              { key: "amount", label: "Amount", numeric: true },
            ],
            rows,
            rowKey: (r) => r.id,
            rowActions: (r) =>
              RowActions({
                id: `cat-dt-adv-${r.id}`,
                ariaLabel: `Actions for ${r.name}`,
                csrfToken: routes.csrfToken ?? "demo-token",
                items: [
                  { label: "Open", href: "#" },
                  { label: "Lock", post: "?lock", fields: { id: r.id }, target: "#cat-dt-adv" },
                  // A confirm passed through attrs, not the prop, must survive.
                  { label: "Archive", post: "?archive", attrs: { "data-confirm": `Archive ${r.name}?` } },
                  {
                    label: "Delete",
                    post: "?delete",
                    fields: { id: r.id },
                    danger: true,
                    confirm: `Delete ${r.name}?`,
                  },
                ],
              }),
          }),
        ),
        c(
          "rowAttrs + rowGroup — per-row attributes and group heading rows (#cat-dt-groups)",
          DataTable<Row>({
            id: "cat-dt-groups",
            selectable: true,
            columns: [{ key: "name", label: "Name" }, { key: "amount", label: "Amount", numeric: true }],
            rows,
            rowKey: (r) => r.id,
            rowAttrs: (r) => ({ class: r.status === "Paused" ? "cat-row-muted" : undefined, "data-status": r.status }),
            rowGroup: (r) => r.status,
          }),
        ),
        c(
          "rowSelectable — no row on the page can be selected: no column, no bar (#cat-dt-none)",
          DataTable<Row>({
            id: "cat-dt-none",
            selectable: true,
            rowSelectable: () => false,
            bulkActions: Button({ label: "Archive", size: "sm" }),
            columns: [{ key: "name", label: "Name" }],
            rows,
            rowKey: (r) => r.id,
          }),
        ),
        c(
          "a Select and a Combobox in the toolbar — their lists open over the sticky header (#cat-dt-tools)",
          DataTable<Row>({
            id: "cat-dt-tools",
            maxHeight: "sm",
            toolbar: html`
              ${Select({
                id: "cat-dt-tools-status",
                name: "status",
                options: [
                  { value: "", label: "All statuses" },
                  { value: "active", label: "Active" },
                  {
                    value: "paused",
                    label: "Paused",
                  },
                  { value: "closed", label: "Closed" },
                  { value: "draft", label: "Draft" },
                ],
                attrs: { "aria-label": "Status" },
              })}${Combobox({
                id: "cat-dt-tools-owner",
                name: "owner",
                placeholder: "Owner",
                hints: false,
                options: rows.map((r) => ({ value: r.id, label: r.name })),
              })}
            `,
            columns: [{ key: "name", label: "Name" }, { key: "status", label: "Status" }, {
              key: "amount",
              label: "Amount",
              numeric: true,
            }],
            rows: [
              ...rows,
              ...rows.map((r) => ({ ...r, id: `${r.id}b` })),
              ...rows.map((r) => ({ ...r, id: `${r.id}c` })),
            ],
            rowKey: (r) => r.id,
          }),
        ),
        c(
          "emptyMessage",
          DataTable<Row>({
            id: "cat-dt-msg",
            columns: [{ key: "name", label: "Name" }],
            rows: [],
            rowKey: (r) => r.id,
            labels: { empty: "Nothing here." },
          }),
        ),
        c(
          "empty",
          DataTable<Row>({
            id: "cat-dt-empty",
            columns: [{ key: "name", label: "Name" }],
            rows: [],
            rowKey: (r) => r.id,
            empty: Empty({ variant: "inline", title: "No rows", icon: "table" }),
          }),
        ),
        // Detail rows, the Columns menu and the filter row: ./catalogue/data-table.ts.
        ...dataTableCases(routes, state),
      ],
    },
    {
      name: "datepicker",
      cases: [
        c(
          "range, inline, server mode — month/day/preset links are swaps (#period)",
          DatePicker(periodPicker(routes, state.period)),
        ),
        c(
          "single: type it, or pick from the calendar (client mode)",
          DatePicker({ id: "cat-dp-1", name: "d1", value: "2026-09-14", today: "2026-09-14" }),
        ),
        c(
          "format, per field: mm/dd/yyyy, dd.mm.yyyy and yyyy-mm-dd (#cat-dp-us, #cat-dp-de, #cat-dp-iso); each posts yyyy-mm-dd",
          caseRow(
            DatePicker({
              id: "cat-dp-us",
              name: "us",
              format: "mm/dd/yyyy",
              value: "2026-12-25",
              today: "2026-09-14",
              ariaLabel: "Ships on",
            }),
            DatePicker({
              id: "cat-dp-de",
              name: "de",
              format: "dd.mm.yyyy",
              today: "2026-09-14",
              ariaLabel: "Liefertermin",
              labels: { dayPlaceholder: "TT", yearPlaceholder: "JJJJ" },
            }),
            DatePicker({
              id: "cat-dp-iso",
              name: "iso",
              format: "yyyy-mm-dd",
              value: "2026-12-25",
              today: "2026-09-14",
              ariaLabel: "Released",
            }),
          ),
        ),
        c(
          "calendar: false — a birth date is typed, there is nothing to open (#cat-dp-born)",
          FormField({
            id: "cat-dp-born",
            label: "Date of birth",
            control: (a) =>
              Input({
                ...a,
                type: "date",
                name: "born",
                calendar: false,
                autocomplete: "bday",
                max: "2026-09-14",
                attrs: { min: "1900-01-01" },
              }),
          }),
        ),
        c(
          "a typed range in a validated form: before 2 September, after 30 October, a Sunday or 17 September, or an end before its start is said under the field (#cat-dp-range)",
          Form({
            id: "cat-dp-range-form",
            action: "#",
            csrfToken: routes.csrfToken,
            validate: true,
            content: html`
              ${FormField({
                id: "cat-dp-range",
                label: "Holiday",
                required: true,
                control: (a) =>
                  DatePicker({
                    ...a,
                    name: "holiday",
                    range: true,
                    min: "2026-09-02",
                    max: "2026-10-30",
                    disabledWeekdays: [0],
                    disabledDates: ["2026-09-17"],
                    clearable: true,
                    today: "2026-09-14",
                  }),
              })}${FormActions({ content: Button({ label: "Request", type: "submit" }) })}
            `,
          }),
        ),
        c(
          "disabled, readonly (#cat-dp-off, #cat-dp-ro)",
          caseRow(
            DatePicker({
              id: "cat-dp-off",
              name: "off",
              value: "2026-09-14",
              today: "2026-09-14",
              disabled: true,
              ariaLabel: "Closed on",
            }),
            DatePicker({
              id: "cat-dp-ro",
              name: "ro",
              value: "2026-09-14",
              today: "2026-09-14",
              readonly: true,
              ariaLabel: "Opened on",
            }),
          ),
        ),
        c(
          "required, in a validated form (#cat-dp-req) — Save with no date shows the message under the field; a typed or picked date clears it",
          Form({
            id: "cat-dp-form",
            csrfToken: routes.csrfToken,
            action: "#",
            validate: true,
            content: html`
              ${FormField({
                id: "cat-dp-req",
                label: "Start date",
                required: true,
                help: "The first day of the booking.",
                control: ({ describedBy }) =>
                  Input({
                    type: "date",
                    id: "cat-dp-req",
                    name: "starts",
                    required: true,
                    requiredMessage: "Pick a start date.",
                    attrs: { min: "2026-09-01", "aria-describedby": describedBy },
                  }),
              })}${FormActions({ content: Button({ label: "Save", type: "submit" }) })}
            `,
          }),
        ),
        c(
          "required range in a plain form (#cat-dp-req-range) — the browser's own message, on the first part",
          html`
            <form id="cat-dp-plain" action="#" method="get">${FormField({
              id: "cat-dp-req-range",
              label: "Stay",
              required: true,
              control: DatePicker({
                id: "cat-dp-req-range",
                name: "stay",
                range: true,
                required: true,
                requiredMessage: "Pick the dates of the stay.",
                today: "2026-09-14",
                year: 2026,
                month: 8,
              }),
            })}${FormActions({ content: Button({ label: "Book", type: "submit" }) })}</form>
          `,
        ),
        c(
          "invalid — a server-side error for the field",
          FormField({
            id: "cat-dp-invalid",
            label: "Delivery date",
            error: "Pick a weekday.",
            control: ({ describedBy }) =>
              DatePicker({
                id: "cat-dp-invalid",
                name: "delivery",
                value: "2026-09-13",
                today: "2026-09-14",
                invalid: true,
                describedBy,
              }),
          }),
        ),
        c(
          "range, inline, open, min/max",
          DatePicker({
            id: "cat-dp-2",
            name: "d2",
            range: true,
            inline: true,
            open: true,
            value: "2026-09-08",
            valueEnd: "2026-09-14",
            today: "2026-09-14",
            min: "2026-09-02",
            max: "2026-09-28",
          }),
        ),
        c(
          "server mode, align end, presets",
          DatePicker({
            id: "cat-dp-3",
            name: "d3",
            align: "end",
            open: true,
            inline: true,
            today: "2026-09-14",
            buildMonthHref: (y, m) => `?m=${y}-${m + 1}`,
            buildDayHref: (iso) => `?d=${iso}`,
            presets: [{ label: "Today", href: "?d=2026-09-14" }],
          }),
        ),
        c(
          "DatePickerPanel fragment",
          DatePickerPanel({ id: "cat-dp-4", name: "d4", year: 2026, month: 8, today: "2026-09-14" }),
        ),
        c(
          "week mode — a pick takes the whole ISO week (#cat-dp-week); with min/max, weeks 45 to 50 (#cat-dp-week-bounds)",
          row(
            DatePicker({ id: "cat-dp-week", name: "wk", week: true, value: "2026-W49", today: "2026-12-02" }),
            DatePicker({
              id: "cat-dp-week-bounds",
              name: "wk-bounds",
              week: true,
              min: "2026-W45",
              max: "2026-W50",
              today: "2026-12-02",
            }),
          ),
        ),
        c(
          "week mode, inline, open, across New Year (#cat-dp-week-ny) — 28 December 2026 to 3 January 2027 is week 53 of 2026",
          DatePicker({
            id: "cat-dp-week-ny",
            name: "wk-ny",
            week: true,
            inline: true,
            open: true,
            year: 2026,
            month: 11,
            today: "2026-12-02",
          }),
        ),
        c(
          "week mode, required, in a validated form (#cat-dp-week-req) — Save with no week shows the message on the picker",
          Form({
            id: "cat-dp-week-form",
            csrfToken: routes.csrfToken,
            action: "#",
            validate: true,
            content: html`
              ${FormField({
                id: "cat-dp-week-req",
                label: "Timesheet week",
                required: true,
                help: "Weeks run Monday to Sunday.",
                control: ({ describedBy }) =>
                  DatePicker({
                    id: "cat-dp-week-req",
                    name: "timesheet",
                    week: true,
                    required: true,
                    requiredMessage: "Pick a week.",
                    describedBy,
                    today: "2026-12-02",
                    labels: { week: "Wk {week} · {year}" },
                  }),
              })}${FormActions({ content: Button({ label: "Save", type: "submit" }) })}
            `,
          }),
        ),
        c(
          "weekStart sunday, weekends and two dates disabled, clearable (#cat-dp-sun)",
          DatePicker({
            id: "cat-dp-sun",
            name: "visit",
            value: "2026-09-16",
            today: "2026-09-14",
            min: "2026-09-01",
            max: "2026-10-31",
            weekStart: "sunday",
            disabledWeekdays: [0, 6],
            disabledDates: ["2026-09-17", "2026-09-22"],
            clearable: true,
          }),
        ),
        c(
          "sizes sm / md / lg, a toolbar filter named by ariaLabel (#cat-dp-sm, #cat-dp-lg)",
          caseRow(
            DatePicker({ id: "cat-dp-sm", name: "dsm", size: "sm", today: "2026-09-14", ariaLabel: "From" }),
            DatePicker({ id: "cat-dp-md", name: "dmd", today: "2026-09-14", ariaLabel: "On" }),
            DatePicker({
              id: "cat-dp-lg",
              name: "dlg",
              size: "lg",
              today: "2026-09-14",
              ariaLabel: "Until",
              attrs: { "data-print": "hide" },
            }),
          ),
        ),
      ],
    },
    {
      name: "timepicker",
      cases: [
        c(
          "typeable segments, 15-minute slots, zone chip (#tp-basic)",
          TimePicker({ id: "tp-basic", name: "at", value: "09:30", zone: "UTC", ariaLabel: "Start time" }),
        ),
        c(
          "min/max, 30-minute step, empty (#tp-bounds)",
          TimePicker({ id: "tp-bounds", name: "open", min: "09:00", max: "17:30", step: 30 }),
        ),
        c(
          "required, in a validated form (#tp-form)",
          Form({
            id: "tp-form",
            csrfToken: routes.csrfToken,
            action: "?time",
            validate: true,
            content: html`
              ${FormField({
                id: "tp-req",
                label: "Pickup",
                required: true,
                help: "Between 08:00 and 18:00.",
                control: (a) =>
                  TimePicker({
                    id: a.id,
                    name: "pickup",
                    required: true,
                    min: "08:00",
                    max: "18:00",
                    requiredMessage: "Pick a pickup time.",
                  }),
              })}${FormActions({ content: Button({ label: "Book", type: "submit" }) })}
            `,
          }),
        ),
        c(
          "invalid (a server error), align end",
          TimePicker({ id: "tp-invalid", name: "late", value: "23:45", invalid: true, align: "end" }),
        ),
        c("disabled", TimePicker({ id: "tp-disabled", name: "off", value: "12:00", disabled: true })),
        c('Input({ type: "time" }) renders it', Input({ id: "tp-input", name: "t", type: "time", step: 1800 })),
        c(
          "hour12, clearable — posts 24-hour HH:MM (#tp-12)",
          TimePicker({ id: "tp-12", name: "doors", value: "19:30", hour12: true, clearable: true, ariaLabel: "Doors" }),
        ),
        c(
          "sizes sm / lg (#tp-sm, #tp-lg)",
          caseRow(
            TimePicker({ id: "tp-sm", name: "tsm", value: "08:00", size: "sm", ariaLabel: "Small" }),
            TimePicker({ id: "tp-lg", name: "tlg", value: "08:00", size: "lg", ariaLabel: "Large" }),
          ),
        ),
      ],
    },
    {
      name: "datetimepicker",
      cases: [
        c(
          "UTC, presets, bounds (#dtp-basic)",
          DateTimePicker({
            id: "dtp-basic",
            name: "go_live",
            value: "2026-09-20T09:00:00Z",
            min: "2026-09-14T08:30:00Z",
            max: "2026-12-31T23:59:00Z",
            today: "2026-09-14",
            presets: dateTimePresets(new Date("2026-09-14T10:12:00Z")),
          }),
        ),
        c(
          "empty, required, in a validated form (#dtp-form)",
          Form({
            id: "dtp-form",
            csrfToken: routes.csrfToken,
            action: "?expiry",
            validate: true,
            content: html`
              ${FormField({
                id: "dtp-req-time",
                label: "Expires",
                required: true,
                control: () =>
                  DateTimePicker({ id: "dtp-req", name: "expires", required: true, today: "2026-09-14", step: 60 }),
              })}${FormActions({ content: Button({ label: "Save", type: "submit" }) })}
            `,
          }),
        ),
        c(
          "clearable — an optional moment (#dtp-clear)",
          DateTimePicker({
            id: "dtp-clear",
            name: "expires_on",
            value: "2026-10-01T18:00:00Z",
            today: "2026-09-14",
            clearable: true,
          }),
        ),
        c(
          "local — edited in the viewer's zone, posted as UTC (#dtp-local)",
          DateTimePicker({
            id: "dtp-local",
            name: "audit_from",
            value: "2026-09-14T23:30:00Z",
            local: true,
            today: "2026-09-14",
          }),
        ),
        c(
          "invalid, disabled",
          row(
            DateTimePicker({
              id: "dtp-invalid",
              name: "i",
              value: "2026-09-14T12:00:00Z",
              invalid: true,
              today: "2026-09-14",
            }),
            DateTimePicker({
              id: "dtp-disabled",
              name: "d",
              value: "2026-09-14T12:00:00Z",
              disabled: true,
              today: "2026-09-14",
            }),
          ),
        ),
        c(
          "size sm, hour12, weekStart sunday — passed to both halves (#dtp-sm)",
          DateTimePicker({
            id: "dtp-sm",
            name: "starts_at",
            value: "2026-09-14T15:00:00Z",
            today: "2026-09-14",
            size: "sm",
            hour12: true,
            weekStart: "sunday",
          }),
        ),
      ],
    },
    {
      name: "dropdown",
      cases: [
        c(
          "items — a menu button: ↓/↑ open on the first/last item, Home/End, type-ahead, → into a submenu, Tab out closes; buttons, a shortcut, a choice, a separator, a danger POST (#cat-dd-items)",
          html`<div class="cat-room">${
            Dropdown({
              id: "cat-dd-items",
              csrfToken: routes.csrfToken,
              trigger: "File",
              size: "sm",
              items: dropdownModelItems,
            })
          }</div>`,
        ),
      ].concat(
        dropdownAligns.map((align) =>
          c(
            `align ${align}`,
            Dropdown({
              id: `cat-dd-${align}`,
              trigger: `Options ${align}`,
              align,
              content: Menu({ items: [{ label: "Edit", href: "#" }, { label: "Delete", href: "#" }] }),
            }),
          )
        ).concat([
          c(
            "triggerClass (split button caret)",
            ButtonGroup({
              buttons: [
                Button({ label: "Download" }),
                Dropdown({
                  id: "cat-dd-split",
                  trigger: html`${Icon("chevronDown", { size: 15 })}<span class="sr-only">More download formats</span>`,
                  triggerClass: "btn btn--primary",
                  content: Menu({ items: [{ label: "PDF", href: "#" }, { label: "CSV", href: "#" }] }),
                }),
              ],
            }),
          ),
          c(
            "a long menu: the panel caps at --dropdown-max-height and scrolls; the search box (on by default) filters items, keeping a parent whose child matches",
            Dropdown({
              id: "cat-dd-long",
              trigger: "Jump to a city",
              labels: { searchPlaceholder: "Filter cities…", empty: "No city matches." },
              content: Menu({
                id: "cat-dd-long-menu",
                items: [
                  {
                    label: "Nordics",
                    children: ["Copenhagen", "Helsinki", "Oslo", "Reykjavík", "Stockholm"].map((label) => ({
                      label,
                      href: "#",
                    })),
                  },
                  ...cities.map((label) => ({ label, href: "#" })),
                ],
              }),
            }),
          ),
          c(
            "searchable: false",
            Dropdown({
              id: "cat-dd-plain",
              trigger: "No search",
              searchable: false,
              content: Menu({ items: [{ label: "Rename", href: "#" }, { label: "Archive", href: "#" }] }),
            }),
          ),
        ]),
      ),
    },
    {
      name: "dropzone",
      cases: [
        c(
          "in an upload form (#cat-dz-1) — pick files and Upload: pending rows with progress, then the server's rows",
          Form({
            id: "cat-dz-form",
            csrfToken: routes.csrfToken,
            action: routes.upload,
            attrs: { "data-action": routes.upload, "data-target": "#cat-dz-1", "data-swap": "outer" },
            content: html`
              ${Dropzone({ id: "cat-dz-1", name: "files", multiple: true, hint: "Anything up to 10 MB" })}${FormActions(
                { content: Button({ label: "Upload", type: "submit" }) },
              )}
            `,
          }),
        ),
        c(
          "an upload form with stored files (#cat-dz-3) — each Remove is a submit button of the upload form (no form inside a form) that posts to its own route",
          Form({
            id: "cat-dz-form-3",
            action: routes.upload,
            csrfToken: routes.csrfToken ?? "demo-token",
            attrs: { "data-action": routes.upload, "data-target": "#cat-dz-3", "data-swap": "outer" },
            content: html`
              ${Dropzone(storedDropzone(routes))}${FormActions({
                content: Button({ label: "Upload", type: "submit" }),
              })}
            `,
          }),
        ),
        c(
          "multiple with uploading / done / error / removable rows",
          Dropzone({
            id: "cat-dz-2",
            name: "files",
            multiple: true,
            label: "Drop files here",
            files: [{ name: "a.pdf", kind: "pdf", size: "2 MB", progress: 40 }, {
              name: "b.png",
              size: "80 KB",
              removeHref: "#",
            }, { name: "c.zip", error: "Unsupported" }],
          }),
        ),
        c(
          "required, accept, maxSize, maxFiles in a validated form (#cat-dz-req) — a dropped .zip or a file over 1 MB is refused before the submit; disabled; invalid",
          html`${
            Form({
              id: "cat-dz-req-form",
              csrfToken: routes.csrfToken,
              action: "?dropzone",
              validate: true,
              content: html`${
                FormField({
                  id: "cat-dz-req",
                  label: "Screenshots",
                  help: "PNG or JPEG, up to 1 MB each, three at most.",
                  required: true,
                  control: (a) =>
                    Dropzone({
                      id: "cat-dz-req",
                      name: "shots",
                      multiple: true,
                      accept: "image/png,image/jpeg",
                      maxSize: 1024 * 1024,
                      maxFiles: 3,
                      required: a.required,
                      requiredMessage: "Add at least one screenshot.",
                      describedBy: a.describedBy,
                      attrs: { "data-cat": "dropzone-contract" },
                    }),
                })
              }${FormActions({ content: Button({ label: "Send", type: "submit", attrs: { id: "cat-dz-req-go" } }) })}`,
            })
          }${
            row(
              Dropzone({ id: "cat-dz-off", name: "off", disabled: true, label: "Uploads are closed" }),
              Dropzone({ id: "cat-dz-bad", name: "bad", invalid: true, label: "Drop the signed contract" }),
            )
          }`,
        ),
      ],
    },
    {
      name: "editor",
      cases: [
        c(
          "mode markdown — toolbar inserts syntax; Preview is rendered by the server (#note)",
          Editor({
            id: "note",
            name: "note",
            mode: "markdown",
            value: "Release notes\n\n- faster builds\n- **dark mode**",
            previewAction: routes.preview,
            placeholder: "Write in Markdown…",
          }),
        ),
        c(
          "mode html — WYSIWYG surface, HTML mirrored into the textarea that submits (#bio)",
          Editor({
            id: "bio",
            name: "bio",
            mode: "html",
            value: "<p>Hello <strong>world</strong></p>",
            placeholder: "Tell us about yourself",
          }),
        ),
        ...editorSuggestCases(routes),
        ...editorToolsCases(),
        c(
          "html mode with sourceView — Visual / HTML: the HTML view is the editor's own textarea; going back, the source is cleaned (by the server here when there is a route, else by the editor's whitelist) before it is live markup again (#cat-ed-source)",
          Editor({
            id: "cat-ed-source",
            name: "template",
            mode: "html",
            sourceView: true,
            sanitizeAction: routes.sanitize,
            toolbar: "basic",
            value: "<h2>Welcome</h2><p>Your account is <strong>ready</strong>.</p>",
          }),
        ),
        c(
          "html mode with a table, a task list and a code block — the contextual table tools show while the caret is in a cell (#cat-ed-rich)",
          Editor({
            id: "cat-ed-rich",
            name: "rich",
            mode: "html",
            value: "<h2>Launch checklist</h2>" +
              '<ul class="task-list"><li><input type="checkbox" checked> Freeze the schema</li>' +
              '<li><input type="checkbox"> Rotate the keys</li></ul>' +
              "<table><thead><tr><th>Region</th><th>Status</th></tr></thead>" +
              "<tbody><tr><td>eu-west</td><td>ready</td></tr><tr><td>us-east</td><td>pending</td></tr></tbody></table>" +
              '<pre><code class="language-bash">deno task deploy --region eu-west</code></pre>',
          }),
        ),
        c(
          "toolbar basic (a comment box, no status bar) / minimal (a caption)",
          row(
            Editor({
              id: "cat-ed-basic",
              name: "comment",
              toolbar: "basic",
              statusBar: false,
              rows: 4,
              placeholder: "Leave a comment…",
            }),
            Editor({
              id: "cat-ed-min",
              name: "caption",
              mode: "html",
              toolbar: "minimal",
              statusBar: false,
              rows: 3,
              value: "<p>A <em>short</em> caption.</p>",
            }),
          ),
        ),
        c(
          "maxLength — the status bar counts down; uploadAction — a dropped or pasted image is stored by the server (#cat-ed-max, #cat-ed-up)",
          row(
            html`
              ${srLabel("cat-ed-max", "Summary")}${Editor({
                id: "cat-ed-max",
                name: "summary",
                maxLength: 120,
                rows: 4,
                value: "A summary that may not run past one hundred and twenty characters.",
              })}
            `,
            Editor({
              id: "cat-ed-up",
              name: "post",
              rows: 4,
              uploadAction: routes.upload,
              placeholder: "Drop an image here, or paste one…",
            }),
          ),
        ),
        c(
          "disabled / invalid",
          row(
            html`
              ${srLabel("cat-ed-dis", "Disabled editor")}${Editor({
                id: "cat-ed-dis",
                name: "d",
                value: "Read-only",
                disabled: true,
                rows: 3,
              })}
            `,
            html`
              ${srLabel("cat-ed-inv", "Invalid editor")}${Editor({
                id: "cat-ed-inv",
                name: "i",
                value: "Too short",
                invalid: true,
                rows: 3,
              })}
            `,
          ),
        ),
        c(
          "html mode, required, in a FormField of a validated form (#cat-ed-req) — the label names and focuses the surface; an empty submit reports on it; the toolbar is one tab stop (← / → between tools)",
          Form({
            id: "cat-ed-req-form",
            csrfToken: routes.csrfToken,
            action: "?editor",
            validate: true,
            content: html`${
              FormField({
                id: "cat-ed-req",
                label: "Release notes",
                help: "What changed, for the changelog.",
                required: true,
                control: (a) =>
                  Editor({
                    id: a.id,
                    name: "notes",
                    mode: "html",
                    toolbar: "basic",
                    rows: 3,
                    required: a.required,
                    invalid: a.invalid,
                    describedBy: a.describedBy,
                  }),
              })
            }${FormActions({ content: Button({ label: "Publish", type: "submit", attrs: { id: "cat-ed-req-go" } }) })}`,
          }),
        ),
        ...editorLiveCases(routes),
        ...editorCases(),
      ],
    },
    {
      name: "empty",
      cases: [
        ...emptyVariants.flatMap((variant) =>
          emptyTones.map((tone) =>
            c(
              `variant ${variant} · tone ${tone}`,
              Empty({
                variant,
                tone,
                icon: tone === "danger" ? "warning" : "folder",
                title: `${variant} ${tone}`,
                text: "Some explanatory text.",
                code: tone === "danger" ? "500 · req_1" : undefined,
                actions: Button({ label: "Act", size: "sm" }),
              }),
            )
          )
        ),
        c(
          "icon as Html (another icon set), text as Html, details (#cat-empty-details)",
          html`
            <div id="cat-empty-details">${Empty({
              variant: "inline",
              icon: html`
                <span class="cat-own-icon">#</span>
              `,
              title: "No tags yet",
              text: html`
                Tags group links by <strong>campaign</strong>.
              `,
              details: html`
                <span>Included in ${Badge({ label: "Pro", tone: "accent" })}</span>
              `,
              actions: Button({ label: "Compare plans", size: "sm", variant: "outline" }),
            })}</div>
          `,
        ),
        c(
          "headingLevel 3 — the title is an <h3> with the span's look; inline too (#cat-empty-heading)",
          html`
            <div id="cat-empty-heading" class="stack">${Empty({
              headingLevel: 3,
              icon: "folder",
              title: "No folders yet",
              text: "Folders keep related links together.",
              actions: Button({ label: "New folder", size: "sm" }),
            })}${Empty({ variant: "inline", headingLevel: 4, icon: "search", title: "No matches" })}</div>
          `,
        ),
      ],
    },
    {
      name: "form-field",
      cases: [
        c(
          "every field control in a labelled FormField: the label names it, the help describes it, a click on the label focuses it (#cat-ff-all)",
          html`<div id="cat-ff-all">${FormGrid({ fields: fieldControls() })}</div>`,
        ),
        c(
          "readonly pickers: the value shows and posts, nothing opens (#cat-ff-readonly)",
          html`<div id="cat-ff-readonly">${
            FormGrid({
              fields: ([
                ["date", "2026-12-01"],
                ["month", "2026-12"],
                ["time", "09:30"],
              ] as const).map(([type, value]) =>
                FormField({
                  id: `cat-ff-ro-${type}`,
                  label: `Fixed ${type}`,
                  span: 4,
                  control: (a) => Input({ ...a, type, name: `ro_${type}`, value, readonly: true }),
                })
              ),
            })
          }</div>`,
        ),
        c(
          "labelledBy — the field's label also names the native control a page without the script shows (a Select's <select>, the pickers' native fields), and describedBy reaches them (#cat-ff-natives)",
          html`<div id="cat-ff-natives">${
            FormGrid({
              fields: [
                FormField({
                  id: "cat-ff-nat-select",
                  label: "Rule location",
                  help: "Where the rule applies.",
                  span: 6,
                  control: (a) => Select({ ...a, name: "location", options: [{ value: "eu", label: "Europe" }] }),
                }),
                FormField({
                  id: "cat-ff-nat-time",
                  label: "Send at",
                  span: 6,
                  control: (a) => TimePicker({ ...a, name: "send_at", value: "09:00" }),
                }),
                FormField({
                  id: "cat-ff-nat-date",
                  label: "Starts on",
                  span: 6,
                  control: (a) => DatePicker({ ...a, name: "starts", value: "2026-12-01", today: "2026-12-01" }),
                }),
                FormField({
                  id: "cat-ff-nat-dt",
                  label: "Publish",
                  span: 6,
                  control: (a) =>
                    DateTimePicker({ ...a, name: "publish", value: "2026-12-01T09:00:00Z", today: "2026-12-01" }),
                }),
              ],
            })
          }</div>`,
        ),
        c(
          "one closed field for every picker — a lead, the value, its × and a glyph, in an Input's frame (#cat-ff-closed)",
          html`<div id="cat-ff-closed">${
            FormGrid({
              fields: [
                FormField({
                  id: "cat-ff-cl-input",
                  label: "Input",
                  span: 4,
                  control: (a) => Input({ ...a, name: "title", value: "Spring sale" }),
                }),
                FormField({
                  id: "cat-ff-cl-select",
                  label: "Select",
                  span: 4,
                  control: (a) =>
                    Select({
                      ...a,
                      name: "state",
                      value: "live",
                      clearable: true,
                      placeholder: "Any state",
                      options: [{ value: "live", label: "Live", tone: "success" }, { value: "off", label: "Off" }],
                    }),
                }),
                FormField({
                  id: "cat-ff-cl-combobox",
                  label: "Combobox",
                  span: 4,
                  control: (a) =>
                    Combobox({
                      ...a,
                      name: "city",
                      value: "accra",
                      clearable: true,
                      placeholder: "Any city",
                      options: [{ value: "accra", label: "Accra" }, { value: "lagos", label: "Lagos" }],
                    }),
                }),
                FormField({
                  id: "cat-ff-cl-date",
                  label: "DatePicker",
                  span: 4,
                  control: (a) =>
                    DatePicker({ ...a, name: "day", value: "2026-12-01", today: "2026-12-01", clearable: true }),
                }),
                FormField({
                  id: "cat-ff-cl-month",
                  label: "MonthPicker",
                  span: 4,
                  control: (a) => MonthPicker({ ...a, name: "month", value: "2026-12", clearable: true }),
                }),
                FormField({
                  id: "cat-ff-cl-time",
                  label: "TimePicker",
                  span: 4,
                  control: (a) => TimePicker({ ...a, name: "time", value: "09:30", clearable: true }),
                }),
                FormField({
                  id: "cat-ff-cl-color",
                  label: "ColorPicker",
                  span: 4,
                  control: (a) => ColorPicker({ ...a, name: "colour", value: "#10b981", clearable: true }),
                }),
                FormField({
                  id: "cat-ff-cl-dt",
                  label: "DateTimePicker",
                  span: 12,
                  control: (a) =>
                    DateTimePicker({
                      ...a,
                      name: "at",
                      value: "2026-12-01T09:00:00Z",
                      today: "2026-12-01",
                      clearable: true,
                    }),
                }),
              ],
            })
          }</div>`,
        ),
        c(
          "label, help, required, error, a11y control",
          FormGrid({
            fields: [
              FormField({ id: "cat-ff-1", label: "Plain", span: 6, control: Input({ id: "cat-ff-1" }) }),
              FormField({
                id: "cat-ff-2",
                label: "Required + help",
                required: true,
                help: "We never share it.",
                span: 6,
                control: Input({ id: "cat-ff-2" }),
              }),
              FormField({
                id: "cat-ff-3",
                label: "Error (a11y wiring)",
                error: "That is not right.",
                span: 4,
                control: (a) =>
                  Input({ id: "cat-ff-3", invalid: a.invalid, attrs: { "aria-describedby": a.describedBy } }),
              }),
              FormField({ id: "cat-ff-4", label: "span 3", span: 3, control: Input({ id: "cat-ff-4" }) }),
              FormField({ id: "cat-ff-5", label: "span 12", span: 12, control: Textarea({ id: "cat-ff-5" }) }),
            ],
          }),
        ),
        c(
          "FormActions",
          FormActions({
            content: html`
              ${Button({ label: "Cancel", variant: "ghost" })}${Button({ label: "Save" })}
            `,
          }),
        ),
        c(
          "FormActions with three long buttons — wraps instead of running off the start edge (#cat-ff-actions)",
          FormActions({
            attrs: { id: "cat-ff-actions" },
            content: html`${Button({ label: "Delete workspace", variant: "ghost" })}${
              Button({ label: "Save as draft", variant: "outline" })
            }${Button({ label: "Publish changes" })}`,
          }),
        ),
        c(
          "optional marker instead of * (labels.optional), required reaching the control (a.required)",
          FormGrid({
            fields: [
              FormField({
                id: "cat-ff-opt",
                label: "Company",
                optional: true,
                span: 6,
                control: (a) => Input({ id: a.id, name: "company", describedBy: a.describedBy }),
              }),
              FormField({
                id: "cat-ff-req",
                label: "Work email",
                required: true,
                span: 6,
                control: (a) =>
                  Input({ id: a.id, name: "work", type: "email", required: a.required, describedBy: a.describedBy }),
              }),
            ],
          }),
        ),
        c(
          "layout: horizontal — label beside the control from 768px (settings pages); stacked below",
          html`${
            FormField({
              id: "cat-ff-h1",
              label: "Display name",
              layout: "horizontal",
              help: "Shown on your profile and in mentions.",
              control: (a) => Input({ id: a.id, name: "display", describedBy: a.describedBy }),
            })
          }${
            FormField({
              id: "cat-ff-h2",
              label: "Time zone",
              layout: "horizontal",
              error: "Pick a time zone.",
              control: (a) =>
                Input({ id: a.id, name: "tz", invalid: a.invalid, describedBy: a.describedBy, placeholder: "UTC" }),
            })
          }${
            FormField({
              id: "cat-ff-h3",
              label: "Notes",
              layout: "stacked",
              control: (a) => Textarea({ id: a.id, name: "notes", rows: 2, describedBy: a.describedBy }),
            })
          }`,
        ),
        c(
          "FormFieldset — a legend and description naming a group (an address block; radios); error; horizontal",
          html`${
            FormFieldset({
              id: "cat-ffs-address",
              legend: "Billing address",
              description: "As it appears on your card statement.",
              required: true,
              content: FormGrid({
                fields: [
                  FormField({
                    id: "cat-ffs-street",
                    label: "Street",
                    span: 12,
                    control: Input({ id: "cat-ffs-street" }),
                  }),
                  FormField({ id: "cat-ffs-city", label: "City", span: 6, control: Input({ id: "cat-ffs-city" }) }),
                  FormField({ id: "cat-ffs-zip", label: "Postcode", span: 6, control: Input({ id: "cat-ffs-zip" }) }),
                ],
              }),
            })
          }${
            FormFieldset({
              id: "cat-ffs-plan",
              legend: "Plan",
              error: "Choose a plan.",
              layout: "horizontal",
              content: html`${Choice({ type: "radio", name: "cat-ffs-plan", value: "free", label: "Free" })}${
                Choice({ type: "radio", name: "cat-ffs-plan", value: "pro", label: "Pro" })
              }`,
            })
          }`,
        ),
        c(
          "FormGrid in a narrow container — one column below a 36rem container, whatever the viewport (#cat-ff-narrow)",
          html`<div class="cat-narrow" id="cat-ff-narrow">${
            FormGrid({
              fields: [
                FormField({ id: "cat-ffn-1", label: "First name", span: 6, control: Input({ id: "cat-ffn-1" }) }),
                FormField({ id: "cat-ffn-2", label: "Last name", span: 6, control: Input({ id: "cat-ffn-2" }) }),
                FormField({
                  id: "cat-ffn-3",
                  label: "Email",
                  span: 12,
                  control: Input({ id: "cat-ffn-3", type: "email", domains: ["example.com", "example.org"] }),
                }),
              ],
            })
          }</div>`,
        ),
      ],
    },
    {
      name: "form",
      cases: [
        c(
          "plain",
          Form({
            id: "cat-form-1",
            csrfToken: routes.csrfToken,
            action: "#",
            content: FormField({ id: "cat-form-1-name", label: "Name", control: Input({ id: "cat-form-1-name" }) }),
          }),
        ),
        c(
          "csrfToken — the hidden field a no-JS POST carries; CsrfField for a hand-built form",
          html`
            ${Form({
              id: "cat-form-csrf",
              action: "?save",
              csrfToken: routes.csrfToken ?? "demo-token",
              content: FormField({
                id: "cat-form-csrf-name",
                label: "Name",
                control: Input({ id: "cat-form-csrf-name", name: "name" }),
              }),
            })}<form class="cat-followup" method="post" action="?revoke">${CsrfField({
              token: routes.csrfToken ?? "demo-token",
            })}${Button({
              label: "Revoke",
              size: "sm",
              variant: "danger",
              type: "submit",
            })}</form>
          `,
        ),
        c(
          "autosubmit — a filter bar: a choice submits, typing does not (#cat-autosubmit)",
          Form({
            id: "cat-autosubmit",
            action: "?filter",
            method: "get",
            autosubmit: true,
            attrs: { "data-cat-autosubmit": "" },
            content: html`
              <div class="cat-row">${Input({
                type: "search",
                id: "cat-autosubmit-q",
                name: "q",
                placeholder: "Search",
                size: "sm",
                attrs: { "aria-label": "Search" },
              })}${Select({
                id: "cat-autosubmit-status",
                name: "status",
                options: [{ value: "", label: "All" }, { value: "active", label: "Active" }, {
                  value: "paused",
                  label: "Paused",
                }],
                attrs: { "aria-label": "Status" },
              })}${Segmented({
                id: "cat-autosubmit-range",
                name: "range",
                size: "sm",
                value: "7d",
                ariaLabel: "Range",
                options: [{ value: "7d", label: "7 days" }, { value: "30d", label: "30 days" }],
              })}</div>
            `,
          }),
        ),
        c(
          "layout: false — no .form column: a filter row laid out by its own class, a one-button POST beside text",
          html`
            ${Form({
              id: "cat-form-bare-bar",
              action: "?filter",
              method: "get",
              layout: false,
              attrs: { class: "cat-filter-bar" },
              content: html`${
                Input({
                  type: "search",
                  id: "cat-form-bare-q",
                  name: "q",
                  placeholder: "Search",
                  size: "sm",
                  attrs: { "aria-label": "Search links" },
                })
              }${
                Select({
                  id: "cat-form-bare-status",
                  name: "status",
                  size: "sm",
                  options: [{ value: "", label: "All" }, { value: "active", label: "Active" }],
                  attrs: { "aria-label": "Link status" },
                })
              }${Button({ label: "Filter", size: "sm", variant: "outline", type: "submit" })}`,
            })}
            <div class="cat-followup">Signed in as Ada. ${Form({
              id: "cat-form-bare-out",
              action: "?signout",
              csrfToken: routes.csrfToken ?? "demo-token",
              layout: false,
              attrs: { class: "cat-inline-form" },
              content: Button({ label: "Sign out", size: "sm", variant: "outline", type: "submit" }),
            })}</div>
          `,
        ),
        c(
          "saveBar — Unsaved changes · Discard · Save, sticky at the bottom while the form holds edits (#cat-form-savebar; edit a field)",
          Form({
            id: "cat-form-savebar",
            csrfToken: routes.csrfToken,
            action: "?save",
            saveBar: true,
            content: FormGrid({
              fields: [
                FormField({
                  id: "cat-form-savebar-name",
                  label: "Workspace name",
                  control: Input({ id: "cat-form-savebar-name", name: "name", value: "Acme" }),
                }),
                FormField({
                  id: "cat-form-savebar-domain",
                  label: "Default domain",
                  control: Select({
                    id: "cat-form-savebar-domain",
                    name: "domain",
                    value: "go.acme.com",
                    options: [{ value: "go.acme.com", label: "go.acme.com" }, {
                      value: "links.acme.io",
                      label: "links.acme.io",
                    }],
                  }),
                }),
              ],
            }),
          }),
        ),
        c(
          "saveBar: { cancelHref } — a Cancel link in place of Discard; leaving through it does not ask about the edits (#cat-form-savebar-cancel)",
          Form({
            id: "cat-form-savebar-cancel",
            csrfToken: routes.csrfToken,
            action: "?save",
            saveBar: { cancelHref: "#cat-form" },
            content: FormField({
              id: "cat-form-savebar-cancel-name",
              label: "Display name",
              control: (a) => Input({ ...a, name: "display", value: "Ada" }),
            }),
          }),
        ),
        c(
          "data-show-when — a part of the form shown only while another control holds a value: radios, a kit Select, a checkbox, a switch; a hidden part's fields are disabled, so they neither validate nor post (#cat-show-when)",
          Form({
            id: "cat-show-when",
            csrfToken: routes.csrfToken,
            action: "?save",
            validate: true,
            content: html`
              ${FormFieldset({
                id: "cat-show-pay",
                legend: "Pay by",
                content: ChoiceGroup({
                  inline: true,
                  items: [
                    Radio({ id: "cat-show-pay-card", name: "pay", value: "card", label: "Card", checked: true }),
                    Radio({ id: "cat-show-pay-invoice", name: "pay", value: "invoice", label: "Invoice" }),
                    Radio({ id: "cat-show-pay-other", name: "pay", value: "other", label: "Other" }),
                  ],
                }),
              })}<div id="cat-show-card" data-show-when="[name=pay]" data-show-value="card">${FormField({
                id: "cat-show-card-name",
                label: "Name on card",
                required: true,
                control: (a) => Input({ ...a, name: "card_name" }),
              })}</div><div
                id="cat-show-invoice" data-show-when="[name=pay]" data-show-value="invoice other">${FormField({
                  id: "cat-show-po",
                  label: "Purchase order",
                  control: (a) => Input({ ...a, name: "po" }),
                })}</div>${FormField({
                  id: "cat-show-region",
                  label: "Region",
                  control: (a) =>
                    Select({
                      ...a,
                      name: "region",
                      value: "eu",
                      options: [{ value: "eu", label: "Europe" }, { value: "us", label: "United States" }, {
                        value: "other",
                        label: "Somewhere else",
                      }],
                    }),
                })}<div
                id="cat-show-region-other" data-show-when="#cat-show-region-native"
                data-show-value="other">${FormField({
                  id: "cat-show-country",
                  label: "Country",
                  required: true,
                  control: (a) => Input({ ...a, name: "country" }),
                })}</div>${Checkbox({
                  id: "cat-show-gift",
                  name: "gift",
                  label: "This is a gift",
                })}<div id="cat-show-gift-note"
                data-show-when="#cat-show-gift">${FormField({
                  id: "cat-show-gift-message",
                  label: "Gift message",
                  control: (a) => Textarea({ ...a, name: "gift_message", rows: 2 }),
                })}</div>${Switch({
                  id: "cat-show-remind",
                  name: "remind",
                  label: "Send a reminder",
                })}<div id="cat-show-remind-when"
                data-show-when="#cat-show-remind">${FormField({
                  id: "cat-show-remind-days",
                  label: "Days before",
                  control: (a) => Input({ ...a, name: "remind_days", type: "number", value: "3", stepper: false }),
                })}</div>${FormActions({ content: Button({ label: "Save", type: "submit" }) })}
            `,
          }),
        ),
        c(
          "data-show-unless — the mirror: shown while another control does not hold a value (or holds nothing) (#cat-show-unless)",
          Form({
            id: "cat-show-unless",
            csrfToken: routes.csrfToken,
            action: "?save",
            validate: true,
            content: html`
              ${Checkbox({
                id: "cat-unless-same",
                name: "same",
                label: "Bill to the delivery address",
                checked: true,
              })}<div id="cat-unless-address" data-show-unless="#cat-unless-same">${FormField({
                id: "cat-unless-billing",
                label: "Billing address",
                required: true,
                control: (a) => Textarea({ ...a, name: "billing", rows: 2 }),
              })}</div>${FormField({
                id: "cat-unless-plan",
                label: "Plan",
                control: (a) =>
                  Select({
                    ...a,
                    name: "plan",
                    value: "free",
                    options: [{ value: "free", label: "Free" }, { value: "team", label: "Team" }, {
                      value: "business",
                      label: "Business",
                    }],
                  }),
              })}<div
                id="cat-unless-card" data-show-unless="#cat-unless-plan-native" data-show-value="free">${FormField({
                  id: "cat-unless-card-name",
                  label: "Name on card",
                  required: true,
                  control: (a) => Input({ ...a, name: "card_name" }),
                })}</div>${FormActions({ content: Button({ label: "Save", type: "submit" }) })}
            `,
          }),
        ),
        c(
          "method get + error banner",
          Form({
            id: "cat-form-2",
            action: "#",
            method: "get",
            error: formError,
            content: FormField({
              id: "cat-form-2-email",
              label: "Email",
              control: Input({ id: "cat-form-2-email", type: "email", invalid: true }),
            }),
          }),
        ),
        c(
          "error summary — fieldLabels / fieldIds: each problem names its field and links to it; without fieldIds a link finds the control by name, a hidden value input (Owner, a Combobox) links to the field a person uses (#cat-form-summary)",
          Form({
            id: "cat-form-summary",
            csrfToken: routes.csrfToken,
            action: "#",
            error: {
              message: "There is a problem",
              fields: {
                email: "Enter an email address like name@example.com",
                password_confirm: "The passwords differ",
                owner: "Pick an owner",
              },
            },
            fieldLabels: { email: "Email" },
            fieldIds: { email: "cat-fs-email" },
            content: html`${
              FormField({
                id: "cat-fs-email",
                label: "Email",
                error: "Enter an email address like name@example.com",
                control: (a) =>
                  Input({ id: a.id, name: "email", type: "email", invalid: a.invalid, describedBy: a.describedBy }),
              })
            }${
              FormField({
                id: "cat-fs-confirm",
                label: "Confirm password",
                error: "The passwords differ",
                control: (a) =>
                  Input({
                    id: a.id,
                    name: "password_confirm",
                    type: "password",
                    invalid: a.invalid,
                    describedBy: a.describedBy,
                  }),
              })
            }${
              FormField({
                id: "cat-fs-owner",
                label: "Owner",
                error: "Pick an owner",
                control: (a) => Combobox({ id: a.id, name: "owner", options: panelOptions, invalid: a.invalid }),
              })
            }`,
          }),
        ),
        c(
          "validate: true — inline client-side validation (required, email, pattern, min/max, password strength + confirm)",
          Form({
            id: "cat-validate",
            csrfToken: routes.csrfToken,
            action: "?validate",
            validate: true,
            content: html`
              ${FormGrid({
                fields: [
                  FormField({
                    id: "cv-email",
                    label: "Email",
                    required: true,
                    span: 6,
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
                    id: "cv-handle",
                    label: "Handle",
                    help: "3–20 lowercase letters, digits or dashes.",
                    span: 6,
                    control: (a) =>
                      Input({
                        id: a.id,
                        name: "handle",
                        minLength: 3,
                        maxLength: 20,
                        pattern: "[a-z0-9\\-]+",
                        validateAction: routes.checkHandle || undefined,
                        messages: {
                          pattern: "Lowercase letters, digits and dashes only.",
                          minLength: "At least 3 characters.",
                          valid: "Available.",
                        },
                        attrs: { "aria-describedby": a.describedBy },
                      }),
                  }),
                  FormField({
                    id: "cv-seats",
                    label: "Seats",
                    span: 6,
                    control: (a) =>
                      Input({
                        id: a.id,
                        name: "seats",
                        type: "number",
                        min: 1,
                        max: 500,
                        value: "0",
                        messages: { min: "At least one seat." },
                      }),
                  }),
                  FormField({
                    id: "cv-password",
                    label: "Password",
                    required: true,
                    help: "At least 12 characters.",
                    span: 6,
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
                        attrs: { "aria-describedby": a.describedBy },
                      }),
                  }),
                  FormField({
                    id: "cv-confirm",
                    label: "Confirm password",
                    required: true,
                    span: 6,
                    control: (a) =>
                      Input({
                        id: a.id,
                        name: "confirm",
                        type: "password",
                        required: true,
                        autocomplete: "new-password",
                        match: "#cv-password",
                        messages: { match: "The passwords do not match." },
                      }),
                  }),
                ],
              })}${FormActions({ content: Button({ label: "Create account", type: "submit" }) })}
            `,
          }),
        ),
        ...formCases(),
      ],
    },
    {
      name: "grid",
      cases: [
        c(
          "every GridColSpan",
          Grid({
            items: gridSpans.map((span) =>
              GridCol({
                span,
                content: html`
                  <div class="cat-swatch">${String(span)}</div>
                `,
              })
            ),
          }),
        ),
        c(
          "minItem sm / md / lg — auto-fit columns, as many as fit at the item size, no spans needed (#cat-grid-fit-md)",
          html`<div class="stack">${
            (["sm", "md", "lg"] as const).map((minItem) =>
              Grid({
                minItem,
                attrs: { id: `cat-grid-fit-${minItem}` },
                items: ["1", "2", "3", "4", "5"].map((n) =>
                  GridCol({ content: html`<div class="cat-swatch">${minItem} ${n}</div>` })
                ),
              })
            )
          }</div>`,
        ),
        c(
          "a span map up to xxl (1400px and wider): 12 → 6 at md → 4 at lg → 3 at xl (1200) → 2 at xxl (#cat-grid-xxl)",
          Grid({
            attrs: { id: "cat-grid-xxl" },
            items: ["a", "b", "c", "d", "e", "f"].map((n) =>
              GridCol({
                span: { xs: 12, md: 6, lg: 4, xl: 3, xxl: 2 },
                content: html`<div class="cat-swatch">${n}</div>`,
              })
            ),
          }),
        ),
        c(
          'phoneColumns: "2" — two-up below 768 (every GridPhoneColumns)',
          Grid({
            phoneColumns: "2",
            attrs: { id: "cat-grid-phone-2" },
            items: ["1", "2", "3", "4"].map((n) =>
              GridCol({
                span: 3,
                content: html`
                  <div class="cat-swatch">${n}</div>
                `,
              })
            ),
          }),
        ),
        c(
          'phoneColumns: "1" (the default)',
          Grid({
            phoneColumns: "1",
            items: [GridCol({
              span: 6,
              content: html`
                <div class="cat-swatch">one</div>
              `,
            })],
          }),
        ),
        c(
          "default span",
          Grid({
            items: [GridCol({
              content: html`
                <div class="cat-swatch">default</div>
              `,
            })],
          }),
        ),
        c(
          "span per breakpoint (GridColSpans, mobile first): { xs: 6, md: 4, xl: 3 } — two-up on a phone, three from 768, four from 1400",
          Grid({
            attrs: { id: "cat-grid-breakpoints" },
            items: ["1", "2", "3", "4"].map((n) =>
              GridCol({
                span: { xs: 6, md: 4, xl: 3 },
                content: html`
                  <div class="cat-swatch">${n}</div>
                `,
              })
            ),
          }),
        ),
        c(
          "{ sm: 6, lg: 8 } beside { sm: 6, lg: 4 } — a main + aside that stacks only below 576 (every GridBreakpoint)",
          Grid({
            attrs: { id: "cat-grid-aside" },
            items: [
              GridCol({
                span: { xs: 12, sm: 6, lg: 8 },
                content: html`
                  <div class="cat-swatch">main</div>
                `,
              }),
              GridCol({
                span: { sm: 6, md: 6, lg: 4, xl: 4 },
                content: html`
                  <div class="cat-swatch">aside</div>
                `,
              }),
            ],
          }),
        ),
        c(
          'gap: "sm" | "md" | "lg" (every GridGap)',
          html`
            <div class="stack stack--sm">
              ${(["sm", "md", "lg"] as const).map((gap) =>
                Grid({
                  gap,
                  attrs: { id: `cat-grid-gap-${gap}` },
                  items: ["1", "2", "3"].map((n) =>
                    GridCol({
                      span: 4,
                      content: html`
                        <div class="cat-swatch">${gap} ${n}</div>
                      `,
                    })
                  ),
                })
              )}
            </div>
          `,
        ),
        c(
          "utilities layer (styles/utilities.css), closed at ten helpers: cluster · stack, stack--sm, stack--lg · text-truncate · hide-sm, hide-md, hide-lg, hide-md-up, hide-lg-up",
          html`
            <div id="cat-utilities" class="stack">
              <div class="cluster">${Badge({ label: "cluster" })} ${Badge({ label: "wraps" })} ${Badge({
                label: "chips",
              })}</div>
              <div class="cat-row">
                ${([["stack stack--sm", "stack--sm · gap 3"], ["stack", "stack · gap 4"], [
                  "stack stack--lg",
                  "stack--lg · gap 6",
                ]] as const).map(([cls, label]) =>
                  html`
                    <div class="cat-col ${cls}">
                      <div class="cat-swatch">${label}</div>
                      <div class="cat-swatch">2</div>
                      <div class="cat-swatch">3</div>
                    </div>
                  `
                )}
              </div>
              <p
                class="cat-narrow text-truncate">text-truncate: this label sits in a 320px box and ends in an ellipsis instead of wrapping.</p>
              <div class="cluster text-sm text-muted">
                <span class="hide-sm">hide-sm: hidden below 576</span>
                <span class="hide-md">hide-md: hidden below 768</span>
                <span class="hide-md-up">hide-md-up: shown below 768 only</span>
              </div>
            </div>
          `,
        ),
      ],
    },
    {
      name: "input",
      cases: [
        c(
          "type email + domains — local part, fixed @, the domain (one domain: fixed text)",
          html`
            <div class="stack stack--sm">${Input({
              id: "cat-em-1",
              name: "email",
              type: "email",
              domains: ["acme.com", "acme.io"],
              value: "ada@acme.io",
              attrs: { "aria-label": "Email (two domains)" },
            })}${Input({
              id: "cat-em-2",
              name: "email",
              type: "email",
              domains: ["acme.com"],
              attrs: { "aria-label": "Email (one domain)" },
            })}</div>
          `,
        ),
        c(
          "a stored address or number that is not offered shows whole, and is reported (#cat-em-3, #cat-tel-3)",
          html`
            <div class="stack stack--sm">${Input({
              id: "cat-em-3",
              name: "email",
              type: "email",
              domains: ["acme.com", "acme.io"],
              value: "ada@other.example",
              attrs: { "aria-label": "Email (stored at another domain)" },
            })}${Input({
              id: "cat-tel-3",
              name: "phone",
              type: "tel",
              countries: [{ code: "+1", label: "US" }, { code: "+44", label: "UK" }],
              value: "+33 1 23 45 67 89",
              attrs: { "aria-label": "Phone (stored with another code)" },
            })}</div>
          `,
        ),
        c(
          "type tel + countries — country code, then the number",
          Input({
            id: "cat-tel-1",
            name: "phone",
            type: "tel",
            countries: [{ code: "+1", label: "US" }, { code: "+44", label: "UK" }, { code: "+91", label: "IN" }],
            value: "+44 20 7946 0958",
            attrs: { "aria-label": "Phone number" },
          }),
        ),
        c(
          "type tel + countries with flags — the library ships none; the demo draws five (examples/shared/flags.ts)",
          Input({
            id: "cat-tel-2",
            name: "phone",
            type: "tel",
            countries: sampleCountries,
            value: "+49 30 901820",
            attrs: { "aria-label": "Phone number (with flags)" },
          }),
        ),
        c(
          "type url + scheme — https:// fixed, the rest typed",
          Input({
            id: "cat-url-1",
            name: "website",
            type: "url",
            scheme: "https://",
            value: "https://acme.com/team",
            attrs: { "aria-label": "Website" },
          }),
        ),
        c(
          "prefix / suffix",
          html`
            <div class="stack stack--sm">${Input({
              id: "cat-px-1",
              name: "amount",
              type: "number",
              prefix: "$",
              suffix: "per seat",
              min: 0,
              step: "any",
              attrs: { "aria-label": "Amount per seat" },
            })}${Input({
              id: "cat-px-2",
              name: "weight",
              type: "number",
              suffix: "kg",
              attrs: { "aria-label": "Weight" },
            })}</div>
          `,
        ),
        c(
          "Counter() alone — for a custom control that sets data-counter itself",
          html`
            ${Input({
              id: "cat-cnt-2",
              name: "tag",
              maxLength: 10,
              attrs: { "data-counter": "", "aria-label": "Tag" },
            })}${Counter(
              "cat-cnt-2",
              10,
            )}
          `,
        ),
        c(
          "counter (maxLength 40)",
          Input({
            id: "cat-cnt-1",
            name: "title",
            maxLength: 40,
            counter: true,
            value: "Quarterly invoice run",
            attrs: { "aria-label": "Title" },
          }),
        ),
        c(
          "type search — clear button (clearable: false to drop it)",
          html`
            <div class="stack stack--sm">${Input({
              id: "cat-srch-1",
              name: "q",
              type: "search",
              placeholder: "Search",
              value: "invoices",
            })}${Input({
              id: "cat-srch-2",
              name: "q",
              type: "search",
              placeholder: "No clear button",
              clearable: false,
            })}</div>
          `,
        ),
        c(
          "type search + expand — folds to a button until used, and back when left empty (#cat-search-expand)",
          Input({ id: "cat-search-expand", name: "q", type: "search", expand: true, placeholder: "Search…" }),
        ),
        c(
          'expand: { key: "/" } — press / anywhere outside a field to open and focus it; the key shows in the empty field (#cat-search-key)',
          Input({
            id: "cat-search-key",
            name: "q2",
            type: "search",
            expand: { key: "/" },
            placeholder: "Search links…",
          }),
        ),
        c(
          "the invite form — email domains + tel countries + url scheme, validate + guard (#cat-invite; the app joins the parts)",
          inviteForm(routes),
        ),
        c("Input sizes", row(...inputSizes.map((size) => Input({ size, placeholder: size })))),
        c(
          "inputmode — the phone keyboard to offer, here numeric for a code typed as text (#cat-inputmode)",
          Input({ id: "cat-inputmode", name: "code", inputmode: "numeric", placeholder: "Order number" }),
        ),
        c(
          "states",
          row(
            Input({ value: "Disabled", disabled: true, attrs: { "aria-label": "Disabled input" } }),
            Input({ value: "Readonly", readonly: true, attrs: { "aria-label": "Read-only input" } }),
            Input({ placeholder: "Required", required: true }),
            Input({ value: "bad", invalid: true, attrs: { "aria-label": "Invalid input" } }),
          ),
        ),
        c(
          "types",
          row(
            Input({ type: "email", placeholder: "email" }),
            Input({ type: "password", value: "secret", attrs: { "aria-label": "Password" } }),
            Input({ type: "number", value: "3", attrs: { "aria-label": "Quantity" } }),
            Input({ type: "search", placeholder: "search" }),
            Input({ type: "date" }),
          ),
        ),
        c(
          "FloatingInput",
          row(
            FloatingInput({ id: "cat-fl-1", label: "Empty" }),
            FloatingInput({ id: "cat-fl-2", label: "Filled", value: "Ada" }),
          ),
        ),
        c(
          "FloatingInput over wrapped variants — password, search, suffix, email domains, mask float (#cat-fl-wrap); prefix, url scheme and a number stack the label above",
          html`<div class="stack" id="cat-fl-wrap">${
            row(
              FloatingInput({ id: "cat-fl-pw", name: "pw", type: "password", label: "Password" }),
              FloatingInput({ id: "cat-fl-search", name: "q", type: "search", label: "Search" }),
              FloatingInput({ id: "cat-fl-suffix", name: "weight", suffix: "kg", label: "Weight" }),
            )
          }${
            row(
              FloatingInput({
                id: "cat-fl-email",
                name: "mail",
                type: "email",
                domains: ["example.com"],
                label: "Email",
              }),
              FloatingInput({ id: "cat-fl-phone", name: "phone", mask: "phone", label: "Phone" }),
            )
          }${
            row(
              FloatingInput({ id: "cat-fl-prefix", name: "price", prefix: "$", label: "Price" }),
              FloatingInput({ id: "cat-fl-url", name: "site", type: "url", scheme: "https://", label: "Website" }),
              FloatingInput({ id: "cat-fl-num", name: "count", type: "number", value: "2", label: "Count" }),
            )
          }</div>`,
        ),
        c(
          "type number / file / color / range render the kit control (NumberInput, FileInput, ColorPicker, Slider); stepper: false keeps the bare field",
          row(
            Input({
              id: "cat-in-num",
              name: "qty",
              type: "number",
              value: "3",
              min: 0,
              max: 9,
              attrs: { "aria-label": "Quantity" },
            }),
            Input({
              id: "cat-in-bare",
              name: "bare",
              type: "number",
              stepper: false,
              value: "3",
              attrs: { "aria-label": "Bare number" },
            }),
            Input({ id: "cat-in-file", name: "doc", type: "file", attrs: { "aria-label": "Document" } }),
            Input({ id: "cat-in-color", name: "tint", type: "color", value: "#3b82f6" }),
            Input({
              id: "cat-in-range",
              name: "volume",
              type: "range",
              min: 0,
              max: 10,
              value: "4",
              attrs: { "aria-label": "Volume" },
            }),
          ),
        ),
        c(
          "read-only — plain, grouped, number (sunken, full-contrast text); describedBy",
          row(
            Input({
              id: "cat-in-ro",
              value: "INV-2041",
              readonly: true,
              describedBy: "cat-in-ro-note",
              attrs: { "aria-label": "Invoice" },
            }),
            Input({ id: "cat-in-ro-g", value: "42.00", prefix: "$", readonly: true, attrs: { "aria-label": "Total" } }),
            Input({
              id: "cat-in-ro-n",
              name: "ro-n",
              type: "number",
              value: "4",
              readonly: true,
              attrs: { "aria-label": "Seats" },
            }),
            html`<span class="form-field__help" id="cat-in-ro-note">Assigned when the invoice was created.</span>`,
          ),
        ),
        c(
          "InputIcon start / end",
          row(
            InputIcon({ icon: Icon("search", { size: 16 }), control: Input({ placeholder: "Start" }) }),
            InputIcon({ icon: Icon("calendar", { size: 16 }), end: true, control: Input({ placeholder: "End" }) }),
          ),
        ),
        c(
          "InputIcon + a search Input — the glyph stays above the clear-button wrapper (#cat-input-icon-search)",
          InputIcon({
            icon: Icon("search", { size: 16 }),
            attrs: { id: "cat-input-icon-search", class: "cat-own-class" },
            control: Input({
              type: "search",
              id: "cat-input-search",
              name: "q",
              placeholder: "Search projects",
              value: "dash",
            }),
          }),
        ),
        c(
          "InputGroup start / end / both / select",
          row(
            InputGroup({
              start: "$",
              control: Input({ extraClass: "input-group__control", attrs: { "aria-label": "Amount" } }),
            }),
            InputGroup({
              end: "USD",
              control: Input({ extraClass: "input-group__control", attrs: { "aria-label": "Price in USD" } }),
            }),
            InputGroup({
              start: "https://",
              end: ".com",
              control: Input({ extraClass: "input-group__control", attrs: { "aria-label": "Domain name" } }),
            }),
            InputGroup({
              start: Select({
                id: "cat-ig-country",
                options: [{ value: "1", label: "+1" }],
                extraClass: "input-group__control",
                attrs: { "aria-label": "Country code" },
              }),
              control: Input({ extraClass: "input-group__control", attrs: { "aria-label": "Phone number" } }),
            }),
          ),
        ),
        c(
          'Input({ type: "password" }) — the password field with its Show/Hide toggle',
          Input({
            id: "cat-pw-1",
            name: "password",
            type: "password",
            required: true,
            attrs: { "aria-label": "Password" },
          }),
        ),
        c(
          "reveal: false — the bare native control",
          Input({
            id: "cat-pw-0",
            name: "password",
            type: "password",
            reveal: false,
            attrs: { "aria-label": "Password (no toggle)" },
          }),
        ),
        c(
          "new password — strength bar (type to see it), strengthMin 3",
          Input({
            type: "password",
            id: "cat-pw-2",
            name: "password",
            minLength: 12,
            autocomplete: "new-password",
            strength: true,
            strengthMin: 3,
            attrs: { "aria-label": "New password" },
          }),
        ),
        c(
          "prefilled — bar scored on load",
          Input({
            type: "password",
            id: "cat-pw-3",
            name: "password",
            value: "correct horse battery",
            strength: true,
            attrs: { "aria-label": "Password (prefilled)" },
          }),
        ),
        c(
          "confirm — match: '#cat-pw-2'",
          Input({
            type: "password",
            id: "cat-pw-4",
            name: "confirm",
            match: "#cat-pw-2",
            attrs: { "aria-label": "Confirm password" },
          }),
        ),
        c(
          "no reveal toggle, disabled",
          Input({
            type: "password",
            id: "cat-pw-5",
            name: "password",
            reveal: false,
            disabled: true,
            attrs: { "aria-label": "Password (disabled)" },
          }),
        ),
        c(
          "in a FormField with a server error",
          FormField({
            id: "cat-pw-6",
            label: "Current password",
            error: "Wrong password.",
            control: (a) =>
              Input({
                type: "password",
                id: a.id,
                name: "password",
                invalid: a.invalid,
                attrs: { "aria-describedby": a.describedBy },
              }),
          }),
        ),
        c(
          "mask: 'phone' / 'card' / 'postcode' — formatted as you type, the caret stays put; paste works",
          html`
            <div class="stack stack--sm">${Input({
              id: "cat-mask-phone",
              attrs: { "aria-label": "Phone" },
              name: "phone",
              mask: "phone",
              value: "4155550132",
            })}${Input({ id: "cat-mask-card", name: "card", mask: "card", placeholder: "Card number" })}${Input({
              id: "cat-mask-postcode",
              name: "postcode",
              mask: "postcode",
              placeholder: "Postcode",
            })}</div>
          `,
        ),
        c(
          "mask: 'time' — an impossible time is a validity error",
          html`
            <div class="stack stack--sm">${Input({
              id: "cat-mask-time",
              attrs: { "aria-label": "Time" },
              name: "at",
              mask: "time",
            })}</div>
          `,
        ),
        c(
          "mask: 'currency' — grouped as typed, two decimals on blur, the symbol as an addon; the form posts the raw number (maskRaw)",
          html`
            <div class="stack stack--sm">${Input({
              id: "cat-mask-currency",
              attrs: { "aria-label": "Amount" },
              name: "amount",
              mask: "currency",
              value: "1234.5",
            })}${Input({
              id: "cat-mask-currency-eur",
              attrs: { "aria-label": "Price" },
              name: "price",
              mask: "currency",
              maskCurrency: "EUR",
              maskLocale: "de-DE",
            })}</div>
          `,
        ),
        c(
          "mask: 'custom' — maskPattern '##-AAA-####' (# digit, A letter, * either), maskPlaceholderChar",
          Input({
            id: "cat-mask-custom",
            name: "ref",
            attrs: { "aria-label": "Reference" },
            mask: "custom",
            maskPattern: "##-AAA-####",
            maskPlaceholderChar: "_",
          }),
        ),
        ...inputCases(routes),
      ],
    },
    {
      name: "menu",
      cases: [
        c("nested, icons, active, expanded", Menu({ id: "cat-menu", items: menuItems })),
        c(
          "badge — a count after the label (a parent carries its children's sum), badgeTone, Html; outside the label, so the rail's tooltip and flyout title read the label alone (#cat-menu-badges)",
          Menu({ id: "cat-menu-badges", items: badgeItems, attrs: { id: "cat-menu-badges" } }),
        ),
        c(
          "the item model — a button (no href), a POST, a disabled link, danger, a separator, a shortcut hint, checkbox and radio choices (#cat-menu-model)",
          html`<div class="cat-narrow">${
            Menu({
              id: "cat-menu-model",
              csrfToken: routes.csrfToken,
              items: menuModelItems,
              attrs: { id: "cat-menu-model" },
            })
          }</div>`,
        ),
        c(
          "a parent that is also a page — href + children: the link and a disclosure button for its sublist (#cat-menu-split)",
          html`<div class="cat-narrow">${
            Menu({
              id: "cat-menu-split",
              attrs: { id: "cat-menu-split" },
              items: [{
                label: "Reports",
                href: "#cat-menu-split",
                icon: Icon("file", { size: 16 }),
                expanded: true,
                children: [{ label: "Monthly", href: "#monthly" }, { label: "Quarterly", href: "#quarterly" }],
              }, { label: "Billing", href: "#billing", icon: Icon("creditCard", { size: 16 }) }],
            })
          }</div>`,
        ),
        c(
          "size sm and lg — rows on --control-height-sm / -lg (data-density retunes them)",
          row(
            html`<div class="cat-narrow">${
              Menu({ id: "cat-menu-sm", size: "sm", items: menuItems.slice(0, 3) })
            }</div>`,
            html`<div class="cat-narrow">${
              Menu({ id: "cat-menu-lg", size: "lg", items: menuItems.slice(0, 3) })
            }</div>`,
          ),
        ),
      ],
    },
    {
      name: "modal",
      cases: [
        c(
          "data-confirm-title — one page dialog, a heading per trigger: Delete names its own, Archive falls back to the dialog's (#cat-confirm-title, #cat-confirm-plain)",
          row(
            Button({
              label: "Delete invoice",
              variant: "danger",
              attrs: {
                id: "cat-confirm-title",
                "data-confirm": "INV-2048 and its attachments go for good.",
                "data-confirm-title": "Delete this invoice?",
                "data-confirm-label": "Delete",
              },
            }),
            Button({
              label: "Archive invoice",
              variant: "outline",
              attrs: { id: "cat-confirm-plain", "data-confirm": "Archive INV-2048?" },
            }),
          ),
        ),
        c(
          "type to confirm, hold to confirm, a heading alone — the OK button says what the trigger says (#cat-confirm-type, #cat-confirm-hold, #cat-confirm-bare)",
          row(
            Button({
              label: "Delete workspace",
              variant: "danger",
              attrs: {
                id: "cat-confirm-type",
                "data-confirm": "Every link, domain and report in Acme goes with it.",
                "data-confirm-title": "Delete Acme?",
                "data-confirm-type": "acme",
              },
            }),
            Button({
              label: "Revoke key",
              variant: "danger",
              attrs: {
                id: "cat-confirm-hold",
                "data-confirm": "Apps using it stop working at once.",
                "data-confirm-hold": "1200",
              },
            }),
            Button({
              label: "Sign out everywhere",
              variant: "outline",
              attrs: { id: "cat-confirm-bare", "data-confirm": "", "data-confirm-title": "Sign out of every device?" },
            }),
          ),
        ),
        c(
          "resetOnClose — a form in a dialog opens clean every time: type, pick, submit it empty for the errors, then Cancel and open it again (#cat-modal-reset)",
          html`
            ${Button({
              label: "New project",
              attrs: { "data-modal-open": "#cat-modal-reset", id: "cat-modal-reset-open" },
            })}${Modal({
              id: "cat-modal-reset",
              title: "New project",
              resetOnClose: true,
              body: Form({
                id: "cat-modal-reset-form",
                csrfToken: routes.csrfToken,
                action: "#",
                validate: true,
                content: html`
                  ${FormField({
                    id: "cat-mr-name",
                    label: "Name",
                    required: true,
                    control: Input({ id: "cat-mr-name", name: "name", required: true, maxLength: 40, counter: true }),
                  })}${FormField({
                    id: "cat-mr-plan",
                    label: "Plan",
                    control: Select({
                      id: "cat-mr-plan",
                      name: "plan",
                      value: "team",
                      options: [
                        { value: "solo", label: "Solo" },
                        { value: "team", label: "Team" },
                        { value: "org", label: "Organisation" },
                      ],
                    }),
                  })}${FormField({
                    id: "cat-mr-start",
                    label: "Starts",
                    control: DatePicker({
                      id: "cat-mr-start",
                      name: "starts",
                      value: "2026-09-14",
                      today: "2026-09-14",
                    }),
                  })}${FormField({
                    id: "cat-mr-at",
                    label: "Stand-up",
                    control: TimePicker({ id: "cat-mr-at", name: "standup", value: "09:30" }),
                  })}${FormActions({
                    content: html`${Button({ label: "Create", type: "submit" })}${
                      Button({ label: "Cancel", variant: "ghost", attrs: { "data-modal-close": "" } })
                    }`,
                  })}
                `,
              }),
            })}
          `,
        ),
        c(
          "open — shown as soon as it is on the page: on load, or when a swap brings it (#cat-modal-open)",
          html`
            ${Button({
              label: "Swap it in",
              variant: "outline",
              attrs: { "data-cat-swap-in": "#cat-modal-open-template", id: "cat-modal-open-trigger" },
            })}<template id="cat-modal-open-template">${Modal({
              id: "cat-modal-open",
              title: "Opened by the server",
              open: true,
              body: html`
                <p>Rendered with <code>open: true</code>, the way a form that failed inside a modal comes back.</p>
              `,
              footer: Button({ label: "Close", variant: "ghost", attrs: { "data-modal-close": "" } }),
            })}</template>
          `,
        ),
        c(
          "ConfirmModal + data-confirm — a link, a button and a submit button ask first (#cat-confirm)",
          html`
            <div class="cat-row" id="cat-confirm">
              ${Button({
                label: "Leave (link)",
                href: "#cat-confirmed",
                variant: "outline",
                attrs: { "data-confirm": "Leave this page?" },
              })}${Button({
                label: "Delete (button)",
                variant: "danger",
                attrs: { "data-confirm": "Delete it for good?", "data-confirm-label": "Delete", id: "cat-confirm-del" },
              })}<form method="get" action="#cat-confirmed" id="cat-confirm-form">${Button({
                label: "Send (submit)",
                type: "submit",
                attrs: { "data-confirm": "Send the form?" },
              })}</form>
            </div>
            <p
              class="text-muted text-2xs"
            >
              One ConfirmModal per page: this page's chrome renders it (the core template does in a rAPId app). Its props, kept out
              of the page in a template:
            </p>
            <template id="cat-confirm-sample">${ConfirmModal(
              { id: "cat-confirm-sample-dialog", title: "Sure?", labels: { confirm: "OK", cancel: "Back" } },
            )}</template>
          `,
        ),
        c(
          "title + footer (button opens)",
          html`
            ${Button({ label: "Open modal", attrs: { "data-modal-open": "#cat-modal-1" } })}${Modal({
              id: "cat-modal-1",
              title: "Confirm",
              body: lorem,
              footer: html`
                ${Button({ label: "Cancel", variant: "ghost" })}${Button({ label: "OK" })}
              `,
            })}
          `,
        ),
        c(
          "label only (no title)",
          html`
            ${Button({
              label: "Open labelled modal",
              variant: "outline",
              attrs: { "data-modal-open": "#cat-modal-2" },
            })}${Modal({ id: "cat-modal-2", ariaLabel: "Plain dialog", body: lorem })}
          `,
        ),
        c(
          "closable: false — a flow that must finish: no ×, and Escape and the backdrop do nothing; its own buttons close it (#cat-modal-must)",
          html`
            ${Button({
              label: "Open a must-answer modal",
              variant: "outline",
              attrs: { "data-modal-open": "#cat-modal-must" },
            })}${Modal({
              id: "cat-modal-must",
              title: "Choose a region",
              closable: false,
              body: html`<p>Your data stays in the region you pick. It cannot be moved later.</p>`,
              footer: html`${
                Button({ label: "United States", variant: "outline", attrs: { "data-modal-close": "" } })
              }${Button({ label: "European Union", attrs: { "data-modal-close": "" } })}`,
            })}
          `,
        ),
        c(
          "size: sm, lg, full — and a long body: the header and footer stay put while it scrolls; below 576px it docks at the bottom (#cat-modal-sm, #cat-modal-lg, #cat-modal-full)",
          row(
            ...(["sm", "lg", "full"] as const).map((size) =>
              html`${
                Button({
                  label: `Open ${size}`,
                  variant: "outline",
                  attrs: { "data-modal-open": `#cat-modal-${size}` },
                })
              }${
                Modal({
                  id: `cat-modal-${size}`,
                  size,
                  title: `A ${size} dialog`,
                  body: html`${Array.from({ length: 16 }, () => lorem)}`,
                  footer: html`${Button({ label: "Cancel", variant: "ghost", attrs: { "data-modal-close": "" } })}${
                    Button({ label: "Save", attrs: { "data-modal-close": "" } })
                  }`,
                })
              }`
            ),
          ),
        ),
        c(
          "phone: center keeps a short dialog floating on a phone; phone: full fills the screen (#cat-modal-center, #cat-modal-phone-full)",
          row(
            html`${
              Button({
                label: "Open centred",
                variant: "outline",
                attrs: { "data-modal-open": "#cat-modal-center" },
              })
            }${
              Modal({
                id: "cat-modal-center",
                phone: "center",
                title: "Rename",
                headingLevel: 3,
                body: html`<p>A short dialog stays centred on a phone.</p>`,
              })
            }`,
            html`${
              Button({
                label: "Open full on a phone",
                variant: "outline",
                attrs: { "data-modal-open": "#cat-modal-phone-full" },
              })
            }${Modal({ id: "cat-modal-phone-full", phone: "full", title: "Compose", body: lorem })}`,
          ),
        ),
        c(
          "dismissible: false and guard — the backdrop and Escape do nothing; type something, then Cancel or × asks before discarding it (#cat-modal-guard)",
          html`
            ${Button({
              label: "Open guarded form",
              variant: "outline",
              attrs: { "data-modal-open": "#cat-modal-guard" },
            })}${Modal({
              id: "cat-modal-guard",
              title: "New note",
              dismissible: false,
              guard: true,
              describedBy: "cat-modal-guard-help",
              body: html`
                <p id="cat-modal-guard-help">Notes are visible to your team.</p>
                <form
                  id="cat-modal-guard-form"
                  method="dialog"
                >${FormField({
                  id: "cat-modal-guard-note",
                  label: "Note",
                  control: (f) => Textarea({ id: f.id, name: "note", rows: 3 }),
                })}</form>
              `,
              footer: html`${Button({ label: "Cancel", variant: "ghost", attrs: { "data-modal-close": "" } })}${
                Button({ label: "Save", type: "submit", attrs: { form: "cat-modal-guard-form" } })
              }`,
            })}
          `,
        ),
        c(
          "a form in a modal — Select, DateTimePicker (#cat-modal-3)",
          html`
            ${Button({
              label: "Open form modal",
              variant: "outline",
              attrs: { "data-modal-open": "#cat-modal-3" },
            })}${Modal({
              id: "cat-modal-3",
              title: "New destination",
              body: html`
                ${FormField({
                  id: "cat-modal-sel",
                  label: "Kind",
                  control: (a) =>
                    Select({
                      id: a.id,
                      name: "kind",
                      value: "webhook",
                      options: [
                        { value: "webhook", label: "Webhook" },
                        { value: "ga4", label: "Google Analytics 4" },
                        { value: "slack", label: "Slack" },
                      ],
                    }),
                })}${FormField({
                  id: "cat-modal-at-time",
                  label: "Starts",
                  control: () =>
                    DateTimePicker({
                      id: "cat-modal-at",
                      name: "starts",
                      value: "2026-09-15T09:00:00Z",
                      today: "2026-09-14",
                    }),
                })}
              `,
              footer: html`
                ${Button({ label: "Cancel", variant: "ghost" })}${Button({ label: "Save" })}
              `,
            })}
          `,
        ),
      ],
    },
    {
      name: "navbar",
      cases: [
        c(
          "brand, links, actions",
          Navbar({
            id: "cat-nav-1",
            brand: "Acme",
            links: [{ href: "#", label: "Home", active: true }, { href: "#", label: "Docs" }],
            actions: Button({ label: "Sign in", size: "sm" }),
          }),
        ),
        c(
          "brand only",
          Navbar({
            id: "cat-nav-2",
            brand: html`
              <span class="sidebar__brand-mark">A</span> Acme
            `,
          }),
        ),
        c(
          "menuActions — a control that moves into the phone menu; its twin in actions is hide-md (#cat-nav-menu)",
          Navbar({
            id: "cat-nav-menu",
            brand: "Acme",
            links: [{ href: "#", label: "How it works", active: true }, { href: "#", label: "Pricing" }],
            actions: html`
              ${Button({
                label: "Status: all systems go",
                size: "sm",
                variant: "ghost",
                attrs: { class: "hide-md" },
              })}${Button({ label: "Sign in", size: "sm" })}
            `,
            menuActions: Button({ label: "Status: all systems go", size: "sm", variant: "ghost" }),
          }),
        ),
        ...navbarCases(),
      ],
    },
    {
      name: "card-fields",
      cases: [
        c(
          "all four parts, luhn on, in a validating form — type 4242 4242 4242 4242 / 34 (Amex → 4-6-5, CVC 4)",
          Form({
            id: "cat-card-form",
            csrfToken: routes.csrfToken,
            action: "?card",
            validate: true,
            content: html`
              ${CardFields({
                name: "card",
                luhn: true,
                labels: { luhn: "Check the card number.", expired: "This card has expired." },
              })}${FormActions({ content: Button({ label: "Pay", type: "submit" }) })}
            `,
          }),
        ),
        c(
          "number + expiry only (a stored card's update)",
          CardFields({ name: "stored", fields: ["number", "expiry"] }),
        ),
        c(
          "no cardholder name, required off for CVC",
          CardFields({ name: "c3", fields: ["number", "expiry", "cvc"], required: { cvc: false } }),
        ),
        c(
          "server errors + values (name and expiry only — the number is never echoed)",
          CardFields({
            name: "c4",
            values: { name: "Ada Lovelace", expiry: "12/24" },
            errors: { number: "This card was declined.", expiry: "This card has expired." },
          }),
        ),
      ],
    },
    {
      name: "otp",
      cases: [
        c(
          "result states, live — otp:checking / otp:ok / otp:bad on the root (or data-otp-state); bad shakes, clears and refocuses (#cat-otp-states)",
          html`<div class="stack stack--sm">${
            Otp({ id: "cat-otp-states", name: "code-states", length: 6, value: "482913", label: "Verification code" })
          }${
            row(
              ...(["checking", "ok", "bad"] as const).map((state) =>
                Button({
                  label: `otp:${state}`,
                  size: "sm",
                  variant: "outline",
                  attrs: {
                    id: `cat-otp-states-${state}`,
                    "data-demo-event": `otp:${state}`,
                    "data-demo-target": "#cat-otp-states-1",
                  },
                })
              ),
            )
          }</div>`,
        ),
        c(
          "state: rendered by the server — checking (#cat-otp-checking), ok (#cat-otp-ok)",
          row(
            Otp({
              id: "cat-otp-checking",
              name: "code-c",
              length: 4,
              value: "1234",
              state: "checking",
              ariaLabel: "Checking",
            }),
            Otp({ id: "cat-otp-ok", name: "code-o", length: 4, value: "1234", state: "ok", ariaLabel: "Accepted" }),
          ),
        ),
        c(
          'state: "bad" with error — a reply after a wrong code: it shakes once, then the cells clear (#cat-otp-bad)',
          Otp({
            id: "cat-otp-bad",
            name: "code-b",
            length: 4,
            value: "9999",
            state: "bad",
            error: "That code has expired.",
            ariaLabel: "Refused",
          }),
        ),
        c(
          "SMS code, 3 groups (#otp-sms)",
          Otp({
            id: "otp-sms",
            name: "code",
            label: "SMS code",
            hint: "Paste the whole code into any cell.",
            groups: 3,
          }),
        ),
        c(
          "server error, prefilled (#otp-err)",
          Otp({
            id: "otp-err",
            name: "code2",
            label: "With a server error",
            value: "48213",
            error: "That code has expired — request a new one.",
            length: 5,
          }),
        ),
        ...otpModes.map((mode) =>
          c(
            `mode ${mode}`,
            Otp({
              id: `cat-otp-${mode}`,
              name: mode,
              mode,
              label: mode,
              length: mode === "numeric" ? 6 : 8,
              groups: 2,
            }),
          )
        ),
        c(
          "value + error + hint",
          Otp({ id: "cat-otp-err", name: "e", value: "1234", length: 4, error: "Expired.", hint: "Check your phone." }),
        ),
        c(
          "disabled / autosubmit / autofocus",
          row(
            Otp({ id: "cat-otp-dis", name: "d", length: 4, disabled: true }),
            Otp({ id: "cat-otp-auto", name: "a", length: 4, autosubmit: true, autofocus: false }),
          ),
        ),
        c(
          "autosubmit, re-rendered after a wrong code (#cat-otp-refill) — the code that is already there is not submitted again; changing a digit submits",
          Form({
            id: "cat-otp-form",
            csrfToken: routes.csrfToken,
            action: "#",
            content: html`
              ${Otp({
                id: "cat-otp-refill",
                name: "code",
                label: "Verification code",
                length: 4,
                value: "4821",
                error: "That code is wrong. Try again.",
                autosubmit: true,
                autofocus: false,
              })}${FormActions({ content: Button({ label: "Verify", type: "submit" }) })}
            `,
          }),
        ),
        c(
          "required in a validated form (#cat-otp-req) — an empty submit reports on the first cell; invalid + describedBy (a message rendered elsewhere)",
          html`${
            Form({
              id: "cat-otp-req-form",
              csrfToken: routes.csrfToken,
              action: "?otp",
              validate: true,
              content: html`${
                Otp({
                  id: "cat-otp-req",
                  name: "code",
                  label: "Code",
                  length: 4,
                  required: true,
                  requiredMessage: "Enter the code we sent you.",
                  autofocus: false,
                })
              }${
                FormActions({ content: Button({ label: "Verify", type: "submit", attrs: { id: "cat-otp-req-go" } }) })
              }`,
            })
          }${
            Otp({
              id: "cat-otp-inv",
              name: "inv",
              length: 4,
              invalid: true,
              describedBy: "cat-otp-inv-note",
              autofocus: false,
            })
          }<p class="form-field__error" id="cat-otp-inv-note">This code has expired.</p>`,
        ),
      ],
    },
    {
      name: "page-header",
      cases: [
        c("title only", PageHeader({ title: "Title" })),
        c(
          "headingLevel 2 + badge — a section's own header",
          PageHeader({
            headingLevel: 2,
            title: "Single sign-on",
            subtitle: "Let people sign in with your identity provider.",
            badge: Badge({ label: "Business", tone: "accent" }),
            actions: Button({ label: "Add provider", size: "sm" }),
          }),
        ),
        c(
          "subtitle, breadcrumb, actions",
          PageHeader({
            title: "Projects",
            subtitle: "All of them.",
            breadcrumb: Breadcrumb({ items: [{ label: "Home", href: "#" }, { label: "Projects" }] }),
            actions: Button({ label: "New", size: "sm" }),
          }),
        ),
        c(
          "headingLevel 3, in a .stack — no outer margin, the stack's gap spaces it (#cat-ph-stack)",
          html`<div class="stack" id="cat-ph-stack">${
            PageHeader({ headingLevel: 3, title: "Webhooks", subtitle: "Events sent to your endpoints." })
          }${Toolbar({ start: Button({ label: "Add endpoint", size: "sm" }) })}</div>`,
        ),
      ],
    },
    {
      name: "pagination",
      cases: [
        c(
          "middle page with ellipses",
          Pagination({ id: "cat-pg-1", page: 5, totalPages: 12, buildHref: (p) => `?page=${p}` }),
        ),
        c(
          "first / last (disabled arrows), single page",
          row(
            Pagination({ page: 1, totalPages: 3, buildHref: (p) => `?p=${p}` }),
            Pagination({ page: 3, totalPages: 3, buildHref: (p) => `?p=${p}` }),
            Pagination({ page: 1, totalPages: 1, buildHref: (p) => `?p=${p}` }),
          ),
        ),
        c(
          "siblingCount 2, swap target, linkAttrs",
          Pagination({
            id: "cat-pg-2",
            page: 6,
            totalPages: 12,
            siblingCount: 2,
            target: "#cat-pg-2",
            linkAttrs: { rel: "nofollow" },
            buildHref: (p) => `?page=${p}`,
          }),
        ),
        c(
          "range text + rows per page (a kit Select in a GET form) (#cat-pg-size)",
          Pagination({
            id: "cat-pg-size",
            page: 2,
            totalPages: 61,
            total: 1204,
            pageSize: { value: 20, options: [10, 20, 50, 100], fields: { sort: "name" } },
            buildHref: (p) => `?page=${p}&sort=name`,
          }),
        ),
        c(
          "cursor — prev / next only, no page count (#cat-pg-cursor)",
          row(
            Pagination({ id: "cat-pg-cursor", cursor: { next: "?after=c_20" } }),
            Pagination({ cursor: { prev: "?before=c_21", next: "?after=c_40" } }),
          ),
        ),
      ],
    },
    {
      name: "popover",
      cases: [
        c(
          "detached — one panel, many triggers elsewhere (#cat-pop-shared)",
          html`<div class="cluster">${
            ["spring-sale", "launch-week"].map((slug) =>
              PopoverTrigger({
                controls: "cat-pop-shared",
                label: slug,
                detached: true,
              })
            )
          }${
            Popover({
              id: "cat-pop-shared",
              ariaLabel: "Link preview",
              content: html`<p class="text-sm">Opens under whichever link asked; a second trigger moves it there.</p>`,
            })
          }</div>`,
        ),
        c(
          "profile card (#gh-card)",
          Popover({
            id: "gh-card",
            trigger: PopoverTrigger({ controls: "gh-card", label: "Grace Hopper" }),
            content: html`
              <div
                class="popover__header"
              >
                <span><span class="popover__title">Grace Hopper</span><br><span class="popover__subtitle"
                  >grace@tundra.dev</span></span>
              </div>
              <div
                class="popover__stats"
              >
                  <span class="popover__stat"><span class="popover__stat-value">148</span><span class="popover__stat-label"
                    >Reviews</span></span><span class="popover__stat"><span class="popover__stat-value">2.1h</span><span
                      class="popover__stat-label"
                    >Median</span></span>
                  </div>
              <div class="popover__footer">${Button({ label: "Message", size: "sm" })}${Button({
                label: "Profile",
                size: "sm",
                variant: "outline",
              })}</div>
            `,
          }),
        ),
        ...popoverAligns.map((align) =>
          c(
            `align ${align}`,
            Popover({
              id: `cat-pop-${align}`,
              align,
              trigger: PopoverTrigger({ controls: `cat-pop-${align}`, label: align }),
              content: html`
                <div class="popover__header"><span class="popover__title">${align}</span></div>
              `,
            }),
          )
        ),
        c(
          "open + ariaLabel",
          html`
            <div class="cat-room">${Popover({
              id: "cat-pop-open",
              open: true,
              ariaLabel: "Details",
              trigger: PopoverTrigger({
                controls: "cat-pop-open",
                label: "Open",
                open: true,
              }),
              content: lorem,
            })}</div>
          `,
        ),
        c(
          "loadFrom (lazy, data-load)",
          Popover({
            id: "cat-pop-lazy",
            loadFrom: "/fragments/profile",
            trigger: PopoverTrigger({ controls: "cat-pop-lazy", label: "Lazy" }),
          }),
        ),
      ],
    },
    {
      name: "segmented",
      cases: [
        ...segmentedSizes.map((size) =>
          c(
            `size ${size}`,
            Segmented({
              id: `cat-seg-${size}`,
              name: `seg-${size}`,
              size,
              ariaLabel: size,
              value: "b",
              options: [{ value: "a", label: "A" }, { value: "b", label: "B" }, {
                value: "c",
                label: "C",
                disabled: true,
              }],
            }),
          )
        ),
        c(
          "inside a dialog closed at load — placed when it opens (#cat-seg-dialog)",
          html`
            ${Button({
              label: "Open",
              variant: "outline",
              attrs: { "data-modal-open": "#cat-seg-dialog" },
            })}${Modal({
              id: "cat-seg-dialog",
              title: "Range",
              body: Segmented({
                id: "cat-seg-in-dialog",
                name: "seg-dialog",
                value: "30d",
                ariaLabel: "Range",
                options: [{ value: "7d", label: "7 days" }, { value: "30d", label: "30 days" }],
              }),
              footer: Button({ label: "Close", variant: "ghost", attrs: { "data-modal-close": "" } }),
            })}
          `,
        ),
        c(
          "long options in a FormField — as wide as its options, scrolls inside on a phone, never widens the page (#cat-seg-long)",
          FormField({
            label: "Preset",
            id: "cat-seg-long",
            control: Segmented({
              id: "cat-seg-long",
              name: "seg-long",
              value: "aggressive",
              ariaLabel: "Preset",
              options: [
                { value: "conservative", label: "Conservative · 50 sh · stop 30¢" },
                { value: "balanced", label: "Balanced · 100 sh · stop 20¢" },
                { value: "aggressive", label: "Aggressive · 250 sh · stop 10¢" },
                { value: "custom", label: "Custom" },
              ],
            }),
          }),
        ),
        c(
          "counts + Html label (#cat-seg-count)",
          Segmented({
            id: "cat-seg-count",
            name: "seg-count",
            size: "sm",
            value: "",
            ariaLabel: "Status",
            options: [
              {
                value: "",
                label: "All",
                count: html`
                  <span>48.2k</span>
                `,
                countTitle: "48,213",
              },
              { value: "active", label: "Active", count: 120 },
              {
                value: "flagged",
                label: html`
                  ${Icon("warning", { size: 13 })}Flagged
                `,
                count: 3,
                alert: true,
              },
              { value: "paused", label: "Paused", count: 0, alert: true },
            ],
          }),
        ),
        c(
          "icons + block",
          Segmented({
            id: "cat-seg-icons",
            name: "seg-icons",
            block: true,
            value: "list",
            options: [{ value: "list", icon: Icon("list", { size: 15 }), ariaLabel: "List" }, {
              value: "grid",
              icon: Icon("dashboard", { size: 15 }),
              ariaLabel: "Grid",
            }],
          }),
        ),
        c(
          'indicator "clip" — the checked text changes colour exactly at the thumb\'s edge: a copy of the labels is clipped to the thumb and slides with it on a click, jumps on the arrow keys; the radios still submit (#cat-seg-clip) · sm with counts (#cat-seg-clip-sm) · right to left (#cat-seg-clip-rtl) · "glide" spelled out',
          html`<div class="stack">${
            Segmented({
              id: "cat-seg-clip",
              name: "seg-clip",
              indicator: "clip",
              value: "week",
              ariaLabel: "Period",
              options: [
                { value: "day", label: "Day" },
                { value: "week", label: "Week" },
                { value: "month", label: "Month" },
                { value: "year", label: "Year" },
              ],
            })
          }${
            Segmented({
              id: "cat-seg-clip-sm",
              name: "seg-clip-sm",
              indicator: "clip",
              size: "sm",
              value: "open",
              ariaLabel: "Status",
              options: [
                { value: "all", label: "All", count: 48 },
                { value: "open", label: "Open", count: 12 },
                { value: "flagged", label: "Flagged", count: 3, alert: true },
              ],
            })
          }${
            Segmented({
              id: "cat-seg-clip-rtl",
              name: "seg-clip-rtl",
              indicator: "clip",
              value: "b",
              ariaLabel: "Period, right to left",
              attrs: { dir: "rtl" },
              options: [{ value: "a", label: "Daily" }, { value: "b", label: "Weekly" }, {
                value: "c",
                label: "Monthly",
              }],
            })
          }${
            Segmented({
              id: "cat-seg-glide",
              name: "seg-glide",
              indicator: "glide",
              value: "b",
              ariaLabel: "Period, gliding",
              options: [{ value: "a", label: "Daily" }, { value: "b", label: "Weekly" }],
            })
          }</div>`,
        ),
        c(
          "required in a validated form (#cat-seg-req), and invalid from the server (#cat-seg-invalid)",
          Form({
            id: "cat-seg-form",
            csrfToken: routes.csrfToken,
            action: "#",
            validate: true,
            content: html`
              ${FormField({
                id: "cat-seg-req",
                label: "Plan",
                required: true,
                control: ({ describedBy }) =>
                  Segmented({
                    id: "cat-seg-req",
                    name: "plan",
                    required: true,
                    requiredMessage: "Pick a plan.",
                    describedBy,
                    options: [{ value: "free", label: "Free" }, { value: "pro", label: "Pro" }],
                  }),
              })}${Segmented({
                id: "cat-seg-invalid",
                name: "period",
                invalid: true,
                ariaLabel: "Period",
                options: [{ value: "m", label: "Monthly" }, { value: "y", label: "Yearly" }],
              })}${FormActions({ content: Button({ label: "Continue", type: "submit" }) })}
            `,
          }),
        ),
      ],
    },
    {
      name: "select",
      cases: [
        c(
          "fit: true — two Selects side by side in a 300px cell share it instead of each holding 12rem (#cat-sel-narrow)",
          html`
            <div class="cat-narrow">
              <div id="cat-sel-narrow" class="grid grid--gap-sm">
                <div class="col-xs-6">${Select({
                  id: "cat-sel-narrow-a",
                  fit: true,
                  searchable: false,
                  attrs: { "aria-label": "Status" },
                  options: ["Active", "Paused"].map((label) => ({ value: label.toLowerCase(), label })),
                })}</div>
                <div class="col-xs-6">${Select({
                  id: "cat-sel-narrow-b",
                  fit: true,
                  searchable: false,
                  attrs: { "aria-label": "Owner" },
                  options: ["Anyone", "Me"].map((label) => ({ value: label.toLowerCase(), label })),
                })}</div>
              </div>
            </div>
          `,
        ),
        c(
          "searchable: 5 — a threshold: three options stay a plain list (#cat-sel-few), eight get the search box (#cat-sel-many)",
          row(
            Select({
              id: "cat-sel-few",
              searchable: 5,
              attrs: { "aria-label": "Three options" },
              options: ["Draft", "Open", "Paid"].map((label) => ({ value: label.toLowerCase(), label })),
            }),
            Select({
              id: "cat-sel-many",
              searchable: 5,
              attrs: { "aria-label": "Eight options" },
              options: ["Draft", "Open", "Paid", "Overdue", "Void", "Refunded", "Disputed", "Written off"].map((
                label,
              ) => ({
                value: label.toLowerCase(),
                label,
              })),
            }),
          ),
        ),
        c(
          "size — sm / md / lg, the same heights as Input({ size }) beside it (#cat-sel-sizes)",
          html`<div class="stack" id="cat-sel-sizes">${
            inputSizes.map((size) =>
              row(
                Input({ size, placeholder: `Input ${size}`, attrs: { "aria-label": `Input ${size}` } }),
                Select({
                  id: `cat-sel-size-${size}`,
                  size,
                  attrs: { "aria-label": `Select ${size}` },
                  options: [{ value: "a", label: `Select ${size}` }, { value: "b", label: "Other" }],
                }),
              )
            )
          }</div>`,
        ),
        c(
          "options with a lead — any Html before the label, here a flag",
          Select({
            id: "cat-sel-lead",
            name: "market",
            value: "de",
            attrs: { "aria-label": "Market" },
            options: [
              { value: "fr", label: "France", lead: flags.fr },
              { value: "de", label: "Germany", lead: flags.de },
              { value: "it", label: "Italy", lead: flags.it },
              { value: "se", label: "Sweden", lead: flags.se },
            ],
          }),
        ),
        c(
          "a long list: the search box (on by default) filters as you type, the list caps at --dropdown-max-height and opens scrolled to the pick",
          Select({
            id: "cat-sel-long",
            name: "city",
            value: "tokyo",
            attrs: { "aria-label": "City" },
            options: cityOptions,
            labels: { searchPlaceholder: "Search cities…", empty: "No city matches." },
          }),
        ),
        c(
          "required — nothing picked is reported on the visible field, in a plain form (#cat-req-plain: the browser cannot point at the hidden native control) and in Form({ validate }) (#cat-req-val)",
          row(
            requiredForm(
              routes,
              "cat-req-plain",
              false,
              FormField({
                id: "cat-req-plain-sel",
                label: "City (plain form)",
                control: Select({
                  id: "cat-req-plain-sel",
                  name: "city",
                  required: true,
                  placeholder: "Pick a city",
                  options: cityOptions.slice(0, 12),
                }),
              }),
            ),
            requiredForm(
              routes,
              "cat-req-val",
              true,
              FormField({
                id: "cat-req-val-sel",
                label: "City (validated)",
                control: Select({
                  id: "cat-req-val-sel",
                  name: "city",
                  required: true,
                  requiredMessage: "Choose the city you are based in.",
                  placeholder: "Pick a city",
                  options: cityOptions.slice(0, 12),
                }),
              }),
            ),
          ),
        ),
        c(
          "group — options under headings, `<optgroup>`s in the native control; the search hides a heading with nothing under it (#cat-sel-group)",
          Select({
            id: "cat-sel-group",
            name: "region",
            placeholder: "Pick a region",
            options: [
              { value: "auto", label: "Nearest to visitors" },
              { value: "fra", label: "Frankfurt", group: "Europe" },
              { value: "lhr", label: "London", group: "Europe" },
              { value: "waw", label: "Warsaw", group: "Europe", disabled: true },
              { value: "bom", label: "Mumbai", group: "Asia" },
              { value: "sin", label: "Singapore", group: "Asia" },
              { value: "gru", label: "São Paulo", group: "Americas" },
              { value: "iad", label: "Virginia", group: "Americas" },
            ],
            attrs: { "aria-label": "Region" },
          }),
        ),
        c(
          "searchable: false — typing on the field jumps to the first option starting with it",
          Select({
            id: "cat-sel-plain",
            searchable: false,
            options: cityOptions.slice(0, 8),
            attrs: { "aria-label": "City (type-ahead)" },
          }),
        ),
        c(
          "plain / placeholder / value",
          row(
            Select({
              id: "cat-sel",
              options: [{ value: "a", label: "Alpha" }, { value: "b", label: "Beta" }],
              attrs: { "aria-label": "Plain select" },
            }),
            Select({
              id: "cat-sel-placeholder",
              placeholder: "Pick one",
              options: [{ value: "a", label: "Alpha" }],
              attrs: { "aria-label": "Select with a placeholder" },
            }),
            Select({
              id: "cat-sel-value",
              value: "b",
              options: [{ value: "a", label: "Alpha" }, { value: "b", label: "Beta" }],
              attrs: { "aria-label": "Select with a value" },
            }),
          ),
        ),
        c(
          "disabled / required / invalid / disabled option",
          row(
            Select({
              id: "cat-sel-disabled",
              disabled: true,
              options: [{ value: "a", label: "Alpha" }],
              attrs: { "aria-label": "Disabled select" },
            }),
            Select({
              id: "cat-sel-required",
              required: true,
              options: [{ value: "a", label: "Alpha" }],
              attrs: { "aria-label": "Required select" },
            }),
            Select({
              id: "cat-sel-invalid",
              invalid: true,
              options: [{ value: "a", label: "Alpha" }],
              attrs: { "aria-label": "Invalid select" },
            }),
            Select({
              id: "cat-sel-disabled-option",
              options: [{ value: "a", label: "Alpha" }, { value: "b", label: "Beta (off)", disabled: true }],
              attrs: { "aria-label": "Select with a disabled option" },
            }),
          ),
        ),
        c(
          "option tones — a dot before the label in the list and beside the closed value; clearable (#cat-sel-tone)",
          Select({
            id: "cat-sel-tone",
            name: "status",
            placeholder: "Any status",
            value: "live",
            clearable: true,
            searchable: false,
            options: statusTones,
            attrs: { "aria-label": "Status" },
          }),
        ),
        c(
          "sizes sm / md / lg beside Inputs of the same size (#cat-sel-sm, #cat-sel-lg)",
          html`<div class="stack">${
            (["sm", "md", "lg"] as const).map((size) =>
              caseRow(
                Select({
                  id: `cat-sel-${size}`,
                  name: `sel-${size}`,
                  size,
                  value: "b",
                  options: [{ value: "a", label: "Alpha" }, { value: "b", label: "Beta" }],
                  attrs: { "aria-label": `Select ${size}` },
                }),
                Input({
                  id: `cat-sel-input-${size}`,
                  name: `in-${size}`,
                  size,
                  attrs: { "aria-label": `Input ${size}` },
                }),
              )
            )
          }</div>`,
        ),
      ],
    },
    {
      name: "sidebar",
      cases: [
        c(
          "brand + items",
          Sidebar({
            id: "cat-sb-1",
            brand: html`
              <span class="sidebar__brand-mark">A</span> Acme
            `,
            items: menuItems,
          }),
        ),
        c("collapsible", Sidebar({ id: "cat-sb-2", items: menuItems, collapsible: true })),
        c(
          "badges on the rail — collapsed, a badge hides and a danger one leaves a dot on the icon (MenuItem.alert) (#cat-sb-badges)",
          html`<div class="cat-sidebar-frame">${
            Sidebar({ id: "cat-sb-badges", items: badgeItems, collapsible: true })
          }</div>`,
        ),
        c(
          'head, sections, foot, labels.nav and the edge collapse toggle (collapsible: { position: "edge" }; "foot" is the default) (#cat-sb-full)',
          html`<div class="cat-sidebar-frame">${
            Sidebar({
              id: "cat-sb-full",
              brand: html`
                <span class="sidebar__brand-mark">A</span><span class="sidebar__brand-label">Acme</span>
              `,
              head: html`${
                Button({
                  label: html`<span class="sidebar__label">Create link</span>`,
                  iconStart: Icon("plus", { size: 16 }),
                  attrs: { id: "cat-sb-full-create" },
                })
              }${
                Dropdown({
                  id: "cat-sb-full-org",
                  trigger: html`${Icon("home", { size: 16 })}<span class="sidebar__label">Acme Inc.</span>`,
                  triggerClass: "btn btn--outline btn--block",
                  searchable: false,
                  content: html`
                    <ul class="menu__list">
                      <li><a class="menu__link" href="#">Acme Inc.</a></li>
                      <li><a
                                    class="menu__link" href="#">Globex</a></li>
                    </ul>
                  `,
                })
              }`,
              items: menuItems,
              sections: [
                {
                  label: "Workspace",
                  items: [
                    { label: "Domains", href: "#", icon: Icon("globe", { size: 16 }) },
                    { label: "Team", href: "#", icon: Icon("users", { size: 16 }) },
                  ],
                },
                { label: "Help", items: [{ label: "Docs", href: "#", icon: Icon("help", { size: 16 }) }] },
              ],
              labels: { nav: "Console" },
              foot: html`
                <div class="card cat-usage-card stack stack--sm"
                  id="cat-sb-full-usage"><p class="text-sm">1,240 of 2,000 links</p>${Progress({
                    value: 62,
                    attrs: { "aria-label": "Links used" },
                  })}<a class="text-sm" href="#">Upgrade</a></div>
              `,
              collapsible: { position: "edge" },
            })
          }</div>`,
        ),
        c(
          "collapsed: true — rendered as the rail by the server, so nothing snaps after the first paint; the toggle is already Expand sidebar (#cat-sb-collapsed)",
          html`<div class="cat-sidebar-frame">${
            Sidebar({ id: "cat-sb-collapsed", items: menuItems, collapsible: true, collapsed: true })
          }</div>`,
        ),
        c(
          'resizable, and collapsible: { shortcut: "[" } — drag the end edge (or focus it and use the arrow keys); [ collapses and expands (#cat-sb-resize)',
          html`<div class="cat-sidebar-frame">${
            Sidebar({
              id: "cat-sb-resize",
              brand: html`
                <span class="sidebar__brand-mark">A</span><span class="sidebar__brand-label">Acme</span>
              `,
              items: menuItems,
              collapsible: { shortcut: "[" },
              resizable: true,
            })
          }</div>`,
        ),
        c(
          "the rail with three levels, a parent that is also a link, one that is off, and an item that posts (#cat-sb-nested)",
          html`<div class="cat-sidebar-frame">${
            Sidebar({
              id: "cat-sb-nested",
              ariaLabel: "Library",
              collapsible: true,
              collapsed: true,
              csrfToken: routes.csrfToken ?? "demo",
              menuLabels: { submenu: "More under {label}" },
              items: [
                { label: "Home", href: "#", icon: Icon("home", { size: 16 }), active: true },
                {
                  label: "Library",
                  href: "#",
                  icon: Icon("folder", { size: 16 }),
                  children: [
                    { label: "Drafts", href: "#" },
                    { label: "Shared", children: [{ label: "With me", href: "#" }, { label: "By me", href: "#" }] },
                  ],
                },
                {
                  label: "Archive",
                  href: "#",
                  disabled: true,
                  icon: Icon("file", { size: 16 }),
                  children: [{ label: "2025", href: "#" }],
                },
                { label: "Sign out", post: "?signout", icon: Icon("logout", { size: 16 }) },
              ],
            })
          }</div>`,
        ),
        c("SidebarToggle", SidebarToggle({ targetId: "cat-sb-1", label: "Menu" })),
        c("SidebarToggle — the default face: menu, turning into x while open", SidebarToggle({ targetId: "cat-sb-1" })),
      ],
    },
    {
      name: "skeleton",
      cases: [
        c("Skeleton variants", row(...skeletonVariants.map((variant) => Skeleton({ variant })))),
        c(
          "Skeleton widths",
          html`
            <div class="stack stack--sm">${skeletonWidths.map((width) => Skeleton({ variant: "text", width }))}</div>
          `,
        ),
        c(
          "SkeletonTable rows/columns",
          SkeletonTable({ rows: 2, columns: [["md", "sm", "xs"], ["lg", "sm", "xs"]] }),
        ),
        c("Skeleton attrs (#cat-skeleton-attrs)", Skeleton({ width: "md", attrs: { id: "cat-skeleton-attrs" } })),
        c("SkeletonCard", SkeletonCard()),
        c("labels — what a screen reader hears", SkeletonCard({ labels: { loading: "Loading invoices…" } })),
      ],
    },
    {
      name: "stat",
      cases: [
        c(
          "Stat tones",
          Grid({
            items: statTones.map((tone) =>
              GridCol({
                span: 4,
                content: Card({
                  body: Stat({ label: tone, value: "1,234", tone, icon: Icon("coin", { size: 20 }) }),
                }),
              })
            ),
          }),
        ),
        c(
          "trend up / down / no icon",
          row(
            Stat({ label: "Up", value: "12%", trend: { label: "+2.1%", direction: "up" } }),
            Stat({ label: "Down", value: "8%", trend: { label: "-0.4%", direction: "down" } }),
            Stat({ label: "Plain", value: "42" }),
          ),
        ),
        c(
          "trend direction vs tone — churn up is bad news, flat is neutral (#cat-stat-trends)",
          html`<div class="cluster" id="cat-stat-trends">${[
            Stat({ label: "Churn", value: "4.1%", trend: { label: "+0.6%", direction: "up", tone: "negative" } }),
            Stat({ label: "Costs", value: "$9.2k", trend: { label: "-3%", direction: "down", tone: "positive" } }),
            Stat({ label: "Seats", value: "120", trend: { label: "0%", direction: "flat" } }),
            Stat({ label: "Uptime", value: "99.9%", trend: { label: "±0", tone: "neutral" } }),
          ]}</div>`,
        ),
        c(
          "note + href — the label links to the list behind the figure; in a Card the whole card is the target (#cat-stat-link)",
          Grid({
            phoneColumns: "2",
            items: [
              GridCol({
                span: 4,
                content: Card({
                  body: Stat({
                    label: "Suspended",
                    value: "12",
                    tone: "warning",
                    note: "+3 this month",
                    href: "#cat-stat-suspended",
                    attrs: { id: "cat-stat-link" },
                  }),
                }),
              }),
              GridCol({
                span: 4,
                content: Card({
                  body: Stat({
                    label: "Links",
                    value: "8,412",
                    note: html`of 10,000 &middot; renews 1 Nov`,
                    icon: Icon("link", { size: 20 }),
                  }),
                }),
              }),
              GridCol({
                span: 4,
                content: Stat({
                  label: "Review asked",
                  value: "4",
                  note: "oldest 2 days",
                  href: "#cat-stat-review",
                  attrs: { id: "cat-stat-bare" },
                }),
              }),
            ],
          }),
        ),
        c(
          "meter — a gauge under the note, across the tile (#cat-stat-meter)",
          Grid({
            phoneColumns: "2",
            items: [
              GridCol({
                span: 4,
                content: Card({
                  body: Stat({
                    label: "Storage",
                    value: "62 GB",
                    icon: "folder",
                    note: "of 100 GB",
                    meter: Meter({ value: 62, size: "sm", ariaLabel: "Storage used" }),
                    attrs: { id: "cat-stat-meter" },
                  }),
                }),
              }),
              GridCol({
                span: 4,
                content: Card({
                  body: Stat({
                    label: "Links",
                    value: "9,412",
                    tone: "warning",
                    icon: "link",
                    note: "of 10,000",
                    href: "#cat-stat-meter-link",
                    meter: Progress({ value: 94, tone: "warning", size: "sm", ariaLabel: "Links used" }),
                  }),
                }),
              }),
              GridCol({
                span: 4,
                content: Card({
                  body: Stat({
                    label: "Seats",
                    value: "18",
                    meter: Meter({ value: 18, max: 25, size: "sm", ariaLabel: "Seats taken" }),
                    sparkline: [9, 10, 12, 12, 15, 18],
                  }),
                }),
              }),
            ],
          }),
        ),
        c(
          "on a dark ground — the icon's tile stays visible in every tone (#cat-stat-inverse)",
          html`<div id="cat-stat-inverse">${
            Card({
              attrs: { "data-ground": "inverse" },
              body: Grid({
                phoneColumns: "2",
                items: statTones.map((tone) =>
                  GridCol({
                    span: 4,
                    content: Stat({
                      label: tone,
                      value: "1,234",
                      tone,
                      icon: "coin",
                      note: "of 2,000",
                      meter: Meter({ value: 1234, max: 2000, size: "sm", ariaLabel: `${tone} used` }),
                    }),
                  })
                ),
              }),
            })
          }</div>`,
        ),
        c(
          "sparkline — an inline SVG drawn on the server, no chart engine (#cat-stat-spark)",
          Grid({
            phoneColumns: "2",
            items: [
              GridCol({
                span: 4,
                content: Card({
                  body: Stat({
                    label: "Signups (30d)",
                    value: "1,284",
                    tone: "accent",
                    icon: Icon("users", { size: 20 }),
                    trend: { label: "+8.2%", direction: "up" },
                    sparkline: [12, 18, 14, 22, 26, 24, 31, 29, 36, 40, 38, 44],
                    sparklineLabel: "Daily signups over the last 30 days, rising",
                    sparklineLabels: [
                      "Jan",
                      "Feb",
                      "Mar",
                      "Apr",
                      "May",
                      "Jun",
                      "Jul",
                      "Aug",
                      "Sep",
                      "Oct",
                      "Nov",
                      "Dec",
                    ],
                    attrs: { id: "cat-stat-spark" },
                  }),
                }),
              }),
              GridCol({
                span: 4,
                content: Card({
                  body: Stat({
                    label: "Churn",
                    value: "1.2%",
                    tone: "danger",
                    trend: { label: "+0.2%", direction: "down" },
                    sparkline: [9, 8, 8, 10, 11, 10, 12, 13, 12, 14],
                  }),
                }),
              }),
              GridCol({
                span: 4,
                content: Card({ body: Stat({ label: "Flat", value: "0", sparkline: [1, 1, 1, 1] }) }),
              }),
            ],
          }),
        ),
      ],
    },
    {
      name: "switch",
      cases: [
        c(
          "off / on / disabled",
          row(
            Switch({ label: "Off" }),
            Switch({ label: "On", checked: true }),
            Switch({ label: "Disabled", disabled: true }),
            Switch({ label: "Disabled on", checked: true, disabled: true }),
          ),
        ),
        c(
          "showState — a word that follows the state (On / Off, or labels), alone (#cat-sw-state) and beside a label (#cat-sw-state-label)",
          row(
            Switch({ id: "cat-sw-state", name: "analytics", showState: true }),
            Switch({
              id: "cat-sw-state-label",
              name: "visible",
              checked: true,
              label: "Profile",
              showState: true,
              labels: { on: "Shown", off: "Hidden" },
              hint: "Others can find you by name.",
            }),
          ),
        ),
        c(
          "hint + name/value",
          Switch({ id: "cat-sw", name: "notify", value: "yes", label: "Notify", hint: "Email on every deploy." }),
        ),
        c(
          "sizes sm / md / lg — the track follows the control height (#cat-sw-sm, #cat-sw-lg)",
          row(
            Switch({ id: "cat-sw-sm", label: "Small", size: "sm", checked: true }),
            Switch({ id: "cat-sw-md", label: "Medium", checked: true }),
            Switch({ id: "cat-sw-lg", label: "Large", size: "lg", checked: true }),
          ),
        ),
        c(
          "required (a consent) in a validated form (#cat-sw-req), invalid from the server (#cat-sw-invalid)",
          Form({
            id: "cat-sw-form",
            csrfToken: routes.csrfToken,
            action: "#",
            validate: true,
            content: html`
              ${Switch({
                id: "cat-sw-req",
                name: "consent",
                label: "Share usage data",
                required: true,
                requiredMessage: "Switch this on to continue.",
              })}${Switch({ id: "cat-sw-invalid", name: "terms", label: "Accept terms", invalid: true })}${FormActions({
                content: Button({ label: "Continue", type: "submit" }),
              })}
            `,
          }),
        ),
      ],
    },
    {
      name: "tabs",
      cases: [
        c(
          "default active",
          Tabs({
            id: "cat-tabs-1",
            items: [{ id: "a", label: "First", content: lorem }, { id: "b", label: "Second", content: lorem }, {
              id: "c",
              label: "Third",
              content: lorem,
            }],
          }),
        ),
        c(
          "TabLinks — tabs that are pages (#cat-tablinks)",
          TabLinks({
            id: "cat-tablinks",
            ariaLabel: "Analytics",
            listAttrs: { class: "cat-tablinks-list", "data-kind": "links" },
            items: [
              { label: "Clicks", href: "#", active: true, icon: Icon("trendUp", { size: 15 }) },
              {
                label: "Conversions",
                href: "#",
                count: html`
                  <span>1.2k</span>
                `,
                countTitle: "1,204",
              },
              { label: "Attribution", href: "#", badge: Badge({ label: "Pro", tone: "neutral" }) },
            ],
          }),
        ),
        c(
          "active = second",
          Tabs({
            id: "cat-tabs-2",
            active: "s-b",
            items: [{ id: "s-a", label: "First", content: lorem }, { id: "s-b", label: "Second", content: lorem }],
          }),
        ),
        c(
          "badge — text or a number is drawn as a Badge, markup goes in as it is (#cat-tabs-badge)",
          Tabs({
            id: "cat-tabs-badge",
            items: [
              { id: "badge-text", label: "Exports", badge: "New", content: lorem },
              { id: "badge-number", label: "Alerts", badge: 3, badgeTone: "danger", content: lorem },
              { id: "badge-html", label: "Plans", badge: Badge({ label: "Pro", tone: "accent" }), content: lorem },
            ],
          }),
        ),
        c(
          "a strip longer than its box — the end that hides more tabs fades; scroll it (#cat-tabs-overflow, #cat-tablinks-overflow)",
          html`<div class="cat-narrow stack">${
            Tabs({
              id: "cat-tabs-overflow",
              items: ["Overview", "Activity", "Members", "Billing", "Settings", "Archived"].map((label) => ({
                id: `ov-${label.toLowerCase()}`,
                label,
                content: lorem,
              })),
            })
          }${
            TabLinks({
              id: "cat-tablinks-overflow",
              variant: "pills",
              ariaLabel: "Report",
              items: ["Clicks", "Conversions", "Attribution", "Referrers", "Devices"].map((label, i) => ({
                label,
                href: "#",
                active: i === 0,
              })),
            })
          }</div>`,
        ),
        ...tabsCases(),
      ],
    },
    {
      name: "textarea",
      cases: [
        c(
          "counter (maxLength 280)",
          Textarea({
            id: "cat-ta-cnt",
            name: "note",
            maxLength: 280,
            counter: true,
            rows: 3,
            value: "Ship it.",
            attrs: { "aria-label": "Note" },
          }),
        ),
        c(
          "autosize — grows with the content",
          Textarea({ id: "cat-ta-auto", name: "note", autosize: true, rows: 2, placeholder: "Type a few lines…" }),
        ),
        c(
          "autosize + maxRows: 4 — grows to four lines, then scrolls (#cat-ta-max); sizes sm / lg",
          row(
            Textarea({
              id: "cat-ta-max",
              name: "note",
              autosize: true,
              maxRows: 4,
              rows: 1,
              placeholder: "Type more than four lines…",
              attrs: { "aria-label": "Capped note" },
            }),
            Textarea({
              id: "cat-ta-sm",
              name: "sm",
              size: "sm",
              rows: 2,
              value: "Small",
              attrs: { "aria-label": "Small" },
            }),
            Textarea({
              id: "cat-ta-lg",
              name: "lg",
              size: "lg",
              rows: 2,
              value: "Large",
              attrs: { "aria-label": "Large" },
            }),
          ),
        ),
        c(
          "plain / rows / states",
          row(
            Textarea({ placeholder: "Plain" }),
            Textarea({ rows: 6, value: "Six rows", attrs: { "aria-label": "Six rows" } }),
            Textarea({ value: "Disabled", disabled: true, attrs: { "aria-label": "Disabled textarea" } }),
            Textarea({ value: "Readonly", readonly: true, attrs: { "aria-label": "Read-only textarea" } }),
            Textarea({ required: true, placeholder: "Required" }),
            Textarea({ value: "bad", invalid: true, attrs: { "aria-label": "Invalid textarea" } }),
          ),
        ),
        ...textareaCases(),
      ],
    },
    {
      name: "timeline",
      cases: [
        c(
          "every status + meta",
          Timeline({
            id: "cat-tl",
            items: [
              ...timelineStatuses.map((status) => ({
                title: status as string,
                meta: `meta for ${status}`,
                status,
              })),
              { title: "No status" },
            ],
          }),
        ),
        c(
          "tones, icons and text",
          Timeline({
            id: "cat-tl-tones",
            attrs: { class: "cat-tl", "data-kind": "tones" },
            items: timelineTones.map((tone) => ({
              attrs: { class: `cat-tl-${tone}` },
              title: `tone ${tone}`,
              meta: "Sep 14",
              text: "What happened, and what happens next.",
              tone,
              icon: tone === "danger"
                ? Icon("x", { size: 12 })
                : tone === "info"
                ? Icon("info", { size: 12 })
                : undefined,
              status: "done" as const,
            })),
          }),
        ),
      ],
    },
    {
      name: "toast",
      cases: [
        c(
          routes.toast === "#"
            ? "Show toast — data-toast-open clones a <template> into #toast-region (no server on this page)"
            : "from the server — data-action appends into #toast-region",
          routes.toast === "#"
            ? html`
              ${Button({
                label: "Show toast",
                attrs: { "data-toast-open": "#cat-toast-template" },
              })}<template id="cat-toast-template">${Toast({
                tone: "success",
                body: "Saved.",
                meta: "just now",
                dismissible: true,
                autoDismissMs: 6000,
              })}</template>
            `
            : Button({
              label: "Show toast",
              attrs: { "data-action": routes.toast, "data-target": "#toast-region", "data-swap": "append" },
            }),
        ),
        c(
          'markup only, on an event — ToastTemplate({ on: "copy:done", from }) toasts every copy inside #cat-toast-on; data-toast-body around the button sets the text',
          html`<div id="cat-toast-on" class="cat-row">${html`<span data-toast-body="Short link copied">${
            CopyButton({ id: "cat-toast-on-copy", value: "https://go.acme.com/spring", label: "Copy short link" })
          }</span>`}${
            ToastTemplate({
              id: "cat-toast-on-template",
              tone: "success",
              body: "Copied",
              on: "copy:done",
              from: "#cat-toast-on",
            })
          }${
            Button({
              label: "Fire app:saved",
              size: "sm",
              variant: "outline",
              attrs: {
                id: "cat-toast-on-app",
                "data-demo-event": "app:saved",
                "data-demo-detail": '{"message": "Saved offline: sent when you are back online"}',
              },
            })
          }${ToastTemplate({ id: "cat-toast-on-app-template", tone: "info", on: "app:saved" })}</div>`,
        ),
        c(
          "data-toast-body / data-toast-meta on a data-toast-open trigger — one template, many messages (#cat-toast-text)",
          html`<div class="cat-row">${
            Button({
              label: "Resend invite",
              size: "sm",
              variant: "outline",
              attrs: {
                id: "cat-toast-text",
                "data-toast-open": "#cat-toast-text-template",
                "data-toast-body": "Invite sent again",
                "data-toast-meta": "ada@example.com",
              },
            })
          }${ToastTemplate({ id: "cat-toast-text-template", tone: "success" })}</div>`,
        ),
        c(
          "Toast tones, and the ink variant",
          html`
            <div class="stack stack--sm">${toastTones.map((tone) =>
              Toast({ tone, body: `${tone} toast`, meta: "just now" })
            )}${Toast({ variant: "ink", body: "ink toast", meta: "just now" })}</div>
          `,
        ),
        c(
          "icon / no icon / action / dismissible / autoDismiss",
          html`
            <div class="stack stack--sm">${Toast({ body: "Custom icon", icon: Icon("bell", { size: 13 }) })}${Toast(
              { body: "No icon", icon: false },
            )}${Toast({
              variant: "ink",
              body: "With action",
              action: { label: "Undo", attrs: { "data-undo": "" } },
            })}${Toast({ body: "Not dismissible", dismissible: false })}${Toast({
              body: "Auto-dismiss 60s",
              autoDismissMs: 60000,
            })}</div>
          `,
        ),
        c(
          "countdown — bar (a bar runs down the time left) / ring (a ring empties round the seconds left); hover pauses both (#cat-toast-ring)",
          html`
            <div class="stack stack--sm">${Toast({
              variant: "ink",
              body: "Project archived",
              action: { label: "Undo" },
              countdown: "bar",
              autoDismissMs: 600000,
            })}${Toast({
              id: "cat-toast-ring",
              variant: "ink",
              body: "Project archived",
              action: { label: "Undo" },
              countdown: "ring",
              autoDismissMs: 600000,
            })}</div>
          `,
        ),
        c(
          "undoAttrs + UndoToast — delete a row: it folds away and an Undo toast counts down on a ring; Undo puts it back where it was, and only when the countdown ends is the delete posted (#cat-undo-list)",
          html`
            <div
              data-demo-runtime>${UndoToast({ id: "cat-undo-toast" })}${ListGroup({
                id: "cat-undo-list",
                items: ["brand-guide.pdf", "launch-plan.docx", "hero-final.png", "pricing.xlsx"].map((file, i) => ({
                  label: file,
                  icon: Icon("file", { size: 16 }),
                  attrs: { id: `cat-undo-row-${i}`, "data-undo-row": "" },
                  badge: html`<form method="post" ${
                    renderAttrs({
                      action: routes.deleteFile(String(i)),
                      "data-action": routes.deleteFile(String(i)),
                      "data-target": `#cat-undo-row-${i}`,
                      "data-swap": "outer",
                      ...undoAttrs({ toast: "#cat-undo-toast", message: `“${file}” deleted` }),
                    })
                  }>${CsrfField({ token: routes.csrfToken })}${
                    Button({
                      type: "submit",
                      iconOnly: true,
                      variant: "ghost",
                      size: "sm",
                      iconStart: Icon("trash", { size: 15 }),
                      attrs: { "aria-label": `Delete ${file}` },
                    })
                  }</form>`,
                })),
              })}<template data-demo-fragment="${routes.deleteFile("0")}" data-demo-delay="300"></template></div>
          `,
        ),
        c(
          "ToastRegion stack — toasts lie on one another and fan out on hover; drag one sideways to dismiss it (#cat-toast-stack)",
          html`
            ${Button({
              label: "Add to the stack",
              variant: "outline",
              size: "sm",
              attrs: { "data-toast-open": "#cat-toast-stack-template", "data-toast-region": "#cat-toast-stack" },
            })}<template id="cat-toast-stack-template">${Toast({
              body: "Invite sent",
              meta: "ava@example.com",
              autoDismissMs: 8000,
              countdown: true,
            })}</template>${ToastRegion({
              id: "cat-toast-stack",
              position: "bottom-start",
              stack: true,
              max: 5,
              hotkey: false,
            })}
          `,
        ),
        c(
          "Alt+T — show a toast with an action, then press Alt+T: focus goes to its Undo and the clock stops; Escape goes back. An actionable toast stays at least 10 s (#cat-toast-hotkey)",
          html`
            ${Button({
              label: "Show an undoable toast",
              variant: "outline",
              size: "sm",
              attrs: { id: "cat-toast-hotkey", "data-toast-open": "#cat-toast-hotkey-template" },
            })}<template id="cat-toast-hotkey-template">${Toast({
              variant: "ink",
              body: "Link archived",
              autoDismissMs: 4000,
              countdown: true,
              action: { label: "Undo", attrs: { "data-dismiss": "" } },
            })}</template>
          `,
        ),
        c(
          "ToastRegion with max",
          ToastRegion({ id: "cat-toast-region", max: 3, hotkey: false, toasts: [Toast({ body: "In a region" })] }),
        ),
        c(
          "position bottom-end / bottom-start / bottom-center / top-end / top-start / top-center — each button appends into its own region (#cat-toast-pos-top-center); the regions sit in the top layer, above an open modal, where the Popover API exists",
          html`
            ${row(
              ...([
                "bottom-end",
                "bottom-start",
                "bottom-center",
                "top-end",
                "top-start",
                "top-center",
              ] as const).map((position) =>
                Button({
                  label: position,
                  variant: "outline",
                  size: "sm",
                  attrs: {
                    "data-toast-open": "#cat-toast-pos-template",
                    "data-toast-region": `#cat-toast-pos-${position}`,
                    id: `cat-toast-pos-btn-${position}`,
                  },
                })
              ),
            )}<template id="cat-toast-pos-template">${Toast({
              tone: "info",
              body: "Positioned toast",
              meta: "closes in 4 s",
              autoDismissMs: 4000,
            })}</template>${([
              "bottom-end",
              "bottom-start",
              "bottom-center",
              "top-end",
              "top-start",
              "top-center",
            ] as const).map((position) =>
              ToastRegion({
                id: `cat-toast-pos-${position}`,
                position,
                max: 2,
                hotkey: false,
              })
            )}
          `,
        ),
      ],
    },
    {
      name: "consent",
      cases: [
        c(
          "ConsentBanner + a Cookie settings link — shown until a choice is stored, loads its loader on Accept (#cat-consent-banner)",
          html`
            ${Button({
              label: "Cookie settings",
              variant: "outline",
              attrs: { "data-consent-open": "#cat-consent-banner" },
            })}${ConsentBanner({
              id: "cat-consent-banner",
              title: "Cookies for analytics?",
              body: html`
                Acme would use a sample analytics script to count visits. Nothing loads unless you accept. <a
                  href="#"
                >Privacy notice</a>
              `,
              labels: { accept: "Accept", reject: "Reject" },
              variant: "outline",
              storageKey: "cat-consent",
              loaders: [{ src: routes.consentLoader, attrs: { "data-id": "sample" } }],
              cookies: ["_ga*", "_gid", "cat_*"],
            })}
          `,
        ),
        c(
          'purposes — each answered on its own; Choose shows a switch for each, and mode "ask" runs nothing before an answer (#cat-consent-purposes)',
          html`
            ${Button({
              label: "Show the banner",
              variant: "outline",
              attrs: { "data-cat-swap-in": "#cat-consent-purposes-template", id: "cat-consent-purposes-show" },
            })}${Button({
              label: "Cookie settings",
              variant: "ghost",
              attrs: { "data-consent-open": "#cat-consent-purposes" },
            })}<template id="cat-consent-purposes-template">${ConsentBanner({
              id: "cat-consent-purposes",
              title: "Cookies on Acme",
              body: "We would like to count visits and measure our ads. Neither runs unless you say yes.",
              mode: "ask",
              storageKey: "cat-consent-purposes",
              purposes: [
                {
                  key: "analytics",
                  title: "Analytics",
                  text: "Counts visits and shows which pages help. Shared with Google Analytics.",
                  loaders: [{ src: `${routes.consentLoader}?analytics` }],
                  cookies: ["_ga*", "cat_*"],
                  signals: ["analytics_storage"],
                },
                {
                  key: "ads",
                  title: "Ads",
                  text: "Tells us which ad brought you here. Shared with Google Ads.",
                  loaders: [{ src: `${routes.consentLoader}?ads` }],
                  cookies: ["_gcl_*"],
                  signals: ["ad_storage", "ad_user_data"],
                },
              ],
            })}</template>
          `,
        ),
        c(
          'mode "until-refused" — on until the visitor says no: Got it, Turn off (#cat-consent-until)',
          html`
            ${Button({
              label: "Show the banner",
              variant: "outline",
              attrs: { "data-cat-swap-in": "#cat-consent-until-template", id: "cat-consent-until-show" },
            })}${Button({
              label: "Cookie settings",
              variant: "ghost",
              attrs: { "data-consent-open": "#cat-consent-until" },
            })}<template id="cat-consent-until-template">${ConsentBanner({
              id: "cat-consent-until",
              title: "Acme counts visits",
              body: "We count visits to see which pages help. You can turn it off, now or later.",
              mode: "until-refused",
              storageKey: "cat-consent-until",
              purposes: [{
                key: "analytics",
                title: "Analytics",
                text: "Counts visits and shows which pages help. Shared with Google Analytics.",
                loaders: [{ src: `${routes.consentLoader}?until` }],
                signals: ["analytics_storage"],
              }],
            })}</template>
          `,
        ),
      ],
    },
    {
      name: "toolbar",
      cases: [
        c(
          "start + end — the default search (with its clear button) sizes like any field (#cat-toolbar-bar)",
          Toolbar({
            attrs: { id: "cat-toolbar-bar" },
            start: html`
              ${Input({ type: "search", placeholder: "Search", size: "sm" })}${Select({
                id: "cat-toolbar-filter",
                options: [{ value: "all", label: "All" }],
                attrs: { "aria-label": "Filter" },
              })}
            `,
            end: html`
              ${Button({ label: "Export", size: "sm", variant: "outline" })}${Button({ label: "New", size: "sm" })}
            `,
          }),
        ),
      ],
    },
    {
      name: "tooltip",
      cases: [
        c(
          "InfoTip — an (i) beside a label; a tap toggles it on a phone (#cat-infotip)",
          html`<span class="cluster"><span>Unique clicks</span>${
            InfoTip({
              id: "cat-infotip",
              ariaLabel: "About unique clicks",
              content: "One per visitor per day: a second click from the same browser that day is not counted.",
            })
          }</span>`,
        ),
        c(
          "data-tip — one shared bubble for icon buttons; moving along the row stays warm (#cat-tip-row)",
          html`<div class="cluster" id="cat-tip-row">${
            (["edit", "copy", "download", "trash"] as const).map((icon) =>
              Button({
                iconOnly: true,
                variant: "ghost",
                size: "sm",
                iconStart: Icon(icon, { size: 16 }),
                attrs: {
                  "aria-label": icon[0].toUpperCase() + icon.slice(1),
                  ...tipAttrs(icon[0].toUpperCase() + icon.slice(1)),
                },
              })
            )
          }</div>`,
        ),
        c(
          "data-tip-adopt — titles inside become the shared bubble (#cat-tip-adopt)",
          html`<div class="cluster" id="cat-tip-adopt" data-tip-adopt><span class="badge" title="Paused since 2 Dec">Paused</span><svg
            width="80" height="16" viewBox="0 0 80 16" role="img" aria-label="Clicks this week"><rect x="0" y="6" width="10" height="10"
              fill="currentColor"><title>Mon · 12</title></rect><rect x="14" y="2" width="10" height="14" fill="currentColor"><title
              >Tue · 31</title></rect><rect x="28" y="9" width="10" height="7" fill="currentColor"><title>Wed · 7</title></rect></svg></div>`,
        ),
        c(
          "tipAttrs on a large button — hover it, then move onto the bubble: it stays (#cat-tip-big)",
          Button({
            id: "cat-tip-big",
            label: "Hover me",
            variant: "outline",
            size: "lg",
            attrs: tipAttrs("Helpful context"),
          }),
        ),
        c(
          "InfoTip — hover, focus or tap the (i) (#cat-tip)",
          html`<span class="cluster">Invoices${
            InfoTip({ id: "cat-tip", ariaLabel: "About invoices", content: "Helpful context" })
          }</span>`,
        ),
        c(
          "side top / bottom / start / end — flips when there is no room (#cat-tip-side-top…)",
          row(
            ...tooltipSides.map((side) =>
              InfoTip({
                id: `cat-tip-side-${side}`,
                side,
                ariaLabel: `Shown on the ${side}`,
                content: `Shown on the ${side}`,
              })
            ),
          ),
        ),
        c(
          "long content wraps; a help icon; delay 0 (#cat-tip-long)",
          html`<span class="cluster">Why is this disabled?${
            InfoTip({
              id: "cat-tip-long",
              icon: "help",
              ariaLabel: "Why is this disabled?",
              content:
                "Invoices that have been sent cannot be deleted; void them instead, and the client gets a credit note.",
            })
          }</span>`,
        ),
        c(
          "at the viewport edge — shifted back on screen (#cat-tip-edge)",
          html`
            <div class="cat-tip-edge">${InfoTip({
              id: "cat-tip-edge",
              ariaLabel: "About this",
              content: "A bubble that would run off the right edge is pulled back inside the viewport.",
            })}</div>
          `,
        ),
      ],
    },
    {
      name: "wizard",
      cases: [
        c(
          "every step status",
          Wizard({
            id: "cat-wz",
            steps: wizardStatuses.map((status) => ({ label: status, status })),
            content: lorem,
          }),
        ),
        c(
          "steps only — no content (a flow whose pages carry their own)",
          Wizard({
            id: "cat-wz-steps",
            ariaLabel: "Import steps",
            listAttrs: { class: "cat-wz-list" },
            steps: [{ label: "Upload", status: "done" }, { label: "Columns", status: "active" }, {
              label: "Results",
            }],
          }),
        ),
        c(
          'href on settled steps (links back), an error step, descriptions; at a narrow width only the current label shows, with "Step n of N" (#cat-wz-links)',
          Wizard({
            id: "cat-wz-links",
            ariaLabel: "Checkout steps",
            steps: [
              { label: "Account", status: "done", href: "#cat-wz-links", description: "Signed in" },
              { label: "Shipping address", status: "error", href: "#cat-wz-links", description: "Postcode missing" },
              { label: "Payment method", status: "active", description: "Card or invoice" },
              { label: "Review and confirm", description: "One last look" },
            ],
          }),
        ),
        c(
          "a long flow in a narrow column — labels end in an ellipsis, never widen the page (#cat-wz-narrow)",
          html`<div class="cat-narrow">${
            Wizard({
              id: "cat-wz-narrow",
              ariaLabel: "Import steps",
              steps: ["Choose the file", "Map the columns", "Resolve duplicates", "Preview", "Import"].map((
                label,
                i,
              ) => ({ label, status: i < 2 ? "done" as const : i === 2 ? "active" as const : undefined })),
            })
          }</div>`,
        ),
        c(
          'orientation: "vertical" — the steps run down the side (#cat-wz-vertical)',
          Wizard({
            id: "cat-wz-vertical",
            orientation: "vertical",
            ariaLabel: "Setup steps",
            steps: [
              { label: "Create the workspace", status: "done", href: "#cat-wz-vertical" },
              { label: "Invite your team", status: "active", description: "Up to five people on the free plan" },
              { label: "Connect a domain" },
            ],
          }),
        ),
        c(
          'orientation: "horizontal" (the default), explicit',
          Wizard({
            orientation: "horizontal",
            ariaLabel: "Two steps",
            steps: [{ label: "One", status: "active" }, { label: "Two" }],
          }),
        ),
      ],
    },
  ];
}

/** Every entry, grouped — `routes` decides where the server-driven cases point. */
export function catalogue(routes: DemoRoutes = staticRoutes, state: CatalogueState = {}): CatalogueEntry[] {
  return [...entries(routes, state), ...splitEntries.map((make) => make(routes, state))].map((e) => {
    const group = GROUP_OF[e.name];
    if (!group) throw new Error(`catalogue: components/${e.name} has no group in GROUP_OF`);
    return { ...e, group };
  });
}

/** The whole catalogue (or one group of it) as one page body. */
export function catalogueHtml(list: CatalogueEntry[] = catalogue()): Html {
  const entries = list;
  return html`
    <nav class="cat-nav" aria-label="Components">${entries.map((e) =>
      html`
        <a href="#cat-${e.name}">${e.name}</a>
      `
    )}</nav>${entries.map((e) =>
      html`
        <section class="cat-section" id="cat-${e.name}" data-catalogue="${e.name}">
          <h2 class="cat-section__title">
            ${e
              .name} <span class="text-mono text-2xs">components/${e.name}</span>
          </h2>${e.cases.map((k) =>
            html`
              <div class="cat-case" data-case="${k.label}">
                <p class="cat-case__label">${k.label}</p>
                <div class="cat-case__body">${k.html}</div>
              </div>
            `
          )}
        </section>
      `
    )}
  `;
}

/** Harness-only layout for the catalogue page — not part of the library. */
export const catalogueCss =
  `.cat-nav { display: flex; flex-wrap: wrap; gap: var(--space-2); padding: var(--space-4) 0; font-size: var(--font-size-sm); }
.cat-section { display: flex; flex-direction: column; gap: var(--space-4); padding-top: var(--space-6); }
.cat-section__title { display: flex; align-items: baseline; gap: var(--space-3); padding-bottom: var(--space-2); border-bottom: var(--border-width) solid var(--color-border); font-size: var(--font-size-xl); }
.cat-section__title .text-2xs { color: var(--color-text-subtle); font-weight: var(--font-weight-normal); }
.cat-case { display: flex; flex-direction: column; gap: var(--space-2); }
.cat-case__label { margin: 0; font-size: var(--font-size-xs); color: var(--color-text-muted); font-family: var(--font-family-mono, monospace); }
.cat-case__body { padding: var(--space-4); border: var(--border-width) dashed var(--color-border); border-radius: var(--radius-md); }
.cat-row { display: flex; flex-wrap: wrap; gap: var(--space-3); align-items: flex-start; }
@media (pointer: coarse) { .cat-row { row-gap: var(--space-4); } } /* room for the small buttons' press areas */
.cat-narrow { max-width: 320px; }
.cat-ed-capped { --editor-max-height: 14rem; }
.cat-icon-tone { display: inline-flex; align-items: center; gap: var(--space-1); }
.cat-tree-narrow { width: 14rem; }
.cat-explorer-narrow { max-width: 34rem; }
.cat-sidebar-frame { display: flex; height: 34rem; padding-inline-end: var(--space-6); }
.cat-room { padding-bottom: 9rem; }
.cat-mockup { display: block; width: 10rem; aspect-ratio: 9 / 16; border-radius: var(--radius-xl); border: 10px solid var(--color-border-strong, var(--color-border)); background: var(--color-surface); }
.cat-room--inbox { padding-bottom: 30rem; } /* an open inbox panel under its bell */
.cat-inbox-width { max-width: 32rem; }
.cat-inbox-bar > .cat-row { justify-content: flex-end; } /* the bell where a navbar keeps it */
.cat-room--lg { padding-bottom: 18rem; } /* an open list of five rows plus its notes */
.cat-unlock { --unlock-min-height: 36rem; display: flex; flex-direction: column; gap: var(--space-3); max-width: 44rem; }
.cat-unlock > .unlock { border-radius: var(--radius-md); }
.cat-unlock__note { margin: 0; }
.cat-col { flex: 1 1 16rem; min-width: 0; max-width: 420px; }
.cat-listbox { position: relative; max-width: 24rem; border: var(--border-width) solid var(--color-border); border-radius: var(--radius-md); background: var(--color-surface); overflow: hidden; }
.cat-own-icon { font-weight: var(--font-weight-semibold); }
.cat-row-muted { color: var(--color-text-muted); }
.cat-fold-row { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); padding: var(--space-2) var(--space-3); border: var(--border-width) solid var(--color-border); border-radius: var(--radius-md); background: var(--color-surface); }
.cat-dt-shadow { --data-table-shadow: var(--shadow-md); } /* a theme's table shadow */
.cat-alert-edgeless { --alert-edge-width: 0; } /* a theme dropping the alert's side edge */
.cat-band-backdrop { --section-backdrop: linear-gradient(160deg, transparent, var(--color-surface-sunken)); }
.cat-alert-before-icon { --alert-aside-indent: calc(var(--alert-icon-size) + var(--space-3)); }
.cat-alert-before-icon::before { content: ""; flex: 0 0 var(--alert-icon-size); height: var(--alert-icon-size); border-radius: var(--radius-full); background: currentColor; opacity: 0.6; }
.cat-tip-edge { display: flex; justify-content: flex-end; }
.cat-banner-scroll { max-height: 8rem; overflow-y: auto; border: var(--border-width) dashed var(--color-border); border-radius: var(--radius-md); }
.cat-banner-scroll p { padding: var(--space-3) var(--space-4); margin: 0; }
.cat-live-actions { display: flex; align-items: center; gap: var(--space-3); margin-bottom: var(--space-3); min-width: 0; }
.cat-feed-short { --live-feed-max-height: 14rem; }
.cat-more { display: flex; flex-direction: column; margin: 0; padding: 0; }
.cat-more__item { padding: var(--space-3); border-bottom: var(--border-width) solid var(--color-border-subtle); list-style: none; }
.cat-more-scroll { max-height: 10rem; overflow-y: auto; border: var(--border-width) solid var(--color-border); border-radius: var(--radius-md); }
.cat-table { width: 100%; border-collapse: collapse; }
.cat-table th, .cat-table td { padding: var(--space-2) var(--space-3); text-align: start; border-bottom: var(--border-width) solid var(--color-border-subtle); }
.cat-case .navbar:focus-within { z-index: calc(var(--z-sticky) + 1); } /* several bars on one page: the one in use, and its open menu, above the next case's */
.cat-case .navbar:has([aria-expanded="true"]) { z-index: calc(var(--z-sticky) + 1); }
.cat-swatch { background: var(--color-surface-alt); border: var(--border-width) dashed var(--color-border-strong); border-radius: var(--radius-md); padding: var(--space-2); text-align: center; font-size: var(--font-size-xs); }
/* A launcher bar for the dock effect: the bar is the caller's, the effect only magnifies. */
.cat-dock-stage { display: flex; justify-content: center; padding-top: 5rem; }
.cat-dock { display: flex; align-items: flex-end; gap: var(--space-2); margin: 0; padding: var(--space-2); list-style: none; border: var(--border-width) solid var(--color-border); border-radius: var(--radius-lg); background: var(--color-surface); box-shadow: var(--shadow-lg); }
.cat-dock__item { display: grid; place-items: center; width: var(--control-height-lg); height: var(--control-height-lg); border-radius: var(--radius-md); background: var(--color-surface-sunken); color: var(--color-text); }
.cat-dock__item:focus-visible { outline: var(--ring-width) solid var(--ring-color); outline-offset: var(--ring-offset); }
/* A case's own layout, written with tokens (the kit's utility layer is closed at ten helpers). */
.cat-filter-bar { display: flex; align-items: center; gap: var(--space-2); } /* Form({ layout: false }) laid out by its own class */
.cat-inline-form { display: inline; } /* a one-button form inside a line of text */
.cat-followup { margin-block-start: var(--space-4); } /* a line under a case's main sample */
.cat-usage-card { padding: var(--space-3); } /* the plan-usage card in a sidebar foot */
.cat-review-title { margin-block-start: var(--space-1); }
.cat-frame-fill { flex: 1 1 0; min-width: 0; } /* the component that fills a .cat-sidebar-frame */
.cat-field-picker { margin-block-start: var(--space-1); } /* an inline picker under its field label */
.cat-fx-sample { margin: 0; } /* a classed text line: the flow rhythm (typography.css) stays off */
.cat-mega-note { padding: var(--space-3); }
.cat-split-sample { margin-block-start: var(--space-2); }
.cat-plan > .badge { align-self: flex-start; }
.cat-plan { display: flex; flex-direction: column; gap: var(--space-1); padding: var(--space-4); border: var(--border-width) solid var(--color-border); border-radius: var(--radius-lg); background: var(--color-surface); }
`;
