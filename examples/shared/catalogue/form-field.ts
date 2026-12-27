/**
 * Every control that can sit in a FormField, each in one, with the field's
 * props spread on it: the page the "field contract" checks in
 * `test-catalogue.ts` read (ids `cat-ff-all-<control>`).
 */
import type { Html } from "@tundralibs/rapid/ui";
import { ChoiceCard, ChoiceCardGroup } from "../../../components/choice-card/choice-card.ts";
import { Checkbox } from "../../../components/choice/choice.ts";
import { ColorPicker } from "../../../components/color-picker/color-picker.ts";
import { Combobox } from "../../../components/combobox/combobox.ts";
import { DatePicker } from "../../../components/datepicker/datepicker.ts";
import { DateTimePicker } from "../../../components/datetimepicker/datetimepicker.ts";
import { Dropzone } from "../../../components/dropzone/dropzone.ts";
import { Editor } from "../../../components/editor/editor.ts";
import { FileInput } from "../../../components/file-input/file-input.ts";
import { type FieldA11y, FormField } from "../../../components/form-field/form-field.ts";
import { InlineEdit } from "../../../components/inline-edit/inline-edit.ts";
import { Input } from "../../../components/input/input.ts";
import { MonthPicker } from "../../../components/monthpicker/monthpicker.ts";
import { NumberInput } from "../../../components/number-input/number-input.ts";
import { Otp } from "../../../components/otp/otp.ts";
import { Rating } from "../../../components/rating/rating.ts";
import { Segmented } from "../../../components/segmented/segmented.ts";
import { Select } from "../../../components/select/select.ts";
import { Slider } from "../../../components/slider/slider.ts";
import { Switch } from "../../../components/switch/switch.ts";
import { Textarea } from "../../../components/textarea/textarea.ts";
import { TimePicker } from "../../../components/timepicker/timepicker.ts";
import { ToggleGroup } from "../../../components/toggle/toggle.ts";
import { Transfer } from "../../../components/transfer/transfer.ts";

const today = "2026-12-02";
const options = [{ value: "day", label: "Day" }, { value: "week", label: "Week" }];

/** Control (the end of its id) → the field's label and the control. */
const controls: Record<string, [label: string, control: (a: FieldA11y & { name: string }) => Html]> = {
  input: ["Full name", Input],
  password: ["Passphrase", (a) => Input({ ...a, type: "password" })],
  email: ["Work email", (a) => Input({ ...a, type: "email", domains: ["acme.com", "acme.io"] })],
  textarea: ["Notes", Textarea],
  number: ["Quantity", NumberInput],
  file: ["Contract", FileInput],
  select: ["Region", (a) => Select({ ...a, options })],
  combobox: ["Reviewer", (a) => Combobox({ ...a, options })],
  slider: ["Volume", (a) => Slider({ ...a, showValue: true })],
  range: ["Price", (a) => Slider({ ...a, range: true, showValue: true })],
  date: ["Starts on", (a) => DatePicker({ ...a, today })],
  month: ["Billing month", (a) => MonthPicker({ ...a, today })],
  time: ["Reminder", TimePicker],
  datetime: ["Publish", (a) => DateTimePicker({ ...a, today })],
  color: ["Brand colour", ColorPicker],
  segmented: ["Period", (a) => Segmented({ ...a, options })],
  rating: ["Your stay", Rating],
  toggle: ["Text style", ({ required: _, name: _n, ...a }) => ToggleGroup({ ...a, items: options })],
  otp: ["Login code", (a) => Otp({ ...a, length: 4 })],
  switch: ["Alerts", (a) => Switch({ ...a, label: "Email me" })],
  checkbox: ["Terms", (a) => Checkbox({ ...a, label: "I agree" })],
  card: ["Support", (a) => ChoiceCard({ ...a, type: "checkbox", label: "Priority", description: "Under an hour." })],
  cards: ["Plan", (a) => ChoiceCardGroup({ ...a, type: "radio", columns: "2", items: options })],
  inline: ["Nickname", (a) => InlineEdit({ ...a, value: "Ada", form: false })],
  dropzone: ["Attachments", Dropzone],
  transfer: ["Members", (a) => Transfer({ ...a, options })],
  editor: ["Summary", (a) => Editor({ ...a, toolbar: "minimal", rows: 3 })],
  html: ["Biography", (a) => Editor({ ...a, mode: "html", toolbar: "minimal", rows: 3 })],
};

/** One FormField per control, half a row each from 768px (the tall ones take the row). */
export const fieldControls = (): Html[] =>
  Object.entries(controls).map(([key, [label, control]]) =>
    FormField({
      id: `cat-ff-all-${key}`,
      label,
      help: "Any value.",
      span: /^(cards|dropzone|transfer|editor|html)$/.test(key) ? 12 : 6,
      control: (a) => control({ ...a, name: `all_${key}` }),
    })
  );
