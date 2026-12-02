/*
 * FileInput: the face over a native <input type="file">.
 *
 * [data-file-input] is the root. On every pick the chosen name goes into
 * [data-file-name] (one file: its name; several: data-label-files with
 * {n}; none: the stored file's name from data-file-stored, else
 * data-label-empty), the root gains or loses data-filled (CSS swaps
 * "Choose file" for "Change"), [data-file-clear] shows or hides, and with
 * a [data-file-preview] the first picked image is shown from an object
 * URL, revoked when it is replaced or cleared (a CSP needs
 * `img-src blob:`). With nothing picked the preview shows the stored
 * picture again (the URL in data-file-preview).
 *
 * Validation: a file larger than data-max-size (bytes) or one the
 * `accept` attribute does not list sets a custom validity on the input
 * (data-msg-max-size, data-msg-accept; {name}, {size} and {max} are
 * filled in, a size worded by the root's data-label-size-bytes, -kb and
 * -mb), so form.js reports it like any other rule and a plain form
 * will not submit it. The English in this file is only for hand-written
 * markup that left a label out. The check runs in the capture phase: the validity is
 * fresh when form.js reads it on the same event.
 *
 * Clearing empties the input, moves focus to it (the button that was
 * pressed hides) and, when the server already holds a file, checks the
 * [data-file-remove] flag (`<name>-remove=1`) so the server deletes it. A
 * new pick clears the flag. An input rendered with data-file-required is
 * required again once its stored file is removed.
 *
 * `file-input:change` ({ files: [{ name, size, type }], removed }) bubbles
 * from the root after every pick and every clear.
 */
