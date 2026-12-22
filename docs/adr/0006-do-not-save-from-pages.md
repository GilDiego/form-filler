# 6. The extension does not save what a page already has

Date: 2026-12-22

## Status

Accepted

## Context

Chrome's own autofill does not work inside the extension's page (ADR 0005), so people type their data once by hand. A button could read a form that Chrome had filled and save it to a profile.

## Decision

The user chose not to add it for now: «No, yo creo que por el momento está bien».

## Alternatives considered

- **«Save what is on this page» button** · the extension would have to read what is typed in pages, which it does not do today.

## Consequences

The page never sends typed values to the extension; only whether a field is empty. Offer the button again only if the user asks.

Source: Claude Code thread, 2026-12-22.
