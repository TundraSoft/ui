/**
 * Join the parts that `Input`'s composite fields submit — for a handler
 * reading `await ctx.payload` (or any parsed form body).
 *
 * - `type: "email"` + `domains` → `<name>` (local part) and `<name>-domain`
 * - `type: "tel"` + `countries` → `<name>-country` and `<name>` (number)
 * - `type: "url"` + `scheme` → `<name>-scheme` and `<name>` (the rest)
 * - `DateTimePicker` → `<name>` (the UTC instant, written by its script)
 *   and `<name>-date` + `<name>-time` (what a no-JS page posts)
 * - `Repeater` → `<name>-<index>-<field>` per row, `<name>-count`, and
 *   `<name>-op` when one of its buttons submitted (a no-JS page)
 *
 * Each returns the joined value, `undefined` when the main part is
 * missing or empty, and passes a value that already carries the other
 * part through untouched (a plain `Input` posted to the same handler).
 */
type Body = Record<string, unknown>;

const str = (v: unknown): string | undefined => (typeof v === "string" && v.trim() !== "" ? v.trim() : undefined);

/** `local` + `@` + `domain`. */
export function emailFrom(body: Body, name = "email"): string | undefined {
  const local = str(body[name]);
  if (!local) return undefined;
  if (local.includes("@")) return local;
  const domain = str(body[`${name}-domain`]);
  return domain ? `${local}@${domain}` : local;
}

/** `+code` + ` ` + `number`, digits only in the number part apart from one leading `+` in the code. */
export function telFrom(body: Body, name = "phone"): string | undefined {
  const number = str(body[name]);
  if (!number) return undefined;
  if (number.startsWith("+")) return number;
  const code = str(body[`${name}-country`]);
  return code ? `${code} ${number}` : number;
}

/** `scheme` + `rest`, unless the rest already has a scheme. */
export function urlFrom(body: Body, name = "url"): string | undefined {
  const rest = str(body[name]);
  if (!rest) return undefined;
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(rest)) return rest;
  const scheme = str(body[`${name}-scheme`]);
  return scheme ? `${scheme}${rest}` : rest;
}

/**
 * The `DateTimePicker`'s value as an ISO UTC instant (`2026-10-01T09:00:00Z`):
 * `<name>` when its script wrote one, else `<name>-date` + `<name>-time`
 * read as UTC wall time (a no-JS page, where the parts are exactly what
 * the server rendered and the zone chip says UTC). `undefined` when
 * neither is complete. Normalises any zoned ISO string it is given.
 */
export function dateTimeFrom(body: Body, name = "at"): string | undefined {
  const whole = str(body[name]);
  if (whole) {
    const zoned = /(?:Z|[+-]\d\d:?\d\d)$/i.test(whole) ? whole : `${whole}Z`;
    const d = new Date(zoned);
    if (!Number.isNaN(d.getTime())) return `${d.toISOString().slice(0, 19)}Z`;
  }
  const date = str(body[`${name}-date`]);
  const time = str(body[`${name}-time`]);
  if (!date || !time || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return undefined;
  const d = new Date(`${date}T${time}:00Z`);
  return Number.isNaN(d.getTime()) ? undefined : `${d.toISOString().slice(0, 19)}Z`;
}

/** What a `Repeater` button asked for, when one of them submitted the form (a page without its script). */
export type RowOp = { type: "add" } | { type: "remove" | "up" | "down"; index: number };

/**
 * The rows a `Repeater` posted, in order, each as `{ <field>: value }`.
 * rAPId keeps a form's keys flat and as written, so the fields arrive as
 * `<name>-<index>-<field>` (`lines-0-qty`); a row with one unnamed field
 * (`phones-0`) is read as `{ value }`. Only strings are taken (an upload
 * in a row stays in `body` under its own key). Works the same on
 * `RapidFormError.values`, which is how the rows come back for a
 * re-render after a failed validation: flat string keys are exactly what
 * `formState()` keeps.
 *
 * `<name>-count` (the Repeater's hidden field) fixes the number of rows,
 * so a row whose fields were all left out of the post (unchecked boxes)
 * still counts; without it the rows are the indices that were posted,
 * closed up. Never more than `max` rows (default 1000), whatever the
 * request claims.
 */
export function rowsFrom(body: Body, name = "rows", options: { max?: number } = {}): Record<string, string>[] {
  const max = options.max ?? 1000;
  const prefix = `${name}-`;
  const found = new Map<number, Record<string, string>>();
  for (const [key, value] of Object.entries(body)) {
    if (!key.startsWith(prefix)) continue;
    const match = /^(\d{1,9})(?:-(.+))?$/.exec(key.slice(prefix.length));
    if (!match) continue;
    const text = typeof value === "string"
      ? value
      : typeof value === "number" || typeof value === "boolean"
      ? String(value)
      : undefined;
    if (text === undefined) continue;
    const index = Number(match[1]);
    const row = found.get(index) ?? {};
    row[match[2] ?? "value"] = text;
    found.set(index, row);
  }
  const posted = Number(str(body[`${name}-count`]) ?? Number.NaN);
  if (Number.isInteger(posted) && posted >= 0) {
    return Array.from({ length: Math.min(posted, max) }, (_, index) => found.get(index) ?? {});
  }
  return [...found.keys()].sort((a, b) => a - b).slice(0, max).map((index) => found.get(index) ?? {});
}

/**
 * The `Repeater` button that submitted the form, if one did: its
 * `<name>-op` value (`add`, `remove:2`, `up:1`, `down:0`). `undefined`
 * for the form's own submit, and always with the Repeater's script, which
 * changes the rows in the page instead of posting.
 */
export function rowOpFrom(body: Body, name = "rows", opName = `${name}-op`): RowOp | undefined {
  const op = str(body[opName]);
  if (op === "add") return { type: "add" };
  const match = op ? /^(remove|up|down):(\d{1,9})$/.exec(op) : null;
  return match ? { type: match[1] as "remove" | "up" | "down", index: Number(match[2]) } : undefined;
}

/**
 * `rows` with a `RowOp` applied, as a new array: what the handler renders
 * again after a Repeater button's post. `blank` is the value of an added
 * row; `min` and `max` are the Repeater's own bounds, enforced here too
 * (a request can always ask for more).
 */
export function applyRowOp<T>(
  rows: readonly T[],
  op: RowOp | undefined,
  options: { blank: T; min?: number; max?: number },
): T[] {
  const next = [...rows];
  if (!op) return next;
  if (op.type === "add") {
    if (options.max === undefined || next.length < options.max) next.push(options.blank);
    return next;
  }
  const { index } = op;
  if (index < 0 || index >= next.length) return next;
  if (op.type === "remove") {
    if (next.length > (options.min ?? 0)) next.splice(index, 1);
    return next;
  }
  const other = op.type === "up" ? index - 1 : index + 1;
  if (other >= 0 && other < next.length) [next[index], next[other]] = [next[other], next[index]];
  return next;
}