(() => {
  /** root → { file, url }: the object URL its preview shows. */
  const urls = new Map();
  /** A clear in progress: its synthetic `change` must not report a second time. */
  let clearing = false;

  const fill = (pattern, values) => pattern.replace(/\{(\w+)\}/g, (all, key) => values[key] ?? all);

  /** A size as the root's labels word it (data-label-size-bytes, -kb, -mb; `{n}` is the number). */
  const bytes = (root, n) => {
    if (n < 1024) return fill(root?.getAttribute("data-label-size-bytes") || "{n} B", { n: String(n) });
    if (n < 1024 * 1024) {
      return fill(root?.getAttribute("data-label-size-kb") || "{n} KB", { n: String(Math.round(n / 1024)) });
    }
    return fill(root?.getAttribute("data-label-size-mb") || "{n} MB", {
      n: (n / (1024 * 1024)).toFixed(1).replace(/\.0$/, ""),
    });
  };

  /** The native `accept` rule, applied to a file that got past the picker (a drop, "All files"). */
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

  const inputOf = (root) => root.querySelector("input[type=file]");
  const filesOf = (input) => Array.from(input.files ?? []);

  function validate(input) {
    const files = filesOf(input);
    const accept = input.getAttribute("accept") || "";
    const max = Number(input.getAttribute("data-max-size")) || 0;
    const wrong = files.find((file) => !accepted(file, accept));
    const big = !wrong && max > 0 && files.find((file) => file.size > max);
    let message = "";
    if (wrong) {
      message = fill(input.getAttribute("data-msg-accept") || "{name} is not an accepted file type.", {
        name: wrong.name,
      });
    } else if (big) {
      const root = input.closest("[data-file-input]");
      message = fill(input.getAttribute("data-msg-max-size") || "{name} is larger than {max}.", {
        name: big.name,
        size: bytes(root, big.size),
        max: bytes(root, max),
      });
    }
    input.setCustomValidity(message);
  }

  function release(root) {
    const shown = urls.get(root);
    if (shown) URL.revokeObjectURL(shown.url);
    urls.delete(root);
  }

  /** The preview: the first picked image, else the stored picture while it is kept. */
  function preview(root, input, stored) {
    const slot = root.querySelector("[data-file-preview]");
    if (!slot) return;
    const files = filesOf(input);
    const file = files.find((f) => f.type.startsWith("image/"));
    if (urls.get(root)?.file !== file) release(root);
    let src = "";
    if (file && typeof URL.createObjectURL === "function") {
      if (!urls.has(root)) urls.set(root, { file, url: URL.createObjectURL(file) });
      src = urls.get(root).url;
    } else if (!files.length && stored) {
      src = slot.getAttribute("data-file-preview") || "";
    }
    let img = slot.querySelector("img");
    if (!src) {
      if (img) img.hidden = true;
      return;
    }
    if (!img) {
      img = document.createElement("img");
      img.className = "file-input__image";
      img.alt = "";
      slot.prepend(img);
    }
    if (img.getAttribute("src") !== src) img.src = src;
    img.hidden = false;
  }

  /** Bring the face in line with the input. */
  function paint(root) {
    const input = inputOf(root);
    if (!input) return;
    const files = filesOf(input);
    const flag = root.querySelector("[data-file-remove]");
    const stored = root.hasAttribute("data-file-stored") && !flag?.checked;
    const name = root.querySelector("[data-file-name]");
    if (name) {
      if (files.length > 1) {
        name.textContent = fill(root.getAttribute("data-label-files") || "{n} files", { n: String(files.length) });
      } else if (files.length === 1) name.textContent = files[0].name;
      else if (stored) name.textContent = root.getAttribute("data-file-stored");
      else name.textContent = root.getAttribute("data-label-empty") || "No file chosen";
    }
    const filled = files.length > 0 || stored;
    root.toggleAttribute("data-filled", filled);
    const clear = root.querySelector("[data-file-clear]");
    if (clear) clear.hidden = !filled;
    if (input.hasAttribute("data-file-required")) input.required = !stored;
    preview(root, input, stored);
  }

  function emit(root, input, removed) {
    root.dispatchEvent(
      new CustomEvent("file-input:change", {
        bubbles: true,
        detail: {
          files: filesOf(input).map((file) => ({ name: file.name, size: file.size, type: file.type })),
          removed,
        },
      }),
    );
  }

  // Capture: before form.js (a bubbling listener) reads the validity.
  document.addEventListener("input", (event) => {
    if (event.target?.matches?.("[data-file-input] input[type=file]")) validate(event.target);
  }, true);

  document.addEventListener("change", (event) => {
    const input = event.target;
    const root = input?.matches?.("input[type=file]") ? input.closest("[data-file-input]") : null;
    if (!root) return;
    validate(input);
    // A new file replaces the stored one; nothing is left to remove.
    const flag = root.querySelector("[data-file-remove]");
    if (flag && filesOf(input).length) flag.checked = false;
    paint(root);
    if (!clearing) emit(root, input, false);
  }, true);

  document.addEventListener("click", (event) => {
    const button = event.target.closest?.("[data-file-clear]");
    const root = button?.closest("[data-file-input]");
    if (!root) return;
    const input = inputOf(root);
    if (!input || input.disabled) return;
    const flag = root.querySelector("[data-file-remove]");
    if (flag) flag.checked = true;
    input.value = "";
    // The events a pick fires, so this script repaints and form.js re-checks.
    clearing = true;
    try {
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
    } finally {
      clearing = false;
    }
    // The button just hid: focus must not fall to <body>.
    input.focus();
    emit(root, input, Boolean(flag));
  });

  // A reset empties the input and unchecks the flag; the face follows once it has.
  document.addEventListener("reset", (event) => {
    const form = event.target;
    setTimeout(() => {
      form.querySelectorAll?.("[data-file-input]").forEach((root) => {
        const input = inputOf(root);
        if (input) validate(input);
        paint(root);
      });
    }, 0);
  });

  function initAll() {
    document.querySelectorAll("[data-file-input]").forEach((root) => {
      const input = inputOf(root);
      if (!input) return;
      validate(input);
      paint(root);
    });
    // Previews whose field a swap took away.
    for (const root of Array.from(urls.keys())) if (!root.isConnected) release(root);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initAll);
  else initAll();
  document.addEventListener("rapid:swapped", initAll);
})();
