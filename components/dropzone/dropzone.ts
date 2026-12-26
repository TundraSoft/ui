import { type Html, html } from "@tundralibs/rapid/ui";
import { renderAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { Icon } from "../../shared/icons.ts";
import { fillLabel, labelAttrs, resolveLabels } from "../../shared/labels.ts";
import { nameAttrs } from "../form-field/form-field.ts";
import { type Attrs, classAttrs, mergeAttrs } from "../../shared/attrs.ts";

export type DropzoneFile = {
  /** The file's name, shown in the row and in the name of its Remove button. */
  name: string;
  /** Short type tag shown in the row chip, e.g. "pdf". */
  kind?: string;
  /** The file's size as shown beside its name, already formatted (`"1.2 MB"`). */
  size?: string;
  /** 0–100. Omit for a finished upload. */
  progress?: number;
  /** Why the upload failed: shown in the row, which takes the danger style. */
  error?: string;
  /**
   * POST endpoint that removes the upload and answers with the re-rendered
   * `Dropzone` (it is swapped `outer` into `#<id>`). Removal is a state
   * change, so it is a POST, never a GET link — and never a form of its
   * own, because a Dropzone sits inside the upload form and HTML has no
   * nested forms. The control is a submit button: with rAPId's runtime its
   * `data-action` makes the POST swap; without it (or without JS) its
   * `formaction` posts the surrounding form's fields there instead
   * (urlencoded, so no file is uploaded, and unvalidated), which is how the
   * form's CSRF field reaches the route. FileInput differs on purpose: it
   * holds one stored file that the next save replaces, so its removal is a
   * `<name>-remove` field of that save; a Dropzone's rows are uploads
   * already on the server, each removed on its own, at once.
   */
  removeHref?: string;
};

/** The words a `Dropzone` prints of its own. */
export type DropzoneLabels = {
  /** The area's prompt when `label` gives none; `{browse}` is where the underlined word goes. @default "Drop files, or {browse}" */
  prompt: string;
  /** The underlined word in the prompt. @default "browse" */
  browse: string;
  /** Accessible name of a row's Remove button, a picked file's too (dropzone.js); `{name}` is the file's name. @default "Remove {name}" */
  remove: string;
  /** Accessible name of a server-rendered row's progress bar. @default "Upload progress" */
  progress: string;
  /** Accessible name of the bar of a file being uploaded (dropzone.js); `{name}` is the file's name. @default "Uploading {name}" */
  uploading: string;
  /** Shown on a row whose upload failed (dropzone.js). @default "Upload failed" */
  failed: string;
  /** The size of a picked file under 1 KB (dropzone.js); `{n}` is the number. @default "{n} B" */
  sizeBytes: string;
  /** The size of a picked file under 1 MB. @default "{n} KB" */
  sizeKb: string;
  /** The size of a larger picked file, one decimal. @default "{n} MB" */
  sizeMb: string;
  /** Validation: a file over `maxSize`. `{name}`, `{size}`, `{max}`. @default "{name} is larger than {max}." */
  tooLarge: string;
  /** Validation: a file `accept` does not list (a drop gets past the picker's filter). `{name}`. @default "{name} is not an accepted file type." */
  wrongType: string;
  /** Validation: more files than `maxFiles`. `{max}`. @default "Too many files. The limit is {max}." */
  tooMany: string;
};

/** English defaults of {@link DropzoneLabels}. */
export const DROPZONE_LABELS: DropzoneLabels = {
  prompt: "Drop files, or {browse}",
  browse: "browse",
  remove: "Remove {name}",
  progress: "Upload progress",
  uploading: "Uploading {name}",
  failed: "Upload failed",
  sizeBytes: "{n} B",
  sizeKb: "{n} KB",
  sizeMb: "{n} MB",
  tooLarge: "{name} is larger than {max}.",
  wrongType: "{name} is not an accepted file type.",
  tooMany: "Too many files. The limit is {max}.",
};

export type DropzoneProps = {
  /** The root's id; the file input is `<id>-input`, and a `removeHref` reply is swapped into it. */
  id: string;
  /** The field name the chosen files are posted under. */
  name: string;
  /**
   * The native `accept` list. The picker filters by it, a drop does not:
   * dropzone.js checks every dropped or picked file against it and refuses
   * the rest with `labels.wrongType` (a custom validity the validator and a
   * plain form both report). The server checks again.
   */
  accept?: string;
  /** Lets the field take, and post, more than one file; `maxFiles` then limits how many. */
  multiple?: boolean;
  /** The largest file accepted, in bytes (`labels.tooLarge`). Checked in the page; the server checks again. */
  maxSize?: number;
  /** With `multiple`: the most files at once (`labels.tooMany`). */
  maxFiles?: number;
  /** A file must be chosen. The validator reports on the area (`requiredMessage`, else the browser's words). */
  required?: boolean;
  /** The message for an empty `required` dropzone. */
  requiredMessage?: string;
  /** Disables the file input and the rows' Remove buttons, so no file can be chosen, posted or removed. */
  disabled?: boolean;
  /** The danger frame (a server error shown elsewhere, or `FormField({ error })` around it). */
  invalid?: boolean;
  /** Ids for the file input's `aria-describedby` (a FormField's help or error), after the hint. */
  describedBy?: string;
  /** Accessible name of the file input, instead of the prompt; wins over `labelledBy`. */
  ariaLabel?: string;
  /** Id of the visible label that names it (a FormField passes it): the input is that label, then the prompt. */
  labelledBy?: string;
  /** The area's prompt. @default `labels.prompt` with `labels.browse` underlined */
  label?: Html | string;
  /** A line under the prompt, part of the input's description. */
  hint?: string;
  /** Attributes on the root (`class` merges). */
  attrs?: Attrs;
  /** Built-in text, any subset replaced (see {@link DropzoneLabels}). */
  labels?: Partial<DropzoneLabels>;
  /**
   * Server-rendered upload records. A file input is never echoed back
   * into re-rendered markup (keptValues() strips it), so this list must
   * come from your own store, not the submitted form values.
   */
  files?: DropzoneFile[];
};

/**
 * One upload row. `pending` is the row dropzone.js clones from the
 * dropzone's `<template>` for a picked file and fills in: Remove while the
 * file waits in the input, a bar without a value (indeterminate) once it
 * is on its way up.
 */
function fileRow(file: DropzoneFile, rootId: string, l: DropzoneLabels, disabled = false, pending = false): Html {
  const done = !pending && !file.error && file.progress === undefined;
  const removeLabel = fillLabel(l.remove, { name: file.name });
  const remove = file.removeHref
    ? html`
      <button type="submit" class="dropzone__remove" aria-label="${removeLabel}" ${renderAttrs({
        "data-action": file.removeHref,
        "data-method": "post",
        "data-target": `#${rootId}`,
        "data-swap": "outer",
        formaction: file.removeHref,
        formmethod: "post",
        formenctype: "application/x-www-form-urlencoded",
        formnovalidate: "",
        disabled: disabled ? "" : undefined,
      })}>${Icon("x", { size: 15 })}</button>
    `
    : html`
      <button type="button" class="dropzone__remove" aria-label="${removeLabel}"
        data-dropzone-remove${renderAttrs({ disabled: disabled ? "" : undefined })}>${Icon("x", { size: 15 })}</button>
    `;

  return html`
    <div
      class="${cx(
        "dropzone__file",
        pending && "dropzone__file--pending",
        file.error && "dropzone__file--error",
        done && "dropzone__file--done",
      )}"><span class="dropzone__file-icon">${file.error
        ? Icon("x", { size: 15 })
        : done
        ? Icon("check", { size: 15 })
        : (file.kind ??
          "")}</span><span class="dropzone__file-body"><span class="dropzone__file-row"><span class="dropzone__file-name">${file
        .name}</span>${file.size || pending
        ? html`<span class="dropzone__file-size">${file.size ?? ""}</span>`
        : ""}</span>${file.error ? html`<span class="dropzone__file-error">${file.error}</span>` : ""}${pending
        ? html`<progress class="dropzone__bar" max="100"></progress>`
        : file.progress !== undefined
        ? html`<progress class="dropzone__bar" value="${file.progress}" max="100" aria-label="${l.progress}"></progress>`
        : ""}</span>${remove}</div>
  `;
}

/**
 * A drop area over a native `<input type="file">` (click, keyboard and a
 * plain form post work with no script), with the server's upload rows
 * under it. The markup also carries one empty pending row in a
 * `<template data-dropzone-row>`: dropzone.js clones it for each picked
 * file, listed at once with a Remove that takes it out of the input, and
 * shows the upload's progress on it.
 */
export function Dropzone(props: DropzoneProps): Html {
  const l = resolveLabels(DROPZONE_LABELS, props.labels);
  const inputId = `${props.id}-input`;
  const promptId = `${props.id}-prompt`;
  const [before, after] = l.prompt.split("{browse}");
  const prompt = after === undefined
    ? l.prompt
    : html`${before}<span class="dropzone__browse">${l.browse}</span>${after}`;
  const describedBy = [props.hint ? `${props.id}-hint` : undefined, props.describedBy].filter(Boolean).join(" ");
  return html`
    <div${classAttrs(
      "dropzone",
      mergeAttrs(props.attrs, { id: props.id }),
      props.invalid && "dropzone--invalid",
      props.disabled && "dropzone--disabled",
    )}
      data-dropzone${renderAttrs(labelAttrs({
        remove: l.remove,
        uploading: l.uploading,
        failed: l.failed,
        sizeBytes: l.sizeBytes,
        sizeKb: l.sizeKb,
        sizeMb: l.sizeMb,
      }))}><div class="dropzone__area"><input class="dropzone__input" id="${inputId}" type="file" name="${props
        .name}"${renderAttrs({
          ...(props.ariaLabel ? { "aria-label": props.ariaLabel } : nameAttrs({
            labelledBy: props.labelledBy ? `${props.labelledBy} ${promptId}` : promptId,
          })),
          // A click on a FormField's label focuses the input (label-control.js).
          "data-field-control": "",
          "data-field-named": props.ariaLabel ? "" : undefined,
          accept: props.accept,
          multiple: props.multiple ? "" : undefined,
          required: props.required ? "" : undefined,
          disabled: props.disabled ? "" : undefined,
          "aria-invalid": props.invalid ? "true" : undefined,
          "aria-describedby": describedBy || undefined,
          "data-max-size": props.maxSize === undefined ? undefined : String(props.maxSize),
          "data-max-files": props.maxFiles === undefined ? undefined : String(props.maxFiles),
          "data-msg-required": props.requiredMessage,
          "data-msg-accept": props.accept ? l.wrongType : undefined,
          "data-msg-max-size": props.maxSize === undefined ? undefined : l.tooLarge,
          "data-msg-max-files": props.maxFiles === undefined ? undefined : l.tooMany,
        })}><span class="dropzone__icon">${Icon("upload", {
          size: 19,
        })}</span><span class="dropzone__label" id="${promptId}">${props.label ?? prompt}</span>${props.hint
        ? html`<span class="dropzone__hint" id="${props.id}-hint">${props.hint}</span>`
        : ""}</div>${props.files?.length
        ? html`<div class="dropzone__files">${props.files.map((f) => fileRow(f, props.id, l, props.disabled))}</div>`
        : ""}<template data-dropzone-row>${fileRow({ name: "" }, props.id, l, props.disabled, true)}</template></div>
  `;
}
