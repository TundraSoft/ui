import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { Icon } from "../../shared/icons.ts";
import { fillLabel, labelAttrs, resolveLabels } from "../../shared/labels.ts";
import { nameAttrs } from "../form-field/form-field.ts";

export type FileInputSize = "sm" | "md" | "lg";

/**
 * `image` shows the picked picture as a thumbnail beside the field;
 * `avatar` is a round picture with Change and Remove.
 */
export type FileInputPreview = "image" | "avatar";

/** Every built-in piece of text. `{n}`, `{name}`, `{max}` and `{size}` are filled in by the script. */
export type FileInputLabels = {
  /** The button while nothing is chosen. @default "Choose file" */
  choose: string;
  /** The button once there is a file. @default "Change" */
  change: string;
  /** The clear button (its accessible name; the visible text of an avatar's). @default "Remove" */
  remove: string;
  /** Beside the button while nothing is chosen (file-input.js writes it back after a clear). @default "No file chosen" */
  empty: string;
  /** Beside the button for several files (file-input.js): `{n}` is their number. @default "{n} files" */
  files: string;
  /** No-script only: the checkbox that removes the existing file. `{name}` is its name. @default "Remove {name}" */
  removeCurrent: string;
  /** Validation: nothing chosen in a required field. Empty: the browser's own wording. @default "" */
  required: string;
  /** Validation: a file over `maxSize`. `{name}`, `{size}`, `{max}`. @default "{name} is larger than {max}." */
  tooLarge: string;
  /** Validation: a file `accept` does not list. `{name}`. @default "{name} is not an accepted file type." */
  wrongType: string;
  /** A size under 1 KB, as `{size}` and `{max}` word it (file-input.js); `{n}` is the number. @default "{n} B" */
  sizeBytes: string;
  /** A size under 1 MB. @default "{n} KB" */
  sizeKb: string;
  /** A larger size, one decimal at most. @default "{n} MB" */
  sizeMb: string;
};

/** English defaults of {@link FileInputLabels}. */
export const FILE_INPUT_LABELS: FileInputLabels = {
  choose: "Choose file",
  change: "Change",
  remove: "Remove",
  empty: "No file chosen",
  files: "{n} files",
  removeCurrent: "Remove {name}",
  required: "",
  tooLarge: "{name} is larger than {max}.",
  wrongType: "{name} is not an accepted file type.",
  sizeBytes: "{n} B",
  sizeKb: "{n} KB",
  sizeMb: "{n} MB",
};

