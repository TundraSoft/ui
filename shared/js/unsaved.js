/*
 * What an unsaved mark counts: a guarded form's (form.js) and a guarded
 * dialog's (dialog.js), so an autosave quiets both by one rule.
 *
 *   uiUnsaved.counts(event)         whether this `input` / `change` is an edit
 *   uiUnsaved.stored(event, fields) an Editor's autosave (`editor:saved`)
 *                                   stored its text: takes the editor's
 *                                   fields out of `fields`, the Set of what
 *                                   was edited. False when the save does not
 *                                   answer for the text as it is now
 */
(() => {
  const EDITOR_TEXT = ".editor__source, [data-editor-surface]";
  globalThis.uiUnsaved = {
    // Of an Editor only its text counts, not its tools (the block style,
    // the link form). Its `change`, on the way out of the field, repeats
    // what `input` said, perhaps after an autosave stored it.
    counts: ({ type, target }) =>
      !target.closest?.("[data-editor]") || (type === "input" && target.matches(EDITOR_TEXT)),
    stored(event, fields) {
      const root = event.target;
      // Typed on while the request ran: the next save answers for that.
      if (!fields || root.querySelector(".editor__source")?.value !== event.detail?.value) return false;
      for (const field of fields) if (root.contains(field)) fields.delete(field);
      return true;
    },
  };
})();
