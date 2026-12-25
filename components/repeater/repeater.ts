import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { Icon, type IconName } from "../../shared/icons.ts";
import { fillLabel, labelAttrs, resolveLabels } from "../../shared/labels.ts";
import { Button } from "../button/button.ts";

/**
 * Every built-in piece of text. `{n}` is a row's position (from 1), `{to}`
 * the position it moved to, `{min}` and `{max}` the bounds. Name the thing
 * the list holds: `{ add: "Add line", row: "Line {n}", … }`.
 */
export type RepeaterLabels = {
  /** The Add button. @default "Add row" */
  add: string;
  /** A row's accessible name. @default "Row {n}" */
  row: string;
  /** A row's Remove button (its accessible name). @default "Remove row {n}" */
  remove: string;
  /** A row's move-up button (its accessible name). @default "Move row {n} up" */
  up: string;
  /** A row's move-down button (its accessible name). @default "Move row {n} down" */
  down: string;
  /** Announced after a removal (repeater.js). @default "Row {n} removed." */
  removed: string;
  /** Announced after a move (repeater.js). @default "Row {n} moved to position {to}." */
  moved: string;
  /** Why Remove is unavailable at `min`. @default "Rows needed: {min}." */
  min: string;
  /** Why Add is unavailable at `max`; shown beside it. @default "Row limit reached: {max}." */
  max: string;
};

/** English defaults of {@link RepeaterLabels}. */
export const REPEATER_LABELS: RepeaterLabels = {
  add: "Add row",
  row: "Row {n}",
  remove: "Remove row {n}",
  up: "Move row {n} up",
  down: "Move row {n} down",
  removed: "Row {n} removed.",
  moved: "Row {n} moved to position {to}.",
  min: "Rows needed: {min}.",
  max: "Row limit reached: {max}.",
};

