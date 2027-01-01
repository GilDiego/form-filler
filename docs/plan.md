# Plan: Form Filler

The current features are described in the [PRD](PRD.md).

## Implemented

| Change | Pull request |
|---|---|
| First version: scan, preview, profiles and address lists of Mexico | Direct commits, 2026-12-22 |
| Check after the operation, and **Undo** | [#1](../../../pull/1) |
| Report without personal data | [#2](../../../pull/2) |
| Address lists of the United States and Canada | [#4](../../../pull/4) |
| Lists drawn by the page, preset country, and address in two lines | [#5](../../../pull/5) |
| **Undo** next to the title | [#6](../../../pull/6) |
| ESLint with type information | [#7](../../../pull/7) |
| Complete verification in CI | [#9](../../../pull/9) |
| Damaged data, and pages that stop answering | [#10](../../../pull/10) |

## Planned

- **Link to report a form.** When the extension is published, a **Report** link will replace **Copy report**. It will copy
  the report and open a form, where the user decides whether to send it
  ([ADR 0009](adr/0009-reports-instead-of-telemetry.md)).

## Known limitations

### Recognition

- **Languages.** The rules read English and Spanish. In another language, only the `autocomplete` attribute
  identifies a field with a visible text. The internal name identifies a field only if it has no visible text.
- **Data of another person.** Recognition depends on the words attached to a field, and the extension does not know
  every word for a relationship. A generic "Email" label
  under a separate heading about a friend can still receive the email address of the user.
- **Billing address.** The word "billing" does not identify the tax address. Without tax fields in the form, the field
  receives the home address.
- **Phone code.** The label "Clave lada" is not recognized, because the word "clave" also means password.
- **Order of a date.** If a text field does not show its format, the date is written with the day first, also in a page
  in English.

### Values

- **Country and gender by language.** In a page whose `lang` attribute is not English, or is missing, a text field
  receives the name of the country in Spanish. In a drawn list, only the preview is in Spanish: the option is selected
  in either language.
- **Country or phone code that the user selected.** The extension cannot know whether the page or the user selected it. It
  can replace the selection while the address or the phone of the form is empty.
- **Phone.** The field receives only the national number. If the form has no field for the phone code, the user adds it.
- **Gender.** A text field for the gender is not filled.
- **Type of field.** Checkboxes, files and editors without a form element are not filled.

### Pages

- **Frames of other sites.** They are counted and not filled.
- **Drawn lists without ARIA roles.** The extension does not see them.
- **Undo in a drawn list.** A list that was empty at the start stays with its selection, unless the change of the
  country empties it.
- **Hidden fields.** The detection covers the usual methods, not all of them.
- **Closed components.** A field in a closed shadow root is not counted.

### Data

- **No encryption.** The profiles and the exported files are not encrypted.
- **Two data forms at the same time.** Each one saves all the profiles, so the last one replaces the changes of the
  other.
- **Damaged data.** A saved profile that the extension cannot read is omitted. The next save removes it.
- **Lists.** The lists of the SAT and of the places are part of the extension and require a new version to change. Each
  list accepts another text.

### Distribution

- **Installation from the source.** The extension is not in the Chrome Web Store.
- **Verification.** The browser test uses invented forms, in Chrome.
