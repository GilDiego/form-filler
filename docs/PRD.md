# PRD: Form Filler

## Overview

Form Filler is a Chrome extension that writes the personal data of the user in the forms of web pages. It shows which
fields it can fill before it writes in them, and it counts the fields that the page hides. It includes the data that
forms in Mexico request, such as the CURP, the RFC and the tax address.

The extension has three parts:

| Part | Location | Function |
|---|---|---|
| Popup | `src/entrypoints/popup/` | Shows the result of the scan, fills the form and undoes it |
| Data form | `src/entrypoints/options/` | Page where the user saves the profiles |
| Page script | `src/entrypoints/page.ts` | Finds, marks and writes the fields. It receives only the values to write |

The design decisions are in the [architecture decision records](adr/README.md). Known limitations are in the
[plan](plan.md).

## Users and supported platforms

The product has one user, who fills forms in Chrome with their own data. It has no accounts.

| Item | Requirement |
|---|---|
| Browser | Chrome on a computer |
| Installation | From the source, with Node.js and the developer mode of Chrome |
| Language of the interface | English or Spanish, according to Chrome |
| Language of the forms | English or Spanish |
| Connection | Not required by the extension |

## Terms

| Term | Definition |
|---|---|
| Profile | A set of data with a name: person, Mexico, home address and tax address |
| Kind | What a field requests, such as a given name or a postal code |
| Hidden field | A field that is in the page but that the user cannot see |
| Preset field | A country or a phone code that is already selected when the extension scans the page |
| Drawn list | A list that the page builds with buttons instead of a `<select>` element |

## User stories

### US-001 · Profiles

As the user, I want to save my data once, so that I do not type it in each form.

Acceptance criteria:

- The data form opens after the installation. All the data is optional.
- The user can create several profiles, delete one after a confirmation, and select the default one.
- The phone is spaced as its country writes it. The tax regime and the CFDI use have lists that also accept another code
  ([ADR 0004](adr/0004-phone-library-and-sat-lists.md)).
- A change of profile saves the current one first.

Implementation: `src/entrypoints/options/main.ts` and `src/lib/profile.ts`.

### US-002 · Address lists

As the user, I want lists that depend on each other, so that I complete an address with few selections.

Acceptance criteria:

- For Mexico, the United States and Canada, a complete postal code selects the state and, when only one is possible, the
  city.
- In Mexico, the city and the postal code reduce the list of neighborhoods.
- Each list accepts another text. For other countries, the parts of the address are text boxes.
- The home address can be copied to the tax address.

Implementation: `src/entrypoints/options/address.ts` and `src/lib/places.ts`.

### US-003 · Transfer of profiles

As the user, I want to move my profiles to another Chrome, so that I do not type them again.

Acceptance criteria:

- The user can export one profile or all of them to a JSON file, and import it.
- An imported profile replaces the one with the same identifier. The others stay, except the profiles
  without data, which the import removes.
- A file with another format changes nothing and shows an error.

Implementation: `exportProfiles`, `parseProfiles` and `mergeProfiles` in `src/lib/profile.ts`.

### US-004 · Preview

As the user, I want to see what the extension will write, so that I decide before the page receives my data.

Acceptance criteria:

- A click on the icon scans the page and writes nothing in the fields.
- The fields to fill are green and show their text, except radio buttons, which show no text. The fields that the
  extension already filled are also green. The others are yellow. The scripts of the page cannot read the texts
  ([ADR 0007](adr/0007-preview-in-a-closed-layer.md)).
- The popup shows the number of fields to fill, their names, the fields that stay as they are, the hidden fields and the
  frames of other sites.
- If an address can be the home or the tax one, the popup asks before it fills the form.
- The marks disappear when the popup closes.

Implementation: `src/entrypoints/popup/main.ts`, `src/entrypoints/page.ts` and `src/lib/preview.ts`.

### US-005 · Recognition of fields

As the user, I want the extension to know what each field requests, so that the data goes to the correct place.

Acceptance criteria:

- The extension uses the visible text of the field, its `autocomplete` attribute and its internal name
  ([ADR 0013](adr/0013-recognition-with-rules.md)).
- The other fields of the form define an ambiguous one. "Name" is the full name only if the form has no field for the
  surname.
- Fields for cards, passwords, codes and searches are never filled.
- English and Spanish labels that identify another person, such as a friend, sibling or colleague, keep the field
  empty even when its autocomplete attribute requests the email address of the user.
- In a list, the extension selects an option only if it has the same meaning as the data of the profile.

Implementation: `src/lib/classify.ts`, `src/lib/values.ts` and `src/lib/plan.ts`.

### US-006 · Fill

As the user, I want to fill the form with one click, so that I complete it faster.

Acceptance criteria:

- **Fill** writes only in visible and empty fields. The extension never submits the form.
- A preset country or phone code changes only with an empty address or phone of the same form
  ([ADR 0010](adr/0010-lists-drawn-by-the-page.md)).
- The country goes first, because it can change the other fields.
- The extension also fills drawn lists that declare their function with ARIA roles.
- A value that does not fit in the field is not cut, and the field stays empty. There are two exceptions: a state uses
  its abbreviation, and a postal code loses its space or its ZIP+4 suffix, if the result fits.
- If the page stops answering, the popup shows it and stops.

Implementation: `src/entrypoints/popup/main.ts`, `src/entrypoints/page.ts` and `src/lib/list-box.ts`.

### US-007 · Undo

As the user, I want to undo what the extension filled, so that I can correct a mistake.

Acceptance criteria:

- When no field is left to fill, **Undo** appears next to the title. It is not in the place of the previous button
  ([ADR 0011](adr/0011-undo-next-to-the-title.md)).
- It empties all the fields that the extension filled since the popup opened, and restores the preset country and phone code.
- It is available until the popup closes.

Implementation: `undo` in `src/entrypoints/page.ts`.

### US-008 · Hidden fields

As the user, I want to know whether a page has hidden fields, so that I do not give data that I cannot see.

Acceptance criteria:

- The popup shows the number of hidden fields and explains what they are.
- The number does not include `type="hidden"` fields, checkboxes, search boxes and drawn lists.
- A field is hidden if a style does not display it, or if it is transparent, small, outside the page, clipped or covered
  ([ADR 0014](adr/0014-visibility-from-the-appearance.md)).
- The extension skips fields that its visibility check classifies as hidden.

Implementation: `src/lib/visibility.ts`.

### US-009 · Report

As the user, I want to copy a report of the form, so that I can explain what failed.

Acceptance criteria:

- **Copy report** copies the site, the name of each field and its result.
- The report contains no data of the profile and no complete address of the page. The extension does not send it.

Implementation: `src/lib/report.ts`.

### US-010 · Local data

As the user, I want my data to stay in my browser, so that no other person receives it.

Acceptance criteria:

- The profiles are in the local storage of the Chrome profile, which the scripts of a page cannot read.
- The extension has access to a tab only after a click on its icon there, and its pages have no network access
  ([ADR 0003](adr/0003-local-data-minimal-permissions.md)).

Implementation: `wxt.config.ts` and `src/entrypoints/background.ts`.

## Out of scope

- **Cards, passwords and codes.** A new decision record is necessary to add them.
- **Submission of the form.** The user submits it.
- **Copy of data from a page to a profile.** The reasons are in [ADR 0006](adr/0006-do-not-save-from-pages.md).
- **Synchronization between computers.** The user moves the profiles with a file.
- **Telemetry.** The reasons are in [ADR 0009](adr/0009-reports-instead-of-telemetry.md).