export type RepeaterProps<T = Record<string, string>> = {
  /** The root's id; the bound notes are `<id>-min` and `<id>-max`. */
  id: string;
  /**
   * The prefix of every field in the list. A row's fields are named
   * `<name>-<index>-<field>` (`lines-0-qty`) and its ids start the same
   * way: flat names, because rAPId's body parser keeps a form's keys as
   * they are and `formState()` hands back only top-level strings, so an
   * indexed flat name survives a validation re-render where a repeated
   * name (an array) or a nested one would be dropped. `rowsFrom(body,
   * name)` in `@tundralibs/ui/shared/compose` reads them back as rows.
   */
  name: string;
  /**
   * One row's fields. Called with a number for each real row and once with
   * the placeholder string for the `<template>` row the script clones, so
   * write every id, name, `for` and `aria-*` reference with the index in
   * it: `` `${name}-${index}-qty` ``. When rows are removed or moved the
   * script renumbers `<name>-<index>` wherever it appears in an attribute
   * (never in a `value`). For the visible position use `RepeaterNumber`.
   */
  row: (index: number | string, value?: T) => Html;
  /** The rows to render, one value each (`rowsFrom(values, name)` after a failed submit). */
  rows?: readonly T[];
  /** Fewest rows; that many are rendered even with no values. @default 0 */
  min?: number;
  /** Most rows. */
  max?: number;
  /** Move up / move down buttons on every row. */
  reorder?: boolean;
  /** A visible caption over the rows; names the group. */
  label?: string | Html;
  /** The group's accessible name when there is no `label`. */
  ariaLabel?: string;
  /**
   * The name the Add, Remove and move buttons submit under. Their values
   * are `add`, `remove:<index>`, `up:<index>` and `down:<index>`
   * (`rowOpFrom` reads them). @default `<name>-op`
   */
  opName?: string;
  /** The stand-in for the index in the template row. @default "__i__" */
  placeholder?: string;
  /**
   * A hidden submit button ahead of the rows. Enter in a text field
   * presses a form's first submit button, which would otherwise be this
   * list's first Remove; with it, Enter submits the form itself (no
   * button's name is posted). Turn it off only when the form has a submit
   * button of its own before the Repeater. @default true
   */
  defaultSubmit?: boolean;
  /** Built-in text, any subset replaced: name the thing the rows hold (see {@link RepeaterLabels}). */
  labels?: Partial<RepeaterLabels>;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/**
 * A row's position as text (`1`, `2`, …) that the script keeps current
 * when rows are added, removed or moved: use it in a row's own heading.
 */
export function RepeaterNumber(index: number | string): Html {
  return html`<span data-repeater-number>${typeof index === "number" ? String(index + 1) : ""}</span>`;
}

/**
 * A list of field rows a person can add to and remove from: invoice
 * lines, phone numbers, team invites. It renders no `<form>`: put it in
 * yours.
 *
 * Without script every button is a real submit (`<name>-op` = `add`,
 * `remove:2`, …, with `formnovalidate`): the handler applies it
 * (`rowOpFrom` and `applyRowOp` in `@tundralibs/ui/shared/compose`) and
 * renders the form again with one row more or fewer. With repeater.js
 * nothing is posted: Add clones the `<template>` row, Remove fades the row
 * out and renumbers the rest so the indices stay dense, focus moves to the
 * new row's first control (after a removal, to the next row's, else to
 * Add), removals and moves are announced, and `repeater:change` fires.
 * At `min` and `max` the buttons are `aria-disabled` and described by the
 * reason; they stay focusable so the reason can be reached. `<name>-count`
 * posts the number of rows. A form reset (and a save bar's Discard) puts
 * back the rows as they were rendered.
 *
 * Any field works in a cloned row, pickers and sliders included: the kit's
 * scripts set up what arrives in the page. Write every id and name with
 * the index, as `row` says.
 */
export function Repeater<T = Record<string, string>>(props: RepeaterProps<T>): Html {
  const labels = resolveLabels(REPEATER_LABELS, props.labels);
  const min = Math.max(0, props.min ?? 0);
  const max = props.max;
  const values = props.rows ?? [];
  const count = Math.max(values.length, min);
  const opName = props.opName ?? `${props.name}-op`;
  const placeholder = props.placeholder ?? "__i__";
  const atMin = count <= min;
  const atMax = max !== undefined && count >= max;

  const op = (kind: "remove" | "up" | "down", icon: IconName, index: number | string, off: boolean, note?: string) =>
    Button({
      type: "submit",
      variant: "ghost",
      size: "sm",
      iconOnly: true,
      iconStart: Icon(icon, { size: 15 }),
      attrs: {
        class: "repeater__button",
        name: opName,
        value: `${kind}:${index}`,
        formnovalidate: "",
        "aria-label": fillLabel(labels[kind], { n: typeof index === "number" ? index + 1 : "{n}" }),
        "aria-disabled": off ? "true" : undefined,
        "aria-describedby": off ? note : undefined,
        [`data-repeater-${kind}`]: "",
      },
    });

  const frame = (index: number | string, value?: T) => {
    const real = typeof index === "number";
    const moves = props.reorder
      ? html`${op("up", "arrowUp", index, real && index === 0)}${
        op("down", "arrowDown", index, real && index === count - 1)
      }`
      : "";
    const remove = op("remove", "trash", index, real && atMin, `${props.id}-min`);
    return html`
      <div class="repeater__row" role="group" data-repeater-row${renderAttrs({
        "aria-label": fillLabel(labels.row, { n: real ? index + 1 : "{n}" }),
        "data-repeater-index": String(index),
      })}>
        <div class="repeater__fields" data-repeater-fields>${props.row(index, value)}</div>
        <div class="repeater__actions" data-repeater-actions>${moves}${remove}</div>
      </div>
    `;
  };

  const root: Attrs = mergeAttrs(props.attrs, {
    id: props.id,
    role: "group",
    "aria-labelledby": props.label ? `${props.id}-label` : undefined,
    "aria-label": props.label ? undefined : props.ariaLabel,
    "data-repeater": props.name,
    "data-repeater-min": String(min),
    "data-repeater-max": max === undefined ? undefined : String(max),
    "data-repeater-placeholder": placeholder,
    ...labelAttrs({
      row: labels.row,
      remove: labels.remove,
      up: labels.up,
      down: labels.down,
      removed: labels.removed,
      moved: labels.moved,
    }),
  });
  const add = Button({
    type: "submit",
    variant: "outline",
    size: "sm",
    label: labels.add,
    iconStart: Icon("plus", { size: 15 }),
    attrs: {
      name: opName,
      value: "add",
      formnovalidate: "",
      "aria-disabled": atMax ? "true" : undefined,
      "aria-describedby": atMax ? `${props.id}-max` : undefined,
      "data-repeater-add": "",
    },
  });
  const caption = props.label ? html`<div class="repeater__label" id="${props.id}-label">${props.label}</div>` : "";
  const enter = props.defaultSubmit === false
    ? ""
    : html`<button type="submit" class="sr-only" tabindex="-1" aria-hidden="true"></button>`;
  const maxNote = max === undefined ? "" : html`
    <span class="repeater__note" id="${props.id}-max" data-repeater-note="max" ${renderAttrs({
      hidden: atMax ? undefined : "",
    })}>${fillLabel(labels.max, { max })}</span>
  `;
  const minNote = min > 0
    ? html`<span id="${props.id}-min" data-repeater-note="min" hidden>${fillLabel(labels.min, { min })}</span>`
    : "";

  return html`<div${
    classAttrs("repeater", root)
  }>${caption}${enter}<input type="hidden" name="${props.name}-count" value="${
    String(count)
  }" data-repeater-count><div class="repeater__rows" data-repeater-rows>${
    Array.from({ length: count }, (_, index) => frame(index, values[index]))
  }</div><template data-repeater-template>${
    frame(placeholder)
  }</template><div class="repeater__foot">${add}${maxNote}</div>${minNote}</div>`;
}
