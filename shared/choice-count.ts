import type { Attrs } from "./attrs.ts";
import { fillLabel, labelAttrs } from "./labels.ts";

/** The props and words a group of checkboxes counts by. */
type ChoiceCount = {
  min?: number;
  minMessage?: string;
  max?: number;
  maxMessage?: string;
};

/**
 * What a group of checkboxes carries for "at least `min`" and "at most
 * `max`" ticked (choice.js keeps the rule, form.js words it): nothing
 * without either.
 */
export function choiceCountAttrs(
  props: ChoiceCount,
  labels: { min: string; minOne: string; max: string },
): Attrs {
  const { min = 0, max = 0 } = props;
  if (min < 1 && max < 1) return {};
  return {
    "data-choice-min": min < 1 ? undefined : String(min),
    "data-choice-max": max < 1 ? undefined : String(max),
    // form.js: moving between the boxes is not leaving the field.
    "data-validate-group": "",
    ...labelAttrs({
      min: min < 1 ? undefined : fillLabel(props.minMessage ?? (min === 1 ? labels.minOne : labels.min), { n: min }),
      max: max < 1 ? undefined : fillLabel(props.maxMessage ?? labels.max, { n: max }),
    }),
  };
}
