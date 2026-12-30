# Components

A tour of every component by group, with the props you reach for first and the behaviour that comes with it. Each
component has a section on its group's page, and that heading links to the generated reference page with the complete
prop table, CSS hooks, `data-*` attributes, and a **Usage** section: one or two real call sites, each with the HTML it
renders — the markup a plain page writes. All snippets are TypeScript against `@tundralibs/rapid/ui`'s `html`; the
markup they produce is what a plain HTML page writes by hand.

Common to every component: `attrs` spreads extra attributes onto the root (a caller's `class` is merged, not dropped);
`id`s are stable and derived from what you pass (never counters), so `aria-controls`, `data-toggle` and history push
survive a swap; nothing emits an inline style. For whole pages built from these — a sign-in page, a dashboard, an
invoices table with bulk actions, an upload with progress — in both rAPId and plain HTML, see
[Recipes](./UI-Recipes.md).

---

## TL;DR

- One line per component below; the name leads to its section, with the props you reach for first and working code.
- One page per group: [Forms](./UI-Components-Forms.md), [Data](./UI-Components-Data.md), [Charts](./UI-Charts.md),
  [Structure](./UI-Components-Structure.md), [Navigation](./UI-Components-Navigation.md),
  [Actions](./UI-Components-Actions.md), [Feedback](./UI-Components-Feedback.md),
  [Marketing & media](./UI-Components-Marketing.md).
- Checking a form, in the browser and from the server: [Validation](./UI-Components-Forms.md#validation).
- Every prop, class hook, attribute and event: the [Reference](./Reference.md).

---

## Forms

- [Input](./UI-Components-Forms.md#input): Every native input type, plus prefixes and suffixes, icons, counters, masks,
  floating labels and the composite email, tel and url fields.
- [Textarea](./UI-Components-Forms.md#textarea): Multi-line text with a counter, auto-sizing and a server check.
- [NumberInput](./UI-Components-Forms.md#numberinput): A native number field with stepper buttons, bounds, a step and a
  unit.
- [Otp](./UI-Components-Forms.md#otp) (one-time code): Cells that advance as you type, spread a pasted or autofilled
  code, and can submit when full.
- [CardFields](./UI-Components-Forms.md#cardfields): Linked number, expiry, name and CVC fields that detect the brand,
  group digits and refuse bad dates.
- [FileInput](./UI-Components-Forms.md#fileinput): A one-line file field over a native input: file names, a clear
  button, an image or avatar preview.
- [Dropzone](./UI-Components-Forms.md#dropzone): File upload over a native input, with per-file progress, done and error
  rows.
- [Editor](./UI-Components-Forms.md#editor): Markdown or rich-text editing: a toolbar that toggles, a server-rendered
  preview, tables, uploads.
- [Select](./UI-Components-Forms.md#select): A searchable listbox over a native select, which keeps submitting the value
  with or without script.
- [Combobox](./UI-Components-Forms.md#combobox): Type-ahead single or multiple choice, filtered in the page or by the
  server — creatable, and as a free-text tag field (`tags`).
- [Choice](./UI-Components-Forms.md#switch-choice-segmented-slider) (checkbox & radio): Checkboxes, radios and groups of
  them, with hints, errors, an indeterminate state and select-all.
- [ChoiceCard, ChoiceCardGroup](./UI-Components-Forms.md#choicecard-choicecardgroup): Radios and checkboxes drawn as
  cards, alone or as a fieldset with columns, a hint and an error.
- [Switch](./UI-Components-Forms.md#switch-choice-segmented-slider): An on/off checkbox drawn as a switch, with a hint
  and state words.
- [Segmented](./UI-Components-Forms.md#switch-choice-segmented-slider): A radio group drawn as one control, with a thumb
  that slides to the checked option.
- [Slider](./UI-Components-Forms.md#switch-choice-segmented-slider): A native range with a painted track, ticks and a
  live value — one thumb, or two for a range.
- [Rating](./UI-Components-Forms.md#transfer-colorpicker-rating): Stars as radios — no script needed to pick, half stars
  to display.
- [Transfer](./UI-Components-Forms.md#transfer-colorpicker-rating): Move items between two lists; a native multiple
  select underneath.
- [DatePicker](./UI-Components-Forms.md#datepicker): A date or a range, typed or picked; whole ISO weeks; month and year
  navigation, presets — in the page or driven by the server.
- [MonthPicker · YearPicker](./UI-Components-Forms.md#monthpicker--yearpicker) (month & year pickers): A month, a range
  of months or a year from a grid of twelve, with full keyboard navigation.
- [TimePicker](./UI-Components-Forms.md#timepicker): Typeable hour and minute parts with a list of slots and a time zone
  chip.
- [DateTimePicker](./UI-Components-Forms.md#datetimepicker): A date picker and a time picker posting one UTC value,
  optionally shown in the browser's zone.
- [ColorPicker](./UI-Components-Forms.md#transfer-colorpicker-rating) (colour picker): A native colour input, enhanced
  with a hue/shade panel and swatches.
- [Form](./UI-Components-Forms.md#formfield-form): Server errors, client-side validation, CSRF fields, auto-submit and
  an unsaved-changes guard.
- [FormField](./UI-Components-Forms.md#formfield-form) (field layout): Label, help and error text around a control;
  field grids and action rows.
- [Repeater](./UI-Components-Forms.md#repeater): Rows of fields a person can add, remove and reorder, by the server
  without script and in the page with it.

---

## Data

- [DataTable](./UI-Components-Data.md#datatable): Dense tables with sticky headers, sorting, selection with a bulk bar,
  row actions and grouping.
- [Explorer](./UI-Components-Data.md#explorer): Folders of things — files, links, media — as a list or tiles, with a
  folder panel, search and bulk actions.
- [Pagination](./UI-Components-Data.md#pagination): Page links that fold on a phone; works as plain links or as swaps.
- [Sortable](./UI-Components-Data.md#sortable): Drag to reorder a list or the rows of a table, by pointer, touch or
  keyboard; the order posts as form fields.
- [Kanban](./UI-Components-Data.md#kanban): Columns of cards moved by drag or keyboard, each move a POST.
- [InlineEdit](./UI-Components-Data.md#inlineedit): Click-to-edit text that is a small form underneath: saves in place,
  cancels with Escape.
- [CardStack](./UI-Components-Data.md#cardstack): A deck to decide one card at a time: swipe, press Keep or Skip, or use
  the arrow keys.
- [Badge](./UI-Components-Data.md#badge-avatar-stat): Status labels, dots, counts and removable chips.
- [Avatar](./UI-Components-Data.md#badge-avatar-stat): Pictures or initials, in sizes, stacks and with a presence dot.
- [Stat](./UI-Components-Data.md#badge-avatar-stat): A metric with a trend, an icon, a note and a sparkline; can link to
  the list behind it.
- [RollingNumber](./UI-Components-Data.md#rollingnumber-liquidgauge): Digits that roll to a new value instead of
  snapping.
- [LiquidGauge](./UI-Components-Data.md#rollingnumber-liquidgauge): A meter drawn as a vessel of rolling liquid.
- [UptimeBar](./UI-Components-Data.md#uptimebar): One bar per day for a status page, incident days marked.
- [ActivityHeatmap](./UI-Components-Data.md#activityheatmap): A year of daily counts, or the hours of a week, as a grid
  of squares walked with the arrow keys.
- [DescriptionList](./UI-Components-Data.md#descriptionlist-calendar): Term/value pairs, stacked or inline, for detail
  panels.
- [Timeline](./UI-Components-Data.md#timeline-empty-skeleton-progress): Events in order, with status, tone and icons.
- [Calendar](./UI-Components-Data.md#descriptionlist-calendar): A month grid with events, for schedules and bookings.
- [Chat](./UI-Components-Data.md#chat): A message list and composer for support chat or an assistant: bubbles, statuses,
  typing, new-message jump.
- [Empty](./UI-Components-Data.md#timeline-empty-skeleton-progress): What a region says when there is nothing to show —
  or when loading it failed.
- [Skeleton](./UI-Components-Data.md#timeline-empty-skeleton-progress): Placeholders shaped like the content that is on
  its way.
- [Progress](./UI-Components-Data.md#timeline-empty-skeleton-progress): Bars and rings for work in flight, known or
  unknown in length, a meter for measurements, and a spinner.
- [LiveFeed](./UI-Components-Data.md#livefeed-presence): A list that takes new items as the server pushes them, at once
  or behind a "Show N new" button.
- [Presence](./UI-Components-Data.md#livefeed-presence): Who is here: a stack of avatars kept current by pushes, with a
  +N for the rest.
- [PullRefresh](./UI-Components-Data.md#pullrefresh) (pull to refresh): Drag a list down at its top to fetch it fresh,
  with a Refresh button for everyone else.

---

## Charts

- [Chart](./UI-Charts.md#chart): All 28 chart types ApexCharts renders, styled by the library's tokens and redrawn on a
  theme change.

---

## Structure

- [Card](./UI-Components-Structure.md#card): The basic surface: header, media, body and footer, as a link or a button.
- [CardGrid](./UI-Components-Structure.md#cardgrid): Cards that behave like rows: tick them for a bulk bar, drag them
  into a new order, right-click for their menu.
- [Grid](./UI-Components-Structure.md#grid-pageheader-toolbar): Twelve columns with spans per breakpoint and a gap
  scale.
- [Separator](./UI-Components-Structure.md#separator-ratio-figure): A horizontal or vertical rule, with an optional
  label.
- [Ratio](./UI-Components-Structure.md#separator-ratio-figure) (aspect ratio): A box that holds media at a fixed aspect
  ratio.
- [Figure](./UI-Components-Structure.md#separator-ratio-figure): An image or a chart with a caption and a credit.
- [SplitPane](./UI-Components-Structure.md#scrollarea-splitpane): Two panes with a draggable, keyboard-operable divider
  that remembers its place.
- [ScrollArea](./UI-Components-Structure.md#scrollarea-splitpane): A region that scrolls inside itself, with edge fades.
- [PageHeader](./UI-Components-Structure.md#grid-pageheader-toolbar): A page's title, subtitle, badge and actions.
- [Toolbar](./UI-Components-Structure.md#grid-pageheader-toolbar): A row of search, filters and actions above a table or
  a grid.
- [Tabs](./UI-Components-Structure.md#tabs-collapsible-wizard): Panels behind tabs — underline or pills, horizontal or
  vertical — or tabs as links.
- [Collapsible](./UI-Components-Structure.md#tabs-collapsible-wizard): Disclosure on details/summary — works without JS
  — alone or as an accordion; a deep link opens a row.
- [Wizard](./UI-Components-Structure.md#tabs-collapsible-wizard): Numbered steps with done, current and pending states.
- [Prose](./UI-Components-Structure.md#prose): Long-form typography for content you did not mark up yourself.
- [CodeBlock](./UI-Components-Structure.md#codeblock-diffview): Highlighted source with line numbers, emphasis and a
  copy button.
- [DiffView](./UI-Components-Structure.md#codeblock-diffview): Unified or side-by-side differences between two texts.

---

## Navigation

- [Navbar](./UI-Components-Navigation.md#navbar-sidebar-menu-breadcrumb): The top bar: brand, links with dropdowns and
  mega panels, actions and a phone menu.
- [Sidebar](./UI-Components-Navigation.md#navbar-sidebar-menu-breadcrumb): Side navigation with nested menus that
  collapses to an icon rail with flyouts.
- [Menubar](./UI-Components-Navigation.md#listgroup-scrollspy-backtotop-menubar): An application menu bar with keyboard
  navigation.
- [Menu](./UI-Components-Navigation.md#navbar-sidebar-menu-breadcrumb): Nested link lists that mark the current page.
- [Breadcrumb](./UI-Components-Navigation.md#navbar-sidebar-menu-breadcrumb): The trail to the current page, folding
  when it is narrow.
- [ListGroup](./UI-Components-Navigation.md#listgroup-scrollspy-backtotop-menubar): A bordered list of rows, links or
  actions.
- [Tree](./UI-Components-Navigation.md#tree): A hierarchy that expands and collapses, with keyboard support.
- [ThemeToggle, ThemeChoice](./UI-Components-Navigation.md#themetoggle-themechoice): The dark-mode switch: a moon or a
  sun, or System, Light and Dark.
- [Command](./UI-Components-Navigation.md#command): Search-to-act: a ⌘K palette, local or server-filtered.
- [ShortcutsDialog, ShortcutKeys](./UI-Components-Navigation.md#shortcutsdialog-shortcutkeys) (keyboard shortcuts):
  Press ? for every shortcut the page declares; declared keys can press their element.
- [ScrollSpy](./UI-Components-Navigation.md#listgroup-scrollspy-backtotop-menubar): Highlights the link for the section
  being read.
- [BackToTop](./UI-Components-Navigation.md#listgroup-scrollspy-backtotop-menubar): A button that appears after a scroll
  and returns to the top.
- [LoadMore](./UI-Components-Navigation.md#loadmore): A link to the next page that loads it in place, on a click or as
  the reader scrolls.

---

## Actions

- [Button](./UI-Components-Actions.md#button): Every variant and size, icons, loading, button groups and a copy button.
- [Toggle, ToggleGroup](./UI-Components-Actions.md#toggle-togglegroup-fab-contextmenu): Pressed/unpressed buttons, alone
  or in a group.
- [LikeButton](./UI-Components-Actions.md#likebutton): A toggle that fills — with liquid, a pop or confetti.
- [ActionStrip](./UI-Components-Actions.md#actionstrip): A row's or a card's actions as icons, one shared sheet on a
  phone.
- [Resend](./UI-Components-Actions.md#resend): A send-again control that rests, counting down, before it works again.
- [Fab](./UI-Components-Actions.md#toggle-togglegroup-fab-contextmenu) (floating action button): The page's main action,
  pinned to a corner.
- [Effects](./UI-Components-Actions.md#effects): Ripple, magnetic pull, tilt, spotlight, confetti, a gliding focus ring
  and morphs, as data attributes.
- [Dropdown](./UI-Components-Actions.md#dropdown-popover-infotip-tipattrs): A button that opens a searchable menu or a
  panel.
- [ContextMenu](./UI-Components-Actions.md#toggle-togglegroup-fab-contextmenu): A right-click, long-press or Shift+F10
  menu placed at the pointer.
- [Popover](./UI-Components-Actions.md#dropdown-popover-infotip-tipattrs): A panel anchored to a trigger, which flips to
  stay on screen.
- [InfoTip, tipAttrs](./UI-Components-Actions.md#dropdown-popover-infotip-tipattrs) (tooltip): A short label on hover
  and focus, on any side.

---

## Feedback

- [Alert](./UI-Components-Feedback.md#alert-toast-modal): Inline messages in five tones, with actions and per-field
  errors.
- [Toast](./UI-Components-Feedback.md#alert-toast-modal): Transient messages, from the page or from the server, in six
  positions.
- [Banner](./UI-Components-Feedback.md#sheet-banner): A page-wide notice at the top, dismissible.
- [ConsentBanner](./UI-Components-Feedback.md#consentbanner): Asks before analytics load, remembers the answer and
  clears cookies on refusal.
- [NotificationBell](./UI-Components-Feedback.md#notificationbell-statusisland): An unread count that rings and rolls
  when it grows.
- [Inbox](./UI-Components-Feedback.md#inbox): Notifications under a bell: unread tabs, mark read, live arrivals.
- [StatusIsland](./UI-Components-Feedback.md#notificationbell-statusisland): A floating pill that morphs between busy,
  done and failed.
- [StatusMark](./UI-Components-Feedback.md#statusmark): A tick, a cross or a warning that draws itself in strokes.
- [Modal](./UI-Components-Feedback.md#alert-toast-modal): Native dialogs, plus a confirmation step for any button.
- [Sheet](./UI-Components-Feedback.md#sheet-banner): A dialog that slides in from an edge.
- [Tour](./UI-Components-Feedback.md#tour): A guided walk through the page, one spotlighted element at a time.
- [UnlockSequence](./UI-Components-Feedback.md#unlocksequence-lockscreen): Doors, vanish, disintegrate or fold around a
  sign-in form's post and reply.
- [LockScreen](./UI-Components-Feedback.md#unlocksequence-lockscreen): Covers the app in place after a quiet spell until
  the person unlocks.
- [LiveStatus](./UI-Components-Feedback.md#livestatus-loadingbar): Says when the realtime connection is lost and when it
  is back, from rAPId's live events.
- [LoadingBar](./UI-Components-Feedback.md#livestatus-loadingbar): A thin bar across the top of the page while rAPId
  swaps are in flight.
- [StreamingText](./UI-Components-Feedback.md#streamingtext): A reply that arrives a few words at a time, fed by live
  pushes.

---

## Marketing & media

- [Hero](./UI-Components-Marketing.md#hero-featuregrid-pricingtable): The opening section of a landing page.
- [Section](./UI-Components-Marketing.md#section): One band of a page: a titled header over its content, with the
  spacing, container and ground.
- [FeatureGrid](./UI-Components-Marketing.md#hero-featuregrid-pricingtable): Features in a grid, with icons and links.
- [PricingTable](./UI-Components-Marketing.md#hero-featuregrid-pricingtable): Plans side by side, with a highlighted
  one.
- [CompareTable](./UI-Components-Marketing.md#comparetable-logocloud): Plans against features, with a recommended column
  and a plan switcher on phones.
- [LogoCloud](./UI-Components-Marketing.md#comparetable-logocloud): Trusted-by logos as a grid or a CSS marquee, muted
  until hovered.
- [Testimonial](./UI-Components-Marketing.md#testimonial-sitefooter): A quote with its author.
- [SiteFooter](./UI-Components-Marketing.md#testimonial-sitefooter): Columns of links, a newsletter form and the legal
  line.
- [Carousel](./UI-Components-Marketing.md#carousel-lightbox): Scroll-snap slides with buttons and dots on top.
- [Lightbox](./UI-Components-Marketing.md#carousel-lightbox): Images that open full screen, with next and previous.
- [BeforeAfter](./UI-Components-Marketing.md#beforeafter): Two pictures and a divider to drag between them, on a native
  range.
- [Reveal, RevealGroup, Parallax, LazySection](./UI-Components-Marketing.md#reveal-revealgroup-parallax-lazysection)
  (scroll effects): Reveal on scroll, parallax, a progress bar, counters and scroll-driven steps — inert under reduced
  motion.
