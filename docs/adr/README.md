# Architecture decision records

One file per decision, numbered in order; numbers are never reused. Format: Michael Nygard,
[Documenting Architecture Decisions](https://www.cognitect.com/blog/2011/11/15/documenting-architecture-decisions)
(2011), plus *Alternatives considered*. Read the matching ADR before changing what it covers.

A decision that changes is never edited away: write a new ADR and mark the old one
`Superseded by NNNN`.

Every ADR here is written as public documentation: the project's reasons, without quotes or conversations.

| ADR | Decision | Status |
|---|---|---|
| [0001](0001-record-architecture-decisions.md) | Record architecture decisions | Accepted |
| [0002](0002-own-extension-with-wxt.md) | Own Chrome extension, with TypeScript and WXT | Accepted |
| [0003](0003-local-data-minimal-permissions.md) | Data stays local, access only on click | Accepted |
| [0004](0004-phone-library-and-sat-lists.md) | Phone library and built-in SAT lists | Accepted |
| [0005](0005-linked-address-lists.md) | Linked address lists for Mexico, from GeoNames | Accepted |
| [0006](0006-do-not-save-from-pages.md) | The extension does not save what a page already has | Accepted |
| [0007](0007-preview-in-a-closed-layer.md) | Previews are drawn over the page, not written in it | Accepted |
| [0008](0008-address-lists-for-us-and-canada.md) | Linked address lists for the United States and Canada | Accepted |
| [0009](0009-reports-instead-of-telemetry.md) | Failures are reported by hand, not by telemetry | Accepted |
| [0010](0010-lists-drawn-by-the-page.md) | Lists drawn by the page are clicked, and a default country can change | Accepted |
| [0011](0011-undo-next-to-the-title.md) | Undo sits next to the title, not where Fill was | Accepted |
| [0012](0012-eslint-with-typescript-6.md) | ESLint with type information, on TypeScript 6 next to 7 | Accepted |
| [0013](0013-recognition-with-rules.md) | Recognition with rules on the visible text | Accepted |
| [0014](0014-visibility-from-the-appearance.md) | Visibility from the appearance of the field | Accepted |
