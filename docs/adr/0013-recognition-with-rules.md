# 13. Recognition with rules on the visible text

Date: 2026-12-22

## Status

Accepted

## Context

Each site names its fields differently. A field has a text that the user reads, an optional `autocomplete` attribute and
an internal name. They can disagree: a field that shows "Nombre" can have the identifier `firstname`. One label can also
have several meanings: "Name" is a full name in one form and a given name in another.

An error writes personal data in the wrong place. The extension has no network access (ADR 0003), so it cannot ask a
service.

## Decision

- A list of regular expressions in English and Spanish identifies the kind of each field. The first match is used, so
  the specific rules go first.
- A specific visible text has priority. The `autocomplete` attribute is used if the text is vague or has no match. The
  internal name is used if the text is vague or absent.
- The fields of a form are classified together. "Name", "Surname", "Number" and "References" depend on the other fields.
- Two lists exclude fields: one for cards, passwords, codes and searches, and one for texts about another person or
  thing.
- A field without a match is left alone, and the popup shows its name. In a list, an option is selected only if it has
  the same meaning.

## Consequences

- The recognition works without a connection and gives the same result each time.
- The rules are functions without access to the page, with their own tests.
- Another language or a new label requires a new rule.
- A text about another person that is not in the list receives the data of the user. The preview lets the user see it
  before the operation.
