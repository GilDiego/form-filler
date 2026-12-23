# 5. Linked address lists for Mexico, from GeoNames

Date: 2026-12-22

## Status

Accepted. Extended to the United States and Canada by [0008](0008-address-lists-for-us-and-canada.md)

## Context

Diego wants the country as a list and each address part to narrow the others, always with an «Other» to type by hand. He also asked to let Chrome's own autofill fill the data form.

## Decision

- Country is a list everywhere. In Mexico, state, municipality and neighborhood are lists and the postal code is a box with suggestions; a full code fills state and municipality. Elsewhere they are plain boxes.
- The data comes from GeoNames (CC BY 4.0, credited in the data form), one file per state, bundled and loaded on demand. Rebuild it with `scripts/build-places.mjs`.
- The data form gives no hints to Chrome's autofill.

## Alternatives considered

- **Lists for every country** · far too much data for an extension.
- **Ask a server** · against ADR 0003.
- **Chrome's autofill in the data form** · tested on 2026-12-22 through DevTools: the same form filled on a normal page, but on the extension's page Chrome answered «Field not found».

## Consequences

The built extension weighs about 3 MB. New neighborhoods need a rebuild; «Other» covers the gap.

Source: Claude Code thread, 2026-12-22.
