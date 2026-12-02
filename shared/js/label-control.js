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
 */
(() => {
  const labelable = (el) => "labels" in el;

  function labelFor(control) {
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
    control.setAttribute("aria-labelledby", [label.id, ...(ids.length ? ids : [control.id])].join(" "));
  }

  globalThis.uiInit("[data-field-control]", link);

  document.addEventListener("click", (event) => {
    const label = event.target.closest?.("label[for]");
    if (!label) return;
    const root = document.getElementById(label.htmlFor);
    if (!root || labelable(root)) return;
    const control = root.querySelector("[data-field-control]:not(:disabled)");
    control?.focus();
  });
})();
