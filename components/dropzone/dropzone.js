/*
 * Dropzone: drag-over highlight and client-side removal of a pending row
 * ([data-dropzone-remove]). The actual upload is the form's job — the
 * real <input type="file"> covers the area, so click and keyboard open
 * the picker with no script at all.
 *
 * Upload progress: when a form[data-action] holding a dropzone with
 * picked files submits, one pending row per file is added — a clone of
 * the row the server rendered into the dropzone's
 * <template data-dropzone-row> (so the row is drawn in one place, the
 * template), filled with the file's name, size and type tag — and rAPId's
 * `rapid:progress` events
 * (`{ url, loaded, total }`, emitted on the swap target while a
 * multipart body streams out) fill the bars. `total` is 0 when the
 * browser cannot compute it — the bar stays indeterminate. Bytes reach
 * 100% before the server has answered, so the rows stay pending until
 * `rapid:swapped` replaces them with the server's own rows, or
 * `rapid:error` marks them failed. Without the runtime the submit is a
 * plain navigation and none of this runs.
 *
 * Wording comes from attributes on the dropzone (Dropzone({ labels })):
 * data-label-uploading (`{name}` is the file), data-label-failed, and the
 * sizes data-label-size-bytes, data-label-size-kb and data-label-size-mb
 * (`{n}` is the number). The English below is only for hand-written
 * markup that left them out.
 */
