/*
 * Choice: the three things a checkbox cannot say in HTML.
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
 * At least, or at most, so many: ChoiceGroup({ min, max }) (and
 * ChoiceCardGroup's) renders [data-choice-min="<n>"] and
 * [data-choice-max="<n>"] on the group. While fewer or more of its boxes are
 * ticked, one of them, the first that is not disabled ([data-choice-reports]),
 * carries the message (`data-label-min`, `data-label-max`) as a custom
 * validity (no box is refused a tick), so a plain form shows the browser's
 * bubble and form.js one message under the group; the others are left out of
 * its checks (`data-validate-skip`). A disabled
 * box neither counts nor is asked for, so a group that is all disabled is
 * not checked. It is worked out again on every tick, after a form reset, and
 * when boxes come, go or are switched on or off (a swap, show-when.js).
 *
 * A box a person checks pops once (`.is-popping`, uiMotion.beat); one
 * rendered checked, or checked by its select-all parent, does not.
 *
 * @event choice:change { checked, count, total }: on a select-all checkbox when
 *   it or one of its boxes changes
 * @event validate:check: on the box that speaks for a counted group, for form.js
 *   to look at the group again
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
    if (box.checked && box.matches(".choice__input")) globalThis.uiMotion.beat(box, "is-popping");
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

  /* ----------------------------------- at least, or at most, so many */
  const COUNTED = ":is([data-choice-min], [data-choice-max])";
  const REPORTS = "data-choice-reports";

  /** The box that speaks for a group, with the group's validity on it. */
  function refreshCount(group) {
    const boxes = Array.from(group.querySelectorAll("input[type=checkbox]"));
    const live = boxes.filter((box) => !box.disabled && !box.hasAttribute("data-choice-parent"));
    const last = boxes.find((box) => box.hasAttribute(REPORTS));
    const reporter = live[0] ?? last; // none left to tick: the last one takes its message back
    if (!reporter) return null;
    const need = Math.min(Number(group.getAttribute("data-choice-min")) || 0, live.length);
    const most = Number(group.getAttribute("data-choice-max")) || Infinity;
    const ticked = live.filter((box) => box.checked).length;
    let wrong = "";
    if (ticked < need) wrong = group.getAttribute("data-label-min") || `Pick at least ${need}.`;
    else if (ticked > most) wrong = group.getAttribute("data-label-max") || `Pick no more than ${most}.`;
    if (last && last !== reporter) {
      last.removeAttribute(REPORTS);
      last.removeAttribute("aria-invalid");
      last.classList.remove(`${last.classList[0]}--invalid`);
      last.setCustomValidity("");
      const described = (last.getAttribute("aria-describedby") ?? "").split(" ").filter((id) =>
        id && id !== `${group.id}-error`
      );
      if (described.length) last.setAttribute("aria-describedby", described.join(" "));
      else last.removeAttribute("aria-describedby");
    }
    // A box that is required on its own still answers for itself.
    for (const box of boxes) box.toggleAttribute("data-validate-skip", box !== reporter && !box.required);
    reporter.setAttribute(REPORTS, "");
    reporter.setCustomValidity(wrong);
    if (last?.dataset.touched !== undefined && (last !== reporter || !live.length)) recheck(reporter);
    return reporter;
  }
  /** Have form.js look at the group again (it ignores a plain form). */
  const recheck = (box) => box.dispatchEvent(new CustomEvent("validate:check", { bubbles: true }));

  const countObserver = new MutationObserver((records) => {
    new Set(records.map(({ target }) => target.closest(COUNTED))).forEach((group) => group && refreshCount(group));
  });
  let unnamed = 0;
  globalThis.uiInit(COUNTED, (group) => {
    group.id ||= `choice-group-${++unnamed}`; // form.js keys the group's one message by it
    refreshCount(group);
    countObserver.observe(group, { subtree: true, childList: true, attributes: true, attributeFilter: ["disabled"] });
  });
  globalThis.uiReset(COUNTED, refreshCount);
  // `input` comes first, and form.js reads the validity on it.
  document.addEventListener("input", (event) => {
    const group = event.target.closest?.(COUNTED);
    if (group) refreshCount(group);
  }, true);
  // A tick anywhere in the group answers for all of it. One in a select-all
  // box may have ticked a group's boxes from outside, hence every group.
  document.addEventListener("change", (event) => {
    if (!event.target.matches?.("input[type=checkbox]")) return;
    const own = event.target.closest(COUNTED);
    const groups = event.target.matches(PARENT) ? document.querySelectorAll(COUNTED) : own ? [own] : [];
    groups.forEach((group) => {
      const reporter = refreshCount(group);
      if (reporter && (reporter.dataset.touched !== undefined || (group === own && reporter.validity.valid))) {
        recheck(reporter);
      }
    });
  }, true);

  // A reset puts every box back; the parents follow once it has.
  globalThis.uiReset(PARENT, (parent) => reflect(parent, false));

  globalThis.uiInit("input[type=checkbox][data-indeterminate]", (box) => {
    box.indeterminate = true;
  });
  globalThis.uiInit(PARENT, (parent) => reflect(parent, false));
  // A swap may have replaced only a group's children: every parent follows.
  document.addEventListener("rapid:swapped", () => {
    document.querySelectorAll(PARENT).forEach((parent) => reflect(parent, false));
  });
})();
