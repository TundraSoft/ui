/*
 * uiFiles — what FileInput and Dropzone share about the files a person
 * picked (or dropped: a drop onto the input skips the picker's filter, and
 * so does "All files" in the dialog).
 *
 *   uiFiles.size(el, bytes, trim?) → "12 KB"
 *     A size in the words of el's data-label-size-bytes, -kb or -mb
 *     (`{n}` is the number; English without them). Megabytes keep one
 *     decimal; `trim` drops a ".0".
 *   uiFiles.check(input, el, trim?)
 *     Sets the input's custom validity to its picks' first problem, else
 *     clears it: a file `accept` does not list (data-msg-accept), one
 *     larger than data-max-size bytes (data-msg-max-size), more files than
 *     data-max-files (data-msg-max-files). `{name}`, `{size}` and `{max}`
 *     are filled in, sizes worded by `el` as above. The validator (and a
 *     plain form's own check) then reports it and the submit waits; the
 *     server checks again.
 *   uiFiles.drop(input, index)
 *     Takes one picked file out of the input and says so with the events a
 *     pick fires (`input`, `change`).
 */
(() => {
  const fill = (text, values) => globalThis.uiFormat.fill(text, values);

  function size(el, bytes, trim) {
    const label = (name, fallback, n) => fill(el?.getAttribute(name) || fallback, { n: String(n) });
    if (bytes < 1024) return label("data-label-size-bytes", "{n} B", bytes);
    if (bytes < 1024 * 1024) return label("data-label-size-kb", "{n} KB", Math.round(bytes / 1024));
    const mb = (bytes / (1024 * 1024)).toFixed(1);
    return label("data-label-size-mb", "{n} MB", trim ? mb.replace(/\.0$/, "") : mb);
  }

  /** The native `accept` rule: extensions, `type/*` and exact types. */
  function accepted(file, accept) {
    const name = file.name.toLowerCase();
    const type = (file.type || "").toLowerCase();
    const rules = accept.split(",").map((rule) => rule.trim().toLowerCase()).filter(Boolean);
    return !rules.length || rules.some((rule) => {
      if (rule.startsWith(".")) return name.endsWith(rule);
      if (rule.endsWith("/*")) return type.startsWith(rule.slice(0, -1));
      return type === rule;
    });
  }

  function problem(input, el, trim) {
    const files = Array.from(input.files ?? []);
    const accept = input.getAttribute("accept") || "";
    const maxSize = Number(input.getAttribute("data-max-size")) || 0;
    const maxFiles = Number(input.getAttribute("data-max-files")) || 0;
    const say = (name, fallback, values) => fill(input.getAttribute(name) || fallback, values);
    const wrong = files.find((file) => !accepted(file, accept));
    if (wrong) return say("data-msg-accept", "{name} is not an accepted file type.", { name: wrong.name });
    const big = maxSize > 0 && files.find((file) => file.size > maxSize);
    if (big) {
      return say("data-msg-max-size", "{name} is larger than {max}.", {
        name: big.name,
        size: size(el, big.size, trim),
        max: size(el, maxSize, trim),
      });
    }
    if (maxFiles > 0 && files.length > maxFiles) {
      return say("data-msg-max-files", "Too many files. The limit is {max}.", { max: String(maxFiles) });
    }
    return "";
  }

  function drop(input, index) {
    const kept = new DataTransfer();
    Array.from(input.files).forEach((file, i) => i !== index && kept.items.add(file));
    input.files = kept.files;
    for (const type of ["input", "change"]) input.dispatchEvent(new Event(type, { bubbles: true }));
  }

  globalThis.uiFiles = {
    size,
    drop,
    check: (input, el, trim) => input.setCustomValidity(problem(input, el, trim)),
  };
})();