(() => {
  for (const type of ["dragenter", "dragover"]) {
    document.addEventListener(type, (event) => {
      const area = event.target.closest?.(".dropzone__area");
      if (!area) return;
      event.preventDefault();
      area.classList.add("dropzone__area--over");
    });
  }

  for (const type of ["dragleave", "drop"]) {
    document.addEventListener(type, (event) => {
      event.target.closest?.(".dropzone__area")?.classList.remove("dropzone__area--over");
    });
  }

  document.addEventListener("click", (event) => {
    const remove = event.target.closest?.("[data-dropzone-remove]");
    if (remove) remove.closest(".dropzone__file")?.remove();
  });

  /* ------------------------------------------------ what is accepted */
  // The picker filters by `accept`; a drop onto the input does not, and
  // neither does "All files" in the dialog. Every pick is checked against
  // accept, data-max-size and data-max-files, and the first problem is the
  // input's custom validity, so the validator (and a plain form's own
  // check) reports it and the submit waits. The words are the template's
  // (data-msg-accept / -max-size / -max-files); the server checks again.

  const fill = (pattern, values) => pattern.replace(/\{(\w+)\}/g, (all, key) => values[key] ?? all);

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

  function check(input) {
    const zone = input.closest("[data-dropzone]");
    const files = Array.from(input.files ?? []);
    const accept = input.getAttribute("accept") || "";
    const maxSize = Number(input.getAttribute("data-max-size")) || 0;
    const maxFiles = Number(input.getAttribute("data-max-files")) || 0;
    const wrong = files.find((file) => !accepted(file, accept));
    const big = maxSize > 0 && files.find((file) => file.size > maxSize);
    let message = "";
    if (wrong) {
      message = fill(input.getAttribute("data-msg-accept") || "{name} is not an accepted file type.", {
        name: wrong.name,
      });
    } else if (big) {
      message = fill(input.getAttribute("data-msg-max-size") || "{name} is larger than {max}.", {
        name: big.name,
        size: formatSize(zone, big.size),
        max: formatSize(zone, maxSize),
      });
    } else if (maxFiles > 0 && files.length > maxFiles) {
      message = fill(input.getAttribute("data-msg-max-files") || "Choose at most {max} files.", {
        max: String(maxFiles),
      });
    }
    input.setCustomValidity(message);
  }

  // Capture: the validity is current before form.js reads it on the same change.
  document.addEventListener("change", (event) => {
    if (event.target.matches?.("[data-dropzone] .dropzone__input")) check(event.target);
  }, true);

  /* ------------------------------------------------ upload progress */

  /** A label the template rendered on the dropzone, with its `{key}` placeholders filled. */
  const label = (zone, name, fallback, values) =>
    (zone.getAttribute(name) || fallback).replace(
      /\{(\w+)\}/g,
      (all, key) => Object.hasOwn(values, key) ? String(values[key]) : all,
    );

  const formatSize = (zone, bytes) => {
    if (bytes < 1024) return label(zone, "data-label-size-bytes", "{n} B", { n: bytes });
    if (bytes < 1024 * 1024) return label(zone, "data-label-size-kb", "{n} KB", { n: Math.round(bytes / 1024) });
    return label(zone, "data-label-size-mb", "{n} MB", { n: (bytes / (1024 * 1024)).toFixed(1) });
  };

  /** The pending row's structure, for a dropzone written by hand without the template. */
  function bareRow() {
    const el = (tag, className, ...children) => {
      const node = document.createElement(tag);
      node.className = className;
      node.append(...children);
      return node;
    };
    const bar = el("progress", "dropzone__bar");
    bar.max = 100;
    const line = el("span", "dropzone__file-row", el("span", "dropzone__file-name"), el("span", "dropzone__file-size"));
    return el(
      "div",
      "dropzone__file dropzone__file--pending",
      el("span", "dropzone__file-icon"),
      el("span", "dropzone__file-body", line, bar),
    );
  }

  /**
   * A pending row for a picked file: the row the server rendered into the
   * dropzone's <template data-dropzone-row>, cloned and filled in.
   */
  function pendingRow(zone, file) {
    const template = zone.querySelector("template[data-dropzone-row]");
    const row = template?.content?.firstElementChild?.cloneNode(true) ?? bareRow();
    const set = (selector, text) => {
      const el = row.querySelector(selector);
      if (el) el.textContent = text;
    };
    set(".dropzone__file-icon", (file.name.split(".").pop() || "").slice(0, 4).toLowerCase());
    set(".dropzone__file-name", file.name);
    set(".dropzone__file-size", formatSize(zone, file.size));
    row.querySelector("progress")?.setAttribute(
      "aria-label",
      label(zone, "data-label-uploading", "Uploading {name}", { name: file.name }),
    );
    return row;
  }

  /** url → { dropzone, rows } for uploads in flight, keyed by the form's action. */
  const uploads = new Map();

  document.addEventListener("submit", (event) => {
    const form = event.target;
    if (!form?.matches?.("form[data-action]")) return;
    const zone = form.querySelector("[data-dropzone]");
    const input = zone?.querySelector("input[type=file]");
    if (!zone || !input?.files?.length) return;
    let list = zone.querySelector(".dropzone__files");
    if (!list) {
      list = document.createElement("div");
      list.className = "dropzone__files";
      zone.append(list);
    }
    const rows = [...input.files].map((file) => {
      const row = pendingRow(zone, file);
      list.append(row);
      return row;
    });
    // The region the reply is swapped into: rAPId reports a failure on it
    // (rapid:error carries a status and body, no url).
    const selector = form.getAttribute("data-target");
    const target = (selector && globalThis.uiFind(selector)) || form;
    uploads.set(form.getAttribute("data-action"), { zone, rows, form, target });
  });

  document.addEventListener("rapid:progress", (event) => {
    const entry = uploads.get(event.detail?.url);
    if (!entry) return;
    const { loaded, total } = event.detail;
    for (const row of entry.rows) {
      const bar = row.querySelector("progress");
      if (!bar) continue;
      if (total > 0) bar.value = Math.min(100, Math.round((loaded / total) * 100));
      else bar.removeAttribute("value");
    }
  });

  // rapid:swapped names the url; rapid:error does not, so a failed upload
  // is found by where the event was dispatched: the swap target (or the
  // form), which may hold the dropzone or be the dropzone.
  const entryFor = (event) => {
    const url = event.detail?.url;
    if (url && uploads.has(url)) return [url, uploads.get(url)];
    const at = event.target;
    if (!(at instanceof Node)) return undefined;
    for (const [key, entry] of uploads) {
      if (entry.target === at || entry.form === at || at.contains(entry.zone) || entry.zone.contains(at)) {
        return [key, entry];
      }
    }
    return undefined;
  };

  const settle = (event, failed) => {
    const found = entryFor(event);
    if (!found) return;
    const [url, entry] = found;
    uploads.delete(url);
    if (!failed) return; // the server's reply replaced the rows
    for (const row of entry.rows) {
      if (!row.isConnected) continue;
      row.classList.remove("dropzone__file--pending");
      row.classList.add("dropzone__file--error");
      row.querySelector("progress")?.remove();
      const message = document.createElement("span");
      message.className = "dropzone__file-error";
      message.textContent = label(entry.zone, "data-label-failed", "Upload failed", {});
      row.querySelector(".dropzone__file-body")?.append(message);
    }
  };
  document.addEventListener("rapid:swapped", (event) => settle(event, false));
  document.addEventListener("rapid:error", (event) => settle(event, true));
})();
