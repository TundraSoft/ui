/*
 * Number formats: the one parser for the format vocabulary a Chart's
 * `format` and a CountUp's `format` share (`ChartFormat`): a name —
 * `number`, `integer`, `compact`, `percent`, `currency:XXX`,
 * `unit:<intl unit>` — or `{ intl, prefix, suffix }` (an object, or its
 * JSON in an attribute).
 *
 *   uiFormat.number(spec, { locale?, decimals?, name? }) → (value) => text
 *     Formats a finite number through Intl.NumberFormat in `locale`
 *     (default `<html lang>`); anything else (a category name on a bar
 *     chart's axis) passes through. Without `decimals` each name keeps its
 *     own precision (two places, one for percent and compact, none for
 *     integer); with `decimals` the figure shows exactly that many, unless
 *     the format says fewer. `name` prefixes the console warning an unknown
 *     or invalid format logs.
 *
 *   uiFormat.fill(text, values) → text
 *     Fills each `{key}` of a label (a `data-label-*` wording) from
 *     `values`'s own keys; an unknown `{key}` stays as written.
 *
 *   uiFormat.url(template, values) → URL | null
 *     Fills each `{key}` of an action URL from pushed data, encoded; null
 *     when a value is missing or not a string or number, so nothing is
 *     fetched from a half-filled address.
 *
 *   uiFormat.clamp(value, min, max), uiFormat.pad(n, length = 2)
 */
(() => {
  function options(spec, decimals, name) {
    const pinned = Number.isFinite(decimals);
    const digits = (max) =>
      pinned
        ? { minimumFractionDigits: decimals, maximumFractionDigits: decimals }
        : max === undefined
        ? {}
        : { maximumFractionDigits: max };
    if (spec && typeof spec === "object") return { ...digits(spec.intl ? undefined : 2), ...spec.intl };
    const [kind, arg] = String(spec).split(":");
    switch (kind) {
      case "integer":
        return { minimumFractionDigits: 0, maximumFractionDigits: 0 };
      case "compact":
        return { notation: "compact", minimumFractionDigits: 0, maximumFractionDigits: 1 };
      case "percent":
        return { style: "percent", ...digits(1) };
      case "currency":
        return { style: "currency", currency: arg || "USD", ...digits() };
      case "unit":
        return { style: "unit", unit: arg, ...digits(2) };
      case "number":
        return digits(2);
      default:
        console.warn(`${name}: unknown format "${spec}", using "number"`);
        return digits(2);
    }
  }

  function number(spec, { locale, decimals, name = "format" } = {}) {
    if (typeof spec === "string" && spec.startsWith("{")) {
      try {
        spec = JSON.parse(spec);
      } catch {
        spec = "number";
      }
    }
    const lang = locale || document.documentElement.lang || undefined;
    const opts = options(spec, decimals, name);
    // A format's own maximum wins over the minimum `decimals` implied.
    if (opts.minimumFractionDigits > opts.maximumFractionDigits) {
      opts.minimumFractionDigits = opts.maximumFractionDigits;
    }
    let nf;
    try {
      nf = new Intl.NumberFormat(lang, opts);
    } catch (error) {
      console.warn(`${name}: format ${JSON.stringify(spec)} is not valid (${error.message}), using "number"`);
      const fallback = options("number", decimals, name);
      try {
        nf = new Intl.NumberFormat(lang, fallback);
      } catch {
        nf = new Intl.NumberFormat("en", fallback);
      }
    }
    const affix = spec && typeof spec === "object" ? spec : {};
    const prefix = affix.prefix || "";
    const suffix = affix.suffix || "";
    return (value) => (Number.isFinite(value) ? `${prefix}${nf.format(value)}${suffix}` : value);
  }

  const fill = (text, values) =>
    text.replace(/\{(\w+)\}/g, (all, key) => (Object.hasOwn(values, key) ? String(values[key]) : all));

  function url(template, values) {
    let complete = true;
    const filled = (template ?? "").replace(/\{([\w-]+)\}/g, (_, key) => {
      const value = globalThis.uiLive.value(values, key);
      if (value === null) complete = false;
      return encodeURIComponent(value ?? "");
    });
    return complete && filled ? filled : null;
  }

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const pad = (n, length = 2) => String(n).padStart(length, "0");

  globalThis.uiFormat = { number, fill, url, clamp, pad };
})();
