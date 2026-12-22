# 4. Phone library and built-in SAT lists

Date: 2026-12-22

## Status

Accepted

## Context

Diego asked for a country-code dropdown, phones spaced as people write them, and dropdowns for the tax regime and CFDI use that still accept another code.

## Decision

- Use `libphonenumber-js` (MIT, bundled, no network) for country codes and spacing. The country decides the spacing, not the language. Phones are saved and filled as digits.
- Keep the SAT CFDI 4.0 lists in `src/lib/sat.ts`, with an «Other» option to type a code.
- Mexican tax terms show the English name with the real Spanish one in parentheses.
- Gender offers male, female and not specified; the last one is never filled.

## Alternatives considered

- **Hand-written country table** · about 245 entries to write and keep right.
- **Download the SAT lists** · needs network access, against ADR 0003.

## Consequences

The SAT lists must be updated by hand when SAT changes them; «Other» covers the gap.

Source: Claude Code thread, 2026-12-22.
