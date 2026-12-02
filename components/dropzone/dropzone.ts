import { type Html, html } from "@tundralibs/rapid/ui";
import { renderAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { Icon } from "../../shared/icons.ts";
import { labelAttrs, resolveLabels } from "../../shared/labels.ts";

export type DropzoneFile = {
  name: string;
  /** Short type tag shown in the row chip, e.g. "pdf". */
  kind?: string;
  size?: string;
  /** 0–100. Omit for a finished upload. */
  progress?: number;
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
   * form's CSRF field reaches the route.
   */
  removeHref?: string;
};

/** The words a `Dropzone` prints of its own. */
export type DropzoneLabels = {
  /** The area's prompt when `label` gives none; `{browse}` is where the underlined word goes. @default "Drop files, or {browse}" */
  prompt: string;
  /** The underlined word in the prompt. @default "browse" */
  browse: string;
  /** Accessible name of a row's Remove button; `{name}` is the file's name. @default "Remove {name}" */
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
};

export type DropzoneProps = {
  id: string;
  name: string;
  accept?: string;
  multiple?: boolean;
  /** The area's prompt. @default `labels.prompt` with `labels.browse` underlined */
  label?: Html | string;
  hint?: string;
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
 * One upload row. `pending` is the row of a file on its way up: no value
 * on the bar (indeterminate), no outcome icon, no Remove — the shape
 * dropzone.js clones from the dropzone's `<template>` and fills in.
 */
function fileRow(file: DropzoneFile, rootId: string, l: DropzoneLabels, pending = false): Html {
  const done = !pending && !file.error && file.progress === undefined;
  const removeLabel = l.remove.replace("{name}", () => file.name);
  const remove = pending ? "" : file.removeHref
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
      })}>${Icon("x", { size: 15 })}</button>
    `
    : html`<button type="button" class="dropzone__remove" aria-label="${removeLabel}" data-dropzone-remove>${
      Icon("x", { size: 15 })
    }</button>`;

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
 * file while an upload is in flight, so the row is drawn in one place.
 */
export function Dropzone(props: DropzoneProps): Html {
  const l = resolveLabels(DROPZONE_LABELS, props.labels);
  const inputId = `${props.id}-input`;
  const labelId = `${props.id}-label`;
  const [before, after] = l.prompt.split("{browse}");
  const prompt = after === undefined
    ? l.prompt
    : html`${before}<span class="dropzone__browse">${l.browse}</span>${after}`;
  return html`
    <div class="dropzone" id="${props.id}"
      data-dropzone${renderAttrs(labelAttrs({
        uploading: l.uploading,
        failed: l.failed,
        sizeBytes: l.sizeBytes,
        sizeKb: l.sizeKb,
        sizeMb: l.sizeMb,
      }))}><div class="dropzone__area"><input class="dropzone__input" id="${inputId}" type="file" name="${props
        .name}" aria-labelledby="${labelId}"${renderAttrs({
          accept: props.accept,
          multiple: props.multiple ? "" : undefined,
          "aria-describedby": props.hint ? `${props.id}-hint` : undefined,
        })}><span class="dropzone__icon">${Icon("upload", {
          size: 19,
        })}</span><span class="dropzone__label" id="${labelId}">${props.label ?? prompt}</span>${props.hint
        ? html`<span class="dropzone__hint" id="${props.id}-hint">${props.hint}</span>`
        : ""}</div>${props.files?.length
        ? html`<div class="dropzone__files">${props.files.map((f) => fileRow(f, props.id, l))}</div>`
        : ""}<template data-dropzone-row>${fileRow({ name: "" }, props.id, l, true)}</template></div>
  `;
}
