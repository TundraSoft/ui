/*
 * form[data-autosubmit] (Form({ autosubmit })) submits itself when a
 * choice changes — a select (the Select's native control fires `change`
 * on every pick), a radio (Segmented), a checkbox, a date, time or month
 * picker (a range once both ends are picked; a date or a time typed into
 * its parts once focus leaves the picker, not per keystroke — "1" on the
 * way to "14" is not a choice), a Combobox that holds one value (a pick,
 * its ×, or its text emptied), a NumberInput's − / + or a drag on its label
 * (once, when a run of presses has settled: `number:step`) — but never on
 * typing: a text, number or search box submits on Enter, as forms do. The
 * browser stops doing that in a form with no submit button as soon as it
 * holds two text boxes, and a date is three, so Enter is answered here in
 * such a form. `requestSubmit()` goes
 * through the whole submit path, so form.js validation, a data-confirm and
 * the rAPId runtime (a form[data-action] is swapped, not navigated) all
 * see a normal submit.
 */
(() => {
  const TYPED = new Set(["text", "search", "email", "url", "tel", "password", "number"]);

  // Number fields changed since their form was last submitted: a run of
  // presses that settles after the form went out some other way sends nothing.
  const unsent = new WeakSet();
  document.addEventListener("number:step", (event) => {
    const field = event.target;
    const form = field.form;
    if (!form?.matches("[data-autosubmit]") || field.closest("[data-autosubmit-skip]")) return;
    if (unsent.has(field)) form.requestSubmit();
  });
  document.addEventListener("submit", (event) => {
    for (const control of event.target.elements ?? []) unsent.delete(control);
  }, true);

  document.addEventListener("change", (event) => {
    const control = event.target;
    if (control?.closest?.("[data-number-input]")) unsent.add(control);
    const form = control?.closest?.("form[data-autosubmit]");
    if (!form || control.form !== form) return;
    if (control.tagName === "TEXTAREA" || (control.tagName === "INPUT" && TYPED.has(control.type))) return;
    if (control.closest("[data-autosubmit-skip]")) return;
    // A hidden value is a choice only when a picker wrote it (a date, time
    // or month picker keeps its value in one). A Combobox's hidden value is
    // not: it is `combobox:change` below.
    if ((control.type === "hidden" || control.closest(PICKER)) && !pickerChoice(control)) return;
    const typing = typedIn(control);
    if (typing) {
      waiting.set(typing, form);
      return;
    }
    form.requestSubmit();
  });

  // A date or a time being typed: the picker (a DateTimePicker around both
  // counts as one) whose part has focus while its value changes.
  // The picker pads a lone digit as its part is left, which may change the
  // value while focus is between two elements: that was typed too.
  const waiting = new Map(); // picker root → its form, until focus leaves
  const PART = ".timepicker__part, .datepicker__part";
  const pickerOf = (el) =>
    el.closest?.("[data-datetimepicker]") ?? el.closest?.("[data-timepicker], [data-datepicker]");
  let leaving = null; // the picker whose part focus is moving out of
  function typedIn(control) {
    const root = pickerOf(control);
    const active = document.activeElement;
    return root && (root === leaving || (active?.matches?.(PART) && root.contains(active))) ? root : null;
  }
  document.addEventListener("focusout", (event) => {
    const root = pickerOf(event.target);
    if (!root) return;
    if (event.target.matches(PART)) leaving = root;
    // Safari: a press on the picker's own toggle leaves focus nowhere.
    const pressed = !event.relatedTarget && globalThis.uiPointer.pressedIn(root);
    // After the picker's own blur (it pads the parts, closes its list).
    setTimeout(() => {
      leaving = null;
      const form = waiting.get(root);
      if (!form || pressed || root.contains(document.activeElement)) return;
      waiting.delete(root);
      if (form.isConnected) form.requestSubmit();
    }, 0);
  }, true);
  // Submitted some other way (Enter in a part): nothing left to send.
  document.addEventListener("submit", (event) => {
    for (const [root, form] of waiting) if (form === event.target) waiting.delete(root);
  }, true);

  const PICKER = "[data-datepicker], [data-timepicker], [data-monthpicker], [data-datetimepicker]";
  function pickerChoice(input) {
    const picker = input.closest(PICKER);
    if (!picker) return false;
    // A DateTimePicker reports once, through its whole value, not per half.
    if (picker.parentElement?.closest("[data-datetimepicker]")) return false;
    if (picker.matches("[data-datetimepicker]")) return input.matches("[data-datetime-value]");
    // A range waits for its end (a first pick is half a choice).
    const end = picker.querySelector("[data-datepicker-end], [data-monthpicker-end]");
    return !end || input === end || !input.value || end.value !== "";
  }

  // A Combobox that holds one value (not a Select: its native control
  // fired `change` above) keeps it in a hidden input and says when it is
  // another one. A multi field says `values`: its picks do not submit.
  document.addEventListener("combobox:change", (event) => {
    const root = event.target;
    if (event.detail?.value === undefined || root?.closest?.("[data-select]")) return;
    root?.closest?.("form[data-autosubmit]")?.requestSubmit();
  });

  // Enter, where the browser would not submit (see the top). On `window`:
  // after the field's own keys, so a list that took the Enter keeps it and
  // a date is whole.
  const BLOCKS = new Set([...TYPED, "date", "month", "week", "time", "datetime-local"]);
  addEventListener("keydown", (event) => {
    const box = event.target;
    if (event.key !== "Enter" || event.defaultPrevented || event.isComposing || event.repeat) return;
    if (globalThis.uiKeys.modified(event) || box.tagName !== "INPUT" || !TYPED.has(box.type)) return;
    const form = box.form;
    if (!form?.matches("[data-autosubmit]")) return;
    const fields = Array.from(form.elements);
    if (fields.some((el) => el.type === "submit") || form.querySelector("input[type=image]")) return;
    if (fields.filter((el) => el.tagName === "INPUT" && BLOCKS.has(el.type)).length < 2) return;
    event.preventDefault();
    form.requestSubmit();
  });
})();
