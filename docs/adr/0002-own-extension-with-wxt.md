# 2. Own Chrome extension, with TypeScript and WXT

Date: 2026-12-22

## Status

Accepted

## Context

The goal is to fill names, addresses, CURP, RFC and tax data with one click, and to see how many fields are visible and hidden. Chrome's own autofill docs mention neither CURP/RFC nor custom fields nor a hidden-field count. It may be published later.

## Decision

Build our own extension with TypeScript and WXT, without a UI framework. It is used from the pinned icon. English and Spanish from the start.

## Alternatives considered

- **Third-party extension** · would give sensitive personal data to someone else's code.
- **Tampermonkey script** · it needs a button floating over every page, and cannot be published the same way.
- **Vite without WXT** · more setup by hand.

## Consequences

Loaded unpacked until it has proved itself in daily use; the Chrome Web Store account (US$5) and privacy policy come after that.
