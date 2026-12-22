# 2. Own Chrome extension, with TypeScript and WXT

Date: 2026-12-22

## Status

Accepted

## Context

Diego wants to fill names, addresses, CURP, RFC and tax data with one click, and to see how many fields are visible and hidden. Chrome's own autofill docs mention neither CURP/RFC nor custom fields nor a hidden-field count. He may publish it later.

## Decision

Build our own extension with TypeScript and WXT, without a UI framework. It is used from the pinned icon. English and Spanish from the start.

## Alternatives considered

- **Third-party extension** · Diego: «ni metería una extensión para eso porque son datos, pueden ser datos muy sensibles».
- **Tampermonkey script** · it needs a floating button («absolutamente no») and cannot be published the same way.
- **Vite without WXT** · more setup by hand.

## Consequences

Loaded unpacked until Diego is convinced; the Chrome Web Store account (US$5) and privacy policy come after that.

Source: Claude Code thread, 2026-12-22.
