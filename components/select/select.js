/* Select: keeps the native <select> (the submitted value) and the
 * combobox UI (what the user sees) in step. A pick in the UI sets the
 * native value and fires `input` and `change` on it, so anything listening
 * to the native control (filter.js, a form's own script) sees a normal
 * select, then `select:change` (`detail: { value }`) on the root — also
 * when the × empties the field, never for a form reset or a refresh;
 * a programmatic/autofill change on the native control repaints the UI.
 * Typing on the button starts a search: it opens the list and sends the
 * keys to its search box (combobox.js filters). With `searchable: false`
 * it jumps to the first option starting with those letters instead, like
 * a native select does. An option's `lead` (a flag,
 * an avatar) is cloned from the list into the closed field so the field
 * shows what the list showed.
 *
 * A script that sets the native control's `value` or `disabled` itself
 * (no `change`, because nothing was picked) dispatches `select:refresh`
 * on it, and the UI follows both — the editor's block-style picker does
 * this as the caret moves between paragraphs and headings. A script that
 * refills the native control's <option>s (a list that depends on another
 * field) dispatches the same event: when the options differ from the
 * list's, the list is rebuilt from them (value, label, disabled, optgroup
 * headings) by cloning the Select's own <template data-select-option>, and
 * an option that keeps its value keeps its lead.
 *
 * @event select:change { value }: on the root when a person picks an option
 * @listens select:refresh: sent to the native `<select>` after a script changed
 *   its value, options or `disabled`; the button and list follow
 */
