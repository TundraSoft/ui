/*
 * Dropzone: drag-over highlight, a row for every picked file and what
 * happens to it on the way up. The actual upload is the form's job — the
 * real <input type="file"> covers the area, so click and keyboard open
 * the picker with no script at all.
 *
 * Picked files: on `change` each file gets a row, a clone of the one the
 * server rendered into the dropzone's <template data-dropzone-row> (so the
 * row is drawn in one place, the template), filled with the file's name,
 * size and type tag. Its Remove ([data-dropzone-remove]) takes the file out
 * of the input; on a server-rendered row without a route the same button
 * only takes the row away. A form reset clears the rows with the input.
 *
 * Upload progress: when a form[data-action] holding picked files submits
 * and rAPId's runtime sends the request (`rapid:request`), those rows turn
 * pending, and `rapid:progress` fills their bars. A total the browser
 * cannot compute leaves the bar indeterminate. Bytes reach 100% before the
 * server has answered, so the rows stay pending until the reply replaces
 * them with the server's own rows, or a failure marks them. Without the
 * runtime the submit is a plain navigation and none of this runs.
 *
 * Wording comes from attributes on the dropzone (Dropzone({ labels })):
 * data-label-remove and data-label-uploading (`{name}` is the file),
 * data-label-failed, and the sizes data-label-size-bytes,
 * data-label-size-kb and data-label-size-mb (`{n}` is the number). The
 * English below is only for hand-written markup that left them out.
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

  /* ------------------------------------------------ what is accepted */
  // The picker filters by `accept`; a drop onto the input does not. Every
  // pick is checked (uiFiles.check) against accept, data-max-size and
  // data-max-files, in the words of data-msg-accept, data-msg-max-size and
  // data-msg-max-files, and the first problem is the input's custom
  // validity, so the validator reports it and the submit waits.

  const inputOf = (zone) => zone.querySelector("input[type=file]");
  const check = (zone) => globalThis.uiFiles.check(inputOf(zone), zone);

  // Capture: the validity is current before form.js reads it on the same change.
  document.addEventListener("change", (event) => {
    const zone = event.target.matches?.(".dropzone__input") && event.target.closest("[data-dropzone]");
    if (!zone) return;
    check(zone);
    draw(zone);
  }, true);

  /* --------------------------------------------- rows of picked files */

  /** A label the template rendered on the dropzone, with its `{key}` placeholders filled. */
  const label = (zone, name, fallback, values) => globalThis.uiFormat.fill(zone.getAttribute(name) || fallback, values);

  const PICKED = "[data-dropzone-picked]";
  const pickedRows = (zone) => [...zone.querySelectorAll(PICKED)];

  /** The row's structure, for a dropzone written by hand without the template. */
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
      "dropzone__file",
      el("span", "dropzone__file-icon"),
      el("span", "dropzone__file-body", line, bar),
    );
  }

  /** Waiting in the input (Remove, no bar) or on its way up (a bar, no Remove). */
  function setPending(row, pending) {
    row.classList.toggle("dropzone__file--pending", pending);
    const bar = row.querySelector("progress");
    if (bar) bar.hidden = !pending;
    const remove = row.querySelector("[data-dropzone-remove]");
    if (remove) remove.hidden = pending;
  }

  function rowOf(zone, file) {
    const template = zone.querySelector("template[data-dropzone-row]");
    const row = template?.content?.firstElementChild?.cloneNode(true) ?? bareRow();
    const set = (selector, text) => {
      const el = row.querySelector(selector);
      if (el) el.textContent = text;
    };
    row.setAttribute("data-dropzone-picked", "");
    set(".dropzone__file-icon", (file.name.split(".").pop() || "").slice(0, 4).toLowerCase());
    set(".dropzone__file-name", file.name);
    set(".dropzone__file-size", globalThis.uiFiles.size(zone, file.size));
    row.querySelector("progress")?.setAttribute(
      "aria-label",
      label(zone, "data-label-uploading", "Uploading {name}", { name: file.name }),
    );
    row.querySelector("[data-dropzone-remove]")?.setAttribute(
      "aria-label",
      label(zone, "data-label-remove", "Remove {name}", { name: file.name }),
    );
    setPending(row, false);
    return row;
  }

  /** One row per file the input holds, after the server's own rows. */
  function draw(zone) {
    const files = [...(inputOf(zone)?.files ?? [])];
    pickedRows(zone).forEach((row) => row.remove());
    let list = zone.querySelector(".dropzone__files");
    if (files.length && !list) {
      list = document.createElement("div");
      list.className = "dropzone__files";
      zone.append(list);
    }
    list?.append(...files.map((file) => rowOf(zone, file)));
    if (list && !list.children.length) list.remove();
  }

  document.addEventListener("click", (event) => {
    const row = event.target.closest?.("[data-dropzone-remove]")?.closest(".dropzone__file");
    const zone = row?.closest("[data-dropzone]");
    if (!zone) return;
    const at = [...zone.querySelectorAll(".dropzone__file")].indexOf(row);
    if (row.matches(PICKED)) globalThis.uiFiles.drop(inputOf(zone), pickedRows(zone).indexOf(row));
    else row.remove();
    // The button is gone: on to the next row's, else the area.
    const next = zone.querySelectorAll(".dropzone__file")[at]?.querySelector(".dropzone__remove");
    globalThis.uiFocus.to(next, inputOf(zone));
  });

  globalThis.uiReset("[data-dropzone]", (zone) => {
    check(zone);
    draw(zone);
  });
  // A page the browser restores can come back with its picks.
  globalThis.uiInit("[data-dropzone]", (zone) => {
    if (inputOf(zone)?.files?.length) {
      check(zone);
      draw(zone);
    }
  });

  /* ------------------------------------------------ upload progress */

  // Capture: the watch stands before the runtime's own listener sends the request.
  document.addEventListener("submit", (event) => {
    const form = event.target;
    if (!form?.matches?.("form[data-action]")) return;
    const zones = [...form.querySelectorAll("[data-dropzone]")].filter((zone) => inputOf(zone)?.files?.length);
    if (!zones.length) return;
    const watch = globalThis.uiRequests.watch(event.submitter ?? form, form);
    const each = (run) =>
      zones.filter((zone) => zone.isConnected).forEach((zone) => pickedRows(zone).forEach((r) => run(r, zone)));
    watch.start = () => {
      zones.forEach(draw); // afresh: a second try starts without the first one's failure
      each((row) => setPending(row, true));
    };
    watch.progress = (share) =>
      each((row) => {
        const bar = row.querySelector("progress");
        if (!bar) return;
        if (share === null) bar.removeAttribute("value");
        else bar.value = Math.round(share * 100);
      });
    watch.done = (ok) =>
      each((row, zone) => {
        setPending(row, false); // still here: the reply went elsewhere, or failed
        if (ok) return;
        row.classList.add("dropzone__file--error");
        row.querySelector("progress")?.remove();
        const message = document.createElement("span");
        message.className = "dropzone__file-error";
        message.textContent = label(zone, "data-label-failed", "Upload failed", {});
        row.querySelector(".dropzone__file-body")?.append(message);
      });
  }, true);
})();
