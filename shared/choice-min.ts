import type { Attrs } from "./attrs.ts";
import { fillLabel, labelAttrs } from "./labels.ts";

/**
 * What a group of checkboxes carries for "at least `min` ticked"
 * (choice.js keeps the rule, form.js words it): nothing without a `min`.
 */
export function choiceMinAttrs(min: number | undefined, message: string): Attrs {
  if (!min || min < 1) return {};
  return {
    "data-choice-min": String(min),
    // form.js: moving between the boxes is not leaving the field.
    "data-validate-group": "",
    ...labelAttrs({ min: fillLabel(message, { n: min }) }),
  };
}