(() => {
  const NATIVE = ".select__native";
  const labelOf = (o) => (o.querySelector(".combobox__option-label")?.textContent ?? o.textContent).trim();
  /** What a pick on the native control tells its listeners. */
  function fire(native) {
    native.dispatchEvent(new Event("input", { bubbles: true }));
    native.dispatchEvent(new Event("change", { bubbles: true }));
    native.closest("[data-select]")?.dispatchEvent(
      new CustomEvent("select:change", { bubbles: true, detail: { value: native.value } }),
    );
  }
  /** An open list is closed (the button's own click toggles it). */
  function shut(u) {
    if (u?.input?.getAttribute("aria-expanded") === "true") u.input.click();
  }

  function ui(select) {
    const root = select.querySelector("[data-select-ui]");
    return root
      ? {
        root,
        input: root.querySelector("[role='combobox']"),
        hidden: root.querySelector("[data-combobox-value]"),
        options: Array.from(root.querySelectorAll("[role='option']")),
      }
      : null;
  }

  // UI → native
  document.addEventListener("combobox:pick", (event) => {
    const select = event.target.closest?.("[data-select]");
    const native = select?.querySelector(NATIVE);
    if (!native) return;
    const value = event.detail?.value ?? "";
    if (native.value !== value) {
      native.value = value;
      fire(native);
    }
  });

  // native → UI
  function mirror(native) {
    const select = native.closest("[data-select]");
    const u = ui(select);
    if (!u) return;
    const value = native.value;
    const picked = u.options.find((o) => o.getAttribute("data-value") === value);
    const label = picked ? labelOf(picked) : "";
    if (u.hidden) u.hidden.value = value;
    const text = u.input?.querySelector("[data-select-text]");
    if (text) {
      text.textContent = label || u.input.getAttribute("data-placeholder") || "";
      text.classList.toggle("select__text--placeholder", !label);
    }
    // The pick's tone dot (SelectOption.tone) beside the closed value.
    const tone = select.querySelector("[data-select-tone]");
    if (tone) {
      const t = picked?.getAttribute("data-tone");
      if (t) tone.setAttribute("data-tone", t);
      else tone.removeAttribute("data-tone");
      tone.hidden = !t;
    }
    // clearable: the × shows while there is something to clear.
    const clear = select.querySelector("[data-select-clear]");
    if (clear) clear.disabled = native.disabled;
    showClear(select, picked && value);
    const slot = select.querySelector("[data-select-lead]");
    if (slot) {
      const lead = picked?.querySelector(".combobox__option-lead");
      slot.replaceChildren(...(lead ? [...lead.cloneNode(true).childNodes] : []));
    }
    u.options.forEach((o) => o.setAttribute("aria-selected", String(o === picked)));
    if (u.input && u.input.disabled !== native.disabled) {
      u.input.disabled = native.disabled;
      select.classList.toggle("select--disabled", native.disabled);
    }
  }
  document.addEventListener("change", (event) => {
    if (event.target.matches?.(NATIVE)) mirror(event.target);
  });
  /**
   * The native control's options as the list should show them (the
   * placeholder left out). An option outside any optgroup that follows one
   * is under its heading in the list, which has no line to end a group with.
   */
  function nativeRows(native, placeholder) {
    const rows = [];
    let group;
    for (const el of native.children) {
      const grouped = el.tagName === "OPTGROUP";
      if (grouped && el.label.trim()) group = el.label.trim();
      for (const o of grouped ? el.children : [el]) {
        if (o.tagName !== "OPTION") continue;
        if (placeholder && o.value === "" && o.disabled && !rows.length && !grouped) continue;
        rows.push({ value: o.value, label: o.label || o.textContent.trim(), disabled: o.disabled, group });
      }
    }
    return rows;
  }

  function listRows(listbox) {
    let group;
    const rows = [];
    for (const el of listbox.children) {
      if (el.classList.contains("combobox__group")) group = el.textContent.trim();
      else if (el.matches(".combobox__option:not(.combobox__option--create)")) {
        rows.push({
          value: el.getAttribute("data-value") ?? "",
          label: (el.querySelector(".combobox__option-label")?.textContent ?? "").trim(),
          disabled: el.getAttribute("aria-disabled") === "true",
          group,
        });
      }
    }
    return rows;
  }

  /** Rebuild the list from the native options when they changed; true when it did. */
  function rebuild(native) {
    const select = native.closest("[data-select]");
    const u = ui(select);
    const template = select?.querySelector("template[data-select-option]");
    const listbox = u?.root.querySelector(".combobox__options[role='listbox']");
    if (!u || !template || !listbox) return false;
    const rows = nativeRows(native, u.input?.hasAttribute("data-placeholder"));
    // Both lists are built the same way, so their JSON is equal exactly when every row is.
    if (JSON.stringify(rows) === JSON.stringify(listRows(listbox))) return false;
    // An option that keeps its value keeps its lead and tone.
    const was = new Map(u.options.map((o) => [o.getAttribute("data-value"), o]));
    const base = u.input?.id ?? native.id.replace(/-native$/, "");
    const emptyText = listbox.querySelector(".combobox__empty:not([data-combobox-note])")?.textContent ??
      listbox.getAttribute("data-label-empty") ?? "No matches.";
    listbox.querySelectorAll(
      ".combobox__option:not(.combobox__option--create), .combobox__group, .combobox__empty",
    ).forEach((el) => el.remove());
    const before = listbox.querySelector(".combobox__option--create, .combobox__more, .combobox__hints");
    let group;
    rows.forEach((row, i) => {
      if (row.group !== undefined && row.group !== group) {
        const heading = document.createElement("div");
        heading.className = "combobox__group";
        heading.setAttribute("role", "presentation");
        heading.textContent = row.group;
        listbox.insertBefore(heading, before);
      }
      group = row.group;
      const option = template.content.firstElementChild.cloneNode(true);
      option.id = `${base}-opt-${i}`;
      option.setAttribute("data-value", row.value);
      if (row.disabled) option.setAttribute("aria-disabled", "true");
      option.querySelector(".combobox__option-label").textContent = row.label;
      const lead = was.get(row.value)?.querySelector(".combobox__option-lead");
      if (lead) option.prepend(lead.cloneNode(true));
      const tone = was.get(row.value)?.getAttribute("data-tone");
      if (tone) {
        option.setAttribute("data-tone", tone);
        const dot = document.createElement("span");
        dot.className = "combobox__tone";
        dot.setAttribute("aria-hidden", "true");
        option.prepend(dot);
      }
      listbox.insertBefore(option, before);
    });
    if (!rows.length) {
      const empty = document.createElement("div");
      empty.className = "combobox__empty";
      empty.setAttribute("role", "option");
      empty.setAttribute("aria-disabled", "true");
      empty.textContent = emptyText;
      listbox.insertBefore(empty, before);
    }
    const count = listbox.querySelector(".combobox__count");
    if (count && !count.hasAttribute("data-combobox-total")) {
      const n = rows.length;
      const text = n === 1
        ? count.getAttribute("data-label-match-one") ?? "{n} match"
        : count.getAttribute("data-label-match-other") ?? "{n} matches";
      count.textContent = globalThis.uiFormat.fill(text, { n });
    }
    return true;
  }

  document.addEventListener("select:refresh", (event) => {
    const native = event.target;
    if (!native.matches?.(NATIVE)) return;
    // An open list being rebuilt under the pointer is closed first.
    if (rebuild(native)) shut(ui(native.closest("[data-select]")));
    mirror(native);
  });
  // clearable: the × empties the field, like picking the placeholder.
  const showClear = globalThis.uiPicker.clearable("[data-select]", {
    button: "[data-select-clear]",
    clear: (select) => {
      const native = select.querySelector(NATIVE);
      shut(ui(select));
      native.value = "";
      fire(native);
    },
    focus: (select) => ui(select)?.input,
  });

  // A form reset puts the native control back without a `change`.
  globalThis.uiReset("[data-select]", (select) => {
    const native = select.querySelector(NATIVE);
    if (native) mirror(native);
  });

  // Type-ahead on the read-only field.
  document.addEventListener("keydown", (event) => {
    const input = event.target;
    if (!input.matches?.("[data-select-ui] [role='combobox']")) return;
    if (event.defaultPrevented) return;
    if (event.key.length !== 1 || event.metaKey || event.ctrlKey || event.altKey) return;
    const search = input.closest("[data-select-ui]").querySelector("[data-combobox-search]");
    if (search) {
      // Space still opens/toggles (the button's own click).
      if (event.key === " ") return;
      event.preventDefault();
      if (input.getAttribute("aria-expanded") !== "true") input.click(); // opens, clears the box
      search.focus({ preventScroll: true });
      search.value += event.key;
      search.dispatchEvent(new Event("input", { bubbles: true }));
      return;
    }
    const options = ui(input.closest("[data-select]"))?.options.filter((o) =>
      o.getAttribute("aria-disabled") !== "true"
    ) ?? [];
    const hit = globalThis.uiKeys.typeahead(event, options, {
      label: labelOf,
      within: input,
      current: options.find((o) => o.getAttribute("aria-selected") === "true"),
    });
    if (hit === undefined) return; // Space opens the list (the button's own click)
    event.preventDefault();
    hit?.click();
  });
})();