export type FileInputProps = {
  /** The `<input type="file">`'s id (a `<label for>` reaches it); the root is `<id>-field`. */
  id: string;
  /** The field name the file posts under; the remove flag is `<name>-remove`. */
  name: string;
  /** Accepted types, as the native attribute: `"image/*"`, `".pdf,.docx"`. Also checked after a pick. */
  accept?: string;
  /** Several files; the face then shows their number. */
  multiple?: boolean;
  /** Open the camera on a phone: `"user"` (front) or `"environment"` (back). */
  capture?: "user" | "environment";
  /** Disables the input, the clear button and the remove box; nothing is posted. */
  disabled?: boolean;
  /** A file must be chosen, unless `value` says the server already holds one. */
  required?: boolean;
  /** Shown when `required` fails. @default `labels.required`, else the browser's text */
  requiredMessage?: string;
  /** Reported invalid by the server: a danger frame and `aria-invalid`. */
  invalid?: boolean;
  /** The field's height, `--control-height-<size>`. @default "md" */
  size?: FileInputSize;
  /**
   * Show the picked image: `image` whole, on `--file-input-preview-ground`
   * (a mid tone by default, so dark and light logos both show), `avatar`
   * cut to fill its disc. The picture is an object URL (revoked when it
   * is replaced or cleared), so a Content-Security-Policy must allow
   * `img-src blob:`.
   */
  preview?: FileInputPreview;
  /**
   * The file the server already holds. Display only: a file input can
   * never be pre-filled, so nothing is posted for it. `url` is its picture
   * for a preview. With a value the field also carries the
   * `<name>-remove` flag: Remove sets it to `1`, and the server deletes
   * the stored file when it arrives with no new upload. Come from your own
   * store, never from the submitted values.
   */
  value?: { name: string; url?: string };
  /** The largest file accepted, in bytes. Checked in the page after a pick; the server checks again. */
  maxSize?: number;
  /** The accessible name when nothing visible names the field; wins over `labelledBy`. */
  ariaLabel?: string;
  /** Id of the visible label that names the field (a FormField passes it) → `aria-labelledby`. */
  labelledBy?: string;
  /** Ids for the input's `aria-describedby` (a FormField's hint or error). */
  describedBy?: string;
  /** Built-in text, the validation messages included; any subset replaced (see {@link FileInputLabels}). */
  labels?: Partial<FileInputLabels>;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/**
 * A one-line file field. The native `<input type="file">` is the control:
 * it lies, invisible, over a button-like face showing the chosen file's
 * name ("3 files" for several), so a click, a key press or a drop reaches
 * the real input and the form submits it as usual. file-input.js keeps the
 * name, the clear button and the preview current, and turns a file over
 * `maxSize` or outside `accept` into a custom validity that `form.js`
 * reports. Without the script it is the plain native control, plus a
 * "Remove" checkbox when there is an existing file. The large drop area is
 * `Dropzone`.
 */
export function FileInput(props: FileInputProps): Html {
  const labels = resolveLabels(FILE_INPUT_LABELS, props.labels);
  const size = props.size ?? "md";
  const avatar = props.preview === "avatar";
  const stored = props.value;
  const input: Attrs = {
    id: props.id,
    name: props.name,
    accept: props.accept,
    multiple: props.multiple ? "" : undefined,
    capture: props.capture,
    disabled: props.disabled ? "" : undefined,
    // A stored file already answers "required"; the script asks again once it is removed.
    required: props.required && !stored ? "" : undefined,
    "data-file-required": props.required && stored ? "" : undefined,
    ...nameAttrs(props),
    "aria-describedby": props.describedBy,
    "aria-invalid": props.invalid ? "true" : undefined,
    "data-max-size": props.maxSize === undefined ? undefined : String(props.maxSize),
    "data-msg-required": props.requiredMessage ?? (labels.required || undefined),
    "data-msg-max-size": labels.tooLarge,
    "data-msg-accept": labels.wrongType,
  };
  const root: Attrs = mergeAttrs(props.attrs, {
    id: `${props.id}-field`,
    "data-file-input": "",
    "data-filled": stored ? "" : undefined,
    "data-file-stored": stored?.name,
    ...labelAttrs({
      empty: labels.empty,
      files: labels.files,
      // How the too-large message words a size: only a field with a limit says one.
      sizeBytes: props.maxSize === undefined ? undefined : labels.sizeBytes,
      sizeKb: props.maxSize === undefined ? undefined : labels.sizeKb,
      sizeMb: props.maxSize === undefined ? undefined : labels.sizeMb,
    }),
  });
  const glyph = Icon(avatar ? "user" : "image", { size: avatar ? 24 : 18 });
  const image = stored?.url ? html`<img class="file-input__image" src="${stored.url}" alt="">` : "";
  const picture = props.preview
    ? html`<span class="file-input__preview" data-file-preview="${stored?.url ?? ""}">${image}<span
      class="file-input__placeholder" aria-hidden="true">${glyph}</span></span>`
    : "";
  const choose = html`<span class="file-input__choose">${labels.choose}</span>`;
  const change = html`<span class="file-input__change">${labels.change}</span>`;
  const upload = avatar ? "" : Icon("upload", { size: 15 });
  const name = avatar ? "" : html`<span class="file-input__name" data-file-name>${stored?.name ?? labels.empty}</span>`;
  const face = html`<span class="file-input__face js-only" aria-hidden="true"><span
    class="file-input__button">${upload}${choose}${change}</span>${name}</span>`;
  const state = renderAttrs({ hidden: stored ? undefined : "", disabled: props.disabled ? "" : undefined });
  const clear = avatar
    ? html`
      <button type="button" class="file-input__clear file-input__clear--text js-only"
        data-file-clear${state}>${labels.remove}</button>
    `
    : html`
      <button type="button" class="file-input__clear js-only" data-file-clear aria-label="${labels.remove}"
        ${state}>${Icon("x", { size: 15 })}</button>
    `;
  const off = renderAttrs({ disabled: props.disabled ? "" : undefined });
  const flagText = stored ? fillLabel(labels.removeCurrent, { name: stored.name }) : "";
  const flag = stored
    ? html`<label class="file-input__flag"><input type="checkbox" name="${props.name}-remove" value="1"
      data-file-remove data-validate-skip${off}><span>${flagText}</span></label>`
    : "";

  return html`<div${
    classAttrs(
      "file-input",
      root,
      size !== "md" && `file-input--${size}`,
      props.preview && `file-input--${props.preview}`,
    )
  }>${picture}<input type="file"${classAttrs("file-input__input", input)}>${face}${clear}${flag}</div>`;
}
