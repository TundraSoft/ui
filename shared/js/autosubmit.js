/*
 * form[data-autosubmit] (Form({ autosubmit })) submits itself when a
 * choice changes — a select (the Select's native control fires `change`
 * on every pick), a radio (Segmented), a checkbox, a date, time or month
 * picker (a range once both ends are picked; a time typed into its
 * segments once focus leaves the picker, not per keystroke — "1" on the
 * way to "14" is not a choice) — and on a Combobox pick,
 * but never on typing: a text or search box submits on
 * Enter, as forms do. `requestSubmit()` goes through the whole submit
 * path, so form.js validation, a data-confirm and the rAPId runtime (a
 * form[data-action] is swapped, not navigated) all see a normal submit.
 */
(() => {
  const TYPED = new Set(["text", "search", "email", "url", "tel", "password", "number"]);

  function submit(form) {
    if (typeof form.requestSubmit === "function") form.requestSubmit();
    else form.submit();
  }

  document.addEventListener("change", (event) => {
    const control = event.target;
    const form = control?.closest?.("form[data-autosubmit]");
    if (!form || control.form !== form) return;
    if (control.tagName === "TEXTAREA" || (control.tagName === "INPUT" && TYPED.has(control.type))) return;
    if (control.closest("[data-autosubmit-skip]")) return;
    // A hidden value is a choice only when a picker wrote it (a date, time
    // or month picker keeps its value in one). A Combobox's hidden value is
    // not: its pick is `combobox:pick` below.
    if ((control.type === "hidden" || control.closest(PICKER)) && !pickerChoice(control)) return;
    const typing = typedTime(control);
    if (typing) {
      waiting.set(typing, form);
      return;
    }
    submit(form);
  });

  // A time being typed: the picker (a DateTimePicker around a TimePicker
  // counts as one) whose segment has focus while its value changes.
  const waiting = new Map(); // picker root → its form, until focus leaves
  function typedTime(control) {
    const active = document.activeElement;
    if (!active?.matches?.(".timepicker__segment")) return null;
    const root = control.closest("[data-datetimepicker]") ?? control.closest("[data-timepicker]");
    return root?.contains(active) ? root : null;
  }
  document.addEventListener("focusout", (event) => {
    for (const [root, form] of waiting) {
      if (!root.contains(event.target) || root.contains(event.relatedTarget)) continue;
      // Safari: a press on the picker's own toggle leaves focus nowhere.
      if (!event.relatedTarget && globalThis.uiPointer?.pressedIn(root)) continue;
      waiting.delete(root);
      // After the picker's own blur (it pads the segments, closes its list).
      setTimeout(() => {
        if (form.isConnected) submit(form);
      }, 0);
    }
  });
  // Submitted some other way (Enter in a segment): nothing left to send.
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

  // A searchable Combobox (not a Select — its native control already
  // fired `change` above) commits its pick to a hidden input.
  document.addEventListener("combobox:pick", (event) => {
    const root = event.target;
    if (root?.closest?.("[data-select]")) return;
    const form = root?.closest?.("form[data-autosubmit]");
    if (form) submit(form);
  });
})();
