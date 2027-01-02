/// <reference lib="dom" />
/**
 * The registry: every named block, in the order its issues are printed. `CATALOGUE_BLOCK=<name>` runs one alone. A block
 * takes the group whose turn it is, skips the pages that are not in it, and opens its own tabs. A new one is exported
 * from the file that fits what it checks and named here; test-templates.ts fails when it is not.
 */
import { actionCollapseRound4, downstreamAsks, staticDemoResults, uiReviewActions } from "./actions.ts";
import { asksCompare } from "./asks-compare.ts";
import { asksControls } from "./asks-controls.ts";
import { asks038, auditAsks, designAsks, downstreamDesignFixes, issueAsks, playbookAsks } from "./asks.ts";
import { asksEditor } from "./asks-editor.ts";
import { asksTables } from "./asks-tables.ts";
import { asksExplorer } from "./asks-explorer.ts";
import { asksForms } from "./asks-forms.ts";
import { asksHeatmap } from "./asks-heatmap.ts";
import { asksPages } from "./asks-pages.ts";
import { cardMocks, editingBatch, kanbanRound4, review3C } from "./collections.ts";
import {
  dataGridMocks,
  decidedData,
  detailWidthAfterShrink,
  explorerChecks,
  refactorSelection,
  tableFeatures,
  uiReviewData,
} from "./data.ts";
import { displayRound4, realtimeKit, review3D, round4Gaps, round5Display } from "./display.ts";
import { decidedEditor, editorMocksA, editorMocksB } from "./editor.ts";
import { formsBatch, otpStates, rangeAndProgress, review3Fields, uiReviewFields } from "./fields.ts";
import { confirmedFixes } from "./fixes.ts";
import { decidedFields, decidedFollowUps, labelsAndTemplates, review3A, review3J, round5Forms } from "./forms.ts";
import { decidedReview, review3Shared, reviewFixes, sectionFiveFixes } from "./kit-wide.ts";
import { pricingMocks, review3G, sectionCompareLogoChat, uiReviewMarketing } from "./marketing.ts";
import { effectPartials, effectsRound4, gesturesRound4, motionEffects, motionRound3 } from "./motion.ts";
import { decidedNames, decidedTyped, review3Renames } from "./names.ts";
import { navSidebarRound4, navTabs, refactorFlyout, round5Nav, uiReviewNavigation } from "./navigation.ts";
import { decidedOpenPanels } from "./open-panels.ts";
import { optionsFrames } from "./options-frames.ts";
import { optionsForms } from "./options-forms.ts";
import { optionsTables } from "./options-tables.ts";
import { decidedOverlays, inboxRound4, review3F, round5Auth, uiReviewFeedback } from "./overlays.ts";
import { optionsPhone } from "./options-phone.ts";
import { decidedDateField, pickerAsks, refactorPickers, uiReviewPickers } from "./pickers.ts";
import { decidedClosedField, inputGroupLists, review3B, selectRefill, tokenFields } from "./selects.ts";
import { decidedApp, decidedNav, decidedSite, review3Docs, review3E, uiReviewStructure } from "./structure.ts";
import {
  cssRound,
  decidedHover,
  decidedTouch,
  perfFixes,
  printLayer,
  review3Css,
  review3S,
  rtlFixes,
} from "./styles.ts";

const R3_BLOCKS: Record<string, (group: string) => Promise<void>> = {
  review3Renames,
  review3Fields,
  review3Shared,
  review3Css,
  review3A,
  review3B,
  review3C,
  review3D,
  review3E,
  review3F,
  review3G,
  review3Docs,
  review3J,
  review3S,
  decidedNames,
  decidedTyped,
  decidedSite,
  decidedApp,
  decidedFields,
  decidedData,
  decidedEditor,
  decidedOverlays,
  decidedNav,
  decidedTouch,
  decidedClosedField,
  decidedDateField,
  decidedFollowUps,
  decidedHover,
  decidedOpenPanels,
  decidedReview,
  refactorSelection,
  refactorFlyout,
  refactorPickers,
  optionsPhone,
};
/** The older blocks, by name: each takes the group and skips the pages that are not in it. */
const OLDER_BLOCKS: Record<string, (group: string) => Promise<void>> = {
  downstreamDesignFixes,
  designAsks,
  playbookAsks,
  auditAsks,
  pickerAsks,
  navTabs,
  reviewFixes,
  issueAsks,
  explorerChecks,
  detailWidthAfterShrink,
  perfFixes,
  formsBatch,
  editingBatch,
  rangeAndProgress,
  tokenFields,
  sectionCompareLogoChat,
  realtimeKit,
  tableFeatures,
  labelsAndTemplates,
  rtlFixes,
  printLayer,
  sectionFiveFixes,
  motionEffects,
  editorMocksA,
  downstreamAsks,
  asks038,
  inputGroupLists,
  selectRefill,
  navSidebarRound4,
  motionRound3,
  otpStates,
  staticDemoResults,
  pricingMocks,
  cardMocks,
  editorMocksB,
  dataGridMocks,
  effectPartials,
  kanbanRound4,
  inboxRound4,
  gesturesRound4,
  effectsRound4,
  displayRound4,
  actionCollapseRound4,
  round4Gaps,
  uiReviewActions,
  uiReviewFeedback,
  uiReviewFields,
  uiReviewNavigation,
  uiReviewData,
  uiReviewStructure,
  uiReviewMarketing,
  uiReviewPickers,
  cssRound,
  round5Nav,
  round5Forms,
  round5Auth,
  round5Display,
  confirmedFixes,
  optionsFrames,
  optionsForms,
  asksControls,
  asksEditor,
  asksForms,
  optionsTables,
  asksTables,
  asksExplorer,
  asksHeatmap,
  asksCompare,
  asksPages,
};
/** Every named block, in the order the issues are printed. */
export const BLOCKS: Record<string, (group: string) => Promise<void>> = { ...OLDER_BLOCKS, ...R3_BLOCKS };
/** Named blocks that cannot run beside others, each with its reason: they run in a row after the rest. */
export const SOLO: Record<string, string> = {};
/** The longest blocks (`TEST_TIMINGS=1`) start first, so that no lane ends a group alone with one of them. */
export const LONGEST = [
  "review3A",
  "review3B",
  "review3F",
  "decidedData",
  "review3Css",
  "downstreamDesignFixes",
  "round5Nav",
  "navSidebarRound4",
  "review3E",
  "decidedTouch",
  "gesturesRound4",
  "uiReviewStructure",
  "uiReviewMarketing",
  "sectionCompareLogoChat",
  "round5Auth",
  "decidedReview",
];
