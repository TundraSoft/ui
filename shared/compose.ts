/**
 * Join the parts that `Input`'s composite fields submit — for a handler
 * reading `await ctx.payload` (or any parsed form body).
 *
 * - `type: "email"` + `domains` → `<name>` (local part) and `<name>-domain`
 * - `type: "tel"` + `countries` → `<name>-country` and `<name>` (number)
 * - `type: "url"` + `scheme` → `<name>-scheme` and `<name>` (the rest)
 * - `DateTimePicker` → `<name>` (the UTC instant, written by its script)
 *   and `<name>-date` + `<name>-time` (what a no-JS page posts)
 * - `TagInput` → `<name>` once per token (its script), or `<name>` once,
 *   holding the whole separated list (a no-JS page): `tagsFrom`
 * - `Combobox({ creatable })` → `<name>` for every pick and `<name>-new`
 *   for the ones typed in rather than picked: `picksFrom`
 *
 * Each of the first four returns the joined value, `undefined` when the
 * main part is missing or empty, and passes a value that already carries
 * the other part through untouched (a plain `Input` posted to the same
 * handler). The last two return lists.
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

/** A posted field that may arrive once (a string) or several times (an array): its non-empty strings, trimmed. */
const list = (v: unknown): string[] =>
  (Array.isArray(v) ? v : [v]).map(str).filter((s): s is string => s !== undefined);

/** How typed text is compared with what exists: trimmed, case ignored — as combobox.js compares it. */
const fold = (text: string): string => text.normalize("NFC").trim().toLowerCase();

/**
 * The tags a `TagInput` posted, whichever way they came: one `<name>` per
 * token (its script ran), or a single `<name>` holding the separated list
 * (it did not). Trimmed, empties dropped, de-duplicated ignoring case (the
 * first spelling wins). Pass the same `separators` the field was given;
 * line breaks always split. The field's own `max`, `maxLength` and
 * `pattern` are feedback for the person typing — check them again here.
 */
export function tagsFrom(body: Body, name = "tags", separators: string[] = [","]): string[] {
  let parts = list(body[name]);
  for (const sep of [...separators.filter((s) => s !== ""), "\r\n", "\n", "\r"]) {
    parts = parts.flatMap((part) => part.split(sep));
  }
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of parts) {
    const tag = part.trim();
    if (!tag || seen.has(fold(tag))) continue;
    seen.add(fold(tag));
    out.push(tag);
  }
  return out;
}

/**
 * What a `Combobox({ creatable })` posted, told apart: `picked` are the
 * values of options chosen from the list, `created` is text that was typed
 * in. The field posts every pick under `<name>` and repeats the created
 * ones under `<name>-new`; without its script only the text box posts, as
 * `<name>-new`. So `created` is everything under `<name>-new`, and
 * `picked` is `<name>` with one occurrence of each created text taken out.
 *
 * Treat `created` as a request, not a fact: look each text up among your
 * labels first (a page without the script sends whatever the box held,
 * which may be an existing option's label, and two people may create the
 * same thing at once) and create only what is really new.
 */
export function picksFrom(body: Body, name: string): { picked: string[]; created: string[] } {
  const seen = new Set<string>();
  const created: string[] = [];
  for (const text of list(body[`${name}-new`])) {
    if (seen.has(fold(text))) continue;
    seen.add(fold(text));
    created.push(text);
  }
  const mirrored = list(body[`${name}-new`]);
  const picked = list(body[name]).filter((value) => {
    const at = mirrored.indexOf(value);
    if (at < 0) return true;
    mirrored.splice(at, 1);
    return false;
  });
  return { picked, created };
}
