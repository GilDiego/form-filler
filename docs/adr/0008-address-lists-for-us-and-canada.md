# 8. Linked address lists for the United States and Canada

Date: 2026-12-22

## Status

Accepted. Extends [0005](0005-linked-address-lists.md)

## Context

ADR 0005 gave linked lists to Mexico only, because lists for every country are far too much data. Diego wants them for the United States and Canada too, and for no other country.

Measured on 2026-12-22 with GeoNames: the United States takes 0.7 MB. Canada has 900,676 full postal codes in a 52 MB file, but only 0.2 MB when each code is cut to its first half (`K1A`), which already gives the province and narrows the city.

## Decision

- State or province, city and postal code narrow each other in both countries. Neighborhood stays a plain box: the data has none.
- Canada's lists hold only the first half of each code, so the form suggests no codes there; it completes the address once a full code is typed.
- The state is found by looking the code up, not only by its first digits: some states share them.
- The profile keeps the full name of a state. Its abbreviation is used for lists that show it and for boxes too short for the name.
- No other country gets lists.

## Alternatives considered

- **Canada's full codes** · too heavy, only to suggest codes people already know.
- **Canada's short GeoNames file** · its names are areas («Downtown Toronto (CN Tower / …)»), not cities.
- **One file per country** · every address would load all of it; one per state loads only what it needs.

## Consequences

The built extension grows from about 3 MB to about 4 MB. Each US code has only its main city, and military codes (APO, FPO) have no state in the data; «Other» covers both.

Source: Claude Code thread, 2026-12-22.
