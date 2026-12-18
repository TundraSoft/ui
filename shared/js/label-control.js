/*
 * A <label for> that names a component's root rather than a form control.
 * FormField points its label at the id it was given, and a DatePicker or a
 * MonthPicker puts that id on its root <div>, which a label cannot reach:
 * clicking the label did nothing and the trigger was named only by its own
 * text ("Pick a date"). Such a component marks the control that stands for
 * it with `[data-field-control]`; here that control gets
 * `aria-labelledby="<label id> <its own id>"` (the field's label, then what
 * it shows) and a click on the label focuses it. The label gets an id
 * (`<for>-label`) when it has none. Inside a DateTimePicker the date
 * trigger finds the label of the outer root the same way.
 *
 * A component whose label points at a control that is not shown (the
 * html Editor: `<label for>` names its hidden textarea, which is what
 * submits) gives the stand-in `data-field-control="<that control's id>"`:
 * the label is found by that id, names the stand-in, and a click on it
 * focuses the stand-in instead of the hidden control.
 */
(() => {
  const labelable = (el) => "labels" in el;

  function labelFor(control) {
    const named = control.getAttribute("data-field-control");
    if (named) {
      const label = document.querySelector(`label[for="${CSS.escape(named)}"]`);
      if (label) return label;
    }
    for (let el = control.parentElement; el && !el.matches("form, .form-field"); el = el.parentElement) {
      if (!el.id) continue;
      const label = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
      if (label) return label;
    }
    return null;
  }

  function link(control) {
    const label = labelFor(control);
    if (!label || !control.id) return;
    if (!label.id) label.id = `${label.htmlFor}-label`;
    const ids = (control.getAttribute("aria-labelledby") || "").split(/\s+/).filter(Boolean);
    if (ids.includes(label.id)) return;
    // A stand-in for a hidden control (an editing surface) is named by the
    // label alone: its own text is the content, not a name.
    const own = control.getAttribute("data-field-control") ? [] : [control.id];
    control.setAttribute("aria-labelledby", [label.id, ...(ids.length ? ids : own)].join(" "));
  }

  globalThis.uiInit("[data-field-control]", link);

  document.addEventListener("click", (event) => {
    const label = event.target.closest?.("label[for]");
    if (!label) return;
    const root = document.getElementById(label.htmlFor);
    if (!root) return;
    if (labelable(root)) {
      // A hidden control with a stand-in that is shown: focus the stand-in.
      if (root.getClientRects().length) return;
      const standIn = document.querySelector(`[data-field-control="${CSS.escape(root.id)}"]`);
      if (!standIn) return;
      event.preventDefault();
      standIn.focus();
      return;
    }
    const control = root.querySelector("[data-field-control]:not(:disabled)");
    control?.focus();
  });
})();
