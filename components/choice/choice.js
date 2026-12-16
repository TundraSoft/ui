/*
 * Choice: the two things a checkbox cannot say in HTML.
 *
 * Indeterminate: `indeterminate` is a DOM property with no attribute, so
 * Choice({ indeterminate }) renders [data-indeterminate] and this sets the
 * property on load and after a swap. The browser clears the property when
 * the box is changed; the hook is dropped then too, so a later swap
 * elsewhere does not bring the dash back.
 *
 * Select all: a checkbox with [data-choice-parent="<name>"] stands for the
 * checkboxes of that name in its form (the whole page when it has no
 * form). Changing it checks or clears every enabled one; changing one of
 * them makes it checked (all), unchecked (none) or indeterminate (some).
 * Its state is derived from them on load, after a swap and after a form
 * reset. `choice:change` ({ checked, count, total }) fires on it whenever
 * the picture changes. The listener runs in the capture phase so a script
 * that submits on `change` (autosubmit.js) posts the boxes as they now are.
 *
 * A box a person checks pops once (`.is-popping`, uiMotion.beat); one
 * rendered checked, or checked by its select-all parent, does not.
 */
(() => {
  const PARENT = "input[type=checkbox][data-choice-parent]";

  /** The enabled checkboxes a parent stands for. */
  function childrenOf(parent) {
    const name = parent.getAttribute("data-choice-parent");
    if (!name) return [];
    const pool = parent.form ? Array.from(parent.form.elements) : Array.from(document.querySelectorAll("input"));
    return pool.filter((el) =>
      el !== parent && el.type === "checkbox" && el.name === name && !el.disabled && (parent.form || !el.form)
    );
  }

  /** The parents of a checkbox: same name, same form. */
  function parentsOf(box) {
    if (!box.name) return [];
    return Array.from(document.querySelectorAll(PARENT)).filter((parent) =>
      parent !== box && parent.getAttribute("data-choice-parent") === box.name && parent.form === box.form
    );
  }

  function reflect(parent, announce) {
    const boxes = childrenOf(parent);
    if (!boxes.length) return;
    const count = boxes.filter((box) => box.checked).length;
    const checked = count === boxes.length;
    const mixed = count > 0 && !checked;
    const changed = parent.checked !== checked || parent.indeterminate !== mixed;
    parent.checked = checked;
    parent.indeterminate = mixed;
    parent.removeAttribute("data-indeterminate");
    if (announce && changed) emit(parent, count, boxes.length);
  }

  function emit(parent, count, total) {
    parent.dispatchEvent(
      new CustomEvent("choice:change", { bubbles: true, detail: { checked: parent.checked, count, total } }),
    );
  }

  document.addEventListener("change", (event) => {
    const box = event.target;
    if (!box?.matches?.("input[type=checkbox]")) return;
    box.removeAttribute("data-indeterminate");
    // The pop answers a person's change, never a box rendered checked.
    if (box.checked && box.matches(".choice__input")) globalThis.uiMotion?.beat(box, "is-popping");
    if (box.matches(PARENT)) {
      const boxes = childrenOf(box);
      boxes.forEach((child) => {
        child.checked = box.checked;
        child.indeterminate = false;
        child.removeAttribute("data-indeterminate");
      });
      emit(box, box.checked ? boxes.length : 0, boxes.length);
    }
    parentsOf(box).forEach((parent) => reflect(parent, true));
  }, true);

  // A reset puts every box back; the parents follow once it has.
  document.addEventListener("reset", (event) => {
    const form = event.target;
    setTimeout(() => form.querySelectorAll?.(PARENT).forEach((parent) => reflect(parent, false)), 0);
  });

  globalThis.uiInit("input[type=checkbox][data-indeterminate]", (box) => {
    box.indeterminate = true;
  });
  globalThis.uiInit(PARENT, (parent) => reflect(parent, false));
  // A swap may have replaced only a group's children: every parent follows.
  document.addEventListener("rapid:swapped", () => {
    document.querySelectorAll(PARENT).forEach((parent) => reflect(parent, false));
  });
})();
