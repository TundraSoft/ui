/* Select: keeps the native <select> (the submitted value) and the
 * combobox UI (what the user sees) in step. A pick in the UI sets the
 * native value and fires `change` on it, so anything listening to the
 * native control (filter.js, a form's own script) sees a normal select;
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
 * an option that keeps its value keeps its lead. */
(() => {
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
    const native = select?.querySelector(".select__native");
    if (!native) return;
    const value = event.detail?.value ?? "";
    if (native.value !== value) {
      native.value = value;
      native.dispatchEvent(new Event("change", { bubbles: true }));
      native.dispatchEvent(new Event("input", { bubbles: true }));
    }
  });

  // native → UI
  function mirror(native) {
    const select = native.closest("[data-select]");
    const u = ui(select);
    if (!u) return;
    const value = native.value;
    const picked = u.options.find((o) => o.getAttribute("data-value") === value);
    const label = picked
      ? (picked.querySelector(".combobox__option-label")?.textContent ?? picked.textContent).trim()
      : "";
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
    if (clear) {
      clear.hidden = !picked || !value || native.disabled;
      clear.disabled = native.disabled;
    }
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
    if (event.target.matches?.(".select__native")) mirror(event.target);
  });
  /** The native control's options as the list should show them (the placeholder left out). */
  function nativeRows(native, placeholder) {
    const rows = [];
    for (const el of native.children) {
      const group = el.tagName === "OPTGROUP" ? el.label : undefined;
      const opts = group === undefined ? [el] : [...el.children];
      for (const o of opts) {
        if (o.tagName !== "OPTION") continue;
        if (placeholder && o.value === "" && o.disabled && !rows.length && group === undefined) continue;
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

  const same = (a, b) =>
    a.length === b.length &&
    a.every((r, i) =>
      r.value === b[i].value && r.label === b[i].label && r.disabled === b[i].disabled && r.group === b[i].group
    );

  /** Rebuild the list from the native options when they changed; true when it did. */
  function rebuild(native) {
    const select = native.closest("[data-select]");
    const u = ui(select);
    const template = select?.querySelector("template[data-select-option]");
    const listbox = u?.root.querySelector(".combobox__options[role='listbox']");
    if (!u || !template || !listbox) return false;
    const rows = nativeRows(native, u.input?.hasAttribute("data-placeholder"));
    if (same(rows, listRows(listbox))) return false;
    const leads = new Map(
      u.options.map((o) => [o.getAttribute("data-value"), o.querySelector(".combobox__option-lead")]),
    );
    const tones = new Map(u.options.map((o) => [o.getAttribute("data-value"), o.getAttribute("data-tone")]));
    const base = u.input?.id ?? native.id.replace(/-native$/, "");
    const emptyText = listbox.querySelector(".combobox__empty:not([data-combobox-note])")?.textContent ??
      listbox.getAttribute("data-combobox-empty") ?? "No matches.";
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
      const lead = leads.get(row.value);
      if (lead) option.prepend(lead.cloneNode(true));
      const tone = tones.get(row.value);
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
      count.textContent = (n === 1
        ? count.getAttribute("data-label-match-one") ?? "{n} match"
        : count.getAttribute("data-label-match-other") ?? "{n} matches").replace("{n}", String(n));
    }
    return true;
  }

  document.addEventListener("select:refresh", (event) => {
    const native = event.target;
    if (!native.matches?.(".select__native")) return;
    // An open list being rebuilt under the pointer is closed first.
    if (rebuild(native)) {
      const u = ui(native.closest("[data-select]"));
      if (u?.input?.getAttribute("aria-expanded") === "true") u.input.click();
    }
    mirror(native);
  });
  // clearable: the × empties the field, like picking the placeholder.
  document.addEventListener("click", (event) => {
    const clear = event.target.closest?.("[data-select-clear]");
    const select = clear?.closest("[data-select]");
    const native = select?.querySelector(".select__native");
    if (!native || clear.disabled) return;
    const u = ui(select);
    if (u?.input?.getAttribute("aria-expanded") === "true") u.input.click();
    native.value = "";
    native.dispatchEvent(new Event("change", { bubbles: true }));
    native.dispatchEvent(new Event("input", { bubbles: true }));
    u?.input?.focus({ preventScroll: true });
  });

  // A form reset puts the native control back without a `change`.
  document.addEventListener("reset", (event) => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) return;
    setTimeout(() => {
      if (event.defaultPrevented) return;
      for (const control of form.elements) if (control.matches?.(".select__native")) mirror(control);
    }, 0);
  });

  // Type-ahead on the read-only field.
  let buffer = "";
  let lastKey = 0;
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
    const now = Date.now();
    // A space starts nothing: it opens the list (the button's own click).
    if (event.key === " " && now - lastKey > 600) return;
    buffer = now - lastKey > 600 ? event.key : buffer + event.key;
    lastKey = now;
    const select = input.closest("[data-select]");
    const u = ui(select);
    const hit = u?.options.find((o) =>
      o.getAttribute("aria-disabled") !== "true" &&
      (o.querySelector(".combobox__option-label")?.textContent ?? o.textContent).trim().toLowerCase().startsWith(
        buffer.toLowerCase(),
      )
    );
    if (hit) hit.click();
    event.preventDefault();
  });
})();
